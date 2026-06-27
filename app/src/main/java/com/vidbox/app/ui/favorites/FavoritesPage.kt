package com.vidbox.app.ui.favorites

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import coil.compose.AsyncImage
import com.vidbox.app.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FavoritesPage(navController: NavController) {
    val viewModel: FavoritesViewModel = viewModel()
    val favorites by viewModel.favorites.collectAsState()

    Scaffold(topBar = { TopAppBar(title = { Text("收藏") }) }) { padding ->
        if (favorites.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Text("暂无收藏", style = MaterialTheme.typography.bodyLarge)
            }
        } else {
            LazyColumn(modifier = Modifier.padding(padding), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(favorites, key = { it.id }) { fav ->
                    Card(modifier = Modifier.fillMaxWidth().clickable { navController.navigate(Screen.VideoDetail.createRoute(fav.sourceId, fav.videoId)) }) {
                        Row(modifier = Modifier.padding(12.dp)) {
                            AsyncImage(model = fav.coverUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(80.dp))
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) { Text(fav.title, style = MaterialTheme.typography.titleSmall) }
                            IconButton(onClick = { viewModel.removeFavorite(fav.id) }) { Icon(Icons.Default.Delete, contentDescription = "删除") }
                        }
                    }
                }
            }
        }
    }
}
