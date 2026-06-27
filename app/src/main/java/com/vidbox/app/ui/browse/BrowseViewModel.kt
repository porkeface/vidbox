package com.vidbox.app.ui.browse

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.repository.SourceRepository
import com.vidbox.domain.adapter.SourceAdapterFactory
import com.vidbox.domain.model.Category
import com.vidbox.domain.model.VideoItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

class BrowseViewModel(private val sourceRepository: SourceRepository) : ViewModel() {

    private val _sources = MutableStateFlow<List<SourceEntity>>(emptyList())
    val sources: StateFlow<List<SourceEntity>> = _sources

    private val _selectedSource = MutableStateFlow<SourceEntity?>(null)
    val selectedSource: StateFlow<SourceEntity?> = _selectedSource

    private val _categories = MutableStateFlow<List<Category>>(emptyList())
    val categories: StateFlow<List<Category>> = _categories

    private val _videos = MutableStateFlow<List<VideoItem>>(emptyList())
    val videos: StateFlow<List<VideoItem>> = _videos

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error

    private var currentPage = 1
    private var hasMore = false

    init {
        Log.i("BrowseVM", "ViewModel init")
        viewModelScope.launch {
            Log.i("BrowseVM", "Ensuring default sources...")
            sourceRepository.ensureDefaultSources()
            Log.i("BrowseVM", "Collecting enabled sources...")
            sourceRepository.getEnabled().collect { sourceList ->
                Log.i("BrowseVM", "Got ${sourceList.size} enabled sources")
                _sources.value = sourceList
                if (_selectedSource.value == null && sourceList.isNotEmpty()) {
                    Log.i("BrowseVM", "Auto-selecting first source: ${sourceList.first().name}")
                    selectSource(sourceList.first())
                }
            }
        }
    }

    fun selectSource(source: SourceEntity) {
        _selectedSource.value = source
        currentPage = 1
        loadCategories(source)
        loadVideos(source, page = 1)
    }

    fun selectCategory(categoryId: String?) {
        val source = _selectedSource.value ?: return
        currentPage = 1
        loadVideos(source, categoryId, page = 1)
    }

    fun loadMore() {
        if (!hasMore || _isLoading.value) return
        val source = _selectedSource.value ?: return
        currentPage++
        loadVideos(source, page = currentPage, append = true)
    }

    fun search(query: String) {
        val source = _selectedSource.value ?: return
        viewModelScope.launch {
            _isLoading.value = true
            _error.value = null
            try {
                val adapter = SourceAdapterFactory.create(source.type)
                val result = adapter.search(source, query, 1)
                _videos.value = result.items
                hasMore = result.hasMore
            } catch (e: Exception) {
                _error.value = e.message ?: "搜索失败"
            } finally {
                _isLoading.value = false
            }
        }
    }

    private fun loadCategories(source: SourceEntity) {
        viewModelScope.launch {
            try {
                val adapter = SourceAdapterFactory.create(source.type)
                _categories.value = adapter.getCategories(source)
            } catch (_: Exception) {
                // Categories are optional; silently ignore failures
            }
        }
    }

    private fun loadVideos(
        source: SourceEntity,
        categoryId: String? = null,
        page: Int = 1,
        append: Boolean = false,
    ) {
        viewModelScope.launch {
            if (!append) _videos.value = emptyList()
            _isLoading.value = true
            _error.value = null
            try {
                Log.i("BrowseVM", "Loading videos from source: ${source.name}, url: ${source.apiUrl}")
                val adapter = SourceAdapterFactory.create(source.type)
                val result = adapter.getVideoList(source, categoryId, page)
                Log.i("BrowseVM", "Got ${result.items.size} videos, first cover: ${result.items.firstOrNull()?.coverUrl}")
                _videos.value = if (append) _videos.value + result.items else result.items
                hasMore = result.hasMore
            } catch (e: Exception) {
                Log.e("BrowseVM", "Failed to load videos", e)
                _error.value = e.message ?: "加载失败"
            } finally {
                _isLoading.value = false
            }
        }
    }
}
