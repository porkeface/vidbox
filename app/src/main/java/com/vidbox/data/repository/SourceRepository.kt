package com.vidbox.data.repository

import com.vidbox.data.db.dao.SourceDao
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.domain.model.SourceType
import kotlinx.coroutines.flow.Flow

class SourceRepository(private val sourceDao: SourceDao) {
    fun getAll(): Flow<List<SourceEntity>> = sourceDao.getAllFlow()
    fun getEnabled(): Flow<List<SourceEntity>> = sourceDao.getEnabledFlow()
    suspend fun getEnabledOnce(): List<SourceEntity> = sourceDao.getEnabledOnce()
    suspend fun getById(id: Long): SourceEntity? = sourceDao.getById(id)
    suspend fun insert(source: SourceEntity): Long = sourceDao.insert(source)
    suspend fun update(source: SourceEntity) = sourceDao.update(source)
    suspend fun delete(id: Long) = sourceDao.delete(id)

    suspend fun ensureDefaultSources() {
        if (sourceDao.count() > 0) return
        val defaults = listOf(
            SourceEntity(name = "量子采集", type = SourceType.MAC_CMS, apiUrl = "https://cj.lziapi.com/api.php/provide/vod/"),
            SourceEntity(name = "非凡采集", type = SourceType.MAC_CMS, apiUrl = "https://api.ffzyapi.com/api.php/provide/vod/"),
            SourceEntity(name = "暴风采集", type = SourceType.MAC_CMS, apiUrl = "https://bfzyapi.com/api.php/provide/vod/"),
            SourceEntity(name = "红牛采集", type = SourceType.MAC_CMS, apiUrl = "https://www.hnzyapi.com/api.php/provide/vod/"),
            SourceEntity(name = "快车采集", type = SourceType.MAC_CMS, apiUrl = "https://caiji.kczyapi.com/api.php/provide/vod/"),
            SourceEntity(name = "金鹰采集", type = SourceType.MAC_CMS, apiUrl = "https://jyzyapi.com/api.php/provide/vod/"),
            SourceEntity(name = "卧龙采集", type = SourceType.MAC_CMS, apiUrl = "https://collect.wolongzyw.com/api.php/provide/vod/"),
        )
        sourceDao.insertAll(defaults)
    }
}
