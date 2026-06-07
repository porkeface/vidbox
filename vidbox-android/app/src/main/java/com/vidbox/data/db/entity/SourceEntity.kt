package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.vidbox.domain.model.SourceType

@Entity(tableName = "sources")
data class SourceEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val type: SourceType,
    val apiUrl: String,
    val apiKey: String? = null,
    val isEnabled: Boolean = true,
    val createdAt: Long = System.currentTimeMillis()
)
