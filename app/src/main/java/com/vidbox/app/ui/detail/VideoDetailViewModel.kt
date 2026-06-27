package com.vidbox.app.ui.detail

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.vidbox.app.download.DownloadManager
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.db.entity.FavoriteEntity
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.repository.SourceRepository
import com.vidbox.data.repository.UserDataRepository
import com.vidbox.domain.adapter.SourceAdapterFactory
import com.vidbox.domain.model.Episode
import com.vidbox.domain.model.MovieVideo
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

class VideoDetailViewModel(
    private val sourceRepository: SourceRepository,
    private val userDataRepository: UserDataRepository
) : ViewModel() {

    private val _video = MutableStateFlow<MovieVideo?>(null)
    val video: StateFlow<MovieVideo?> = _video

    private val _source = MutableStateFlow<SourceEntity?>(null)
    val source: StateFlow<SourceEntity?> = _source

    private val _isFavorite = MutableStateFlow(false)
    val isFavorite: StateFlow<Boolean> = _isFavorite

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error

    fun loadVideo(sourceId: Long, videoId: String) {
        viewModelScope.launch {
            _isLoading.value = true
            _error.value = null
            try {
                val source = sourceRepository.getById(sourceId)
                    ?: throw IllegalStateException("Source not found")
                _source.value = source
                val adapter = SourceAdapterFactory.create(source.type)
                _video.value = adapter.getVideoDetail(source, videoId)
                _isFavorite.value = userDataRepository.isFavorite(sourceId, videoId)
            } catch (e: Exception) {
                _error.value = e.message ?: "加载失败"
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun toggleFavorite() {
        val video = _video.value ?: return
        val source = _source.value ?: return
        viewModelScope.launch {
            if (_isFavorite.value) {
                userDataRepository.removeFavorite(source.id, video.id)
                _isFavorite.value = false
            } else {
                userDataRepository.addFavorite(
                    FavoriteEntity(
                        sourceId = source.id,
                        videoId = video.id,
                        title = video.title,
                        coverUrl = video.coverUrl
                    )
                )
                _isFavorite.value = true
            }
        }
    }

    suspend fun resolvePlayUrl(episode: Episode): String {
        val source = _source.value ?: throw IllegalStateException("Source not loaded")
        val adapter = SourceAdapterFactory.create(source.type)
        return adapter.resolvePlayUrl(source, episode)
    }

    fun downloadEpisode(episode: Episode, downloadManager: DownloadManager) {
        val video = _video.value ?: return
        val source = _source.value ?: return
        viewModelScope.launch {
            try {
                Log.i("VideoDetailVM", "Resolving play URL for: ${episode.name}")
                val playUrl = resolvePlayUrl(episode)
                Log.i("VideoDetailVM", "Primary URL: $playUrl")

                // Collect alternative URLs from the same source
                val altUrls = episode.altPlayUrls.toMutableList()

                // Search other sources with a 15s timeout — don't block download forever
                try {
                    kotlinx.coroutines.withTimeout(15_000) {
                        val otherSources = sourceRepository.getEnabledOnce()
                            .filter { it.id != source.id }
                        Log.i("VideoDetailVM", "Checking ${otherSources.size} other sources")

                        for (other in otherSources) {
                            try {
                                val adapter = SourceAdapterFactory.create(other.type)
                                val results = adapter.search(other, video.title, 1)
                                val match = results.items.firstOrNull {
                                    it.title == video.title || it.title.contains(video.title) || video.title.contains(it.title)
                                }
                                if (match != null) {
                                    val detail = adapter.getVideoDetail(other, match.id)
                                    val epIndex = video.episodes.indexOfFirst { it.name == episode.name }.coerceAtLeast(0)
                                    val otherEp = detail.episodes.getOrNull(epIndex)
                                    if (otherEp != null) {
                                        val otherUrl = adapter.resolvePlayUrl(other, otherEp)
                                        if (otherUrl.isNotBlank() && otherUrl != playUrl && !altUrls.contains(otherUrl)) {
                                            altUrls.add(otherUrl)
                                            Log.i("VideoDetailVM", "Found in ${other.name}: ${otherUrl.take(80)}")
                                        }
                                        otherEp.altPlayUrls.forEach { url ->
                                            if (url.isNotBlank() && !altUrls.contains(url)) altUrls.add(url)
                                        }
                                    }
                                }
                            } catch (e: Exception) {
                                Log.w("VideoDetailVM", "${other.name}: ${e.message}")
                            }
                        }
                    }
                } catch (e: kotlinx.coroutines.TimeoutCancellationException) {
                    Log.w("VideoDetailVM", "Source search timed out, using primary URL only")
                }

                val download = DownloadEntity(
                    sourceId = source.id,
                    videoId = video.id,
                    title = video.title,
                    episodeName = episode.name,
                    coverUrl = video.coverUrl,
                    m3u8Url = playUrl,
                    altUrls = altUrls.joinToString(",")
                )
                Log.i("VideoDetailVM", "Enqueuing with ${altUrls.size + 1} URLs")
                downloadManager.enqueueDownload(download)
            } catch (e: Exception) {
                Log.e("VideoDetailVM", "Download failed", e)
            }
        }
    }
}

class VideoDetailViewModelFactory(
    private val sourceRepository: SourceRepository,
    private val userDataRepository: UserDataRepository
) : ViewModelProvider.Factory {
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        @Suppress("UNCHECKED_CAST")
        return VideoDetailViewModel(sourceRepository, userDataRepository) as T
    }
}
