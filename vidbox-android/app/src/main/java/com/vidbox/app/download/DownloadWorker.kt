package com.vidbox.app.download

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.work.*
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.data.network.HttpClient
import kotlinx.coroutines.*
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

class DownloadWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    private val db = VidBoxDatabase.getInstance(context)
    private val repository = DownloadRepository(db.downloadDao())

    override suspend fun doWork(): Result {
        val downloadId = inputData.getLong("download_id", -1)
        if (downloadId < 0) return Result.failure()

        val download = repository.getById(downloadId) ?: return Result.failure()

        // Show foreground notification
        setForeground(createForegroundInfo(downloadId, download.title, 0))

        val tempDir = File(applicationContext.cacheDir, "download_$downloadId")
        try {
            repository.updateStatus(downloadId, DownloadStatus.DOWNLOADING)

            val url = download.m3u8Url
            val isM3u8 = url.contains(".m3u8", ignoreCase = true) ||
                         url.contains("m3u8", ignoreCase = true) ||
                         url.contains("/hls/", ignoreCase = true)

            if (isM3u8) {
                // HLS download: parse segments, download, merge, convert
                val segments = M3u8Parser.parse(url)
                if (segments.isEmpty()) throw IllegalStateException("No segments found in m3u8")

                tempDir.mkdirs()

                downloadSegments(segments, tempDir, downloadId) { downloaded, total, bytes ->
                    val progress = downloaded.toFloat() / total
                    repository.updateProgress(downloadId, progress, bytes)
                    setProgress(workDataOf("progress" to progress))
                    setForeground(createForegroundInfo(downloadId, download.title, (progress * 100).toInt()))
                }

                val tsFile = File(tempDir, "merged.ts")
                mergeSegments(tempDir, tsFile, segments.size)

                repository.updateStatus(downloadId, DownloadStatus.CONVERTING)
                val outputFile = withContext(Dispatchers.IO) { convertToMp4(tsFile) }

                saveToDownloads(downloadId, download.title, download.episodeName, outputFile)
            } else {
                // Direct video file download
                tempDir.mkdirs()
                val ext = url.substringAfterLast(".").substringBefore("?").take(4)
                val tempFile = File(tempDir, "download.$ext")

                downloadFile(url, tempFile, downloadId) { progress ->
                    repository.updateProgress(downloadId, progress, 0)
                    setProgress(workDataOf("progress" to progress))
                    setForeground(createForegroundInfo(downloadId, download.title, (progress * 100).toInt()))
                }

                repository.updateStatus(downloadId, DownloadStatus.CONVERTING)
                saveToDownloads(downloadId, download.title, download.episodeName, tempFile)
            }

            tempDir.deleteRecursively()
            repository.complete(downloadId, getFinalPath(downloadId, download.title, download.episodeName))

            // Show completion notification
            showCompletionNotification(downloadId, download.title)
            return Result.success()

        } catch (e: Exception) {
            Log.e(TAG, "Download failed for $downloadId", e)
            tempDir.deleteRecursively()
            if (runAttemptCount < 3) {
                return Result.retry()
            }
            repository.updateStatus(downloadId, DownloadStatus.FAILED)
            return Result.failure()
        }
    }

    private suspend fun downloadSegments(
        segments: List<Segment>,
        tempDir: File,
        downloadId: Long,
        onProgress: (downloaded: Int, total: Int, bytes: Long) -> Unit
    ) {
        val client = HttpClient.downloadClient
        val semaphore = java.util.concurrent.Semaphore(5)
        val downloaded = AtomicInteger(0)
        val totalBytes = AtomicLong(0)

        coroutineScope {
            segments.forEachIndexed { index, segment ->
                launch(Dispatchers.IO) {
                    semaphore.acquire()
                    try {
                        val request = Request.Builder().url(segment.url).build()
                        client.newCall(request).execute().use { response ->
                            if (!response.isSuccessful) throw IOException("HTTP ${response.code}: ${segment.url}")
                            val body = response.body?.bytes() ?: throw IllegalStateException("Empty segment")
                            File(tempDir, "seg_%05d.ts".format(index)).writeBytes(body)
                            totalBytes.addAndGet(body.size.toLong())
                            val count = downloaded.incrementAndGet()
                            onProgress(count, segments.size, totalBytes.get())
                        }
                    } finally {
                        semaphore.release()
                    }
                }
            }
        }
    }

    private suspend fun downloadFile(
        url: String,
        outputFile: File,
        downloadId: Long,
        onProgress: (Float) -> Unit
    ) = withContext(Dispatchers.IO) {
        val client = HttpClient.downloadClient
        val request = Request.Builder().url(url).build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IOException("HTTP ${response.code}: $url")
            val body = response.body ?: throw IllegalStateException("Empty response")
            val totalBytes = body.contentLength()
            var downloadedBytes = 0L

            body.byteStream().use { input ->
                outputFile.outputStream().use { output ->
                    val buffer = ByteArray(8192)
                    var bytesRead: Int
                    while (input.read(buffer).also { bytesRead = it } != -1) {
                        output.write(buffer, 0, bytesRead)
                        downloadedBytes += bytesRead
                        if (totalBytes > 0) {
                            onProgress(downloadedBytes.toFloat() / totalBytes)
                        }
                    }
                }
            }
        }
    }

    private fun mergeSegments(tempDir: File, outputFile: File, segmentCount: Int) {
        var missingSegments = 0
        outputFile.outputStream().use { output ->
            for (i in 0 until segmentCount) {
                val segFile = File(tempDir, "seg_%05d.ts".format(i))
                if (segFile.exists()) {
                    segFile.inputStream().use { it.copyTo(output) }
                    segFile.delete()
                } else {
                    missingSegments++
                    Log.w(TAG, "Missing segment $i")
                }
            }
        }
        if (missingSegments > 0) {
            throw IOException("$missingSegments of $segmentCount segments missing")
        }
    }

    private fun convertToMp4(tsFile: File): File {
        return try {
            val mp4File = File(tsFile.parentFile, "output.mp4")
            MediaConverter.convert(tsFile, mp4File)
            tsFile.delete()
            mp4File
        } catch (e: Exception) {
            Log.e(TAG, "MediaConverter failed, keeping TS", e)
            tsFile
        }
    }

    private fun saveToDownloads(downloadId: Long, title: String, episodeName: String, sourceFile: File) {
        val downloadsDir = File(applicationContext.getExternalFilesDir(null), "downloads")
        downloadsDir.mkdirs()
        val extension = if (sourceFile.name.endsWith(".mp4")) "mp4" else "ts"
        val safeTitle = sanitizeFilename(title)
        val safeEpisode = sanitizeFilename(episodeName)
        val finalFile = File(downloadsDir, "${safeTitle}_${safeEpisode}.$extension")
        sourceFile.copyTo(finalFile, overwrite = true)
    }

    private fun getFinalPath(downloadId: Long, title: String, episodeName: String): String {
        val downloadsDir = File(applicationContext.getExternalFilesDir(null), "downloads")
        val extension = "mp4" // Assume mp4 after conversion
        val safeTitle = sanitizeFilename(title)
        val safeEpisode = sanitizeFilename(episodeName)
        return File(downloadsDir, "${safeTitle}_${safeEpisode}.$extension").absolutePath
    }

    private fun createForegroundInfo(downloadId: Long, title: String, progress: Int): ForegroundInfo {
        val channelId = "download_channel"
        val notificationManager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(channelId, "下载", NotificationManager.IMPORTANCE_LOW)
            notificationManager.createNotificationChannel(channel)
        }

        val notification = NotificationCompat.Builder(applicationContext, channelId)
            .setContentTitle("正在下载")
            .setContentText("$title - $progress%")
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setProgress(100, progress, false)
            .setOngoing(true)
            .build()

        return ForegroundInfo(downloadId.toInt(), notification)
    }

    private fun showCompletionNotification(downloadId: Long, title: String) {
        val channelId = "download_complete_channel"
        val notificationManager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(channelId, "下载完成", NotificationManager.IMPORTANCE_DEFAULT)
            notificationManager.createNotificationChannel(channel)
        }

        val notification = NotificationCompat.Builder(applicationContext, channelId)
            .setContentTitle("下载完成")
            .setContentText(title)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setAutoCancel(true)
            .build()

        notificationManager.notify(downloadId.toInt() + 10000, notification)
    }

    companion object {
        private const val TAG = "DownloadWorker"

        fun createInputData(downloadId: Long): Data = workDataOf("download_id" to downloadId)

        private fun sanitizeFilename(name: String): String =
            name.replace(Regex("[/\\\\:*?\"<>|\\s]+"), "_").take(100)
    }
}
