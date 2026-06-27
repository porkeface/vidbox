package com.vidbox.app.download

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Binder
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import kotlinx.coroutines.*
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap

/**
 * Foreground download service — resilient to slow/lossy networks.
 * Downloads segments sequentially per task to avoid bandwidth contention.
 * Retries indefinitely (with backoff) so a 3 KB/s connection will eventually finish.
 */
class DownloadService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val db by lazy { VidBoxDatabase.getInstance(this) }
    private val repository by lazy { DownloadRepository(db.downloadDao()) }

    private val activeJobs = ConcurrentHashMap<Long, Job>()
    private val pendingQueue = mutableListOf<Long>()
    private var wakeLock: PowerManager.WakeLock? = null

    companion object {
        const val ACTION_START = "com.vidbox.app.download.START"
        const val ACTION_PAUSE = "com.vidbox.app.download.PAUSE"
        const val EXTRA_DOWNLOAD_ID = "download_id"
        private const val MAX_CONCURRENT = 3
        private const val SUMMARY_NOTIFICATION_ID = 99999
        private const val TAG = "DownloadService"

        fun start(context: Context, downloadId: Long) {
            context.startForegroundService(Intent(context, DownloadService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_DOWNLOAD_ID, downloadId)
            })
        }
    }

    private val binder = DownloadBinder()

    inner class DownloadBinder : Binder() {
        fun enqueueDownload(download: DownloadEntity) {
            scope.launch {
                val downloadId = repository.insert(download)
                start(this@DownloadService, downloadId)
            }
        }
    }

    override fun onBind(intent: Intent): IBinder = binder

    override fun onCreate() {
        super.onCreate()
        acquireWakeLock()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val downloadId = intent?.getLongExtra(EXTRA_DOWNLOAD_ID, -1) ?: return START_NOT_STICKY
        if (downloadId < 0) return START_NOT_STICKY
        when (intent.action) {
            ACTION_START -> startDownload(downloadId)
            ACTION_PAUSE -> pauseDownload(downloadId)
        }
        return START_NOT_STICKY
    }

    // ── WakeLock: keep CPU alive while downloading ──────────────────────

    private fun acquireWakeLock() {
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "vidbox:download").apply {
            acquire(24 * 60 * 60 * 1000L) // 24h max
        }
    }

    // ── Queue management ────────────────────────────────────────────────

    private fun startDownload(downloadId: Long) {
        if (activeJobs.size >= MAX_CONCURRENT) {
            Log.i(TAG, "Queue full ($MAX_CONCURRENT), queuing $downloadId")
            pendingQueue.add(downloadId)
            scope.launch { repository.updateStatus(downloadId, DownloadStatus.PENDING) }
            return
        }
        launchDownload(downloadId)
    }

    private fun launchDownload(downloadId: Long) {
        val job = scope.launch {
            try {
                val download = repository.getById(downloadId) ?: return@launch
                performDownload(downloadId, download)
            } finally {
                activeJobs.remove(downloadId)
                processQueue()
            }
        }
        activeJobs[downloadId] = job
    }

    private fun processQueue() {
        while (pendingQueue.isNotEmpty() && activeJobs.size < MAX_CONCURRENT) {
            val nextId = pendingQueue.removeFirst()
            Log.i(TAG, "Starting queued download $nextId")
            launchDownload(nextId)
        }
        if (activeJobs.isEmpty()) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            wakeLock?.let { if (it.isHeld) it.release() }
        }
    }

    // ── Core download logic ─────────────────────────────────────────────

    private suspend fun performDownload(downloadId: Long, download: DownloadEntity) {
        Log.i(TAG, "=== START id=$downloadId url=${download.m3u8Url} ===")
        startForeground(SUMMARY_NOTIFICATION_ID, createSummaryNotification(download.title))
        repository.updateStatus(downloadId, DownloadStatus.DOWNLOADING)
        repository.updateProgress(downloadId, 0f, 0)

        try {
            val tempDir = File(cacheDir, "download_$downloadId")
            tempDir.mkdirs()

            val url = download.m3u8Url
            val isM3u8 = url.contains(".m3u8", ignoreCase = true) ||
                    url.contains("m3u8", ignoreCase = true) ||
                    url.contains("/hls/", ignoreCase = true)

            if (isM3u8) {
                // Build URL list: alts first, main last
                val allUrls = mutableListOf<String>()
                if (download.altUrls.isNotBlank()) {
                    allUrls.addAll(download.altUrls.split(",").filter { it.isNotBlank() })
                }
                allUrls.add(url)
                Log.i(TAG, "Parsing m3u8 from ${allUrls.size} URLs")

                // No timeout — let it try all URLs patiently
                val segments = M3u8Parser.parseFirstWorking(allUrls)
                Log.i(TAG, "M3U8: ${segments.size} segments")

                if (segments.isEmpty()) throw IllegalStateException("No segments")

                downloadSegments(downloadId, segments, tempDir)

                val tsFile = File(tempDir, "merged.ts")
                mergeSegments(tempDir, tsFile, segments.size)

                repository.updateStatus(downloadId, DownloadStatus.CONVERTING)
                val outputFile = convertToMp4(tsFile)
                val ext = if (outputFile.name.endsWith(".mp4")) "mp4" else "ts"
                saveToDownloads(download.title, download.episodeName, outputFile, ext)
                repository.complete(downloadId, getFinalPath(download.title, download.episodeName, ext))
                Log.i(TAG, "=== DONE id=$downloadId ===")
            } else {
                val ext = url.substringAfterLast(".").substringBefore("?").take(4).ifBlank { "mp4" }
                val tempFile = File(tempDir, "download.$ext")
                downloadFile(url, tempFile)
                saveToDownloads(download.title, download.episodeName, tempFile, ext)
                repository.complete(downloadId, getFinalPath(download.title, download.episodeName, ext))
                Log.i(TAG, "=== DONE id=$downloadId ===")
            }
        } catch (e: CancellationException) {
            Log.w(TAG, "Cancelled id=$downloadId")
            repository.updateStatus(downloadId, DownloadStatus.PAUSED)
        } catch (e: Exception) {
            Log.e(TAG, "FAILED id=$downloadId: ${e.message}", e)
            repository.updateStatus(downloadId, DownloadStatus.FAILED)
        } finally {
            File(cacheDir, "download_$downloadId").deleteRecursively()
            updateSummaryNotification()
        }
    }

    // ── Segment download — sequential, infinite retry ───────────────────

    private suspend fun downloadSegments(
        downloadId: Long,
        segments: List<Segment>,
        tempDir: File
    ) {
        val client = com.vidbox.data.network.HttpClient.downloadClient
        val totalSegs = segments.size
        var completedBytes = 0L

        for ((index, segment) in segments.withIndex()) {
            ensureActive()

            val segFile = File(tempDir, "seg_%05d.ts".format(index))

            // Skip already-downloaded segments (resume support)
            if (segFile.exists() && segFile.length() > 0) {
                completedBytes += segFile.length()
                continue
            }

            var success = false
            var attempt = 0
            var skipped = false
            while (!success && !skipped) {
                ensureActive()
                attempt++
                try {
                    val request = Request.Builder().url(segment.url).build()
                    client.newCall(request).execute().use { response ->
                        if (response.code == 404 || response.code == 410) {
                            // Segment gone permanently — skip it
                            Log.w(TAG, "[$downloadId] seg $index: HTTP ${response.code}, skipping")
                            skipped = true
                            return@use
                        }
                        if (!response.isSuccessful) throw IOException("HTTP ${response.code}")
                        val body = response.body ?: throw IllegalStateException("Empty body")
                        var segBytes = 0L
                        body.byteStream().use { input ->
                            segFile.outputStream().use { output ->
                                val buf = ByteArray(16384)
                                var read: Int
                                while (input.read(buf).also { read = it } != -1) {
                                    ensureActive()
                                    output.write(buf, 0, read)
                                    segBytes += read
                                }
                            }
                        }
                        completedBytes += segBytes
                        val progress = (index + 1).toFloat() / totalSegs
                        repository.updateProgress(downloadId, progress, completedBytes)
                        updateSummaryNotification()
                        Log.d(TAG, "[$downloadId] ${index+1}/$totalSegs seg OK (${segBytes}B) total=${completedBytes}B")
                    }
                    success = true
                } catch (e: CancellationException) {
                    throw e // don't swallow cancellation
                } catch (e: Exception) {
                    Log.w(TAG, "[$downloadId] seg $index attempt $attempt FAILED: ${e.message}")
                    segFile.delete() // remove partial file
                    delay(backoffDelay(attempt)) // 5s, 10s, 20s, 40s, 60s (cap)
                }
            }
        }
    }

    /** Exponential backoff: 5s, 10s, 20s, 40s, capped at 60s */
    private fun backoffDelay(attempt: Int): Long =
        (5000L * (1L shl (attempt - 1))).coerceAtMost(60_000L)

    // ── Direct file download ────────────────────────────────────────────

    private suspend fun downloadFile(url: String, outputFile: File) {
        val client = com.vidbox.data.network.HttpClient.downloadClient
        var attempt = 0
        while (true) {
            ensureActive()
            attempt++
            try {
                val request = Request.Builder().url(url).build()
                client.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) throw IOException("HTTP ${response.code}")
                    val body = response.body ?: throw IllegalStateException("Empty")
                    body.byteStream().use { input ->
                        outputFile.outputStream().use { output ->
                            val buf = ByteArray(16384)
                            var read: Int
                            while (input.read(buf).also { read = it } != -1) {
                                ensureActive()
                                output.write(buf, 0, read)
                            }
                        }
                    }
                }
                return // success
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "Direct download attempt $attempt failed: ${e.message}")
                outputFile.delete()
                delay(backoffDelay(attempt))
            }
        }
    }

    // ── Helpers ─────────────────────────────────────────────────────────

    private suspend fun ensureActive() {
        currentCoroutineContext().ensureActive()
    }

    private fun mergeSegments(tempDir: File, outputFile: File, count: Int) {
        outputFile.outputStream().use { out ->
            for (i in 0 until count) {
                val seg = File(tempDir, "seg_%05d.ts".format(i))
                if (seg.exists()) {
                    seg.inputStream().use { it.copyTo(out) }
                    seg.delete()
                }
            }
        }
    }

    private fun convertToMp4(tsFile: File): File {
        return try {
            val mp4 = File(tsFile.parentFile, "output.mp4")
            MediaConverter.convert(tsFile, mp4)
            tsFile.delete()
            mp4
        } catch (_: Exception) {
            tsFile
        }
    }

    private fun saveToDownloads(title: String, ep: String, src: File, ext: String) {
        val dir = File(getExternalFilesDir(null), "downloads")
        dir.mkdirs()
        val safeT = title.replace(Regex("[/\\\\:*?\"<>|\\s]+"), "_").take(50)
        val safeE = ep.replace(Regex("[/\\\\:*?\"<>|\\s]+"), "_").take(50)
        src.copyTo(File(dir, "${safeT}_${safeE}.$ext"), overwrite = true)
    }

    private fun getFinalPath(title: String, ep: String, ext: String): String {
        val dir = File(getExternalFilesDir(null), "downloads")
        val safeT = title.replace(Regex("[/\\\\:*?\"<>|\\s]+"), "_").take(50)
        val safeE = ep.replace(Regex("[/\\\\:*?\"<>|\\s]+"), "_").take(50)
        return File(dir, "${safeT}_${safeE}.$ext").absolutePath
    }

    // ── Notifications ───────────────────────────────────────────────────

    private fun createSummaryNotification(title: String = ""): Notification {
        ensureChannel()
        val count = activeJobs.size
        val text = if (title.isNotBlank()) "正在下载 $title" else "$count 个任务下载中"
        return NotificationCompat.Builder(this, "download_channel")
            .setContentTitle("VidBox 下载")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setOngoing(true)
            .build()
    }

    private fun updateSummaryNotification() {
        if (activeJobs.isEmpty()) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(SUMMARY_NOTIFICATION_ID, createSummaryNotification())
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel("download_channel", "下载", NotificationManager.IMPORTANCE_LOW)
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
                .createNotificationChannel(ch)
        }
    }

    private fun pauseDownload(downloadId: Long) {
        activeJobs[downloadId]?.cancel()
        activeJobs.remove(downloadId)
        pendingQueue.remove(downloadId)
        scope.launch { repository.updateStatus(downloadId, DownloadStatus.PAUSED) }
        processQueue()
    }

    override fun onDestroy() {
        super.onDestroy()
        scope.cancel()
        wakeLock?.let { if (it.isHeld) it.release() }
    }
}
