package com.phonedi

import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTimestamp
import android.media.AudioTrack        // ← puuttuu
import android.media.AudioAttributes
import android.media.MediaRecorder
import android.os.Build
import com.facebook.react.bridge.*

class AudioLatencyModule(ctx: ReactApplicationContext)
    : ReactContextBaseJavaModule(ctx) {

    override fun getName() = "AudioLatency"

    @ReactMethod
    fun measure(sampleRate: Int, promise: Promise) {
        Thread {
            try {
                val minBuf = AudioRecord.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )

                if (minBuf <= 0) {
                    promise.resolve(100.0)
                    return@Thread
                }

                val recorder = AudioRecord(
                    MediaRecorder.AudioSource.UNPROCESSED,
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    minBuf * 4  // 4× min — pipeline ehtii täyttyä
                )

                if (recorder.state != AudioRecord.STATE_INITIALIZED) {
                    // Laite ei tue UNPROCESSED — fallback minBuf-estimaattiin
                    val fallback = minBuf.toDouble() / (sampleRate * 2) * 1000.0 * 2.5
                    promise.resolve(fallback.coerceIn(20.0, 300.0))
                    return@Thread
                }

                recorder.startRecording()

                val buf = ShortArray(minBuf / 2)
                var totalFrames = 0L

                // Lue 6 puskuria — pipeline stabiloituu
                repeat(6) {
                    val n = recorder.read(buf, 0, buf.size)
                    if (n > 0) totalFrames += n
                }

                var latencyMs = -1.0

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    val ts = AudioTimestamp()
                    val ok = recorder.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC)

                    if (ok == AudioRecord.SUCCESS && ts.nanoTime > 0 && ts.framePosition > 0) {
                        // Ekstrapoloidaan HW:n nykyinen positio aikaleiman perusteella
                        val nowNs = System.nanoTime()
                        val nsSinceTs = (nowNs - ts.nanoTime).coerceAtLeast(0L)
                        val extraFrames = nsSinceTs * sampleRate / 1_000_000_000L
                        val hwFramesNow = ts.framePosition + extraFrames

                        // Pipeline:ssa olevat framemet = HW:n sieppaamat - appin lukema
                        val pendingFrames = (hwFramesNow - totalFrames).coerceAtLeast(0L)
                        val computed = pendingFrames.toDouble() / sampleRate * 1000.0

                        if (computed in 5.0..500.0) {
                            latencyMs = computed
                        }
                    }
                }

                // Fallback: jos timestamp ei toimi tai arvo epärealistinen,
                // käytetään minBuf-estimaattia (2.5× periodi ≈ tyypillinen HAL+puskuri)
                if (latencyMs < 0) {
                    val periodMs = minBuf.toDouble() / (sampleRate * 2) * 1000.0
                    latencyMs = periodMs * 2.5
                }

                // Lattia: ei voi olla alle yhden puskuriperiodin
                val minPeriodMs = minBuf.toDouble() / (sampleRate * 2) * 1000.0
                latencyMs = latencyMs.coerceAtLeast(minPeriodMs).coerceIn(10.0, 500.0)

                recorder.stop()
                recorder.release()

                promise.resolve(latencyMs)

            } catch (e: Exception) {
                // Tyypillinen Android-arvo fallbackina
                promise.resolve(100.0)
            }
        }.start()
    }

    @ReactMethod
    fun measureOutput(sampleRate: Int, promise: Promise) {
        Thread {
            try {
                val minBuf = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )
                if (minBuf <= 0) { promise.resolve(80.0); return@Thread }

                val track = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setSampleRate(sampleRate)
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(minBuf * 4)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()

                if (track.state != AudioTrack.STATE_INITIALIZED) {
                    promise.resolve(80.0); return@Thread
                }

                // Kirjoita hiljaisia frameja pipelinen täyttämiseksi
                track.play()
                val silence = ShortArray(minBuf / 2)
                repeat(6) { track.write(silence, 0, silence.size) }

                var latencyMs = -1.0
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    val ts = AudioTimestamp()
                    val ok = track.getTimestamp(ts)
                    if (ok && ts.nanoTime > 0 && ts.framePosition > 0) {
                        val nowNs = System.nanoTime()
                        val nsSinceTs = (nowNs - ts.nanoTime).coerceAtLeast(0L)
                        val extraFrames = nsSinceTs * sampleRate / 1_000_000_000L
                        val hwFramesNow = ts.framePosition + extraFrames
                        val totalWritten = (minBuf / 2 * 6).toLong()
                        val pendingFrames = (totalWritten - hwFramesNow).coerceAtLeast(0L)
                        val computed = pendingFrames.toDouble() / sampleRate * 1000.0
                        if (computed in 5.0..500.0) latencyMs = computed
                    }
                }

                if (latencyMs < 0) {
                    val periodMs = minBuf.toDouble() / (sampleRate * 2) * 1000.0
                    latencyMs = periodMs * 2.5
                }

                track.stop()
                track.release()
                promise.resolve(latencyMs.coerceIn(10.0, 500.0))
            } catch (e: Exception) {
                promise.resolve(80.0)
            }
        }.start()
    }
}