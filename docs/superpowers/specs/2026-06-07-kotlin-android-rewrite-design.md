---
comet_change: kotlin-android-rewrite
role: technical-design
canonical_spec: openspec
---

# Kotlin Android Rewrite - Technical Design

## Architecture

**方案**: 单模块 MVVM

```
app/src/main/java/com/vidbox/
├── MainActivity.kt
├── VidBoxApp.kt              # Application 类
├── ui/
│   ├── theme/                 # Material 3 主题
│   ├── navigation/            # Compose Navigation
│   ├── home/                  # 首页
│   ├── browse/                # 浏览页
│   ├── player/                # 播放器页面
│   ├── downloads/             # 下载管理页
│   ├── favorites/             # 收藏页
│   ├── history/               # 历史页
│   ├── settings/              # 设置页
│   └── components/            # 通用组件
├── data/
│   ├── db/                    # Room 数据库、DAO
│   ├── network/               # Retrofit 接口
│   └── repository/            # Repository 实现
├── domain/
│   ├── model/                 # 数据模型（data class）
│   └── adapter/               # 视频源适配器接口
├── player/                    # ExoPlayer 封装
├── download/                  # 下载管理（WorkManager）
└── util/                      # 工具类
```

**项目位置**: `D:\codeProject\vidbox\vidbox-android\`（独立目录）

## Data Layer

### Room Entities

```kotlin
@Entity(tableName = "sources")
data class Source(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val type: SourceType,       // MAC_CMS, ALIST, EMBY
    val apiUrl: String,
    val apiKey: String? = null,
    val isEnabled: Boolean = true,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "favorites")
data class Favorite(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val coverUrl: String?,
    val addedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "history")
data class History(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val coverUrl: String?,
    val episodeName: String?,
    val playbackPosition: Long = 0,
    val duration: Long = 0,
    val watchedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "downloads")
data class Download(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sourceId: Long,
    val videoId: String,
    val title: String,
    val episodeName: String,
    val coverUrl: String?,
    val filePath: String?,
    val status: DownloadStatus,
    val progress: Float = 0f,
    val totalBytes: Long = 0,
    val downloadedBytes: Long = 0,
    val createdAt: Long = System.currentTimeMillis()
)
```

### Repository Pattern

每个 Repository 封装单一数据源访问，ViewModel 通过构造函数注入：

```kotlin
class SourceRepository(private val sourceDao: SourceDao) {
    fun getAll(): Flow<List<Source>> = sourceDao.getAllFlow()
    suspend fun getById(id: Long): Source? = sourceDao.getById(id)
    suspend fun insert(source: Source): Long = sourceDao.insert(source)
    suspend fun update(source: Source) = sourceDao.update(source)
    suspend fun delete(id: Long) = sourceDao.delete(id)
}
```

## Source Adapter Architecture

Interface + Sealed Class + Factory 模式：

```kotlin
sealed class VideoItem {
    abstract val id: String
    abstract val title: String
    abstract val coverUrl: String?
}

data class MovieVideo(
    override val id: String,
    override val title: String,
    override val coverUrl: String?,
    val description: String?,
    val episodes: List<Episode>
) : VideoItem()

data class Episode(
    val id: String,
    val name: String,
    val playUrl: String,
    val sortOrder: Int
)

interface SourceAdapter {
    val sourceType: SourceType
    suspend fun getCategories(source: Source): List<Category>
    suspend fun getVideoList(source: Source, categoryId: String?, page: Int): VideoListResult
    suspend fun search(source: Source, query: String, page: Int): VideoListResult
    suspend fun getVideoDetail(source: Source, videoId: String): MovieVideo
    suspend fun resolvePlayUrl(source: Source, episode: Episode): String
}

object SourceAdapterFactory {
    fun create(type: SourceType): SourceAdapter = when (type) {
        SourceType.MAC_CMS -> MacCmsAdapter()
        SourceType.ALIST -> AListAdapter()
        SourceType.EMBY -> EmbyAdapter()
    }
}
```

## Download & TS-to-MP4 Conversion

### Flow

```
用户点击下载
    → DownloadWorker 启动（WorkManager）
    → 解析 m3u8 获取 TS 分段列表
    → 并发下载 TS 分段（5 并发，OkHttp）
    → 按顺序合并为单个 TS 文件
    → 尝试 MediaExtractor + MediaMuxer 转换
        → 成功：输出 MP4
        → 失败：尝试 ffmpeg-kit (JNI)
            → 成功：输出 MP4
            → 失败：保留 TS 文件
    → 更新 Room 数据库状态为 COMPLETED
    → 发送通知
```

### DownloadWorker

```kotlin
class DownloadWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val downloadId = inputData.getLong("download_id", -1)
        val download = downloadRepository.getById(downloadId) ?: return Result.failure()

        try {
            downloadRepository.updateStatus(downloadId, DownloadStatus.DOWNLOADING)
            val segments = parseM3u8(download.m3u8Url)
            val tempDir = getTempDir(downloadId)

            // 并发下载（5 并发）
            downloadSegments(segments, tempDir) { downloaded, total ->
                downloadRepository.updateProgress(downloadId, downloaded.toFloat() / total)
            }

            // 合并
            val tsFile = mergeSegments(tempDir, downloadId)

            // 转换
            downloadRepository.updateStatus(downloadId, DownloadStatus.CONVERTING)
            val outputFile = convertToMp4(tsFile, downloadId)

            // 清理
            tempDir.deleteRecursively()
            if (outputFile != tsFile) tsFile.delete()

            downloadRepository.complete(downloadId, outputFile.absolutePath)
            return Result.success()
        } catch (e: Exception) {
            downloadRepository.updateStatus(downloadId, DownloadStatus.FAILED)
            return Result.retry()
        }
    }

    private suspend fun convertToMp4(tsFile: File, downloadId: Long): File {
        // 1. MediaExtractor + MediaMuxer
        try {
            val mp4File = getOutputFile(downloadId, "mp4")
            MediaConverter.convert(tsFile, mp4File)
            return mp4File
        } catch (e: Exception) {}

        // 2. ffmpeg-kit JNI 后备
        try {
            val mp4File = getOutputFile(downloadId, "mp4")
            FFmpegKit.execute("-i ${tsFile.absolutePath} -c copy -movflags +faststart ${mp4File.absolutePath}")
            return mp4File
        } catch (e: Exception) {}

        // 3. 都失败，保留 TS
        return tsFile
    }
}
```

## Player

### ExoPlayer Wrapper

```kotlin
class VidBoxPlayer(private val context: Context) {
    private var player: ExoPlayer? = null

    fun initialize(): ExoPlayer {
        return ExoPlayer.Builder(context)
            .setHandleAudioBecomingNoisy(true)
            .setSeekBackIncrementMs(10_000)
            .setSeekForwardIncrementMs(10_000)
            .build()
            .also { player = it }
    }

    fun playHls(url: String, startPosition: Long = 0) {
        val mediaItem = MediaItem.Builder().setUri(url).setStartPositionMs(startPosition).build()
        player?.setMediaItem(mediaItem)
        player?.prepare()
        player?.playWhenReady = true
    }

    fun playLocal(filePath: String, startPosition: Long = 0) {
        val uri = Uri.fromFile(File(filePath))
        val mediaItem = MediaItem.Builder().setUri(uri).setStartPositionMs(startPosition).build()
        player?.setMediaItem(mediaItem)
        player?.prepare()
        player?.playWhenReady = true
    }

    fun release() { player?.release(); player = null }
}
```

### Gesture Controls

- 双击左侧：后退 10 秒
- 双击右侧：前进 10 秒
- 左侧垂直滑动：亮度调节
- 右侧垂直滑动：音量调节
- 水平滑动：快进/快退

## Navigation & UI

### Route Definition

```kotlin
sealed class Screen(val route: String) {
    object Home : Screen("home")
    object Browse : Screen("browse")
    object Search : Screen("search/{query}")
    object VideoDetail : Screen("video/{sourceId}/{videoId}")
    object Player : Screen("player?url={url}&title={title}&isLocal={isLocal}")
    object Downloads : Screen("downloads")
    object Favorites : Screen("favorites")
    object History : Screen("history")
    object Settings : Screen("settings")
    object SourceEdit : Screen("source/edit/{sourceId?}")
}
```

### Bottom Navigation

5 个 Tab：Home、Browse、Downloads、Favorites、History

## Key Dependencies

```kotlin
// UI
implementation("androidx.compose.material3:material3:1.2.0")
implementation("androidx.navigation:navigation-compose:2.7.0")
implementation("io.coil-kt:coil-compose:2.5.0")

// Player
implementation("androidx.media3:media3-exoplayer:1.2.0")
implementation("androidx.media3:media3-exoplayer-hls:1.2.0")
implementation("androidx.media3:media3-ui:1.2.0")

// Data
implementation("androidx.room:room-runtime:2.6.0")
implementation("androidx.room:room-ktx:2.6.0")
ksp("androidx.room:room-compiler:2.6.0")

// Network
implementation("com.squareup.retrofit2:retrofit:2.9.0")
implementation("com.squareup.retrofit2:converter-gson:2.9.0")
implementation("com.squareup.okhttp3:okhttp:4.12.0")

// Background
implementation("androidx.work:work-runtime-ktx:2.9.0")

// ffmpeg JNI fallback
implementation("com.arthenica:ffmpeg-kit-full:6.0-2")
```

## Testing Strategy

| Layer | Type | Tool | Target |
|-------|------|------|--------|
| Data | Unit | JUnit + Room in-memory | Repository, DAO |
| Adapter | Unit | JUnit + MockWebServer | MacCMS/AList/Emby |
| Download | Integration | WorkManager testing | DownloadWorker |
| Player | Integration | ExoPlayer test | Play, pause, seek |
| UI | UI Test | Compose Testing | Key pages |

## Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| MediaExtractor codec support | Conversion fails | ffmpeg-kit JNI fallback, keep TS |
| ffmpeg-kit size (~30MB) | APK bloat | Use `ffmpeg-kit-min` |
| ExoPlayer memory | Large file lag | Configure buffer limits |
| WorkManager killed | Download中断 | Resume from checkpoint |
| Android version permission差异 | Feature break | Per-version permission handling |
