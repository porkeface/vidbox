# Comet Design Handoff

- Change: vidbox-platform
- Phase: design
- Mode: compact
- Context hash: dbb3cccaa192fcdc0298224a4aa2fe0b723bca9bb1f26c98b3980a8b552b4dc5

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/vidbox-platform/proposal.md

- Source: openspec/changes/vidbox-platform/proposal.md
- Lines: 1-40
- SHA256: c90bd92fecbe442f0126fa5db0c1faa5b4700d20cc20e90afe33cc4cab328376

```md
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
```

## openspec/changes/vidbox-platform/design.md

- Source: openspec/changes/vidbox-platform/design.md
- Lines: 1-121
- SHA256: e7132b18090f482b8651257e11b455d322350c34751f142022b3213916826c39

[TRUNCATED]

```md
## 架构决策

### ADR-001: Web 优先，Rust 独立后端

**决策**：先做 Web 应用（React 前端 + Rust Axum 后端），不做 Tauri 桌面端。

**理由**：
- 用户使用 iPad + Windows + Android，Web 端跨平台最自然
- Rust 后端独立运行，未来可直接嵌入 Tauri（代码复用）
- 开发迭代快，不需要编译桌面安装包

**替代方案**：
- Tauri 桌面端优先 → 被否决，因为 iPad 无法运行 Tauri
- Electron → 太重，不适合个人工具

### ADR-002: MacCMS / TVBox 源直接内置

**决策**：MacCMS 适配器和 TVBox JSON 导入直接内置在核心代码中，不做插件分离。

**理由**：
- 个人使用，不存在分发风险
- 架构越简单越好，不需要插件加载/注册/隔离机制
- 减少不必要的抽象层

### ADR-003: 协议代理播放方案

**决策**：Rust 后端启动 localhost HTTP 代理，将 SMB/WebDAV/本地文件转为 HTTP 流，前端用 `<video>` + hls.js 播放。

**理由**：
- 浏览器原生 `<video>` 支持 HTTP 流，无需额外播放器依赖
- Rust 的 tokio 生态擅长异步 I/O，流式传输性能好
- 统一播放体验，所有协议都走 `<video>` 标签

**替代方案**：
- 内嵌 mpv → 增加包体积和集成复杂度，且 Web 端无法嵌入
- 外部播放器 → 体验割裂

### ADR-004: Alist 作为网盘统一入口

**决策**：不自己对接每个网盘 API，通过 Alist REST API 统一接入。

**理由**：
- Alist 支持 30+ 网盘，已有 49.6k stars
- 统一的 `/api/fs/list` + `/api/fs/get` 接口
- 用户只需在 Alist 中配置网盘账号

### ADR-005: SQLite 本地存储

**决策**：使用 SQLite 存储源配置、播放历史、收藏等用户数据。

**理由**：
- 单文件数据库，零运维
- sqlx 异步驱动，与 Axum 生态契合
- 未来迁移到 PostgreSQL 方便（SQL 兼容性好）

## 数据流

```
用户操作 → React 前端 → HTTP API → Axum 后端 → 源适配器 → 外部视频源
                                         ↓
                                    SQLite (缓存/用户数据)
                                         ↓
视频播放 ← HTTP 流 ← 协议代理 ← 源返回的播放地址
```

## 项目结构

```
vidbox/
├── packages/
│   └── core/                    # @vidbox/core — 前后端共享类型
│       └── src/
│           ├── models/          # VideoItem, SourceConfig, etc.
│           └── types/           # 共享 TypeScript 类型
│
├── apps/
│   └── web/                     # Web 应用
│       ├── server/              # Rust Axum 后端
│       │   ├── src/
│       │   │   ├── main.rs
```

Full source: openspec/changes/vidbox-platform/design.md

## openspec/changes/vidbox-platform/tasks.md

- Source: openspec/changes/vidbox-platform/tasks.md
- Lines: 1-78
- SHA256: 2dd763d7928e5c163703fb86669c19b1812287511e741c99180b2d2c1fc22dc2

```md
## 任务清单

### Phase 1：项目脚手架

- [ ] 初始化 pnpm monorepo（pnpm-workspace.yaml, turbo.json）
- [ ] 创建 Rust Axum 后端项目（Cargo.toml, main.rs）
- [ ] 创建 React 前端项目（Vite + TypeScript + shadcn/ui）
- [ ] 创建 @vidbox/core 共享类型包
- [ ] 配置开发环境（前后端联调、热更新）

### Phase 2：核心数据模型与适配器接口

- [ ] 定义统一数据模型（VideoItem, VideoDetail, PlaySource, Episode, Category）
- [ ] 定义源配置模型（SourceConfig discriminated union）
- [ ] 定义源适配器 trait（SourceAdapter: test_connection, get_categories, get_video_list, search, get_video_detail）
- [ ] 实现 SQLite 数据库 schema（sources, favorites, watch_history, cache）

### Phase 3：MacCMS 源适配器

- [ ] 实现 MacCMS JSON API 请求（/api.php/provide/vod/）
- [ ] 实现 vod_play_url 三层分隔符解析（$$$ > # > $）
- [ ] 实现分类、列表、搜索、详情的完整适配
- [ ] 处理 Cloudflare 反爬（User-Agent + Cookie 缓存 + 检测弹窗）

### Phase 4：Emby/Jellyfin 源适配器

- [ ] 实现 Emby/Jellyfin 认证（API Key / AccessToken）
- [ ] 实现媒体库列表获取（/Library/VirtualFolders）
- [ ] 实现媒体项查询（/Users/{Id}/Items）
- [ ] 实现播放流地址获取（/Videos/{Id}/stream）

### Phase 5：Alist 网盘适配器

- [ ] 实现 Alist 认证（/api/auth/login）
- [ ] 实现文件列表（/api/fs/list）
- [ ] 实现播放链接获取（/api/fs/get → raw_url）

### Phase 6：协议代理与本地文件

- [ ] 实现本地文件扫描（遍历目录，识别视频文件）
- [ ] 实现 WebDAV 协议适配（dav-client）
- [ ] 实现 SMB 协议适配（smb-client）
- [ ] 实现 localhost HTTP 代理（将非 HTTP 协议转为 HTTP 流）

### Phase 7：前端 UI — 源管理

- [ ] 源列表页（显示已添加的源，启用/禁用）
- [ ] 添加源表单（按类型显示不同配置项）
- [ ] 源连接测试
- [ ] biu/TVBox/legado 格式导入

### Phase 8：前端 UI — 浏览与搜索

- [ ] 首页（源选择 + 分类入口）
- [ ] 分类页（视频网格 + 分页）
- [ ] 视频详情页（封面 + 多线路 + 选集）
- [ ] 搜索功能（跨源搜索 + 结果聚合）

### Phase 9：前端 UI — 播放器

- [ ] 视频播放器组件（hls.js + <video>）
- [ ] 播放控制栏（播放/暂停、进度、音量、全屏）
- [ ] 选集面板（剧集列表 + 线路切换）
- [ ] 播放进度记录（精确到秒的续播）

### Phase 10：用户数据

- [ ] 播放历史记录
- [ ] 收藏功能
- [ ] 续播功能（自动跳转到上次播放位置）

### Phase 11：API 路由与联调

- [ ] 源管理 API（CRUD + 测试连接）
- [ ] 视频数据 API（分类、列表、搜索、详情）
- [ ] 播放代理 API（resolve_play_url + stream proxy）
- [ ] 用户数据 API（历史、收藏）
- [ ] 前后端联调
```

