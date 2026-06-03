## Why

个人使用场景下，需要一个统一的视频资源聚合平台，将分散在不同来源（MacCMS 站点、Emby/Jellyfin 媒体服务器、Alist 网盘、WebDAV/SMB/NAS、本地文件）的视频资源整合到一个界面浏览和播放。现有工具（VidHub、TVBox）要么绑定特定平台，要么需要复杂的配置。VidBox 目标是 Web 优先、多源内置、开箱即用的个人视频聚合方案。

## What Changes

- 新建完整的 Web 应用项目：React 19 前端 + Rust (Axum) 后端
- 实现统一的源适配器架构，支持 MacCMS/TVBox/Emby/Jellyfin/Alist/WebDAV/SMB/本地文件
- 实现协议代理播放（SMB/WebDAV/本地文件 → HTTP 流）+ HLS 直接播放
- 实现统一的浏览/搜索/播放 UI
- 实现源配置管理（添加/删除/启用/导入导出）
- 实现用户数据（播放历史、收藏、续播进度）
- 本机 localhost 部署，后续可扩展到 NAS/Docker

## Capabilities

### New Capabilities

- `source-management`: 视频源的添加、删除、启用/禁用、配置管理、biu/TVBox/legado 格式导入
- `maccms-adapter`: MacCMS 站点的 JSON API 对接（/api.php/provide/vod/），含分类、列表、搜索、详情
- `emby-adapter`: Emby/Jellyfin 媒体服务器的 REST API 对接，含媒体库浏览、播放流获取
- `alist-adapter`: Alist 网盘聚合的 REST API 对接，统一访问 30+ 网盘
- `protocol-adapter`: WebDAV/SMB/本地文件的协议适配，含文件浏览和流式播放
- `video-browse`: 统一的视频浏览体验（分类、列表、网格、详情页）
- `video-search`: 跨源搜索，聚合所有已启用源的结果
- `video-player`: 视频播放器（hls.js + <video> + 协议代理桥接）
- `user-data`: 播放历史、收藏、续播进度的本地持久化
- `frontend-ui`: React 19 + shadcn/ui 前端界面（首页、分类、详情、播放、设置）

### Modified Capabilities

（无，这是全新项目）

## Impact

- **新建项目结构**：pnpm monorepo（packages/core + apps/web）
- **后端依赖**：Rust (axum, reqwest, tokio, sqlx, serde)
- **前端依赖**：React 19, Vite, shadcn/ui, TanStack Query, Zustand, hls.js
- **数据库**：SQLite（本地存储源配置、用户数据）
- **运行环境**：本机 localhost，Rust 后端 + Vite 前端 dev server
