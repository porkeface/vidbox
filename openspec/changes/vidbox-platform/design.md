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
│       │   │   ├── routes/      # API 路由
│       │   │   ├── source/      # 源适配器
│       │   │   │   ├── mod.rs
│       │   │   │   ├── traits.rs
│       │   │   │   ├── maccms.rs
│       │   │   │   ├── emby.rs
│       │   │   │   ├── alist.rs
│       │   │   │   ├── webdav.rs
│       │   │   │   ├── smb.rs
│       │   │   │   └── local.rs
│       │   │   ├── player/      # 协议代理
│       │   │   ├── db/          # SQLite
│       │   │   └── config/
│       │   └── Cargo.toml
│       │
│       └── client/              # React 前端
│           ├── src/
│           │   ├── components/
│           │   ├── hooks/
│           │   ├── stores/
│           │   └── lib/
│           ├── package.json
│           └── vite.config.ts
│
├── package.json                 # monorepo root
├── pnpm-workspace.yaml
└── turbo.json
```

## 技术栈

| 层 | 技术 |
|---|---|
| 前端框架 | React 19 + TypeScript + Vite |
| UI 库 | shadcn/ui + Tailwind CSS |
| 状态管理 | Zustand (客户端) + TanStack Query (服务端缓存) |
| 后端框架 | Rust Axum |
| HTTP 客户端 | reqwest (Rust) |
| 数据库 | SQLite (sqlx) |
| 视频播放 | hls.js + <video> |
| Monorepo | pnpm workspace + Turborepo |
