package com.vidbox.domain.adapter

import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.domain.model.*

interface SourceAdapter {
    val sourceType: SourceType
    suspend fun getCategories(source: SourceEntity): List<Category>
    suspend fun getVideoList(source: SourceEntity, categoryId: String?, page: Int): VideoListResult
    suspend fun search(source: SourceEntity, query: String, page: Int): VideoListResult
    suspend fun getVideoDetail(source: SourceEntity, videoId: String): MovieVideo
    suspend fun resolvePlayUrl(source: SourceEntity, episode: Episode): String
}
