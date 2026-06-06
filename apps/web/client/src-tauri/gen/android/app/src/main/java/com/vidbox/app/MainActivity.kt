package com.vidbox.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.Settings
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import java.io.File

class MainActivity : TauriActivity() {
  private lateinit var storagePermissionLauncher: ActivityResultLauncher<Intent>

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Register launcher for MANAGE_EXTERNAL_STORAGE (Android 11+)
    storagePermissionLauncher = registerForActivityResult(
      ActivityResultContracts.StartActivityForResult()
    ) { _ ->
      // Permission result handled - app can check again when needed
    }

    // Extract ffmpeg from assets to cache directory
    extractFfmpeg()
  }

  fun extractFfmpeg() {
    try {
      val cacheDir = cacheDir
      val ffmpegFile = File(cacheDir, "ffmpeg")
      if (ffmpegFile.exists()) {
        return
      }
      // Copy from assets to cache
      assets.open("ffmpeg").use { input ->
        ffmpegFile.outputStream().use { output ->
          input.copyTo(output)
        }
      }
      // Make executable
      ffmpegFile.setExecutable(true, false)
    } catch (e: Exception) {
      e.printStackTrace()
    }
  }

  fun requestStoragePermission(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      // Android 11+ : need MANAGE_EXTERNAL_STORAGE
      if (Environment.isExternalStorageManager()) {
        true
      } else {
        val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION)
        intent.data = Uri.parse("package:$packageName")
        storagePermissionLauncher.launch(intent)
        false
      }
    } else {
      // Android 10 and below: need WRITE_EXTERNAL_STORAGE
      if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE)
        == PackageManager.PERMISSION_GRANTED) {
        true
      } else {
        requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1001)
        false
      }
    }
  }
}
