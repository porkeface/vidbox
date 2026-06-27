package com.vidbox.data.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverters
import com.vidbox.data.db.dao.*
import com.vidbox.data.db.entity.*

@Database(
    entities = [SourceEntity::class, FavoriteEntity::class, HistoryEntity::class, DownloadEntity::class],
    version = 2,
    exportSchema = true
)
@TypeConverters(Converters::class)
abstract class VidBoxDatabase : RoomDatabase() {
    abstract fun sourceDao(): SourceDao
    abstract fun favoriteDao(): FavoriteDao
    abstract fun historyDao(): HistoryDao
    abstract fun downloadDao(): DownloadDao

    companion object {
        @Volatile private var INSTANCE: VidBoxDatabase? = null
        fun getInstance(context: Context): VidBoxDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(context.applicationContext, VidBoxDatabase::class.java, "vidbox.db")
                    .fallbackToDestructiveMigration()
                    .build().also { INSTANCE = it }
            }
        }
    }
}
