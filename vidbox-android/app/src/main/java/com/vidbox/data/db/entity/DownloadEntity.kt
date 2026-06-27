package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.vidbox.domain.model.DownloadStatus

@Entity(tableName = "downloads")
data class DownloadEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val episodeName: String,
    val coverUrl: String?,
    val m3u8Url: String,
    val altUrls: String = "",
    val filePath: String? = null,
    val status: DownloadStatus = DownloadStatus.PENDING,
    val progress: Float = 0f,
    val totalBytes: Long = 0,
    val downloadedBytes: Long = 0,
    val createdAt: Long = System.currentTimeMillis()
)
