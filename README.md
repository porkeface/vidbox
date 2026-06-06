# VidBox

一个聚合多视频源的在线播放与下载客户端，支持 m3u8 切片流下载、画质选择、离线播放。

## 功能

- 🎬 **多源聚合** — 支持 MacCMS、Emby、Jellyfin、Alist 等视频源
- 📥 **视频下载** — 支持 m3u8 切片流下载、多画质选择、断点续传
- 🎯 **画质选择** — 自动探测 m3u8 主播放列表，支持手动选择画质
- 📺 **离线播放** — 下载完成后可离线播放（自动 TS→MP4 转封装）
- ❤️ **收藏与历史** — 收藏夹、观看记录、播放进度记忆
- 🔒 **安全防护** — SSRF 防护（屏蔽内网地址）

## 技术栈

### 前端

| 技术 | 用途 |
|------|------|
| React 19 | UI 框架 |
| TypeScript | 类型安全 |
| Vite 6 | 构建工具 |
| TailwindCSS 3.4 | 样式 |
| React Router v7 | 路由 |
| Zustand | 状态管理 |
| TanStack React Query | 服务端状态管理 |
| hls.js | HLS 流播放 |

### 后端

| 技术 | 用途 |
|------|------|
| Rust | 后端语言 |
| Axum 0.8 | Web 框架 |
| SQLite (sqlx) | 数据库 |
| reqwest | HTTP 客户端 |
| tokio | 异步运行时 |

## 项目结构

```
vidbox/
├── apps/web/
│   ├── client/                # React 前端
│   │   ├── src/
│   │   │   ├── api/           # API 调用层
│   │   │   ├── components/    # UI 组件
│   │   │   │   └── video/     # 视频播放器
│   │   │   ├── hooks/         # React Query hooks
│   │   │   ├── pages/         # 页面组件
│   │   │   ├── stores/        # Zustand 状态
│   │   │   └── utils/         # 工具函数
│   │   ├── package.json
│   │   └── vite.config.ts
│   └── server/                # Rust 后端
│       ├── src/
│       │   ├── routes/        # API 路由
│       │   ├── source/        # 视频源适配器
│       │   ├── db/            # 数据库层
│       │   └── main.rs
│       └── Cargo.toml
```

## 快速开始

### 环境要求

- **Node.js** >= 18
- **Rust** >= 1.75
- **ffmpeg**（可选，用于 TS→MP4 转封装）

### 安装与运行

```bash
# 1. 克隆项目
git clone https://github.com/porkeface/vidbox.git
cd vidbox

# 2. 启动后端
cd apps/web/server
cargo run

# 3. 启动前端（新终端）
cd apps/web/client
npm install
npm run dev
```

访问 http://localhost:5173

### 下载功能

下载功能默认隐藏，需要在 **设置页面** 点击版本号 5 次解锁。

## 分支说明

| 分支 | 用途 |
|------|------|
| `main` | 稳定版本 |
| `tauri-android` | Android App 开发（Tauri 2.0） |

## 路线图

- [x] MacCMS 视频源支持
- [x] Emby/Jellyfin 视频源支持
- [x] Alist 视频源支持
- [x] m3u8 下载与画质选择
- [x] TS→MP4 自动转封装
- [x] 离线播放
- [ ] Android App（Tauri 2.0 + ffmpeg-kit）
- [ ] WebDAV/SMB 视频源
- [ ] 批量下载
- [ ] 下载速度限制

## 许可证

MIT
