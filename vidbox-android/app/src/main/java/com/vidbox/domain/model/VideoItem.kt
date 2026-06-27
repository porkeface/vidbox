package com.vidbox.domain.model

sealed class VideoItem {
    abstract val id: String
    abstract val title: String
    abstract val coverUrl: String?
}

data class MovieVideo(
    override val id: String,
    override val title: String,
    override val coverUrl: String?,
    val description: String? = null,
    val episodes: List<Episode> = emptyList()
) : VideoItem()

data class Episode(
    val id: String,
    val name: String,
    val playUrl: String,
    val altPlayUrls: List<String> = emptyList(),
    val sortOrder: Int = 0
)

data class VideoListResult(
    val items: List<VideoItem>,
    val hasMore: Boolean,
    val nextPage: Int? = null
)
