package com.vidbox.app.download

import android.content.Context
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import java.io.File

class DownloadManager(private val context: Context) {
    private val db = VidBoxDatabase.getInstance(context)
    private val repository = DownloadRepository(db.downloadDao())

    suspend fun enqueueDownload(download: DownloadEntity): Long {
        val downloadId = repository.insert(download)
        DownloadService.start(context, downloadId)
        return downloadId
    }

    fun pauseDownload(downloadId: Long) {
        context.startService(android.content.Intent(context, DownloadService::class.java).apply {
            action = DownloadService.ACTION_PAUSE
            putExtra(DownloadService.EXTRA_DOWNLOAD_ID, downloadId)
        })
        File(context.cacheDir, "download_$downloadId").deleteRecursively()
    }

    suspend fun updateStatusPaused(downloadId: Long) {
        repository.updateStatus(downloadId, DownloadStatus.PAUSED)
    }

    suspend fun resumeDownload(downloadId: Long) {
        repository.updateStatus(downloadId, DownloadStatus.PENDING)
        DownloadService.start(context, downloadId)
    }

    suspend fun deleteDownload(downloadId: Long) {
        val download = repository.getById(downloadId)
        download?.filePath?.let { File(it).delete() }
        repository.delete(downloadId)
    }
}