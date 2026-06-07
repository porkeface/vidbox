package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.FavoriteEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface FavoriteDao {
    @Query("SELECT * FROM favorites ORDER BY addedAt DESC")
    fun getAllFlow(): Flow<List<FavoriteEntity>>
    @Query("SELECT EXISTS(SELECT 1 FROM favorites WHERE sourceId = :sourceId AND videoId = :videoId)")
    suspend fun isFavorite(sourceId: Long, videoId: String): Boolean
    @Insert
    suspend fun insert(favorite: FavoriteEntity): Long
    @Query("DELETE FROM favorites WHERE sourceId = :sourceId AND videoId = :videoId")
    suspend fun delete(sourceId: Long, videoId: String)
    @Query("DELETE FROM favorites WHERE id = :id")
    suspend fun deleteById(id: Long)
}
