package com.vidbox.data.db

import androidx.room.TypeConverter
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.domain.model.SourceType

class Converters {
    @TypeConverter
    fun fromSourceType(value: SourceType): String = value.name
    @TypeConverter
    fun toSourceType(value: String): SourceType = SourceType.valueOf(value)
    @TypeConverter
    fun fromDownloadStatus(value: DownloadStatus): String = value.name
    @TypeConverter
    fun toDownloadStatus(value: String): DownloadStatus = DownloadStatus.valueOf(value)
}
