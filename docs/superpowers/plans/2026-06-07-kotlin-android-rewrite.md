---
change: kotlin-android-rewrite
design-doc: docs/superpowers/specs/2026-06-07-kotlin-android-rewrite-design.md
base-ref: 4a5bb596c319f5929f6de21ecba77efdb8d4c482
---

# Kotlin Android Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite VidBox from Tauri/Rust to a native Kotlin Android app with Jetpack Compose, ExoPlayer, Room, and Retrofit.

**Architecture:** Single-module MVVM with Interface + Sealed Class adapter pattern for multi-source video support. WorkManager for background downloads with MediaExtractor + ffmpeg-kit TS→MP4 conversion.

**Tech Stack:** Kotlin, Jetpack Compose, Material 3, ExoPlayer (Media3), Room, Retrofit + OkHttp, WorkManager, Coil, ffmpeg-kit

---

## Task 1: Project Initialization

**Files:**
- Create: `vidbox-android/build.gradle.kts` (root)
- Create: `vidbox-android/settings.gradle.kts`
- Create: `vidbox-android/gradle.properties`
- Create: `vidbox-android/app/build.gradle.kts`
- Create: `vidbox-android/app/src/main/AndroidManifest.xml`
- Create: `vidbox-android/app/src/main/java/com/vidbox/MainActivity.kt`
- Create: `vidbox-android/app/src/main/java/com/vidbox/VidBoxApp.kt`
- Create: `vidbox-android/app/src/main/java/com/vidbox/ui/theme/Theme.kt`
- Create: `vidbox-android/app/src/main/java/com/vidbox/ui/theme/Color.kt`
- Create: `vidbox-android/app/src/main/res/values/strings.xml`

- [ ] **Step 1: Create root build.gradle.kts**

```kotlin
// vidbox-android/build.gradle.kts
plugins {
    id("com.android.application") version "8.2.0" apply false
    id("org.jetbrains.kotlin.android") version "1.9.20" apply false
    id("com.google.devtools.ksp") version "1.9.20-1.0.14" apply false
}
```

- [ ] **Step 2: Create settings.gradle.kts**

```kotlin
// vidbox-android/settings.gradle.kts
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolution {
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "VidBox"
include(":app")
```

- [ ] **Step 3: Create gradle.properties**

```properties
# vidbox-android/gradle.properties
org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
```

- [ ] **Step 4: Create app/build.gradle.kts**

```kotlin
// vidbox-android/app/build.gradle.kts
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.vidbox"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.vidbox.app"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.5"
    }
}

dependencies {
    // Compose BOM
    val composeBom = platform("androidx.compose:compose-bom:2024.01.00")
    implementation(composeBom)
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material:material-icons-extended")
    debugImplementation("androidx.compose.ui:ui-tooling")

    // Navigation
    implementation("androidx.navigation:navigation-compose:2.7.6")

    // Lifecycle + ViewModel
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.7.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.7.0")

    // Coil (image loading)
    implementation("io.coil-kt:coil-compose:2.5.0")

    // ExoPlayer (Media3)
    implementation("androidx.media3:media3-exoplayer:1.2.1")
    implementation("androidx.media3:media3-exoplayer-hls:1.2.1")
    implementation("androidx.media3:media3-ui:1.2.1")

    // Room
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")

    // Retrofit + OkHttp
    implementation("com.squareup.retrofit2:retrofit:2.9.0")
    implementation("com.squareup.retrofit2:converter-gson:2.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")

    // WorkManager
    implementation("androidx.work:work-runtime-ktx:2.9.0")

    // ffmpeg-kit (JNI, for TS→MP4 fallback)
    implementation("com.arthenica:ffmpeg-kit-min:6.0-2")

    // Core
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.activity:activity-compose:1.8.2")
}
```

- [ ] **Step 5: Create AndroidManifest.xml**

```xml
<!-- vidbox-android/app/src/main/AndroidManifest.xml -->
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />
    <uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:name=".VidBoxApp"
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.VidBox"
        android:requestLegacyExternalStorage="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:theme="@style/Theme.VidBox">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
```

- [ ] **Step 6: Create VidBoxApp.kt**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/VidBoxApp.kt
package com.vidbox

import android.app.Application

class VidBoxApp : Application() {
    override fun onCreate() {
        super.onCreate()
    }
}
```

- [ ] **Step 7: Create MainActivity.kt**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/MainActivity.kt
package com.vidbox

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.vidbox.ui.theme.VidBoxTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            VidBoxTheme {
                // Navigation will be added in Task 8
            }
        }
    }
}
```

- [ ] **Step 8: Create Material 3 theme**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/theme/Color.kt
package com.vidbox.ui.theme

import androidx.compose.ui.graphics.Color

val Purple80 = Color(0xFFD0BCFF)
val PurpleGrey80 = Color(0xFFCCC2DC)
val Pink80 = Color(0xFFEFB8C8)

val Purple40 = Color(0xFF6650a4)
val PurpleGrey40 = Color(0xFF625b71)
val Pink40 = Color(0xFF7D5260)

// Dark theme colors
val DarkBackground = Color(0xFF121212)
val DarkSurface = Color(0xFF1E1E1E)
val DarkSurfaceVariant = Color(0xFF2C2C2C)
val DarkPrimary = Color(0xFFBB86FC)
val DarkSecondary = Color(0xFF03DAC6)
val DarkOnError = Color(0xFFCF6679)
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/theme/Theme.kt
package com.vidbox.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext

private val DarkColorScheme = darkColorScheme(
    primary = DarkPrimary,
    secondary = DarkSecondary,
    background = DarkBackground,
    surface = DarkSurface,
    surfaceVariant = DarkSurfaceVariant,
    error = DarkOnError,
)

private val LightColorScheme = lightColorScheme(
    primary = Purple40,
    secondary = PurpleGrey40,
)

@Composable
fun VidBoxTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = true,
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            val context = LocalContext.current
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> DarkColorScheme
        else -> LightColorScheme
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography(),
        content = content
    )
}
```

- [ ] **Step 9: Create strings.xml**

```xml
<!-- vidbox-android/app/src/main/res/values/strings.xml -->
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">VidBox</string>
    <string name="tab_home">首页</string>
    <string name="tab_browse">浏览</string>
    <string name="tab_downloads">下载</string>
    <string name="tab_favorites">收藏</string>
    <string name="tab_history">历史</string>
    <string name="settings">设置</string>
</resources>
```

- [ ] **Step 10: Commit**

```bash
cd vidbox-android
git init
git add .
git commit -m "feat: initialize Kotlin Android project with Compose + Material 3"
```

---

## Task 2: Domain Models

**Files:**
- Create: `app/src/main/java/com/vidbox/domain/model/SourceType.kt`
- Create: `app/src/main/java/com/vidbox/domain/model/VideoItem.kt`
- Create: `app/src/main/java/com/vidbox/domain/model/Category.kt`
- Create: `app/src/main/java/com/vidbox/domain/model/DownloadStatus.kt`

- [ ] **Step 1: Create SourceType enum**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/model/SourceType.kt
package com.vidbox.domain.model

enum class SourceType {
    MAC_CMS,
    ALIST,
    EMBY
}
```

- [ ] **Step 2: Create VideoItem sealed class and related models**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/model/VideoItem.kt
package com.vidbox.domain.model

sealed class VideoItem {
    abstract val id: String
    abstract val title: String
    abstract val coverUrl: String?
}

data class MovieVideo(
    override val id: String,
    override val title: String,
    override val coverUrl: String?,
    val description: String? = null,
    val episodes: List<Episode> = emptyList()
) : VideoItem()

data class Episode(
    val id: String,
    val name: String,
    val playUrl: String,
    val sortOrder: Int = 0
)

data class VideoListResult(
    val items: List<VideoItem>,
    val hasMore: Boolean,
    val nextPage: Int? = null
)
```

- [ ] **Step 3: Create Category model**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/model/Category.kt
package com.vidbox.domain.model

data class Category(
    val id: String,
    val name: String
)
```

- [ ] **Step 4: Create DownloadStatus enum**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/model/DownloadStatus.kt
package com.vidbox.domain.model

enum class DownloadStatus {
    PENDING,
    DOWNLOADING,
    CONVERTING,
    COMPLETED,
    FAILED,
    PAUSED
}
```

- [ ] **Step 5: Commit**

```bash
git add app/src/main/java/com/vidbox/domain/
git commit -m "feat: add domain models (VideoItem, SourceType, Category, DownloadStatus)"
```

---

## Task 3: Room Database

**Files:**
- Create: `app/src/main/java/com/vidbox/data/db/entity/SourceEntity.kt`
- Create: `app/src/main/java/com/vidbox/data/db/entity/FavoriteEntity.kt`
- Create: `app/src/main/java/com/vidbox/data/db/entity/HistoryEntity.kt`
- Create: `app/src/main/java/com/vidbox/data/db/entity/DownloadEntity.kt`
- Create: `app/src/main/java/com/vidbox/data/db/dao/SourceDao.kt`
- Create: `app/src/main/java/com/vidbox/data/db/dao/FavoriteDao.kt`
- Create: `app/src/main/java/com/vidbox/data/db/dao/HistoryDao.kt`
- Create: `app/src/main/java/com/vidbox/data/db/dao/DownloadDao.kt`
- Create: `app/src/main/java/com/vidbox/data/db/VidBoxDatabase.kt`
- Create: `app/src/main/java/com/vidbox/data/db/Converters.kt`

- [ ] **Step 1: Create Room entities**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/entity/SourceEntity.kt
package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.vidbox.domain.model.SourceType

@Entity(tableName = "sources")
data class SourceEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val type: SourceType,
    val apiUrl: String,
    val apiKey: String? = null,
    val isEnabled: Boolean = true,
    val createdAt: Long = System.currentTimeMillis()
)
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/entity/FavoriteEntity.kt
package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "favorites")
data class FavoriteEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val coverUrl: String?,
    val addedAt: Long = System.currentTimeMillis()
)
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/entity/HistoryEntity.kt
package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "history")
data class HistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val coverUrl: String?,
    val episodeName: String? = null,
    val playbackPosition: Long = 0,
    val duration: Long = 0,
    val watchedAt: Long = System.currentTimeMillis()
)
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/entity/DownloadEntity.kt
package com.vidbox.data.db.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.vidbox.domain.model.DownloadStatus

@Entity(tableName = "downloads")
data class DownloadEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val episodeName: String,
    val coverUrl: String?,
    val m3u8Url: String,
    val filePath: String? = null,
    val status: DownloadStatus = DownloadStatus.PENDING,
    val progress: Float = 0f,
    val totalBytes: Long = 0,
    val downloadedBytes: Long = 0,
    val createdAt: Long = System.currentTimeMillis()
)
```

- [ ] **Step 2: Create TypeConverters**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/Converters.kt
package com.vidbox.data.db

import androidx.room.TypeConverter
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.domain.model.SourceType

class Converters {
    @TypeConverter
    fun fromSourceType(value: SourceType): String = value.name

    @TypeConverter
    fun toSourceType(value: String): SourceType = SourceType.valueOf(value)

    @TypeConverter
    fun fromDownloadStatus(value: DownloadStatus): String = value.name

    @TypeConverter
    fun toDownloadStatus(value: String): DownloadStatus = DownloadStatus.valueOf(value)
}
```

- [ ] **Step 3: Create DAOs**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/dao/SourceDao.kt
package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.SourceEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface SourceDao {
    @Query("SELECT * FROM sources ORDER BY createdAt DESC")
    fun getAllFlow(): Flow<List<SourceEntity>>

    @Query("SELECT * FROM sources WHERE isEnabled = 1")
    fun getEnabledFlow(): Flow<List<SourceEntity>>

    @Query("SELECT * FROM sources WHERE id = :id")
    suspend fun getById(id: Long): SourceEntity?

    @Insert
    suspend fun insert(source: SourceEntity): Long

    @Update
    suspend fun update(source: SourceEntity)

    @Query("DELETE FROM sources WHERE id = :id")
    suspend fun delete(id: Long)
}
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/dao/FavoriteDao.kt
package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.FavoriteEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface FavoriteDao {
    @Query("SELECT * FROM favorites ORDER BY addedAt DESC")
    fun getAllFlow(): Flow<List<FavoriteEntity>>

    @Query("SELECT EXISTS(SELECT 1 FROM favorites WHERE sourceId = :sourceId AND videoId = :videoId)")
    suspend fun isFavorite(sourceId: Long, videoId: String): Boolean

    @Insert
    suspend fun insert(favorite: FavoriteEntity): Long

    @Query("DELETE FROM favorites WHERE sourceId = :sourceId AND videoId = :videoId")
    suspend fun delete(sourceId: Long, videoId: String)

    @Query("DELETE FROM favorites WHERE id = :id")
    suspend fun deleteById(id: Long)
}
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/dao/HistoryDao.kt
package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.HistoryEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface HistoryDao {
    @Query("SELECT * FROM history ORDER BY watchedAt DESC")
    fun getAllFlow(): Flow<List<HistoryEntity>>

    @Query("SELECT * FROM history WHERE sourceId = :sourceId AND videoId = :videoId LIMIT 1")
    suspend fun getEntry(sourceId: Long, videoId: String): HistoryEntity?

    @Insert
    suspend fun insert(entry: HistoryEntity): Long

    @Update
    suspend fun update(entry: HistoryEntity)

    @Query("DELETE FROM history WHERE id = :id")
    suspend fun delete(id: Long)

    @Query("DELETE FROM history")
    suspend fun clearAll()
}
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/dao/DownloadDao.kt
package com.vidbox.data.db.dao

import androidx.room.*
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.domain.model.DownloadStatus
import kotlinx.coroutines.flow.Flow

@Dao
interface DownloadDao {
    @Query("SELECT * FROM downloads ORDER BY createdAt DESC")
    fun getAllFlow(): Flow<List<DownloadEntity>>

    @Query("SELECT * FROM downloads WHERE id = :id")
    suspend fun getById(id: Long): DownloadEntity?

    @Insert
    suspend fun insert(download: DownloadEntity): Long

    @Update
    suspend fun update(download: DownloadEntity)

    @Query("UPDATE downloads SET status = :status WHERE id = :id")
    suspend fun updateStatus(id: Long, status: DownloadStatus)

    @Query("UPDATE downloads SET progress = :progress, downloadedBytes = :downloadedBytes WHERE id = :id")
    suspend fun updateProgress(id: Long, progress: Float, downloadedBytes: Long)

    @Query("UPDATE downloads SET status = :status, filePath = :filePath WHERE id = :id")
    suspend fun complete(id: Long, status: DownloadStatus, filePath: String)

    @Query("DELETE FROM downloads WHERE id = :id")
    suspend fun delete(id: Long)
}
```

- [ ] **Step 4: Create Room Database**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/db/VidBoxDatabase.kt
package com.vidbox.data.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverters
import com.vidbox.data.db.dao.*
import com.vidbox.data.db.entity.*

@Database(
    entities = [SourceEntity::class, FavoriteEntity::class, HistoryEntity::class, DownloadEntity::class],
    version = 1,
    exportSchema = false
)
@TypeConverters(Converters::class)
abstract class VidBoxDatabase : RoomDatabase() {
    abstract fun sourceDao(): SourceDao
    abstract fun favoriteDao(): FavoriteDao
    abstract fun historyDao(): HistoryDao
    abstract fun downloadDao(): DownloadDao

    companion object {
        @Volatile
        private var INSTANCE: VidBoxDatabase? = null

        fun getInstance(context: Context): VidBoxDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    VidBoxDatabase::class.java,
                    "vidbox.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
```

- [ ] **Step 5: Commit**

```bash
git add app/src/main/java/com/vidbox/data/db/
git commit -m "feat: add Room database with entities, DAOs, and type converters"
```

---

## Task 4: Repositories

**Files:**
- Create: `app/src/main/java/com/vidbox/data/repository/SourceRepository.kt`
- Create: `app/src/main/java/com/vidbox/data/repository/UserDataRepository.kt`
- Create: `app/src/main/java/com/vidbox/data/repository/DownloadRepository.kt`

- [ ] **Step 1: Create SourceRepository**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/repository/SourceRepository.kt
package com.vidbox.data.repository

import com.vidbox.data.db.dao.SourceDao
import com.vidbox.data.db.entity.SourceEntity
import kotlinx.coroutines.flow.Flow

class SourceRepository(private val sourceDao: SourceDao) {
    fun getAll(): Flow<List<SourceEntity>> = sourceDao.getAllFlow()
    fun getEnabled(): Flow<List<SourceEntity>> = sourceDao.getEnabledFlow()
    suspend fun getById(id: Long): SourceEntity? = sourceDao.getById(id)
    suspend fun insert(source: SourceEntity): Long = sourceDao.insert(source)
    suspend fun update(source: SourceEntity) = sourceDao.update(source)
    suspend fun delete(id: Long) = sourceDao.delete(id)
}
```

- [ ] **Step 2: Create UserDataRepository**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/repository/UserDataRepository.kt
package com.vidbox.data.repository

import com.vidbox.data.db.dao.FavoriteDao
import com.vidbox.data.db.dao.HistoryDao
import com.vidbox.data.db.entity.FavoriteEntity
import com.vidbox.data.db.entity.HistoryEntity
import kotlinx.coroutines.flow.Flow

class UserDataRepository(
    private val favoriteDao: FavoriteDao,
    private val historyDao: HistoryDao
) {
    // Favorites
    fun getFavorites(): Flow<List<FavoriteEntity>> = favoriteDao.getAllFlow()
    suspend fun isFavorite(sourceId: Long, videoId: String): Boolean = favoriteDao.isFavorite(sourceId, videoId)
    suspend fun addFavorite(favorite: FavoriteEntity): Long = favoriteDao.insert(favorite)
    suspend fun removeFavorite(sourceId: Long, videoId: String) = favoriteDao.delete(sourceId, videoId)
    suspend fun removeFavoriteById(id: Long) = favoriteDao.deleteById(id)

    // History
    fun getHistory(): Flow<List<HistoryEntity>> = historyDao.getAllFlow()
    suspend fun getHistoryEntry(sourceId: Long, videoId: String): HistoryEntity? = historyDao.getEntry(sourceId, videoId)
    suspend fun addHistory(entry: HistoryEntity): Long = historyDao.insert(entry)
    suspend fun updateHistory(entry: HistoryEntity) = historyDao.update(entry)
    suspend fun deleteHistory(id: Long) = historyDao.delete(id)
    suspend fun clearHistory() = historyDao.clearAll()
}
```

- [ ] **Step 3: Create DownloadRepository**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/repository/DownloadRepository.kt
package com.vidbox.data.repository

import com.vidbox.data.db.dao.DownloadDao
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.domain.model.DownloadStatus
import kotlinx.coroutines.flow.Flow

class DownloadRepository(private val downloadDao: DownloadDao) {
    fun getAll(): Flow<List<DownloadEntity>> = downloadDao.getAllFlow()
    suspend fun getById(id: Long): DownloadEntity? = downloadDao.getById(id)
    suspend fun insert(download: DownloadEntity): Long = downloadDao.insert(download)
    suspend fun update(download: DownloadEntity) = downloadDao.update(download)
    suspend fun updateStatus(id: Long, status: DownloadStatus) = downloadDao.updateStatus(id, status)
    suspend fun updateProgress(id: Long, progress: Float, downloadedBytes: Long) = downloadDao.updateProgress(id, progress, downloadedBytes)
    suspend fun complete(id: Long, filePath: String) = downloadDao.complete(id, DownloadStatus.COMPLETED, filePath)
    suspend fun delete(id: Long) = downloadDao.delete(id)
}
```

- [ ] **Step 4: Commit**

```bash
git add app/src/main/java/com/vidbox/data/repository/
git commit -m "feat: add Repository layer (Source, UserData, Download)"
```

---

## Task 5: Network Layer (Retrofit)

**Files:**
- Create: `app/src/main/java/com/vidbox/data/network/MacCmsApi.kt`
- Create: `app/src/main/java/com/vidbox/data/network/MacCmsModels.kt`
- Create: `app/src/main/java/com/vidbox/data/network/HttpClient.kt`

- [ ] **Step 1: Create MacCmsApi interface**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/network/MacCmsApi.kt
package com.vidbox.data.network

import retrofit2.http.GET
import retrofit2.http.Query
import retrofit2.http.Url

interface MacCmsApi {
    @GET
    suspend fun getTypes(@Url url: String): MacCmsTypeResponse

    @GET
    suspend fun getVideos(
        @Url url: String,
        @Query("t") typeId: String? = null,
        @Query("pg") page: Int = 1
    ): MacCmsVideoListResponse

    @GET
    suspend fun getVideoDetail(
        @Url url: String,
        @Query("ids") videoId: String
    ): MacCmsDetailResponse

    @GET
    suspend fun search(
        @Url url: String,
        @Query("wd") query: String,
        @Query("pg") page: Int = 1
    ): MacCmsVideoListResponse
}
```

- [ ] **Step 2: Create MacCms response models**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/network/MacCmsModels.kt
package com.vidbox.data.network

import com.google.gson.annotations.SerializedName

data class MacCmsTypeResponse(
    val code: Int = 0,
    val msg: String? = null,
    val list: List<MacCmsType> = emptyList()
)

data class MacCmsType(
    @SerializedName("type_id") val typeId: String,
    @SerializedName("type_name") val typeName: String
)

data class MacCmsVideoListResponse(
    val code: Int = 0,
    val msg: String? = null,
    val page: Int = 1,
    val pagecount: Int = 1,
    val limit: String? = null,
    val total: Int = 0,
    val list: List<MacCmsVideo> = emptyList()
)

data class MacCmsVideo(
    @SerializedName("vod_id") val vodId: String,
    @SerializedName("vod_name") val vodName: String,
    @SerializedName("vod_pic") val vodPic: String? = null,
    @SerializedName("vod_remarks") val vodRemarks: String? = null,
    @SerializedName("type_id") val typeId: String? = null,
    @SerializedName("type_name") val typeName: String? = null
)

data class MacCmsDetailResponse(
    val code: Int = 0,
    val msg: String? = null,
    val list: List<MacCmsVideoDetail> = emptyList()
)

data class MacCmsVideoDetail(
    @SerializedName("vod_id") val vodId: String,
    @SerializedName("vod_name") val vodName: String,
    @SerializedName("vod_pic") val vodPic: String? = null,
    @SerializedName("vod_content") val vodContent: String? = null,
    @SerializedName("vod_play_url") val vodPlayUrl: String? = null
)
```

- [ ] **Step 3: Create HttpClient singleton**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/data/network/HttpClient.kt
package com.vidbox.data.network

import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object HttpClient {
    private val okHttpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .addInterceptor(HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            })
            .build()
    }

    val macCmsApi: MacCmsApi by lazy {
        Retrofit.Builder()
            .baseUrl("https://placeholder.example.com/") // Base URL overridden by @Url
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(MacCmsApi::class.java)
    }

    val downloadClient: OkHttpClient get() = okHttpClient
}
```

- [ ] **Step 4: Commit**

```bash
git add app/src/main/java/com/vidbox/data/network/
git commit -m "feat: add Retrofit network layer with MacCMS API interface"
```

---

## Task 6: Source Adapters

**Files:**
- Create: `app/src/main/java/com/vidbox/domain/adapter/SourceAdapter.kt`
- Create: `app/src/main/java/com/vidbox/domain/adapter/SourceAdapterFactory.kt`
- Create: `app/src/main/java/com/vidbox/domain/adapter/MacCmsAdapter.kt`

- [ ] **Step 1: Create SourceAdapter interface**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/adapter/SourceAdapter.kt
package com.vidbox.domain.adapter

import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.domain.model.*

interface SourceAdapter {
    val sourceType: SourceType

    suspend fun getCategories(source: SourceEntity): List<Category>
    suspend fun getVideoList(source: SourceEntity, categoryId: String?, page: Int): VideoListResult
    suspend fun search(source: SourceEntity, query: String, page: Int): VideoListResult
    suspend fun getVideoDetail(source: SourceEntity, videoId: String): MovieVideo
    suspend fun resolvePlayUrl(source: SourceEntity, episode: Episode): String
}
```

- [ ] **Step 2: Create SourceAdapterFactory**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/adapter/SourceAdapterFactory.kt
package com.vidbox.domain.adapter

import com.vidbox.domain.model.SourceType

object SourceAdapterFactory {
    fun create(type: SourceType): SourceAdapter = when (type) {
        SourceType.MAC_CMS -> MacCmsAdapter()
        SourceType.ALIST -> throw UnsupportedOperationException("AList adapter not yet implemented")
        SourceType.EMBY -> throw UnsupportedOperationException("Emby adapter not yet implemented")
    }
}
```

- [ ] **Step 3: Create MacCmsAdapter**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/domain/adapter/MacCmsAdapter.kt
package com.vidbox.domain.adapter

import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.network.HttpClient
import com.vidbox.data.network.MacCmsVideo
import com.vidbox.data.network.MacCmsVideoDetail
import com.vidbox.domain.model.*

class MacCmsAdapter : SourceAdapter {
    override val sourceType = SourceType.MAC_CMS
    private val api = HttpClient.macCmsApi

    override suspend fun getCategories(source: SourceEntity): List<Category> {
        val response = api.getTypes("${source.apiUrl}/types")
        return response.list.map { Category(it.typeId, it.typeName) }
    }

    override suspend fun getVideoList(source: SourceEntity, categoryId: String?, page: Int): VideoListResult {
        val response = api.getVideos("${source.apiUrl}/video", categoryId, page)
        return VideoListResult(
            items = response.list.map { it.toMovieVideo() },
            hasMore = response.page < response.pagecount,
            nextPage = if (response.page < response.pagecount) response.page + 1 else null
        )
    }

    override suspend fun search(source: SourceEntity, query: String, page: Int): VideoListResult {
        val response = api.search("${source.apiUrl}/video", query, page)
        return VideoListResult(
            items = response.list.map { it.toMovieVideo() },
            hasMore = response.page < response.pagecount,
            nextPage = if (response.page < response.pagecount) response.page + 1 else null
        )
    }

    override suspend fun getVideoDetail(source: SourceEntity, videoId: String): MovieVideo {
        val response = api.getVideoDetail("${source.apiUrl}/video", videoId)
        val detail = response.list.firstOrNull()
            ?: throw IllegalStateException("Video not found: $videoId")
        return detail.toMovieVideo()
    }

    override suspend fun resolvePlayUrl(source: SourceEntity, episode: Episode): String {
        // MacCMS play URLs are typically direct m3u8 links
        return episode.playUrl
    }

    private fun MacCmsVideo.toMovieVideo() = MovieVideo(
        id = vodId,
        title = vodName,
        coverUrl = vodPic,
        description = vodRemarks
    )

    private fun MacCmsVideoDetail.toMovieVideo(): MovieVideo {
        val episodes = parsePlayUrl(vodPlayUrl)
        return MovieVideo(
            id = vodId,
            title = vodName,
            coverUrl = vodPic,
            description = vodContent,
            episodes = episodes
        )
    }

    private fun parsePlayUrl(playUrl: String?): List<Episode> {
        if (playUrl.isNullOrBlank()) return emptyList()
        // MacCMS format: "Episode1$url1#Episode2$url2$$$Episode1$url1#Episode2$url2"
        // Split by $$$ for different play sources, take first source
        val source = playUrl.split("\\$\\$\\$".toRegex()).firstOrNull() ?: return emptyList()
        return source.split("#").mapIndexed { index, segment ->
            val parts = segment.split("\\$".toRegex(), limit = 2)
            Episode(
                id = index.toString(),
                name = parts.getOrElse(0) { "Episode ${index + 1}" },
                playUrl = parts.getOrElse(1) { "" },
                sortOrder = index
            )
        }
    }
}
```

- [ ] **Step 4: Commit**

```bash
git add app/src/main/java/com/vidbox/domain/adapter/
git commit -m "feat: add SourceAdapter interface and MacCMS implementation"
```

---

## Task 7: Navigation & Bottom Bar

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/navigation/Screen.kt`
- Create: `app/src/main/java/com/vidbox/ui/navigation/VidBoxNavHost.kt`
- Create: `app/src/main/java/com/vidbox/ui/components/BottomNavBar.kt`
- Modify: `app/src/main/java/com/vidbox/MainActivity.kt`

- [ ] **Step 1: Create Screen sealed class**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/navigation/Screen.kt
package com.vidbox.ui.navigation

sealed class Screen(val route: String) {
    object Home : Screen("home")
    object Browse : Screen("browse")
    object Search : Screen("search/{query}") {
        fun createRoute(query: String) = "search/$query"
    }
    object VideoDetail : Screen("video/{sourceId}/{videoId}") {
        fun createRoute(sourceId: Long, videoId: String) = "video/$sourceId/$videoId"
    }
    object Player : Screen("player?url={url}&title={title}&isLocal={isLocal}") {
        fun createRoute(url: String, title: String, isLocal: Boolean = false): String {
            val encodedUrl = java.net.URLEncoder.encode(url, "UTF-8")
            val encodedTitle = java.net.URLEncoder.encode(title, "UTF-8")
            return "player?url=$encodedUrl&title=$encodedTitle&isLocal=$isLocal"
        }
    }
    object Downloads : Screen("downloads")
    object Favorites : Screen("favorites")
    object History : Screen("history")
    object Settings : Screen("settings")
    object SourceEdit : Screen("source/edit/{sourceId?}") {
        fun createRoute(sourceId: Long? = null) = if (sourceId != null) "source/edit/$sourceId" else "source/edit/new"
    }
}
```

- [ ] **Step 2: Create BottomNavBar**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/components/BottomNavBar.kt
package com.vidbox.ui.components

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.vector.ImageVector
import com.vidbox.ui.navigation.Screen

data class NavItem(
    val label: String,
    val icon: ImageVector,
    val route: String
)

val navItems = listOf(
    NavItem("首页", Icons.Default.Home, Screen.Home.route),
    NavItem("浏览", Icons.Default.Search, Screen.Browse.route),
    NavItem("下载", Icons.Default.Download, Screen.Downloads.route),
    NavItem("收藏", Icons.Default.Favorite, Screen.Favorites.route),
    NavItem("历史", Icons.Default.History, Screen.History.route),
)

@Composable
fun BottomNavBar(
    currentRoute: String?,
    onNavigate: (String) -> Unit
) {
    NavigationBar {
        navItems.forEach { item ->
            NavigationBarItem(
                icon = { Icon(item.icon, contentDescription = item.label) },
                label = { Text(item.label) },
                selected = currentRoute == item.route,
                onClick = { onNavigate(item.route) }
            )
        }
    }
}
```

- [ ] **Step 3: Create VidBoxNavHost**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/navigation/VidBoxNavHost.kt
package com.vidbox.ui.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import com.vidbox.ui.home.HomePage
import com.vidbox.ui.browse.BrowsePage
import com.vidbox.ui.downloads.DownloadsPage
import com.vidbox.ui.favorites.FavoritesPage
import com.vidbox.ui.history.HistoryPage

@Composable
fun VidBoxNavHost(navController: NavHostController) {
    NavHost(navController = navController, startDestination = Screen.Home.route) {
        composable(Screen.Home.route) { HomePage(navController) }
        composable(Screen.Browse.route) { BrowsePage(navController) }
        composable(Screen.Downloads.route) { DownloadsPage(navController) }
        composable(Screen.Favorites.route) { FavoritesPage(navController) }
        composable(Screen.History.route) { HistoryPage(navController) }
        // Player, VideoDetail, Search, Settings, SourceEdit will be added in later tasks
    }
}
```

- [ ] **Step 4: Create placeholder pages**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/home/HomePage.kt
package com.vidbox.ui.home

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.navigation.NavController

@Composable
fun HomePage(navController: NavController) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text("首页")
    }
}
```

Create similar placeholder files for `BrowsePage.kt`, `DownloadsPage.kt`, `FavoritesPage.kt`, `HistoryPage.kt` in their respective packages.

- [ ] **Step 5: Update MainActivity to use navigation**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/MainActivity.kt
package com.vidbox

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.vidbox.ui.components.BottomNavBar
import com.vidbox.ui.navigation.VidBoxNavHost
import com.vidbox.ui.theme.VidBoxTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            VidBoxTheme {
                val navController = rememberNavController()
                val currentRoute = navController.currentBackStackEntryAsState().value?.destination?.route

                Scaffold(
                    bottomBar = {
                        BottomNavBar(
                            currentRoute = currentRoute,
                            onNavigate = { route ->
                                navController.navigate(route) {
                                    popUpTo(navController.graph.startDestinationId) { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            }
                        )
                    }
                ) { padding ->
                    VidBoxNavHost(navController = navController)
                }
            }
        }
    }
}
```

- [ ] **Step 6: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/
git commit -m "feat: add navigation with bottom bar and placeholder pages"
```

---

## Task 8: Common UI Components

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/components/VideoCard.kt`
- Create: `app/src/main/java/com/vidbox/ui/components/LoadingSpinner.kt`
- Create: `app/src/main/java/com/vidbox/ui/components/ErrorView.kt`

- [ ] **Step 1: Create VideoCard**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/components/VideoCard.kt
package com.vidbox.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.vidbox.domain.model.VideoItem

@Composable
fun VideoCard(
    video: VideoItem,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = MaterialTheme.shapes.medium
    ) {
        Column {
            AsyncImage(
                model = video.coverUrl,
                contentDescription = video.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .clip(MaterialTheme.shapes.medium)
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = video.title,
                style = MaterialTheme.typography.titleSmall,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = 12.dp)
            )
            Spacer(modifier = Modifier.height(8.dp))
        }
    }
}
```

- [ ] **Step 2: Create LoadingSpinner**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/components/LoadingSpinner.kt
package com.vidbox.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

@Composable
fun LoadingSpinner(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}
```

- [ ] **Step 3: Create ErrorView**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/components/ErrorView.kt
package com.vidbox.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun ErrorView(
    message: String,
    onRetry: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = message,
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.error
        )
        if (onRetry != null) {
            Spacer(modifier = Modifier.height(16.dp))
            Button(onClick = onRetry) {
                Icon(Icons.Default.Refresh, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("重试")
            }
        }
    }
}
```

- [ ] **Step 4: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/components/
git commit -m "feat: add common UI components (VideoCard, LoadingSpinner, ErrorView)"
```

---

## Task 9: Browse Page + ViewModel

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/browse/BrowseViewModel.kt`
- Modify: `app/src/main/java/com/vidbox/ui/browse/BrowsePage.kt`

- [ ] **Step 1: Create BrowseViewModel**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/browse/BrowseViewModel.kt
package com.vidbox.ui.browse

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.repository.SourceRepository
import com.vidbox.domain.adapter.SourceAdapterFactory
import com.vidbox.domain.model.Category
import com.vidbox.domain.model.VideoItem
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

class BrowseViewModel(
    private val sourceRepository: SourceRepository
) : ViewModel() {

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
        viewModelScope.launch {
            sourceRepository.getEnabled().collect { sourceList ->
                _sources.value = sourceList
                if (_selectedSource.value == null && sourceList.isNotEmpty()) {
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

    private fun loadCategories(source: SourceEntity) {
        viewModelScope.launch {
            try {
                val adapter = SourceAdapterFactory.create(source.type)
                _categories.value = adapter.getCategories(source)
            } catch (e: Exception) {
                // Categories are optional, don't show error
            }
        }
    }

    private fun loadVideos(source: SourceEntity, categoryId: String? = null, page: Int = 1, append: Boolean = false) {
        viewModelScope.launch {
            _isLoading.value = true
            _error.value = null
            try {
                val adapter = SourceAdapterFactory.create(source.type)
                val result = adapter.getVideoList(source, categoryId, page)
                _videos.value = if (append) _videos.value + result.items else result.items
                hasMore = result.hasMore
            } catch (e: Exception) {
                _error.value = e.message ?: "加载失败"
            } finally {
                _isLoading.value = false
            }
        }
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
}
```

- [ ] **Step 2: Implement BrowsePage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/browse/BrowsePage.kt
package com.vidbox.ui.browse

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.vidbox.ui.components.ErrorView
import com.vidbox.ui.components.LoadingSpinner
import com.vidbox.ui.components.VideoCard
import com.vidbox.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BrowsePage(
    navController: NavController,
    viewModel: BrowseViewModel = viewModel()
) {
    val sources by viewModel.sources.collectAsState()
    val videos by viewModel.videos.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val error by viewModel.error.collectAsState()
    var searchQuery by remember { mutableStateOf("") }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("浏览") },
                actions = {
                    IconButton(onClick = { navController.navigate(Screen.Settings.route) }) {
                        Icon(Icons.Default.Settings, contentDescription = "设置")
                    }
                }
            )
        }
    ) { padding ->
        Column(modifier = Modifier.padding(padding)) {
            // Search bar
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                label = { Text("搜索视频") },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                singleLine = true
            )

            // Source selector
            if (sources.size > 1) {
                var expanded by remember { mutableStateOf(false) }
                ExposedDropdownMenuBox(
                    expanded = expanded,
                    onExpandedChange = { expanded = it }
                ) {
                    // Source dropdown implementation
                }
            }

            // Content
            when {
                isLoading && videos.isEmpty() -> LoadingSpinner()
                error != null -> ErrorView(message = error!!, onRetry = { viewModel.selectSource(sources.firstOrNull() ?: return@ErrorView) })
                else -> {
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(2),
                        contentPadding = PaddingValues(16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(videos) { video ->
                            VideoCard(
                                video = video,
                                onClick = {
                                    val sourceId = viewModel.selectedSource.value?.id ?: return@VideoCard
                                    navController.navigate(Screen.VideoDetail.createRoute(sourceId, video.id))
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/browse/
git commit -m "feat: add BrowsePage with ViewModel, search, and video grid"
```

---

## Task 10: Video Detail Page

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/detail/VideoDetailViewModel.kt`
- Create: `app/src/main/java/com/vidbox/ui/detail/VideoDetailPage.kt`
- Modify: `app/src/main/java/com/vidbox/ui/navigation/VidBoxNavHost.kt`

- [ ] **Step 1: Create VideoDetailViewModel**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/detail/VideoDetailViewModel.kt
package com.vidbox.ui.detail

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.entity.FavoriteEntity
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.data.repository.SourceRepository
import com.vidbox.data.repository.UserDataRepository
import com.vidbox.domain.adapter.SourceAdapterFactory
import com.vidbox.domain.model.Episode
import com.vidbox.domain.model.MovieVideo
import kotlinx.coroutines.flow.*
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
                val source = sourceRepository.getById(sourceId) ?: throw IllegalStateException("Source not found")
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
}
```

- [ ] **Step 2: Create VideoDetailPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/detail/VideoDetailPage.kt
package com.vidbox.ui.detail

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import coil.compose.AsyncImage
import com.vidbox.ui.components.ErrorView
import com.vidbox.ui.components.LoadingSpinner
import com.vidbox.ui.navigation.Screen
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VideoDetailPage(
    sourceId: Long,
    videoId: String,
    navController: NavController,
    viewModel: VideoDetailViewModel = viewModel()
) {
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
                        Icon(Icons.Default.ArrowBack, contentDescription = "返回")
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
                    items(video!!.episodes) { episode ->
                        ListItem(
                            headlineContent = { Text(episode.name) },
                            leadingContent = { Icon(Icons.Default.PlayArrow, contentDescription = null) },
                            modifier = Modifier.clickable {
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
                            }
                        )
                    }
                }
            }
        }
    }
}
```

- [ ] **Step 3: Add route to VidBoxNavHost**

Add this composable to the NavHost in `VidBoxNavHost.kt`:

```kotlin
composable("video/{sourceId}/{videoId}") { backStackEntry ->
    val sourceId = backStackEntry.arguments?.getString("sourceId")?.toLongOrNull() ?: return@composable
    val videoId = backStackEntry.arguments?.getString("videoId") ?: return@composable
    VideoDetailPage(sourceId = sourceId, videoId = videoId, navController = navController)
}
```

- [ ] **Step 4: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/detail/
git commit -m "feat: add VideoDetailPage with episode list and favorite toggle"
```

---

## Task 11: ExoPlayer Integration + Player Page

**Files:**
- Create: `app/src/main/java/com/vidbox/player/VidBoxPlayer.kt`
- Create: `app/src/main/java/com/vidbox/ui/player/PlayerPage.kt`
- Modify: `app/src/main/java/com/vidbox/ui/navigation/VidBoxNavHost.kt`

- [ ] **Step 1: Create VidBoxPlayer wrapper**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/player/VidBoxPlayer.kt
package com.vidbox.player

import android.content.Context
import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import java.io.File

class VidBoxPlayer(private val context: Context) {
    var player: ExoPlayer? = null
        private set

    var onError: ((String) -> Unit)? = null
    var onPlaybackStateChanged: ((Int) -> Unit)? = null

    fun initialize(): ExoPlayer {
        return ExoPlayer.Builder(context)
            .setHandleAudioBecomingNoisy(true)
            .setSeekBackIncrementMs(10_000)
            .setSeekForwardIncrementMs(10_000)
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
        val mediaItem = MediaItem.Builder()
            .setUri(uri)
            .setStartPositionMs(startPosition)
            .build()
        player?.apply {
            setMediaItem(mediaItem)
            prepare()
            playWhenReady = true
        }
    }

    fun seekTo(positionMs: Long) {
        player?.seekTo(positionMs)
    }

    fun getCurrentPosition(): Long = player?.currentPosition ?: 0

    fun getDuration(): Long = player?.duration ?: 0

    fun release() {
        player?.release()
        player = null
    }
}
```

- [ ] **Step 2: Create PlayerPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/player/PlayerPage.kt
package com.vidbox.ui.player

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
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import com.vidbox.player.VidBoxPlayer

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
    val view = LocalView.current
    val player = remember { VidBoxPlayer(context) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    DisposableEffect(Unit) {
        // Keep screen on during playback
        val window = (context as? Activity)?.window
        window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val exoPlayer = player.initialize()
        player.onError = { errorMessage = it }

        onDispose {
            window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            player.release()
        }
    }

    LaunchedEffect(url) {
        if (isLocal) player.playLocal(url, savedPosition)
        else player.playHls(url, savedPosition)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
    ) {
        TopAppBar(
            title = { Text(title, color = Color.White, maxLines = 1) },
            navigationIcon = {
                IconButton(onClick = onBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "返回", tint = Color.White)
                }
            },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent)
        )

        // Video player with gesture support
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .pointerInput(Unit) {
                    detectTapGestures(
                        onDoubleTap = { offset ->
                            val playerInstance = player.player ?: return@detectTapGestures
                            if (offset.x < size.width / 2) {
                                // Double tap left: seek back 10s
                                playerInstance.seekTo(maxOf(0, playerInstance.currentPosition - 10_000))
                            } else {
                                // Double tap right: seek forward 10s
                                playerInstance.seekTo(playerInstance.currentPosition + 10_000)
                            }
                        }
                    )
                }
                .pointerInput(Unit) {
                    detectHorizontalDragGestures { _, dragAmount ->
                        val playerInstance = player.player ?: return@detectHorizontalDragGestures
                        val seekMs = (dragAmount * 100).toLong()
                        playerInstance.seekTo(playerInstance.currentPosition + seekMs)
                    }
                }
        ) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        this.player = player.player
                        useController = true
                        setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        // Error message
        errorMessage?.let { error ->
            Text(
                text = error,
                color = MaterialTheme.colorScheme.error,
                modifier = Modifier.padding(16.dp)
            )
        }
    }
}
```

- [ ] **Step 3: Add route to VidBoxNavHost**

Add to the NavHost:

```kotlin
composable(
    "player?url={url}&title={title}&isLocal={isLocal}",
    arguments = listOf(
        navArgument("url") { type = NavType.StringType },
        navArgument("title") { type = NavType.StringType; defaultValue = "" },
        navArgument("isLocal") { type = NavType.BoolType; defaultValue = false }
    )
) { backStackEntry ->
    val url = java.net.URLDecoder.decode(backStackEntry.arguments?.getString("url") ?: "", "UTF-8")
    val title = java.net.URLDecoder.decode(backStackEntry.arguments?.getString("title") ?: "", "UTF-8")
    val isLocal = backStackEntry.arguments?.getBoolean("isLocal") ?: false
    PlayerPage(url = url, title = title, isLocal = isLocal, onBack = { navController.popBackStack() })
}
```

- [ ] **Step 4: Commit**

```bash
git add app/src/main/java/com/vidbox/player/ app/src/main/java/com/vidbox/ui/player/
git commit -m "feat: add ExoPlayer integration with gesture controls and PlayerPage"
```

---

## Task 12: Download System (WorkManager + TS→MP4)

**Files:**
- Create: `app/src/main/java/com/vidbox/download/DownloadWorker.kt`
- Create: `app/src/main/java/com/vidbox/download/MediaConverter.kt`
- Create: `app/src/main/java/com/vidbox/download/M3u8Parser.kt`
- Create: `app/src/main/java/com/vidbox/download/DownloadManager.kt`

- [ ] **Step 1: Create M3u8Parser**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/download/M3u8Parser.kt
package com.vidbox.download

import okhttp3.Request

data class Segment(val url: String, val duration: Double)

object M3u8Parser {
    suspend fun parse(m3u8Url: String): List<Segment> {
        val client = HttpClient.downloadClient
        val request = Request.Builder().url(m3u8Url).build()
        val response = client.newCall(request).execute()
        val body = response.body?.string() ?: throw IllegalStateException("Empty m3u8 response")

        val segments = mutableListOf<Segment>()
        var currentDuration = 0.0
        val baseUrl = m3u8Url.substringBeforeLast("/")

        for (line in body.lines()) {
            val trimmed = line.trim()
            when {
                trimmed.startsWith("#EXTINF:") -> {
                    currentDuration = trimmed.removePrefix("#EXTINF:")
                        .removeSuffix(",").toDoubleOrNull() ?: 0.0
                }
                !trimmed.startsWith("#") && trimmed.isNotEmpty() -> {
                    val segmentUrl = if (trimmed.startsWith("http")) trimmed else "$baseUrl/$trimmed"
                    segments.add(Segment(segmentUrl, currentDuration))
                    currentDuration = 0.0
                }
            }
        }
        return segments
    }
}

// Import HttpClient from data.network
private object HttpClient {
    val downloadClient = com.vidbox.data.network.HttpClient.downloadClient
}
```

- [ ] **Step 2: Create MediaConverter**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/download/MediaConverter.kt
package com.vidbox.download

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaMuxer
import java.io.File
import java.nio.ByteBuffer

object MediaConverter {
    /**
     * Convert TS to MP4 using Android's MediaExtractor + MediaMuxer.
     * Throws exception if the TS format is not supported by Android.
     */
    fun convert(inputFile: File, outputFile: File) {
        val extractor = MediaExtractor()
        extractor.setDataSource(inputFile.absolutePath)

        val muxer = MediaMuxer(outputFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

        val trackIndexMap = mutableMapOf<Int, Int>()

        // Add tracks
        for (i in 0 until extractor.trackCount) {
            val format = extractor.getTrackFormat(i)
            val newTrackIndex = muxer.addTrack(format)
            trackIndexMap[i] = newTrackIndex
        }

        muxer.start()

        val buffer = ByteBuffer.allocate(1024 * 1024) // 1MB buffer
        val bufferInfo = MediaCodec.BufferInfo()

        // Copy samples
        for (trackIndex in 0 until extractor.trackCount) {
            extractor.selectTrack(trackIndex)
            val muxerTrackIndex = trackIndexMap[trackIndex]!!

            while (true) {
                val sampleSize = extractor.readSampleData(buffer, 0)
                if (sampleSize < 0) break

                bufferInfo.offset = 0
                bufferInfo.size = sampleSize
                bufferInfo.presentationTimeUs = extractor.sampleTime
                bufferInfo.flags = extractor.sampleFlags

                muxer.writeSampleData(muxerTrackIndex, buffer, bufferInfo)
                extractor.advance()
            }

            extractor.unselectTrack(trackIndex)
        }

        muxer.stop()
        muxer.release()
        extractor.release()
    }
}
```

- [ ] **Step 3: Create DownloadWorker**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/download/DownloadWorker.kt
package com.vidbox.download

import android.content.Context
import androidx.work.*
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.data.network.HttpClient
import kotlinx.coroutines.*
import okhttp3.Request
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class DownloadWorker(
    context: Context,
    params: WorkerParameters
) : CoroutineWorker(context, params) {

    private val db = VidBoxDatabase.getInstance(context)
    private val repository = DownloadRepository(db.downloadDao())

    override suspend fun doWork(): Result {
        val downloadId = inputData.getLong("download_id", -1)
        if (downloadId < 0) return Result.failure()

        val download = repository.getById(downloadId) ?: return Result.failure()

        try {
            repository.updateStatus(downloadId, DownloadStatus.DOWNLOADING)

            // 1. Parse m3u8
            val segments = M3u8Parser.parse(download.m3u8Url)
            if (segments.isEmpty()) throw IllegalStateException("No segments found in m3u8")

            // 2. Download segments concurrently
            val tempDir = File(applicationContext.cacheDir, "download_$downloadId")
            tempDir.mkdirs()
            downloadSegments(segments, tempDir) { downloaded, total ->
                val progress = downloaded.toFloat() / total
                repository.updateProgress(downloadId, progress, 0)
                setProgress(workDataOf("progress" to progress))
            }

            // 3. Merge segments into single TS file
            val tsFile = File(tempDir, "merged.ts")
            mergeSegments(tempDir, tsFile, segments.size)

            // 4. Convert to MP4
            repository.updateStatus(downloadId, DownloadStatus.CONVERTING)
            val outputFile = convertToMp4(tsFile, downloadId)

            // 5. Move to downloads directory
            val downloadsDir = File(applicationContext.getExternalFilesDir(null), "downloads")
            downloadsDir.mkdirs()
            val extension = if (outputFile.name.endsWith(".mp4")) "mp4" else "ts"
            val finalFile = File(downloadsDir, "${download.title}_${download.episodeName}.$extension")
            outputFile.copyTo(finalFile, overwrite = true)

            // 6. Cleanup
            tempDir.deleteRecursively()

            // 7. Update database
            repository.complete(downloadId, finalFile.absolutePath)
            return Result.success()

        } catch (e: Exception) {
            if (runAttemptCount < 3) {
                repository.updateStatus(downloadId, DownloadStatus.PAUSED)
                return Result.retry()
            }
            repository.updateStatus(downloadId, DownloadStatus.FAILED)
            return Result.failure()
        }
    }

    private suspend fun downloadSegments(
        segments: List<Segment>,
        tempDir: File,
        onProgress: (downloaded: Int, total: Int) -> Unit
    ) {
        val client = HttpClient.downloadClient
        val semaphore = java.util.concurrent.Semaphore(5) // 5 concurrent
        val downloaded = AtomicInteger(0)

        coroutineScope {
            segments.forEachIndexed { index, segment ->
                launch(Dispatchers.IO) {
                    semaphore.acquire()
                    try {
                        val request = Request.Builder().url(segment.url).build()
                        val response = client.newCall(request).execute()
                        val body = response.body?.bytes()
                            ?: throw IllegalStateException("Empty segment response")
                        File(tempDir, "seg_%05d.ts".format(index)).writeBytes(body)
                        val count = downloaded.incrementAndGet()
                        withContext(Dispatchers.Main) {
                            onProgress(count, segments.size)
                        }
                    } finally {
                        semaphore.release()
                    }
                }
            }
        }
    }

    private fun mergeSegments(tempDir: File, outputFile: File, segmentCount: Int) {
        outputFile.outputStream().use { output ->
            for (i in 0 until segmentCount) {
                val segFile = File(tempDir, "seg_%05d.ts".format(i))
                if (segFile.exists()) {
                    segFile.inputStream().use { input ->
                        input.copyTo(output)
                    }
                    segFile.delete()
                }
            }
        }
    }

    private fun convertToMp4(tsFile: File, downloadId: Long): File {
        // 1. Try MediaExtractor + MediaMuxer
        try {
            val mp4File = File(tsFile.parentFile, "output.mp4")
            MediaConverter.convert(tsFile, mp4File)
            tsFile.delete()
            return mp4File
        } catch (_: Exception) {}

        // 2. Try ffmpeg-kit JNI
        try {
            val mp4File = File(tsFile.parentFile, "output.mp4")
            val cmd = "-y -i ${tsFile.absolutePath} -c copy -movflags +faststart ${mp4File.absolutePath}"
            val session = com.arthenica.ffmpegkit.FFmpegKit.execute(cmd)
            if (session.returnCode.isValueSuccess && mp4File.exists()) {
                tsFile.delete()
                return mp4File
            }
        } catch (_: Exception) {}

        // 3. Both failed, keep TS
        return tsFile
    }

    companion object {
        fun createInputData(downloadId: Long): Data {
            return workDataOf("download_id" to downloadId)
        }
    }
}
```

- [ ] **Step 4: Create DownloadManager**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/download/DownloadManager.kt
package com.vidbox.download

import android.content.Context
import androidx.work.*
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.repository.DownloadRepository
import java.util.concurrent.TimeUnit

class DownloadManager(private val context: Context) {
    private val workManager = WorkManager.getInstance(context)
    private val db = VidBoxDatabase.getInstance(context)
    private val repository = DownloadRepository(db.downloadDao())

    fun enqueueDownload(download: DownloadEntity): Long {
        val downloadId = kotlinx.coroutines.runBlocking {
            repository.insert(download)
        }

        val workRequest = OneTimeWorkRequestBuilder<DownloadWorker>()
            .setInputData(DownloadWorker.createInputData(downloadId))
            .setConstraints(
                Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build()
            )
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .addTag("download_$downloadId")
            .build()

        workManager.enqueue(workRequest)
        return downloadId
    }

    fun pauseDownload(downloadId: Long) {
        workManager.cancelAllWorkByTag("download_$downloadId")
        kotlinx.coroutines.runBlocking {
            repository.updateStatus(downloadId, com.vidbox.domain.model.DownloadStatus.PAUSED)
        }
    }

    fun resumeDownload(downloadId: Long) {
        val download = kotlinx.coroutines.runBlocking {
            repository.getById(downloadId)
        } ?: return

        val workRequest = OneTimeWorkRequestBuilder<DownloadWorker>()
            .setInputData(DownloadWorker.createInputData(downloadId))
            .setConstraints(
                Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build()
            )
            .addTag("download_$downloadId")
            .build()

        workManager.enqueue(workRequest)
    }

    fun deleteDownload(downloadId: Long) {
        workManager.cancelAllWorkByTag("download_$downloadId")
        kotlinx.coroutines.runBlocking {
            val download = repository.getById(downloadId)
            download?.filePath?.let { java.io.File(it).delete() }
            repository.delete(downloadId)
        }
    }
}
```

- [ ] **Step 5: Commit**

```bash
git add app/src/main/java/com/vidbox/download/
git commit -m "feat: add download system with WorkManager, m3u8 parsing, and TS→MP4 conversion"
```

---

## Task 13: Downloads Page

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/downloads/DownloadsViewModel.kt`
- Modify: `app/src/main/java/com/vidbox/ui/downloads/DownloadsPage.kt`

- [ ] **Step 1: Create DownloadsViewModel**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/downloads/DownloadsViewModel.kt
package com.vidbox.ui.downloads

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vidbox.data.db.VidBoxDatabase
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.data.repository.DownloadRepository
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.download.DownloadManager
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class DownloadsViewModel(application: Application) : AndroidViewModel(application) {
    private val db = VidBoxDatabase.getInstance(application)
    private val repository = DownloadRepository(db.downloadDao())
    private val downloadManager = DownloadManager(application)

    val downloads: StateFlow<List<DownloadEntity>> = repository.getAll()
        .stateIn(viewModelScope, SharingStarted.Lazily, emptyList())

    fun pauseDownload(downloadId: Long) {
        downloadManager.pauseDownload(downloadId)
    }

    fun resumeDownload(downloadId: Long) {
        downloadManager.resumeDownload(downloadId)
    }

    fun deleteDownload(downloadId: Long) {
        downloadManager.deleteDownload(downloadId)
    }
}
```

- [ ] **Step 2: Implement DownloadsPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/downloads/DownloadsPage.kt
package com.vidbox.ui.downloads

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.vidbox.data.db.entity.DownloadEntity
import com.vidbox.domain.model.DownloadStatus
import com.vidbox.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DownloadsPage(
    navController: NavController,
    viewModel: DownloadsViewModel = viewModel()
) {
    val downloads by viewModel.downloads.collectAsState()

    Scaffold(
        topBar = { TopAppBar(title = { Text("下载") }) }
    ) { padding ->
        if (downloads.isEmpty()) {
            Box(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Text("暂无下载任务", style = MaterialTheme.typography.bodyLarge)
            }
        } else {
            LazyColumn(
                modifier = Modifier.padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(downloads) { download ->
                    DownloadItem(
                        download = download,
                        onPlay = {
                            download.filePath?.let { path ->
                                navController.navigate(
                                    Screen.Player.createRoute(
                                        url = path,
                                        title = "${download.title} - ${download.episodeName}",
                                        isLocal = true
                                    )
                                )
                            }
                        },
                        onPause = { viewModel.pauseDownload(download.id) },
                        onResume = { viewModel.resumeDownload(download.id) },
                        onDelete = { viewModel.deleteDownload(download.id) }
                    )
                }
            }
        }
    }
}

@Composable
fun DownloadItem(
    download: DownloadEntity,
    onPlay: () -> Unit,
    onPause: () -> Unit,
    onResume: () -> Unit,
    onDelete: () -> Unit
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(
                text = "${download.title} - ${download.episodeName}",
                style = MaterialTheme.typography.titleSmall
            )
            Spacer(modifier = Modifier.height(8.dp))

            // Progress bar
            LinearProgressIndicator(
                progress = { download.progress },
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = when (download.status) {
                    DownloadStatus.PENDING -> "等待中"
                    DownloadStatus.DOWNLOADING -> "下载中 ${(download.progress * 100).toInt()}%"
                    DownloadStatus.CONVERTING -> "转换中..."
                    DownloadStatus.COMPLETED -> "已完成"
                    DownloadStatus.FAILED -> "失败"
                    DownloadStatus.PAUSED -> "已暂停"
                },
                style = MaterialTheme.typography.bodySmall
            )

            Spacer(modifier = Modifier.height(8.dp))

            // Action buttons
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                when (download.status) {
                    DownloadStatus.COMPLETED -> {
                        Button(onClick = onPlay) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null)
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("播放")
                        }
                    }
                    DownloadStatus.DOWNLOADING, DownloadStatus.PENDING -> {
                        IconButton(onClick = onPause) {
                            Icon(Icons.Default.Pause, contentDescription = "暂停")
                        }
                    }
                    DownloadStatus.PAUSED, DownloadStatus.FAILED -> {
                        IconButton(onClick = onResume) {
                            Icon(Icons.Default.PlayArrow, contentDescription = "恢复")
                        }
                    }
                    else -> {}
                }
                IconButton(onClick = onDelete) {
                    Icon(Icons.Default.Delete, contentDescription = "删除")
                }
            }
        }
    }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/downloads/
git commit -m "feat: add DownloadsPage with progress tracking and controls"
```

---

## Task 14: Favorites + History Pages

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/favorites/FavoritesViewModel.kt`
- Modify: `app/src/main/java/com/vidbox/ui/favorites/FavoritesPage.kt`
- Create: `app/src/main/java/com/vidbox/ui/history/HistoryViewModel.kt`
- Modify: `app/src/main/java/com/vidbox/ui/history/HistoryPage.kt`

- [ ] **Step 1: Create FavoritesViewModel + FavoritesPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/favorites/FavoritesViewModel.kt
package com.vidbox.ui.favorites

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
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/favorites/FavoritesPage.kt
package com.vidbox.ui.favorites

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
import com.vidbox.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FavoritesPage(
    navController: NavController,
    viewModel: FavoritesViewModel = viewModel()
) {
    val favorites by viewModel.favorites.collectAsState()

    Scaffold(
        topBar = { TopAppBar(title = { Text("收藏") }) }
    ) { padding ->
        if (favorites.isEmpty()) {
            Box(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Text("暂无收藏", style = MaterialTheme.typography.bodyLarge)
            }
        } else {
            LazyColumn(
                modifier = Modifier.padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(favorites) { fav ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                navController.navigate(Screen.VideoDetail.createRoute(fav.sourceId, fav.videoId))
                            }
                    ) {
                        Row(modifier = Modifier.padding(12.dp)) {
                            AsyncImage(
                                model = fav.coverUrl,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(80.dp)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(fav.title, style = MaterialTheme.typography.titleSmall)
                            }
                            IconButton(onClick = { viewModel.removeFavorite(fav.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "删除")
                            }
                        }
                    }
                }
            }
        }
    }
}
```

- [ ] **Step 2: Create HistoryViewModel + HistoryPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/history/HistoryViewModel.kt
package com.vidbox.ui.history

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

    fun deleteHistory(id: Long) {
        viewModelScope.launch { repository.deleteHistory(id) }
    }

    fun clearHistory() {
        viewModelScope.launch { repository.clearHistory() }
    }
}
```

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/history/HistoryPage.kt
package com.vidbox.ui.history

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
import com.vidbox.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistoryPage(
    navController: NavController,
    viewModel: HistoryViewModel = viewModel()
) {
    val history by viewModel.history.collectAsState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("历史") },
                actions = {
                    if (history.isNotEmpty()) {
                        TextButton(onClick = { viewModel.clearHistory() }) {
                            Text("清空")
                        }
                    }
                }
            )
        }
    ) { padding ->
        if (history.isEmpty()) {
            Box(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Text("暂无观看历史", style = MaterialTheme.typography.bodyLarge)
            }
        } else {
            LazyColumn(
                modifier = Modifier.padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(history) { entry ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                navController.navigate(Screen.VideoDetail.createRoute(entry.sourceId, entry.videoId))
                            }
                    ) {
                        Row(modifier = Modifier.padding(12.dp)) {
                            AsyncImage(
                                model = entry.coverUrl,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(80.dp)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(entry.title, style = MaterialTheme.typography.titleSmall)
                                entry.episodeName?.let {
                                    Text(it, style = MaterialTheme.typography.bodySmall)
                                }
                                if (entry.duration > 0) {
                                    Text(
                                        "观看至 ${formatTime(entry.playbackPosition)} / ${formatTime(entry.duration)}",
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                            IconButton(onClick = { viewModel.deleteHistory(entry.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "删除")
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatTime(ms: Long): String {
    val totalSeconds = ms / 1000
    val hours = totalSeconds / 3600
    val minutes = (totalSeconds % 3600) / 60
    val seconds = totalSeconds % 60
    return if (hours > 0) "%d:%02d:%02d".format(hours, minutes, seconds)
    else "%02d:%02d".format(minutes, seconds)
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/favorites/ app/src/main/java/com/vidbox/ui/history/
git commit -m "feat: add FavoritesPage and HistoryPage with swipe-to-delete"
```

---

## Task 15: Settings Page

**Files:**
- Create: `app/src/main/java/com/vidbox/ui/settings/SettingsViewModel.kt`
- Create: `app/src/main/java/com/vidbox/ui/settings/SettingsPage.kt`
- Create: `app/src/main/java/com/vidbox/ui/settings/SourceEditPage.kt`

- [ ] **Step 1: Create SettingsViewModel**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/settings/SettingsViewModel.kt
package com.vidbox.ui.settings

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
            repository.insert(
                SourceEntity(name = name, type = type, apiUrl = apiUrl, apiKey = apiKey)
            )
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
```

- [ ] **Step 2: Create SettingsPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/settings/SettingsPage.kt
package com.vidbox.ui.settings

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.vidbox.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsPage(
    navController: NavController,
    viewModel: SettingsViewModel = viewModel()
) {
    val sources by viewModel.sources.collectAsState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("设置") },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "返回")
                    }
                }
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Sources section
            item {
                Text(
                    text = "视频源",
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(vertical = 8.dp)
                )
            }

            items(sources) { source ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            navController.navigate(Screen.SourceEdit.createRoute(source.id))
                        }
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(source.name, style = MaterialTheme.typography.titleSmall)
                            Text(
                                text = when (source.type) {
                                    com.vidbox.domain.model.SourceType.MAC_CMS -> "MacCMS"
                                    com.vidbox.domain.model.SourceType.ALIST -> "AList"
                                    com.vidbox.domain.model.SourceType.EMBY -> "Emby"
                                },
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                        Switch(
                            checked = source.isEnabled,
                            onCheckedChange = { enabled ->
                                viewModel.updateSource(source.copy(isEnabled = enabled))
                            }
                        )
                    }
                }
            }

            item {
                Button(
                    onClick = { navController.navigate(Screen.SourceEdit.createRoute()) },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.Add, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("添加视频源")
                }
            }

            // App info
            item {
                Spacer(modifier = Modifier.height(24.dp))
                Text(
                    text = "关于",
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(vertical = 8.dp)
                )
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text("VidBox", style = MaterialTheme.typography.titleSmall)
                        Text("版本 1.0.0", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}
```

- [ ] **Step 3: Create SourceEditPage**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/settings/SourceEditPage.kt
package com.vidbox.ui.settings

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.vidbox.domain.model.SourceType

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SourceEditPage(
    sourceId: Long?,
    navController: NavController,
    viewModel: SettingsViewModel = viewModel()
) {
    var name by remember { mutableStateOf("") }
    var type by remember { mutableStateOf(SourceType.MAC_CMS) }
    var apiUrl by remember { mutableStateOf("") }
    var apiKey by remember { mutableStateOf("") }
    var isEditing by remember { mutableStateOf(false) }

    LaunchedEffect(sourceId) {
        if (sourceId != null) {
            viewModel.getSource(sourceId)?.let { source ->
                name = source.name
                type = source.type
                apiUrl = source.apiUrl
                apiKey = source.apiKey ?: ""
                isEditing = true
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(if (isEditing) "编辑视频源" else "添加视频源") },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "返回")
                    }
                },
                actions = {
                    if (isEditing) {
                        IconButton(onClick = {
                            sourceId?.let { viewModel.deleteSource(it) }
                            navController.popBackStack()
                        }) {
                            Icon(Icons.Default.Delete, contentDescription = "删除")
                        }
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("名称") },
                modifier = Modifier.fillMaxWidth()
            )

            // Type selector
            var typeExpanded by remember { mutableStateOf(false) }
            ExposedDropdownMenuBox(
                expanded = typeExpanded,
                onExpandedChange = { typeExpanded = it }
            ) {
                OutlinedTextField(
                    value = when (type) {
                        SourceType.MAC_CMS -> "MacCMS"
                        SourceType.ALIST -> "AList"
                        SourceType.EMBY -> "Emby"
                    },
                    onValueChange = {},
                    readOnly = true,
                    label = { Text("类型") },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = typeExpanded) },
                    modifier = Modifier.menuAnchor().fillMaxWidth()
                )
                ExposedDropdownMenu(
                    expanded = typeExpanded,
                    onDismissRequest = { typeExpanded = false }
                ) {
                    SourceType.entries.forEach { sourceType ->
                        DropdownMenuItem(
                            text = { Text(sourceType.name) },
                            onClick = {
                                type = sourceType
                                typeExpanded = false
                            }
                        )
                    }
                }
            }

            OutlinedTextField(
                value = apiUrl,
                onValueChange = { apiUrl = it },
                label = { Text("API 地址") },
                modifier = Modifier.fillMaxWidth()
            )

            OutlinedTextField(
                value = apiKey,
                onValueChange = { apiKey = it },
                label = { Text("API 密钥（可选）") },
                modifier = Modifier.fillMaxWidth()
            )

            Button(
                onClick = {
                    if (isEditing && sourceId != null) {
                        viewModel.updateSource(
                            com.vidbox.data.db.entity.SourceEntity(
                                id = sourceId,
                                name = name,
                                type = type,
                                apiUrl = apiUrl,
                                apiKey = apiKey.ifBlank { null }
                            )
                        )
                    } else {
                        viewModel.addSource(name, type, apiUrl, apiKey.ifBlank { null })
                    }
                    navController.popBackStack()
                },
                modifier = Modifier.fillMaxWidth(),
                enabled = name.isNotBlank() && apiUrl.isNotBlank()
            ) {
                Text(if (isEditing) "保存" else "添加")
            }
        }
    }
}
```

- [ ] **Step 4: Add routes to VidBoxNavHost and update HomePage**

Add routes to `VidBoxNavHost.kt`:

```kotlin
composable(Screen.Settings.route) { SettingsPage(navController = navController) }
composable("source/edit/{sourceId?}") { backStackEntry ->
    val sourceId = backStackEntry.arguments?.getString("sourceId")?.toLongOrNull()
    SourceEditPage(sourceId = sourceId, navController = navController)
}
```

Update `HomePage.kt` to show featured content (or navigate to Browse):

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/ui/home/HomePage.kt
package com.vidbox.ui.home

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.vidbox.ui.navigation.Screen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomePage(navController: NavController) {
    Scaffold(
        topBar = { TopAppBar(title = { Text("VidBox") }) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = "欢迎使用 VidBox",
                style = MaterialTheme.typography.headlineMedium
            )
            Spacer(modifier = Modifier.height(16.dp))
            Button(onClick = { navController.navigate(Screen.Browse.route) }) {
                Text("开始浏览")
            }
        }
    }
}
```

- [ ] **Step 5: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/settings/ app/src/main/java/com/vidbox/ui/home/
git commit -m "feat: add SettingsPage with source management and SourceEditPage"
```

---

## Task 16: Storage Permission & File Management

**Files:**
- Create: `app/src/main/java/com/vidbox/util/PermissionHelper.kt`
- Modify: `app/src/main/java/com/vidbox/ui/downloads/DownloadsPage.kt` (add open folder button)

- [ ] **Step 1: Create PermissionHelper**

```kotlin
// vidbox-android/app/src/main/java/com/vidbox/util/PermissionHelper.kt
package com.vidbox.util

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.core.content.ContextCompat

object PermissionHelper {
    fun hasStoragePermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            ContextCompat.checkSelfPermission(
                context, Manifest.permission.WRITE_EXTERNAL_STORAGE
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    fun getStoragePermissionIntent(): Intent {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                data = Uri.parse("package:com.vidbox.app")
            }
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:com.vidbox.app")
            }
        }
    }

    fun openFolder(context: Context, path: String) {
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(Uri.parse(path), "resource/folder")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            // Fallback: open downloads folder with file manager
            val fallback = Intent(Intent.ACTION_VIEW).apply {
                data = Uri.parse("content://com.android.externalstorage.documents/document/primary:Download")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                context.startActivity(fallback)
            } catch (_: Exception) {
                // No file manager available
            }
        }
    }
}
```

- [ ] **Step 2: Add "Open Folder" button to DownloadsPage**

Add to the `DownloadsPage.kt` top bar actions:

```kotlin
actions = {
    IconButton(onClick = {
        val downloadsDir = context.getExternalFilesDir(null)?.resolve("downloads")?.absolutePath
        if (downloadsDir != null) {
            PermissionHelper.openFolder(context, downloadsDir)
        }
    }) {
        Icon(Icons.Default.Folder, contentDescription = "打开下载目录")
    }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/main/java/com/vidbox/util/
git commit -m "feat: add storage permission helper and open download folder"
```

---

## Task 17: Wire Up Download from VideoDetailPage

**Files:**
- Modify: `app/src/main/java/com/vidbox/ui/detail/VideoDetailPage.kt`
- Modify: `app/src/main/java/com/vidbox/ui/detail/VideoDetailViewModel.kt`

- [ ] **Step 1: Add download functionality to VideoDetailViewModel**

Add to `VideoDetailViewModel.kt`:

```kotlin
fun downloadEpisode(episode: Episode) {
    val video = _video.value ?: return
    val source = _source.value ?: return

    viewModelScope.launch {
        val playUrl = resolvePlayUrl(episode)
        val download = com.vidbox.data.db.entity.DownloadEntity(
            sourceId = source.id,
            videoId = video.id,
            title = video.title,
            episodeName = episode.name,
            coverUrl = video.coverUrl,
            m3u8Url = playUrl
        )
        val downloadManager = com.vidbox.download.DownloadManager(getApplication())
        downloadManager.enqueueDownload(download)
    }
}
```

Note: VideoDetailViewModel needs to extend `AndroidViewModel` to access `getApplication()` for DownloadManager.

- [ ] **Step 2: Add download button to episode list items**

Update the episode list item in `VideoDetailPage.kt` to include a download button:

```kotlin
items(video!!.episodes) { episode ->
    ListItem(
        headlineContent = { Text(episode.name) },
        leadingContent = {
            IconButton(onClick = { /* play */ }) {
                Icon(Icons.Default.PlayArrow, contentDescription = "播放")
            }
        },
        trailingContent = {
            IconButton(onClick = { viewModel.downloadEpisode(episode) }) {
                Icon(Icons.Default.Download, contentDescription = "下载")
            }
        }
    )
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/main/java/com/vidbox/ui/detail/
git commit -m "feat: add download button to video detail episode list"
```

---

## Task 18: Final Build Verification

- [ ] **Step 1: Verify project builds**

```bash
cd vidbox-android
./gradlew assembleDebug
```

Expected: BUILD SUCCESSFUL

- [ ] **Step 2: Install and test on device**

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

- [ ] **Step 3: Commit any final fixes**

```bash
git add .
git commit -m "chore: final build verification and fixes"
```
