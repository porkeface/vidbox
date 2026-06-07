package com.vidbox.app.download

import android.content.Context
import androidx.work.*
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import java.io.File
import java.util.concurrent.TimeUnit

class DownloadManager(private val context: Context) {
    private val workManager = WorkManager.getInstance(context)
    private val db = VidBoxDatabase.getInstance(context)
    private val repository = DownloadRepository(db.downloadDao())

    fun enqueueDownload(download: DownloadEntity): Long {
        val downloadId = kotlinx.coroutines.runBlocking { repository.insert(download) }

        val workRequest = OneTimeWorkRequestBuilder<DownloadWorker>()
            .setInputData(DownloadWorker.createInputData(downloadId))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .addTag("download_$downloadId")
            .build()

        workManager.enqueue(workRequest)
        return downloadId
    }

    fun pauseDownload(downloadId: Long) {
        workManager.cancelAllWorkByTag("download_$downloadId")
        kotlinx.coroutines.runBlocking { repository.updateStatus(downloadId, DownloadStatus.PAUSED) }
    }

    fun resumeDownload(downloadId: Long) {
        val download = kotlinx.coroutines.runBlocking { repository.getById(downloadId) } ?: return
        val workRequest = OneTimeWorkRequestBuilder<DownloadWorker>()
            .setInputData(DownloadWorker.createInputData(downloadId))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .addTag("download_$downloadId")
            .build()
        workManager.enqueue(workRequest)
    }

    fun deleteDownload(downloadId: Long) {
        workManager.cancelAllWorkByTag("download_$downloadId")
        kotlinx.coroutines.runBlocking {
            val download = repository.getById(downloadId)
            download?.filePath?.let { File(it).delete() }
            repository.delete(downloadId)
        }
    }
}
