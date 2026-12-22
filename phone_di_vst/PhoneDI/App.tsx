// App.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  PermissionsAndroid, NativeModules,
} from 'react-native';
import TcpSocket from 'react-native-tcp-socket';
import { Buffer } from 'buffer';
import Sound from 'react-native-sound';

const { AudioCapture, WifiLock } = NativeModules;

Sound.setCategory('Playback', true);

const HOST_IP  = '192.168.67.46';
const TCP_PORT = 9998;

const SAMPLE_RATES = [8000, 16000, 22050, 44100, 48000];
const AUDIO_SOURCES = [
  { label: 'Default',     value: 1 },
  { label: 'Camcorder',   value: 7 },
  { label: 'Unprocessed', value: 9 },
  { label: 'Voice Comm',  value: 6 },
];

// ------------------------------------------------------------------ helpers

function injectSyncTone(pcm: Buffer, sampleRate: number): Buffer {
  const durationMs = 50;
  const frequency  = 1000;
  const numSamples = Math.round(sampleRate * durationMs / 1000);
  const amplitude  = 20000;

  const tone = Buffer.alloc(numSamples * 2);
  for (let i = 0; i < numSamples; i++) {
    const val = Math.round(amplitude * Math.sin(2 * Math.PI * frequency * i / sampleRate));
    tone.writeInt16LE(val, i * 2);
  }
  return Buffer.concat([tone, pcm]);
}

function buildWav(pcm: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

// ------------------------------------------------------------------ component

export default function App() {
  const [recording,   setRecording]   = useState(false);
  const [sampleRate,  setSampleRate]  = useState(44100);
  const [audioSource, setAudioSource] = useState(9);
  const [status,      setStatus]      = useState('Paina REC');
  const [sendStatus,  setSendStatus]  = useState('');
  const [clickOn,     setClickOn]     = useState(false);
  const [bpm,         setBpm]         = useState(120);

  const sampleRateRef = useRef(sampleRate);
  const bpmRef        = useRef(bpm);
  const clickOnRef    = useRef(clickOn);
  const clickSound    = useRef<Sound | null>(null);
  const timeoutRef    = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { sampleRateRef.current = sampleRate; }, [sampleRate]);
  useEffect(() => { bpmRef.current = bpm; },              [bpm]);
  useEffect(() => { clickOnRef.current = clickOn; },      [clickOn]);

  // Mikrofoni-lupa
  useEffect(() => {
    PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  }, []);

  // Click-äänen lataus ja pre-warm
  useEffect(() => {
    const s = new Sound('click.wav', Sound.MAIN_BUNDLE, (err) => {
      if (err) { console.warn('Click-äänen lataus epäonnistui:', err); return; }
      s.setVolume(0);
      s.play(() => { s.stop(); s.setVolume(1); });
    });
    clickSound.current = s;
    return () => { s.release(); };
  }, []);

  // ── Klikkiraita ───────────────────────────────────────────────────────────

  const scheduleNext = (nextBeatTime: number) => {
    const margin = 50; // ms liikkumavaraa jitterille
    const delay  = Math.max(0, nextBeatTime - performance.now() - margin);
    timeoutRef.current = setTimeout(() => {
      if (!clickOnRef.current) return;
      clickSound.current?.stop();
      clickSound.current?.play();
      scheduleNext(nextBeatTime + 60000 / bpmRef.current);
    }, delay);
  };

  const stopClick = () => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const toggleClick = () => {
    if (clickOn) {
      setClickOn(false);
    } else {
      setClickOn(true);
    }
    // Klikki ei ala vielä — se käynnistyy vasta REC-painikkeesta
  };

  const changeBpm = (delta: number) => {
    const next = Math.min(300, Math.max(20, bpm + delta));
    setBpm(next);
    bpmRef.current = next;
  };

  // ── Äänitys ───────────────────────────────────────────────────────────────

  const startRecording = async () => {
    setSendStatus('');
    setStatus('🔴 Äänitys käynnissä...');
    try {
      WifiLock.acquire();
      await AudioCapture.start(sampleRate, audioSource);
      if (clickOnRef.current) {
        scheduleNext(performance.now() + 60000 / bpmRef.current);
      }
      setRecording(true);
    } catch (e: any) {
      setStatus('Virhe: ' + e.message);
      WifiLock.release();
    }
  };

  const stopAndSend = async () => {
    setRecording(false);
    stopClick();
    setStatus('Pysäytetään...');
    WifiLock.release();

    let pcmBase64: string;
    try {
      const result = await AudioCapture.stop();
      pcmBase64 = result.pcmBase64;
    } catch (e: any) {
      setStatus('Stop-virhe: ' + e.message);
      return;
    }

    setStatus('Paina REC');
    setSendStatus('Lähetetään...');

    const pcm     = injectSyncTone(Buffer.from(pcmBase64, 'base64'), sampleRateRef.current);
    const wav     = buildWav(pcm, sampleRateRef.current);
    const payload = Buffer.concat([Buffer.from([0xd1, 0x01]), wav]);

    const CHUNK_SIZE = 65536;
    let offset = 0;

    const sendNext = () => {
      while (offset < payload.length) {
        const chunk   = payload.slice(offset, offset + CHUNK_SIZE);
        offset       += chunk.length;
        const flushed = client.write(chunk);
        if (!flushed) return;
      }
      client.end();
    };

    const client = TcpSocket.createConnection(
      { host: HOST_IP, port: TCP_PORT, tls: false },
      sendNext
    );
    client.on('drain', sendNext);
    client.on('error', (err: Error) => setSendStatus('Virhe: ' + err.message));
    client.on('data', (data: any) => {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as string, 'base64');
      if (buf.length >= 3 && buf[0] === 0xd1 && buf[1] === 0xac) {
        setSendStatus('✓ Lähetetty DAWiin');
      }
    });
    client.on('close', () =>
      setSendStatus(s => s === 'Lähetetään...' ? '✓ Lähetetty' : s)
    );
  };

  const toggleRecording = () => {
    if (recording) stopAndSend();
    else           startRecording();
  };

  // ── UI ────────────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Phone DI</Text>

      {/* Klikkiraita */}
      <View style={styles.section}>
        <Text style={styles.label}>Klikkiraita</Text>
        <View style={styles.bpmRow}>
          <TouchableOpacity style={styles.bpmBtn} onPress={() => changeBpm(-5)}>
            <Text style={styles.bpmBtnText}>−5</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.bpmBtn} onPress={() => changeBpm(-1)}>
            <Text style={styles.bpmBtnText}>−1</Text>
          </TouchableOpacity>
          <Text style={styles.bpmValue}>{bpm} <Text style={styles.bpmUnit}>BPM</Text></Text>
          <TouchableOpacity style={styles.bpmBtn} onPress={() => changeBpm(1)}>
            <Text style={styles.bpmBtnText}>+1</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.bpmBtn} onPress={() => changeBpm(5)}>
            <Text style={styles.bpmBtnText}>+5</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.clickToggle, clickOn && styles.clickToggleOn]}
          onPress={toggleClick}>
          <Text style={styles.clickToggleText}>
            {clickOn ? '⏸ KLIKKI PÄÄLLÄ' : '▶ KLIKKI POIS'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sample rate */}
      <View style={styles.section}>
        <Text style={styles.label}>Sample Rate</Text>
        <View style={styles.row}>
          {SAMPLE_RATES.map(rate => (
            <TouchableOpacity
              key={rate}
              style={[styles.chip, sampleRate === rate && styles.chipActive, recording && styles.chipDisabled]}
              onPress={() => { if (!recording) setSampleRate(rate); }}
              disabled={recording}>
              <Text style={[styles.chipText, sampleRate === rate && styles.chipTextActive]}>
                {rate >= 1000 ? `${rate / 1000}k` : rate}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Audio source */}
      <View style={styles.section}>
        <Text style={styles.label}>Audio Source</Text>
        <View style={styles.row}>
          {AUDIO_SOURCES.map(src => (
            <TouchableOpacity
              key={src.value}
              style={[styles.chip, audioSource === src.value && styles.chipActive, recording && styles.chipDisabled]}
              onPress={() => { if (!recording) setAudioSource(src.value); }}
              disabled={recording}>
              <Text style={[styles.chipText, audioSource === src.value && styles.chipTextActive]}>
                {src.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={styles.status}>{status}</Text>
      {sendStatus !== '' && <Text style={styles.sendStatus}>{sendStatus}</Text>}

      <TouchableOpacity
        style={[styles.button, recording && styles.buttonActive]}
        onPress={toggleRecording}>
        <Text style={styles.buttonText}>{recording ? 'STOP' : 'REC'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#1a1a1a', alignItems: 'center', justifyContent: 'center', gap: 36 },
  title:          { color: '#ffffff', fontSize: 32, fontWeight: 'bold' },
  section:        { alignItems: 'center', gap: 10 },
  label:          { color: '#aaaaaa', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  row:            { flexDirection: 'row', gap: 8 },
  chip:           { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#444', backgroundColor: '#222' },
  chipActive:     { borderColor: '#cc0000', backgroundColor: '#2a0000' },
  chipDisabled:   { opacity: 0.4 },
  chipText:       { color: '#aaaaaa', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#ff4444' },
  status:         { color: '#aaaaaa', fontSize: 14 },
  sendStatus:     { color: '#44ff88', fontSize: 13 },
  button:         { width: 120, height: 120, borderRadius: 60, backgroundColor: '#333', alignItems: 'center', justifyContent: 'center' },
  buttonActive:   { backgroundColor: '#cc0000' },
  buttonText:     { color: '#ffffff', fontSize: 24, fontWeight: 'bold' },
  bpmRow:         { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bpmBtn:         { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, backgroundColor: '#222', borderWidth: 1, borderColor: '#444' },
  bpmBtnText:     { color: '#aaaaaa', fontSize: 14, fontWeight: '600' },
  bpmValue:       { color: '#ffffff', fontSize: 28, fontWeight: 'bold', minWidth: 100, textAlign: 'center' },
  bpmUnit:        { color: '#666666', fontSize: 14, fontWeight: '400' },
  clickToggle:    { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8, backgroundColor: '#222', borderWidth: 1, borderColor: '#444' },
  clickToggleOn:  { backgroundColor: '#1a3300', borderColor: '#55aa00' },
  clickToggleText:{ color: '#aaaaaa', fontSize: 13, fontWeight: '600', letterSpacing: 1 },
});
