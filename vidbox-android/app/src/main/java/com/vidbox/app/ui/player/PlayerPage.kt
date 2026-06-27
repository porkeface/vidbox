package com.vidbox.app.ui.player

import android.app.Activity
import android.view.WindowManager
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.Player
import androidx.media3.ui.PlayerView
import com.vidbox.app.player.VidBoxPlayer

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlayerPage(
    url: String,
    title: String,
    isLocal: Boolean,
    savedPosition: Long = 0,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val player = remember { VidBoxPlayer(context) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var isBuffering by remember { mutableStateOf(true) }

    // Initialize player during composition so AndroidView can access it
    val exoPlayer = remember { player.initialize() }

    // Set callbacks BEFORE starting playback
    DisposableEffect(Unit) {
        val window = (context as? Activity)?.window
        window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        player.onError = { errorMessage = it }
        player.onPlaybackStateChanged = { state ->
            isBuffering = state == Player.STATE_BUFFERING
        }

        // Start playback after callbacks are set
        if (url.isBlank()) {
            errorMessage = "播放地址为空"
        } else if (isLocal) {
            player.playLocal(url, savedPosition)
        } else {
            player.playUrl(url, savedPosition)
        }

        onDispose {
            window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            player.release()
        }
    }

    Column(modifier = Modifier.fillMaxSize().background(Color.Black)) {
        TopAppBar(
            title = { Text(title, color = Color.White, maxLines = 1) },
            navigationIcon = {
                IconButton(onClick = onBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "返回", tint = Color.White)
                }
            },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent)
        )

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .pointerInput(Unit) {
                    detectTapGestures(
                        onDoubleTap = { offset ->
                            val p = player.player ?: return@detectTapGestures
                            if (offset.x < size.width / 2) {
                                p.seekTo(maxOf(0, p.currentPosition - 10_000))
                            } else {
                                p.seekTo(p.currentPosition + 10_000)
                            }
                        }
                    )
                }
                .pointerInput(Unit) {
                    detectHorizontalDragGestures { _, dragAmount ->
                        val p = player.player ?: return@detectHorizontalDragGestures
                        val seekMs = (dragAmount * 100).toLong()
                        p.seekTo(p.currentPosition + seekMs)
                    }
                },
            contentAlignment = Alignment.Center
        ) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        useController = true
                        setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                    }
                },
                update = { view -> view.player = exoPlayer },
                modifier = Modifier.fillMaxSize()
            )

            if (isBuffering) {
                CircularProgressIndicator(color = Color.White)
            }
        }

        errorMessage?.let { error ->
            Text(text = error, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(16.dp))
        }
    }
}
