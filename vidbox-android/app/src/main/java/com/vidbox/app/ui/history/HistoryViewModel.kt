package com.vidbox.app.ui.history

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.HistoryEntity
import com.vidbox.data.repository.UserDataRepository
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class HistoryViewModel(application: Application) : AndroidViewModel(application) {
    private val db = VidBoxDatabase.getInstance(application)
    private val repository = UserDataRepository(db.favoriteDao(), db.historyDao())

    val history: StateFlow<List<HistoryEntity>> = repository.getHistory()
        .stateIn(viewModelScope, SharingStarted.Lazily, emptyList())

    fun deleteHistory(id: Long) { viewModelScope.launch { repository.deleteHistory(id) } }
    fun clearHistory() { viewModelScope.launch { repository.clearHistory() } }
}
