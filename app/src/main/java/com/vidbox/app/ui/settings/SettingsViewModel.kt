package com.vidbox.app.ui.settings

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.repository.SourceRepository
import com.vidbox.domain.model.SourceType
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class SettingsViewModel(application: Application) : AndroidViewModel(application) {
    private val db = VidBoxDatabase.getInstance(application)
    private val repository = SourceRepository(db.sourceDao())

    val sources: StateFlow<List<SourceEntity>> = repository.getAll()
        .stateIn(viewModelScope, SharingStarted.Lazily, emptyList())

    fun addSource(name: String, type: SourceType, apiUrl: String, apiKey: String?) {
        viewModelScope.launch {
            repository.insert(SourceEntity(name = name, type = type, apiUrl = apiUrl, apiKey = apiKey))
        }
    }

    fun updateSource(source: SourceEntity) {
        viewModelScope.launch { repository.update(source) }
    }

    fun deleteSource(id: Long) {
        viewModelScope.launch { repository.delete(id) }
    }

    suspend fun getSource(id: Long): SourceEntity? = repository.getById(id)
}
