package com.vidbox.domain.adapter

import android.util.Log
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

    /** Use source.apiUrl directly — MacCMS expects ?ac=list / ?ac=detail as query params */
    private fun baseUrl(source: SourceEntity): String = source.apiUrl.trimEnd('/')

    override suspend fun getCategories(source: SourceEntity): List<Category> {
        val response = api.getTypes(baseUrl(source))
        return response.list.map { Category(it.typeId, it.typeName) }
    }

    override suspend fun getVideoList(source: SourceEntity, categoryId: String?, page: Int): VideoListResult {
        val url = baseUrl(source)
        Log.i("MacCmsAdapter", "getVideoList: url=$url, categoryId=$categoryId, page=$page")
        val response = api.getVideos(url, typeId = categoryId, page = page)
        Log.i("MacCmsAdapter", "getVideoList response: code=${response.code}, count=${response.list.size}")

        // ac=list doesn't return vod_pic; batch-fetch details for cover URLs
        val ids = response.list.joinToString(",") { it.vodId }
        val coverMap = if (ids.isNotEmpty()) {
            try {
                val detailResp = api.getVideoDetail(url, videoId = ids)
                detailResp.list.associate { it.vodId to it.vodPic }
            } catch (e: Exception) {
                Log.w("MacCmsAdapter", "Failed to batch-fetch covers", e)
                emptyMap()
            }
        } else emptyMap()

        val items = response.list.map { vod ->
            MovieVideo(
                id = vod.vodId,
                title = vod.vodName,
                coverUrl = coverMap[vod.vodId] ?: vod.vodPic,
                description = vod.vodRemarks
            )
        }

        return VideoListResult(
            items = items,
            hasMore = response.page < response.pagecount,
            nextPage = if (response.page < response.pagecount) response.page + 1 else null
        )
    }

    override suspend fun search(source: SourceEntity, query: String, page: Int): VideoListResult {
        val url = baseUrl(source)
        val response = api.search(url, query = query, page = page)

        // Batch-fetch covers for search results too
        val ids = response.list.joinToString(",") { it.vodId }
        val coverMap = if (ids.isNotEmpty()) {
            try {
                val detailResp = api.getVideoDetail(url, videoId = ids)
                detailResp.list.associate { it.vodId to it.vodPic }
            } catch (e: Exception) {
                emptyMap()
            }
        } else emptyMap()

        val items = response.list.map { vod ->
            MovieVideo(
                id = vod.vodId,
                title = vod.vodName,
                coverUrl = coverMap[vod.vodId] ?: vod.vodPic,
                description = vod.vodRemarks
            )
        }

        return VideoListResult(
            items = items,
            hasMore = response.page < response.pagecount,
            nextPage = if (response.page < response.pagecount) response.page + 1 else null
        )
    }

    override suspend fun getVideoDetail(source: SourceEntity, videoId: String): MovieVideo {
        val response = api.getVideoDetail(baseUrl(source), videoId = videoId)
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
        val sources = playUrl.split(SOURCE_SEPARATOR)

        // Prefer source with m3u8 URLs as primary, fallback to first
        val primarySource = sources.firstOrNull { it.contains(".m3u8") }
            ?: sources.firstOrNull()
            ?: return emptyList()

        val episodes = primarySource.split("#").mapIndexed { index, segment ->
            val parts = segment.split(EPISODE_SEPARATOR, limit = 2)
            val name = parts.getOrElse(0) { "Episode ${index + 1}" }
            val url = parts.getOrElse(1) { "" }

            // Collect same-index URLs from ALL other sources (m3u8, share, etc.)
            val alts = sources
                .filter { it != primarySource }
                .mapNotNull { src ->
                    val ep = src.split("#").getOrNull(index)
                    val epUrl = ep?.split(EPISODE_SEPARATOR, limit = 2)?.getOrNull(1)
                    if (!epUrl.isNullOrBlank() && epUrl != url) epUrl else null
                }

            Episode(
                id = index.toString(),
                name = name,
                playUrl = url,
                altPlayUrls = alts,
                sortOrder = index
            )
        }
        return episodes
    }
}
