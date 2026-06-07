package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.domain.model.DownloadStatus
import kotlinx.coroutines.flow.Flow

@Dao
interface DownloadDao {
    @Query("SELECT * FROM downloads ORDER BY createdAt DESC")
    fun getAllFlow(): Flow<List<DownloadEntity>>
    @Query("SELECT * FROM downloads WHERE id = :id")
    suspend fun getById(id: Long): DownloadEntity?
    @Insert
    suspend fun insert(download: DownloadEntity): Long
    @Update
    suspend fun update(download: DownloadEntity)
    @Query("UPDATE downloads SET status = :status WHERE id = :id")
    suspend fun updateStatus(id: Long, status: DownloadStatus)
    @Query("UPDATE downloads SET progress = :progress, downloadedBytes = :downloadedBytes WHERE id = :id")
    suspend fun updateProgress(id: Long, progress: Float, downloadedBytes: Long)
    @Query("UPDATE downloads SET status = :status, filePath = :filePath WHERE id = :id")
    suspend fun complete(id: Long, status: DownloadStatus, filePath: String)
    @Query("DELETE FROM downloads WHERE id = :id")
    suspend fun delete(id: Long)
}
