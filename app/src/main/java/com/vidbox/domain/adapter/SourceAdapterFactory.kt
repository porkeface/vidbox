package com.vidbox.domain.adapter

import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.domain.model.*

object SourceAdapterFactory {
    private val macCmsAdapter by lazy { MacCmsAdapter() }

    fun create(type: SourceType): SourceAdapter = when (type) {
        SourceType.MAC_CMS -> macCmsAdapter
        SourceType.ALIST -> UnsupportedAdapter("AList")
        SourceType.EMBY -> UnsupportedAdapter("Emby")
    }
}

private class UnsupportedAdapter(private val name: String) : SourceAdapter {
    override val sourceType: SourceType = SourceType.MAC_CMS

    override suspend fun getCategories(source: SourceEntity): List<Category> = emptyList()

    override suspend fun getVideoList(source: SourceEntity, categoryId: String?, page: Int): VideoListResult {
        throw UnsupportedOperationException("$name 源暂不支持，请等待后续版本更新")
    }

    override suspend fun search(source: SourceEntity, query: String, page: Int): VideoListResult {
        throw UnsupportedOperationException("$name 源暂不支持，请等待后续版本更新")
    }

    override suspend fun getVideoDetail(source: SourceEntity, videoId: String): MovieVideo {
        throw UnsupportedOperationException("$name 源暂不支持，请等待后续版本更新")
    }

    override suspend fun resolvePlayUrl(source: SourceEntity, episode: Episode): String {
        throw UnsupportedOperationException("$name 源暂不支持，请等待后续版本更新")
    }
}
