package com.vidbox.app.player

import android.content.Context
import android.net.Uri
import androidx.media3.common.AudioAttributes
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import java.io.File

class VidBoxPlayer(private val context: Context) {
    var player: ExoPlayer? = null
        private set

    @Volatile var onError: ((String) -> Unit)? = null
    @Volatile var onPlaybackStateChanged: ((Int) -> Unit)? = null

    fun initialize(): ExoPlayer {
        return ExoPlayer.Builder(context)
            .setHandleAudioBecomingNoisy(true)
            .setSeekBackIncrementMs(10_000)
            .setSeekForwardIncrementMs(10_000)
            .setAudioAttributes(AudioAttributes.DEFAULT, /* handleAudioFocus= */ true)
            .build()
            .also {
                it.addListener(object : Player.Listener {
                    override fun onPlayerError(error: PlaybackException) {
                        onError?.invoke(error.message ?: "播放错误")
                    }
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        onPlaybackStateChanged?.invoke(playbackState)
                    }
                })
                player = it
            }
    }

    fun playHls(url: String, startPosition: Long = 0) {
        val mediaItem = MediaItem.Builder()
            .setUri(url)
            .setMimeType(MimeTypes.APPLICATION_M3U8)
            .setStartPositionMs(startPosition)
            .build()
        player?.apply {
            setMediaItem(mediaItem)
            prepare()
            playWhenReady = true
        }
    }

    fun playLocal(filePath: String, startPosition: Long = 0) {
        val uri = Uri.fromFile(File(filePath))
        val mediaItem = MediaItem.Builder().setUri(uri).setStartPositionMs(startPosition).build()
        player?.apply {
            setMediaItem(mediaItem)
            prepare()
            playWhenReady = true
        }
    }

    fun seekTo(positionMs: Long) { player?.seekTo(positionMs) }
    fun getCurrentPosition(): Long = player?.currentPosition ?: 0
    fun getDuration(): Long = player?.duration ?: 0

    fun release() {
        player?.release()
        player = null
    }
}
