# VidBox

一个聚合多视频源的跨平台在线播放与下载客户端，基于 Tauri 2.0 + React + Rust 构建。

## 功能

- 🎬 **多源聚合** — 支持 MacCMS 采集站、Emby/Jellyfin 媒体服务器、Alist 文件服务器
- 🔍 **全局搜索** — 跨所有已启用源并行搜索，自动去重
- 📺 **HLS 流播放** — hls.js 播放 m3u8 流，自动提取 HTML 页面中的视频地址
- 📥 **视频下载** — 画质选择、4 路并发分片下载、自动重试、ffmpeg 转封装为 MP4
- 📴 **离线播放** — 下载完成后可离线播放
- ❤️ **收藏夹** — 收藏喜欢的视频，快速访问
- 📋 **观看记录** — 自动保存播放进度（10 秒间隔），断点续播
- 🔒 **SSRF 防护** — 阻止访问内网地址，保障安全
- 🖥️ **跨平台** — 支持 Android、Windows、macOS

## 技术栈

### 前端

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 19 | UI 框架 |
| TypeScript | — | 类型安全 |
| Vite | 6 | 构建工具 |
| TailwindCSS | 3.4 | 样式（暗色玻璃拟态主题） |
| React Router | v7 | 路由 |
| Zustand | 5 | 客户端状态管理 |
| TanStack React Query | 5 | 服务端状态管理 |
| hls.js | 1.5 | HLS 流播放 |
| Tauri API | v2 | 原生 IPC 调用 |

### 后端（Rust / Tauri）

| 技术 | 版本 | 用途 |
|------|------|------|
| Tauri | 2.0 | 跨平台框架 |
| rusqlite | 0.31 | SQLite 数据库 |
| reqwest | 0.12 | HTTP 客户端 |
| tokio | — | 异步运行时 |
| serde | — | 序列化/反序列化 |

### 独立服务端（Axum）

| 技术 | 版本 | 用途 |
|------|------|------|
| Axum | 0.8 | Web 框架 |
| sqlx | 0.8 | 异步 SQLite |
| tower-http | 0.6 | CORS、静态文件 |

## 架构

```
vidbox/
├── packages/core/              # 共享 TypeScript 类型
│
└── apps/web/
    ├── client/                 # Tauri 2.0 应用
    │   ├── src/                #   React 前端
    │   │   ├── api/            #     Tauri IPC 封装
    │   │   ├── hooks/          #     React Query hooks
    │   │   ├── stores/         #     Zustand 状态
    │   │   ├── pages/          #     页面组件
    │   │   └── components/     #     通用组件
    │   │
    │   └── src-tauri/          #   Rust 后端
    │       └── src/
    │           ├── commands/   #     Tauri 命令（21 个）
    │           ├── source/     #     视频源适配器
    │           └── db.rs       #     SQLite 数据库
    │
    └── server/                 # 独立 Axum 服务端（可选）
```

## 视频源适配器

采用策略模式，通过 `SourceAdapter` trait 统一接口：

| 适配器 | 支持的源类型 | 说明 |
|--------|-------------|------|
| MacCMS | MacCMS 采集站 | 解析 JSON API，处理分集 URL |
| Emby | Emby / Jellyfin | Token 认证，虚拟文件夹分类 |
| Alist | Alist 文件服务器 | 目录浏览，按扩展名过滤视频 |

首次启动自动配置 7 个默认 MacCMS 采集源。

## 数据库

SQLite 4 张表：

| 表 | 说明 |
|-----|------|
| `sources` | 视频源配置（名称、类型、API 地址、启用状态） |
| `favorites` | 收藏（源 ID + 视频 ID 唯一约束） |
| `watch_history` | 观看记录（播放进度、剧集索引） |
| `downloads` | 下载任务（状态、进度、速度、画质） |

## 下载系统

下载引擎是项目核心模块（1600+ 行 Rust 代码）：

1. **画质选择** — 解析 m3u8 主播放列表，展示可用画质
2. **并发下载** — 4 路并发分片下载，每片 3 次重试
3. **进度追踪** — 独立 tokio 任务每 2 秒上报进度
4. **转封装** — ffmpeg 将 TS 合并为 MP4（codec copy，不重编码）
5. **降级策略** — ffmpeg 不可用时保留 .ts 文件
6. **分片校验** — 拒绝小于 16 字节或内容为 HTML 的无效分片
7. **SSRF 防护** — 阻止 localhost、内网 IP、回环地址

## 页面

| 路径 | 页面 | 说明 |
|------|------|------|
| `/` | 浏览 | 源选择、分类、搜索、视频网格 |
| `/watch/:sourceId/:videoId` | 播放 | 视频详情、HLS 播放器、剧集列表、下载 |
| `/favorites` | 收藏 | 收藏的视频列表 |
| `/history` | 历史 | 观看记录，断点续播 |
| `/downloads` | 下载 | 下载队列管理（需解锁） |
| `/play-offline` | 离线播放 | 本地文件播放 |
| `/settings` | 设置 | 视频源管理 |

## 响应式设计

- **桌面端** — 顶部导航栏，播放页双栏布局（左侧播放器、右侧剧集）
- **移动端** — 底部标签栏，触摸友好的交互目标尺寸

## 构建

### 前置要求

- Node.js 20+
- pnpm 9
- Rust stable
- Android SDK 34 + NDK 27.2（构建 Android）

### 开发

```bash
# 安装依赖
pnpm install

# 启动开发服务（前端 + Tauri）
pnpm dev

# 构建前端
pnpm build
```

### Android 构建

```bash
# 通过 GitHub Actions 构建（推荐）
# 手动触发 .github/workflows/build-android.yml

# 或本地构建
pnpm tauri android build
```

### 桌面构建

```bash
pnpm tauri build
```

## 项目配置

| 配置项 | 值 |
|--------|-----|
| Application ID | `com.vidbox.app` |
| 窗口尺寸 | 1280×800 |
| Android Min SDK | 24（Android 7.0） |
| 包管理器 | pnpm 9 |
| Monorepo | Turborepo 2 |

## License

Private project.
