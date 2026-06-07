package com.vidbox.data.repository

import com.vidbox.data.db.dao.FavoriteDao
import com.vidbox.data.db.dao.HistoryDao
import com.vidbox.data.db.entity.FavoriteEntity
import com.vidbox.data.db.entity.HistoryEntity
import kotlinx.coroutines.flow.Flow

class UserDataRepository(
    private val favoriteDao: FavoriteDao,
    private val historyDao: HistoryDao
) {
    fun getFavorites(): Flow<List<FavoriteEntity>> = favoriteDao.getAllFlow()
    suspend fun isFavorite(sourceId: Long, videoId: String): Boolean = favoriteDao.isFavorite(sourceId, videoId)
    suspend fun addFavorite(favorite: FavoriteEntity): Long = favoriteDao.insert(favorite)
    suspend fun removeFavorite(sourceId: Long, videoId: String) = favoriteDao.delete(sourceId, videoId)
    suspend fun removeFavoriteById(id: Long) = favoriteDao.deleteById(id)

    fun getHistory(): Flow<List<HistoryEntity>> = historyDao.getAllFlow()
    suspend fun getHistoryEntry(sourceId: Long, videoId: String): HistoryEntity? = historyDao.getEntry(sourceId, videoId)
    suspend fun addHistory(entry: HistoryEntity): Long = historyDao.insert(entry)
    suspend fun updateHistory(entry: HistoryEntity) = historyDao.update(entry)
    suspend fun deleteHistory(id: Long) = historyDao.delete(id)
    suspend fun clearHistory() = historyDao.clearAll()
}
