package com.vidbox.domain.adapter

import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.network.HttpClient
import com.vidbox.data.network.MacCmsVideo
import com.vidbox.data.network.MacCmsVideoDetail
import com.vidbox.domain.model.*

class MacCmsAdapter : SourceAdapter {
    override val sourceType = SourceType.MAC_CMS
    private val api = HttpClient.macCmsApi

    companion object {
        private val SOURCE_SEPARATOR = "\\$\\$\\$".toRegex()
        private val EPISODE_SEPARATOR = "\\$".toRegex()
    }

    private fun apiUrl(source: SourceEntity, path: String): String =
        source.apiUrl.trimEnd('/') + "/$path"

    override suspend fun getCategories(source: SourceEntity): List<Category> {
        val response = api.getTypes(apiUrl(source, "types"))
        return response.list.map { Category(it.typeId, it.typeName) }
    }

    override suspend fun getVideoList(source: SourceEntity, categoryId: String?, page: Int): VideoListResult {
        val response = api.getVideos(apiUrl(source, "video"), categoryId, page)
        return VideoListResult(
            items = response.list.map { it.toMovieVideo() },
            hasMore = response.page < response.pagecount,
            nextPage = if (response.page < response.pagecount) response.page + 1 else null
        )
    }

    override suspend fun search(source: SourceEntity, query: String, page: Int): VideoListResult {
        val response = api.search(apiUrl(source, "video"), query, page)
        return VideoListResult(
            items = response.list.map { it.toMovieVideo() },
            hasMore = response.page < response.pagecount,
            nextPage = if (response.page < response.pagecount) response.page + 1 else null
        )
    }

    override suspend fun getVideoDetail(source: SourceEntity, videoId: String): MovieVideo {
        val response = api.getVideoDetail(apiUrl(source, "video"), videoId)
        val detail = response.list.firstOrNull()
            ?: throw IllegalStateException("Video not found: $videoId")
        return detail.toMovieVideo()
    }

    override suspend fun resolvePlayUrl(source: SourceEntity, episode: Episode): String {
        return episode.playUrl
    }

    private fun MacCmsVideo.toMovieVideo() = MovieVideo(
        id = vodId,
        title = vodName,
        coverUrl = vodPic,
        description = vodRemarks
    )

    private fun MacCmsVideoDetail.toMovieVideo(): MovieVideo {
        val episodes = parsePlayUrl(vodPlayUrl)
        return MovieVideo(
            id = vodId,
            title = vodName,
            coverUrl = vodPic,
            description = vodContent,
            episodes = episodes
        )
    }

    private fun parsePlayUrl(playUrl: String?): List<Episode> {
        if (playUrl.isNullOrBlank()) return emptyList()
        // MacCMS format: "Episode1$url1#Episode2$url2$$$Episode1$url1#Episode2$url2"
        val source = playUrl.split(SOURCE_SEPARATOR).firstOrNull() ?: return emptyList()
        return source.split("#").mapIndexed { index, segment ->
            val parts = segment.split(EPISODE_SEPARATOR, limit = 2)
            Episode(
                id = index.toString(),
                name = parts.getOrElse(0) { "Episode ${index + 1}" },
                playUrl = parts.getOrElse(1) { "" },
                sortOrder = index
            )
        }
    }
}
