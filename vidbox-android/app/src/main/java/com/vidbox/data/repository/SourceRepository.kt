package com.vidbox.data.repository

import com.vidbox.data.db.dao.SourceDao
import com.vidbox.data.db.entity.SourceEntity
import kotlinx.coroutines.flow.Flow

class SourceRepository(private val sourceDao: SourceDao) {
    fun getAll(): Flow<List<SourceEntity>> = sourceDao.getAllFlow()
    fun getEnabled(): Flow<List<SourceEntity>> = sourceDao.getEnabledFlow()
    suspend fun getById(id: Long): SourceEntity? = sourceDao.getById(id)
    suspend fun insert(source: SourceEntity): Long = sourceDao.insert(source)
    suspend fun update(source: SourceEntity) = sourceDao.update(source)
    suspend fun delete(id: Long) = sourceDao.delete(id)
}
