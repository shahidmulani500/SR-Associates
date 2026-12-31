package com.srassociates.survey.core.download

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

sealed interface DownloadState {
    data object Idle : DownloadState
    data class Progress(
        val bytesDownloaded: Long,
        val totalBytes: Long,
        val percent: Int?,
        val bytesPerSecond: Long,
        val etaSeconds: Long?
    ) : DownloadState

    data class Completed(val outputFile: File, val totalBytes: Long) : DownloadState
    data class Failed(val message: String) : DownloadState
}

/**
 * Genuine streaming byte-based download tracker for signed releases hosted over HTTPS.
 * Emits null percent/ETA when Content-Length is unavailable — never fabricates values.
 */
object ApkDownloadTracker {
    fun download(urlString: String, destination: File): Flow<DownloadState> = flow {
        var connection: HttpURLConnection? = null
        try {
            val url = URL(urlString)
            require(url.protocol.equals("https", ignoreCase = true)) {
                "Only HTTPS download URLs are permitted."
            }
            connection = (url.openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                requestMethod = "GET"
            }
            val code = connection.responseCode
            if (code !in 200..299) {
                emit(DownloadState.Failed("Server returned HTTP $code"))
                return@flow
            }

            val totalBytes = connection.contentLengthLong
            var downloaded = 0L
            val startNanos = System.nanoTime()
            var lastEmitNanos = startNanos
            val buffer = ByteArray(16 * 1024)

            connection.inputStream.use { input ->
                FileOutputStream(destination).use { output ->
                    while (true) {
                        val read = input.read(buffer)
                        if (read == -1) break
                        output.write(buffer, 0, read)
                        downloaded += read

                        val now = System.nanoTime()
                        if (now - lastEmitNanos >= 150_000_000L) {
                            val elapsedSec = ((now - startNanos) / 1_000_000_000.0).coerceAtLeast(0.001)
                            val bps = (downloaded / elapsedSec).toLong()
                            val pct = if (totalBytes > 0L) {
                                ((downloaded * 100L) / totalBytes).toInt().coerceIn(0, 100)
                            } else null
                            val eta = if (totalBytes > 0L && bps > 0L) {
                                ((totalBytes - downloaded).coerceAtLeast(0L)) / bps
                            } else null

                            emit(DownloadState.Progress(downloaded, totalBytes, pct, bps, eta))
                            lastEmitNanos = now
                        }
                    }
                }
            }
            emit(DownloadState.Completed(destination, downloaded))
        } catch (err: Exception) {
            emit(DownloadState.Failed(err.message ?: "Download failed."))
        } finally {
            connection?.disconnect()
        }
    }.flowOn(Dispatchers.IO)
}
