package com.vidbox.data.repository

import com.vidbox.data.db.dao.DownloadDao
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.domain.model.DownloadStatus
import kotlinx.coroutines.flow.Flow

class DownloadRepository(private val downloadDao: DownloadDao) {
    fun getAll(): Flow<List<DownloadEntity>> = downloadDao.getAllFlow()
    suspend fun getById(id: Long): DownloadEntity? = downloadDao.getById(id)
    suspend fun insert(download: DownloadEntity): Long = downloadDao.insert(download)
    suspend fun update(download: DownloadEntity) = downloadDao.update(download)
    suspend fun updateStatus(id: Long, status: DownloadStatus) = downloadDao.updateStatus(id, status)
    suspend fun updateProgress(id: Long, progress: Float, downloadedBytes: Long) = downloadDao.updateProgress(id, progress, downloadedBytes)
    suspend fun complete(id: Long, filePath: String) = downloadDao.complete(id, DownloadStatus.COMPLETED, filePath)
    suspend fun delete(id: Long) = downloadDao.delete(id)
}
