package com.vidbox.app.ui.downloads

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.app.download.DownloadManager
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.repository.DownloadRepository
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn

class DownloadsViewModel(application: Application) : AndroidViewModel(application) {
    private val db = VidBoxDatabase.getInstance(application)
    private val repository = DownloadRepository(db.downloadDao())
    private val downloadManager = DownloadManager(application)

    val downloads: StateFlow<List<DownloadEntity>> = repository.getAll()
        .stateIn(viewModelScope, SharingStarted.Lazily, emptyList())

    fun pauseDownload(downloadId: Long) = downloadManager.pauseDownload(downloadId)
    fun resumeDownload(downloadId: Long) = downloadManager.resumeDownload(downloadId)
    fun deleteDownload(downloadId: Long) = downloadManager.deleteDownload(downloadId)
}
