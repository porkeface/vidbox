package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.HistoryEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface HistoryDao {
    @Query("SELECT * FROM history ORDER BY watchedAt DESC")
    fun getAllFlow(): Flow<List<HistoryEntity>>
    @Query("SELECT * FROM history WHERE sourceId = :sourceId AND videoId = :videoId LIMIT 1")
    suspend fun getEntry(sourceId: Long, videoId: String): HistoryEntity?
    @Insert
    suspend fun insert(entry: HistoryEntity): Long
    @Update
    suspend fun update(entry: HistoryEntity)
    @Query("DELETE FROM history WHERE id = :id")
    suspend fun delete(id: Long)
    @Query("DELETE FROM history")
    suspend fun clearAll()
}
