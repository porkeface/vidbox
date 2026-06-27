package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.SourceEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface SourceDao {
    @Query("SELECT * FROM sources ORDER BY createdAt DESC")
    fun getAllFlow(): Flow<List<SourceEntity>>
    @Query("SELECT * FROM sources WHERE isEnabled = 1")
    fun getEnabledFlow(): Flow<List<SourceEntity>>
    @Query("SELECT * FROM sources WHERE isEnabled = 1")
    suspend fun getEnabledOnce(): List<SourceEntity>
    @Query("SELECT * FROM sources WHERE id = :id")
    suspend fun getById(id: Long): SourceEntity?
    @Insert
    suspend fun insert(source: SourceEntity): Long
    @Insert
    suspend fun insertAll(sources: List<SourceEntity>)
    @Update
    suspend fun update(source: SourceEntity)
    @Query("DELETE FROM sources WHERE id = :id")
    suspend fun delete(id: Long)
    @Query("SELECT COUNT(*) FROM sources")
    suspend fun count(): Int
}
