package com.vidbox.app.ui.favorites

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.FavoriteEntity
import com.vidbox.data.repository.UserDataRepository
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class FavoritesViewModel(application: Application) : AndroidViewModel(application) {
    private val db = VidBoxDatabase.getInstance(application)
    private val repository = UserDataRepository(db.favoriteDao(), db.historyDao())

    val favorites: StateFlow<List<FavoriteEntity>> = repository.getFavorites()
        .stateIn(viewModelScope, SharingStarted.Lazily, emptyList())

    fun removeFavorite(id: Long) {
        viewModelScope.launch { repository.removeFavoriteById(id) }
    }
}
