package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "favorites")
data class FavoriteEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val coverUrl: String?,
    val addedAt: Long = System.currentTimeMillis()
)
