// lib.rs

use nih_plug::prelude::*;
use std::net::TcpListener;
use std::sync::OnceLock;
use std::sync::atomic::{AtomicU32, Ordering};
use std::thread;
use std::io::{Read, Write};
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};
use std::sync::Arc;
use base64::{engine::general_purpose::STANDARD, Engine as _};

const OUT_WAV:  &str = "C:/temp/phonedi_incoming.wav";
const OUT_META: &str = "C:/temp/phonedi_incoming.txt";
const TCP_PORT: u16  = 9998;

static DAW_SAMPLE_RATE: AtomicU32 = AtomicU32::new(44100);

// ------------------------------------------------------------------ logging

fn log(msg: &str) {
    use std::io::Write as _;
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true).append(true)
        .open("C:/temp/phonedi.log")
    {
        let _ = writeln!(f, "{}", msg);
    }
}

// ------------------------------------------------------------------ TCP thread

fn ensure_tcp_thread() {
    static STARTED: OnceLock<()> = OnceLock::new();
    STARTED.get_or_init(|| {
        fs::create_dir_all("C:/temp").ok();
        thread::spawn(|| {
            log("[PhoneDI] TCP thread käynnistyy...");

            let listener = match TcpListener::bind(format!("0.0.0.0:{TCP_PORT}")) {
                Ok(l)  => { log("[PhoneDI] TCP bind OK"); l }
                Err(e) => { log(&format!("[PhoneDI] Bind epäonnistui: {e}")); return; }
            };

            for stream in listener.incoming() {
                match stream {
                    Ok(mut s) => {
                        let peer = s.peer_addr().map(|a| a.to_string()).unwrap_or_default();
                        log(&format!("[PhoneDI] Yhteys: {peer}"));
                        handle_connection(&mut s);
                    }
                    Err(e) => log(&format!("[PhoneDI] Yhteysvirhe: {e}")),
                }
            }
        });
    });
}

fn handle_connection(stream: &mut std::net::TcpStream) {
    let mut raw = Vec::new();
    if let Err(e) = stream.read_to_end(&mut raw) {
        log(&format!("[PhoneDI] Lukuvirhe: {e}"));
        return;
    }

    let data = match STANDARD.decode(&raw) {
        Ok(decoded) => {
            log(&format!("[PhoneDI] Base64 purettu: {} → {} B", raw.len(), decoded.len()));
            decoded
        }
        Err(_) => {
            log("[PhoneDI] Base64-purku epäonnistui, käytetään sellaisenaan");
            raw
        }
    };

    // Paketti: [0xD1, 0x01, ...wav-data]
    if data.len() < 2 || data[0] != 0xD1 || data[1] != 0x01 {
        let hex: String = data.iter().take(4).map(|b| format!("{b:02X}")).collect::<Vec<_>>().join(" ");
        log(&format!("[PhoneDI] Virheellinen paketti: [{hex}]"));
        return;
    }

    let wav_data = &data[2..];

    if wav_data.len() < 44 {
        log("[PhoneDI] WAV-data liian lyhyt");
        return;
    }

    let sample_rate = u32::from_le_bytes(wav_data[24..28].try_into().unwrap());
    let data_size   = u32::from_le_bytes(wav_data[40..44].try_into().unwrap());
    let duration_ms = if sample_rate > 0 {
        (data_size as u64 * 1000) / (sample_rate as u64 * 2)
    } else { 0 };

    log(&format!(
        "[PhoneDI] WAV saatu: rate={}Hz, kesto={}ms, koko={} B",
        sample_rate, duration_ms, wav_data.len()
    ));

    if let Err(e) = fs::write(OUT_WAV, wav_data) {
        log(&format!("[PhoneDI] WAV-kirjoitusvirhe: {e}"));
        return;
    }

    // Metadata: pelkkä unix-timestamp duplikaattisuojaukseen
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    fs::write(OUT_META, format!("{ts}")).ok();

    log(&format!("[PhoneDI] Tallennettu → {OUT_WAV}"));

    stream.write_all(&[0xD1, 0xAC, 0x4B]).ok();
    stream.flush().ok();
}

// ------------------------------------------------------------------ plugin

struct PhoneDi {
    params: Arc<PhoneDiParams>,
}

#[derive(Params)]
struct PhoneDiParams {
    #[id = "gain"]
    pub gain: FloatParam,
}

impl Default for PhoneDi {
    fn default() -> Self {
        Self { params: Arc::new(PhoneDiParams::default()) }
    }
}

impl Default for PhoneDiParams {
    fn default() -> Self {
        Self {
            gain: FloatParam::new(
                "Gain",
                util::db_to_gain(0.0),
                FloatRange::Skewed {
                    min: util::db_to_gain(-40.0),
                    max: util::db_to_gain(20.0),
                    factor: FloatRange::gain_skew_factor(-40.0, 20.0),
                },
            )
            .with_smoother(SmoothingStyle::Logarithmic(50.0))
            .with_unit(" dB")
            .with_value_to_string(formatters::v2s_f32_gain_to_db(2))
            .with_string_to_value(formatters::s2v_f32_gain_to_db()),
        }
    }
}

impl Plugin for PhoneDi {
    const NAME:    &'static str = "Phone DI";
    const VENDOR:  &'static str = "Tuukka Peltomäki";
    const URL:     &'static str = "";
    const EMAIL:   &'static str = "";
    const VERSION: &'static str = "0.1.0";

    const AUDIO_IO_LAYOUTS: &'static [AudioIOLayout] = &[AudioIOLayout {
        main_input_channels:  NonZeroU32::new(1),
        main_output_channels: NonZeroU32::new(1),
        ..AudioIOLayout::const_default()
    }];

    type SysExMessage = ();
    type BackgroundTask = ();

    fn params(&self) -> Arc<dyn Params> {
        self.params.clone()
    }

    fn initialize(
        &mut self,
        _audio_io_layout: &AudioIOLayout,
        buffer_config: &BufferConfig,
        _context: &mut impl InitContext<Self>,
    ) -> bool {
        DAW_SAMPLE_RATE.store(buffer_config.sample_rate as u32, Ordering::Relaxed);
        log(&format!("[PhoneDI] initialize(): {}Hz", buffer_config.sample_rate));
        ensure_tcp_thread();
        true
    }

    fn process(
        &mut self,
        buffer: &mut Buffer,
        _aux: &mut AuxiliaryBuffers,
        _context: &mut impl ProcessContext<Self>,
    ) -> ProcessStatus {
        // Läpäisy + gain (AI-prosessoinnin kutsu tulee tähän myöhemmin)
        let gain = self.params.gain.smoothed.next();
        for channel_samples in buffer.iter_samples() {
            for sample in channel_samples {
                *sample *= gain;
            }
        }
        ProcessStatus::Normal
    }
}

impl Vst3Plugin for PhoneDi {
    const VST3_CLASS_ID: [u8; 16] = *b"PhoneDiPluginXXX";
    const VST3_SUBCATEGORIES: &'static [Vst3SubCategory] = &[Vst3SubCategory::Fx];
}

nih_export_vst3!(PhoneDi);
