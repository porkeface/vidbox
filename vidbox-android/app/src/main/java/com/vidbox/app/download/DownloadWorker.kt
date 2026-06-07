package com.vidbox.app.download

import android.content.Context
import androidx.work.*
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.data.network.HttpClient
import kotlinx.coroutines.*
import okhttp3.Request
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class DownloadWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    private val db = VidBoxDatabase.getInstance(context)
    private val repository = DownloadRepository(db.downloadDao())

    override suspend fun doWork(): Result {
        val downloadId = inputData.getLong("download_id", -1)
        if (downloadId < 0) return Result.failure()

        val download = repository.getById(downloadId) ?: return Result.failure()

        try {
            repository.updateStatus(downloadId, DownloadStatus.DOWNLOADING)

            val segments = M3u8Parser.parse(download.m3u8Url)
            if (segments.isEmpty()) throw IllegalStateException("No segments found in m3u8")

            val tempDir = File(applicationContext.cacheDir, "download_$downloadId")
            tempDir.mkdirs()

            downloadSegments(segments, tempDir) { downloaded, total ->
                val progress = downloaded.toFloat() / total
                repository.updateProgress(downloadId, progress, 0)
                setProgress(workDataOf("progress" to progress))
            }

            val tsFile = File(tempDir, "merged.ts")
            mergeSegments(tempDir, tsFile, segments.size)

            repository.updateStatus(downloadId, DownloadStatus.CONVERTING)
            val outputFile = convertToMp4(tsFile, downloadId)

            val downloadsDir = File(applicationContext.getExternalFilesDir(null), "downloads")
            downloadsDir.mkdirs()
            val extension = if (outputFile.name.endsWith(".mp4")) "mp4" else "ts"
            val finalFile = File(downloadsDir, "${download.title}_${download.episodeName}.$extension")
            outputFile.copyTo(finalFile, overwrite = true)

            tempDir.deleteRecursively()

            repository.complete(downloadId, finalFile.absolutePath)
            return Result.success()

        } catch (e: Exception) {
            if (runAttemptCount < 3) {
                repository.updateStatus(downloadId, DownloadStatus.PAUSED)
                return Result.retry()
            }
            repository.updateStatus(downloadId, DownloadStatus.FAILED)
            return Result.failure()
        }
    }

    private suspend fun downloadSegments(
        segments: List<Segment>,
        tempDir: File,
        onProgress: (downloaded: Int, total: Int) -> Unit
    ) {
        val client = HttpClient.downloadClient
        val semaphore = java.util.concurrent.Semaphore(5)
        val downloaded = AtomicInteger(0)

        coroutineScope {
            segments.forEachIndexed { index, segment ->
                launch(Dispatchers.IO) {
                    semaphore.acquire()
                    try {
                        val request = Request.Builder().url(segment.url).build()
                        val response = client.newCall(request).execute()
                        val body = response.body?.bytes() ?: throw IllegalStateException("Empty segment")
                        File(tempDir, "seg_%05d.ts".format(index)).writeBytes(body)
                        val count = downloaded.incrementAndGet()
                        withContext(Dispatchers.Main) { onProgress(count, segments.size) }
                    } finally {
                        semaphore.release()
                    }
                }
            }
        }
    }

    private fun mergeSegments(tempDir: File, outputFile: File, segmentCount: Int) {
        outputFile.outputStream().use { output ->
            for (i in 0 until segmentCount) {
                val segFile = File(tempDir, "seg_%05d.ts".format(i))
                if (segFile.exists()) {
                    segFile.inputStream().use { it.copyTo(output) }
                    segFile.delete()
                }
            }
        }
    }

    private fun convertToMp4(tsFile: File, downloadId: Long): File {
        // 1. Try MediaExtractor + MediaMuxer
        try {
            val mp4File = File(tsFile.parentFile, "output.mp4")
            MediaConverter.convert(tsFile, mp4File)
            tsFile.delete()
            return mp4File
        } catch (_: Exception) {}

        // 2. Try ffmpeg-kit JNI
        try {
            val mp4File = File(tsFile.parentFile, "output.mp4")
            val cmd = "-y -i ${tsFile.absolutePath} -c copy -movflags +faststart ${mp4File.absolutePath}"
            val session = com.arthenica.ffmpegkit.FFmpegKit.execute(cmd)
            if (session.returnCode.isValueSuccess && mp4File.exists()) {
                tsFile.delete()
                return mp4File
            }
        } catch (_: Exception) {}

        // 3. Both failed, keep TS
        return tsFile
    }

    companion object {
        fun createInputData(downloadId: Long): Data = workDataOf("download_id" to downloadId)
    }
}
