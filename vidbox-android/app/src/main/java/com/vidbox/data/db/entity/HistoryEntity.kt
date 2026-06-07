package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "history")
data class HistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val coverUrl: String?,
    val episodeName: String? = null,
    val playbackPosition: Long = 0,
    val duration: Long = 0,
    val watchedAt: Long = System.currentTimeMillis()
)
