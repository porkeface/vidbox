# VidBox

一个聚合多视频源的 Android 在线播放与下载客户端，支持 m3u8 切片流下载、多源择优、离线播放。

## 功能

- 🎬 **多源聚合** — 支持 MacCMS 等视频源，内置 7 个默认采集接口
- 🔍 **搜索浏览** — 按源浏览、关键词搜索，2 列瀑布流展示
- 📥 **视频下载** — m3u8 切片流下载，自动选择最快源，支持跨源容错
- 🔄 **TS→MP4 转封装** — 使用 Android 原生 MediaExtractor/MediaMuxer，无需 ffmpeg
- 📺 **在线/离线播放** — ExoPlayer + HLS 支持，手势控制（双击快进/快退、滑动 seek）
- ❤️ **收藏夹** — 收藏喜欢的视频，快速访问
- 📋 **观看记录** — 自动记录播放进度和时长
- ⚙️ **源管理** — 添加、编辑、启用/禁用、删除视频源

## 技术栈

| 类别 | 技术 | 版本 |
|------|------|------|
| 语言 | Kotlin | 1.9.20 |
| UI 框架 | Jetpack Compose + Material 3 | BOM 2024.02.00 |
| 导航 | Compose Navigation | 2.7.6 |
| 本地数据库 | Room | 2.6.1 |
| 网络 | Retrofit + OkHttp | 2.9.0 / 4.12.0 |
| JSON | Gson | 2.10.1 |
| 视频播放 | ExoPlayer (Media3) | 1.2.1 |
| 图片加载 | Coil | 2.5.0 |
| 权限 | Accompanist Permissions | 0.34.0 |
| 构建 | Gradle (Kotlin DSL) + AGP | 8.2.0 |

## 架构

单模块 MVVM 架构，三层分离：

```
app/src/main/java/com/vidbox/
├── app/                    # 应用层
│   ├── MainActivity.kt     # 单 Activity 入口
│   ├── VidBoxApp.kt        # Application（Coil 全局配置）
│   ├── download/           # 下载系统（前台服务 + m3u8 解析 + 转封装）
│   ├── player/             # ExoPlayer 封装
│   └── ui/                 # Compose 页面与组件
│
├── data/                   # 数据层
│   ├── db/                 # Room 数据库（4 张表）
│   ├── network/            # Retrofit 网络层
│   └── repository/         # 仓库层（Flow 响应式）
│
└── domain/                 # 领域层
    ├── model/              # 领域模型
    └── adapter/            # 视频源适配器（策略模式）
```

## 页面导航

| 页面 | 说明 |
|------|------|
| 首页 | 欢迎页，点击进入浏览 |
| 浏览 | 搜索栏 + 源选择器 + 视频网格 |
| 详情 | 封面、简介、剧集列表（播放/下载/收藏） |
| 播放器 | 全屏播放，手势控制 |
| 下载 | 下载队列，进度条，暂停/恢复/删除 |
| 收藏 | 收藏的视频列表 |
| 历史 | 观看记录，含播放进度 |
| 设置 | 视频源管理，添加/编辑源 |

## 构建

```bash
# 调试版
./gradlew assembleDebug

# 发布版（需配置签名）
./gradlew assembleRelease
```

**环境要求：**
- JDK 17
- Android SDK 34
- Kotlin 1.9.20

## 下载系统

下载系统是本项目的核心亮点：

1. **前台服务** — 使用 `Foreground Service` 保证后台下载不被杀死
2. **多源择优** — 下载时自动搜索其他源的同名视频，速度测试后选择最快源
3. **跨源容错** — 主源失败时自动切换备用源（`altUrls` 机制）
4. **并发控制** — 最多 3 个同时下载，指数退避重试（5s→60s 上限）
5. **原生转封装** — TS→MP4 使用 Android MediaExtractor + MediaMuxer，零额外依赖

## 权限

| 权限 | 用途 |
|------|------|
| `INTERNET` | 网络访问 |
| `POST_NOTIFICATIONS` | 下载进度通知（Android 13+） |
| `FOREGROUND_SERVICE` | 后台下载服务 |
| `WAKE_LOCK` | 下载时保持 CPU 唤醒 |

## 项目配置

| 配置项 | 值 |
|--------|-----|
| Application ID | `com.vidbox.app` |
| Min SDK | 24（Android 7.0） |
| Target SDK | 34（Android 14） |
| 版本 | 1.0.0 |

## License

Private project.
