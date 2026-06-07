package com.vidbox.app.ui.detail

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import coil.compose.AsyncImage
import com.vidbox.app.ui.components.ErrorView
import com.vidbox.app.ui.components.LoadingSpinner
import com.vidbox.app.ui.navigation.Screen
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.repository.SourceRepository
import com.vidbox.data.repository.UserDataRepository
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VideoDetailPage(
    sourceId: Long,
    videoId: String,
    navController: NavController
) {
    val context = LocalContext.current
    val db = remember { VidBoxDatabase.getInstance(context) }
    val sourceRepository = remember { SourceRepository(db.sourceDao()) }
    val userDataRepository = remember { UserDataRepository(db.favoriteDao(), db.historyDao()) }
    val downloadManager = remember { com.vidbox.app.download.DownloadManager(context) }
    val viewModel: VideoDetailViewModel = viewModel(
        factory = VideoDetailViewModelFactory(sourceRepository, userDataRepository)
    )

    val video by viewModel.video.collectAsState()
    val isFavorite by viewModel.isFavorite.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val error by viewModel.error.collectAsState()
    val scope = rememberCoroutineScope()

    LaunchedEffect(sourceId, videoId) {
        viewModel.loadVideo(sourceId, videoId)
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(video?.title ?: "视频详情") },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "返回")
                    }
                },
                actions = {
                    IconButton(onClick = { viewModel.toggleFavorite() }) {
                        Icon(
                            if (isFavorite) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                            contentDescription = if (isFavorite) "取消收藏" else "收藏"
                        )
                    }
                }
            )
        }
    ) { padding ->
        when {
            isLoading -> LoadingSpinner(modifier = Modifier.padding(padding))
            error != null -> ErrorView(message = error!!, modifier = Modifier.padding(padding))
            video != null -> {
                LazyColumn(modifier = Modifier.padding(padding)) {
                    item {
                        AsyncImage(
                            model = video!!.coverUrl,
                            contentDescription = video!!.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(16f / 9f)
                        )
                    }
                    item {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text(
                                text = video!!.title,
                                style = MaterialTheme.typography.headlineSmall
                            )
                            if (!video!!.description.isNullOrBlank()) {
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = video!!.description!!,
                                    style = MaterialTheme.typography.bodyMedium
                                )
                            }
                        }
                    }
                    item {
                        Text(
                            text = "选集",
                            style = MaterialTheme.typography.titleMedium,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                        )
                    }
                    items(video!!.episodes, key = { it.id }) { episode ->
                        ListItem(
                            headlineContent = { Text(episode.name) },
                            leadingContent = {
                                IconButton(onClick = {
                                    scope.launch {
                                        val playUrl = viewModel.resolvePlayUrl(episode)
                                        navController.navigate(
                                            Screen.Player.createRoute(
                                                url = playUrl,
                                                title = "${video!!.title} - ${episode.name}",
                                                isLocal = false
                                            )
                                        )
                                    }
                                }) {
                                    Icon(Icons.Default.PlayArrow, contentDescription = "播放")
                                }
                            },
                            trailingContent = {
                                IconButton(onClick = { viewModel.downloadEpisode(episode, downloadManager) }) {
                                    Icon(Icons.Default.Download, contentDescription = "下载")
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}
