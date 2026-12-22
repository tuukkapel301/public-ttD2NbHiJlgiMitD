package com.phonedi

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTimestamp
import android.os.Build
import android.util.Base64
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream
import java.util.concurrent.atomic.AtomicBoolean

class AudioCaptureModule(ctx: ReactApplicationContext)
    : ReactContextBaseJavaModule(ctx) {

    override fun getName() = "AudioCapture"

    private val isRecording = AtomicBoolean(false)
    private var recordThread: Thread? = null

    @Volatile private var capturedLatencyMs = 100.0
    @Volatile private var timestampUsed = false
    private val pcmStream = ByteArrayOutputStream()

    // Tämä on nyt luokan jäsen — näkyy kaikkialta
    private fun fallbackLatency(minBuf: Int, sampleRate: Int): Double {
        val periodMs = minBuf.toDouble() / (sampleRate * 2) * 1000.0
        return (periodMs * 2.5).coerceIn(10.0, 300.0)
    }

    @ReactMethod
    fun start(sampleRate: Int, audioSource: Int, promise: Promise) {
        if (isRecording.get()) {
            promise.reject("ALREADY_RECORDING", "Äänitys on jo käynnissä")
            return
        }

        val thread = Thread {
            try {
                val minBuf = AudioRecord.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )
                if (minBuf <= 0) {
                    promise.reject("INIT_FAILED", "getMinBufferSize epäonnistui: $minBuf")
                    return@Thread
                }

                val rec = AudioRecord(
                    audioSource,
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    minBuf * 4
                )

                if (rec.state != AudioRecord.STATE_INITIALIZED) {
                    rec.release()
                    promise.reject("INIT_FAILED", "AudioRecord ei alustunut (audioSource=$audioSource tuettu?)")
                    return@Thread
                }

                synchronized(this) {
                    pcmStream.reset()
                    capturedLatencyMs = fallbackLatency(minBuf, sampleRate)
                    timestampUsed = false
                }

                val startNanoTime = System.nanoTime()
                rec.startRecording()
                isRecording.set(true)
                val startMs = startNanoTime / 1_000_000.0
                promise.resolve(startMs)
                
                val buf = ShortArray(minBuf / 2)
                var buffersRead = 0

                while (isRecording.get()) {
                    val n = rec.read(buf, 0, buf.size)
                    if (n <= 0) continue

                    val bytes = ByteArray(n * 2)
                    for (i in 0 until n) {
                        bytes[i * 2]     = (buf[i].toInt() and 0xFF).toByte()
                        bytes[i * 2 + 1] = (buf[i].toInt() ushr 8).toByte()
                    }
                    synchronized(pcmStream) { pcmStream.write(bytes) }
                    buffersRead++

                    if (!timestampUsed && buffersRead == 3
                        && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {

                        val ts = AudioTimestamp()
                        val ok = rec.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC)

                        if (ok == AudioRecord.SUCCESS
                            && ts.nanoTime > 0
                            && ts.framePosition > 0) {

                            val firstFrameNs = ts.nanoTime -
                                (ts.framePosition.toDouble() / sampleRate * 1_000_000_000.0).toLong()

                            val computedMs = (firstFrameNs - startNanoTime) / 1_000_000.0
                            val floorMs = fallbackLatency(minBuf, sampleRate)

                            capturedLatencyMs = computedMs
                                .coerceAtLeast(floorMs)
                                .coerceIn(5.0, 500.0)
                            timestampUsed = true
                        }
                    }
                }

                rec.stop()
                rec.release()

            } catch (e: Exception) {
                isRecording.set(false)
            }
        }

        thread.also { recordThread = it }.start()
    }

    @ReactMethod
    fun stop(promise: Promise) {
        if (!isRecording.getAndSet(false)) {
            promise.reject("NOT_RECORDING", "Ei aktiivista äänitystä")
            return
        }

        Thread {
            recordThread?.join(2000)

            val pcmBytes: ByteArray
            val latencyMs: Double
            val tsUsed: Boolean
            synchronized(this) {
                pcmBytes  = pcmStream.toByteArray()
                latencyMs = capturedLatencyMs
                tsUsed    = timestampUsed
            }

            val result = Arguments.createMap().apply {
                putString("pcmBase64",      Base64.encodeToString(pcmBytes, Base64.NO_WRAP))
                putDouble("latencyMs",      latencyMs)
                putBoolean("timestampUsed", tsUsed)
            }
            promise.resolve(result)
        }.start()
    }
}