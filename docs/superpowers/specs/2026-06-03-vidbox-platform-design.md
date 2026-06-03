---
comet_change: vidbox-platform
role: technical-design
canonical_spec: openspec
---

# VidBox 技术设计文档

## 1. 架构总览

```
┌─────────────────────────────────────────────────────────┐
│                   React 19 SPA (Vite)                   │
│  Zustand + TanStack Query + shadcn/ui + hls.js          │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP (fetch)
                        ▼
┌─────────────────────────────────────────────────────────┐
│                    Axum HTTP Server                      │
│                                                         │
│  /api/sources      — 源 CRUD + 测试连接                 │
│  /api/videos       — 分类/列表/搜索/详情                 │
│  /api/proxy/stream — 协议代理播放                        │
│  /api/user         — 历史/收藏                          │
│                                                         │
│  ┌─────────────────────────────────────────────────┐    │
│  │           SourceAdapter (trait)                  │    │
│  │  MacCMS | Emby | Alist | WebDAV | SMB | Local   │    │
│  └─────────────────────────────────────────────────┘    │
│                                                         │
│  ┌─────────────────────────────────────────────────┐    │
│  │           Protocol Proxy (内嵌)                  │    │
│  │  SMB/WebDAV/Local → HTTP StreamBody             │    │
│  └─────────────────────────────────────────────────┘    │
│                                                         │
│  ┌─────────────────────────────────────────────────┐    │
│  │           SQLite (sqlx)                         │    │
│  │  sources | favorites | watch_history | cache    │    │
│  └─────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

**技术栈**：

| 层 | 技术 | 版本 |
|---|---|---|
| 前端框架 | React + TypeScript + Vite | React 19 |
| UI 库 | shadcn/ui + Tailwind CSS | latest |
| 状态管理 | Zustand (客户端) + TanStack Query (服务端缓存) | latest |
| 后端框架 | Rust Axum | 0.8+ |
| HTTP 客户端 | reqwest | 0.12+ |
| 数据库 | SQLite (sqlx) | 0.8+ |
| 异步运行时 | tokio | 1.x |
| 视频播放 | hls.js + \<video\> | latest |
| Monorepo | pnpm workspace + Turborepo | latest |

## 2. 数据模型

### 2.1 源类型与配置

```typescript
enum SourceType {
  MacCMS = 'maccms',
  Emby = 'emby',
  Jellyfin = 'jellyfin',
  Alist = 'alist',
  WebDAV = 'webdav',
  SMB = 'smb',
  Local = 'local',
}

type SourceConfig =
  | { type: SourceType.MacCMS; baseUrl: string; userAgent?: string }
  | { type: SourceType.Emby | SourceType.Jellyfin; serverUrl: string; apiKey: string; userId: string }
  | { type: SourceType.Alist; serverUrl: string; token: string; rootPath: string }
  | { type: SourceType.WebDAV; url: string; username?: string; password?: string }
  | { type: SourceType.SMB; host: string; share: string; username?: string; password?: string; path: string }
  | { type: SourceType.Local; rootPath: string };
```

### 2.2 统一视频模型

```typescript
interface VideoItem {
  id: string;           // 源内唯一 ID
  sourceId: string;     // 所属源 ID
  title: string;
  coverUrl?: string;
  year?: number;
  type?: string;        // 电影/连续剧/综艺/动漫
  area?: string;
  director?: string;
  actors?: string[];
  description?: string;
  rating?: number;
  status?: string;
  tags?: string[];
  updatedAt?: number;
}

interface PlaySource {
  name: string;
  episodes: Episode[];
}

interface Episode {
  name: string;
  url: string;
}

interface VideoDetail extends VideoItem {
  playSources: PlaySource[];
}
```

### 2.3 数据库 Schema

```sql
CREATE TABLE sources (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,
    config      TEXT NOT NULL,       -- JSON serialized SourceConfig
    enabled     INTEGER NOT NULL DEFAULT 1,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
);

CREATE TABLE favorites (
    id          TEXT PRIMARY KEY,
    source_id   TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    video_id    TEXT NOT NULL,
    title       TEXT NOT NULL,
    cover_url   TEXT,
    video_type  TEXT,
    added_at    INTEGER NOT NULL,
    UNIQUE(source_id, video_id)
);

CREATE TABLE watch_history (
    id            TEXT PRIMARY KEY,
    source_id     TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    video_id      TEXT NOT NULL,
    title         TEXT NOT NULL,
    cover_url     TEXT,
    episode_name  TEXT,
    episode_index INTEGER,
    play_position REAL NOT NULL DEFAULT 0,
    duration      REAL,
    watched_at    INTEGER NOT NULL,
    UNIQUE(source_id, video_id, episode_index)
);
```

## 3. 后端设计

### 3.1 SourceAdapter Trait

```rust
#[async_trait]
pub trait SourceAdapter: Send + Sync {
    fn adapter_type(&self) -> &str;

    async fn test_connection(&self, config: &SourceConfig) -> Result<bool, SourceError>;
    async fn get_categories(&self, config: &SourceConfig) -> Result<Vec<Category>, SourceError>;
    async fn get_video_list(
        &self, config: &SourceConfig, cat_id: &str, page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError>;
    async fn search(
        &self, config: &SourceConfig, keyword: &str, page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError>;
    async fn get_video_detail(
        &self, config: &SourceConfig, video_id: &str,
    ) -> Result<VideoDetail, SourceError>;
}
```

### 3.2 错误处理

```rust
#[derive(Debug, thiserror::Error)]
pub enum SourceError {
    #[error("Network error: {0}")]
    Network(#[from] reqwest::Error),
    #[error("Parse error: {0}")]
    Parse(String),
    #[error("Authentication failed")]
    AuthFailed,
    #[error("Rate limited")]
    RateLimited,
    #[error("Cloudflare challenge detected")]
    CloudflareChallenge,
    #[error("Source unavailable: {0}")]
    Unavailable(String),
}

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Source error: {0}")]
    Source(#[from] SourceError),
    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Bad request: {0}")]
    BadRequest(String),
    #[error("Internal error: {0}")]
    Internal(String),
}
```

AppError 实现 `axum::response::IntoResponse`，自动转为 JSON 错误响应。

### 3.3 API 路由

```
GET    /api/sources                   → 获取所有源
POST   /api/sources                   → 添加源
PUT    /api/sources/:id               → 更新源
DELETE /api/sources/:id               → 删除源
POST   /api/sources/:id/test         → 测试连接
POST   /api/sources/import           → 导入配置（biu/TVBox/legado）

GET    /api/videos/:sourceId/categories        → 分类列表
GET    /api/videos/:sourceId/list?cat=&page=   → 视频列表
GET    /api/videos/:sourceId/search?q=&page=   → 搜索
GET    /api/videos/:sourceId/detail/:videoId   → 视频详情
GET    /api/videos/search-all?q=               → 跨源搜索

GET    /api/proxy/stream?src=&sourceId=        → 协议代理播放

GET    /api/user/history               → 播放历史
POST   /api/user/history               → 记录播放进度
GET    /api/user/favorites             → 收藏列表
POST   /api/user/favorites             → 添加收藏
DELETE /api/user/favorites/:id         → 删除收藏
```

### 3.4 MacCMS 适配器

**JSON API 端点**：
- 列表: `GET {baseUrl}/api.php/provide/vod/?ac=detail&pg={page}&t={catId}`
- 搜索: `GET {baseUrl}/api.php/provide/vod/?ac=detail&wd={keyword}`
- 详情: `GET {baseUrl}/api.php/provide/vod/?ac=detail&ids={videoId}`

**vod_play_url 解析**（三层分隔符）：
```
第一层 $$$  — 分隔不同播放来源
第二层 #    — 分隔同一来源下的不同集数
第三层 $    — 分隔集名与播放地址
```

解析代码核心逻辑：
```rust
fn parse_play_url(play_from: &str, play_url: &str) -> Vec<PlaySource> {
    let sources: Vec<&str> = play_from.split("$$$").collect();
    let url_groups: Vec<&str> = play_url.split("$$$").collect();

    sources.iter().zip(url_groups.iter()).map(|(name, urls)| {
        let episodes = urls.split("#").filter_map(|ep| {
            let parts: Vec<&str> = ep.splitn(2, '$').collect();
            if parts.len() == 2 {
                Some(Episode { name: parts[0].to_string(), url: parts[1].to_string() })
            } else {
                None
            }
        }).collect();
        PlaySource { name: name.to_string(), episodes }
    }).collect()
}
```

**Cloudflare 处理**：
1. reqwest 直接请求（设置 UA + Referer）
2. 返回 200 + JSON → 成功
3. 返回 403/503 + 包含 "cf-challenge" → 返回 `SourceError::CloudflareChallenge`
4. 前端弹窗让用户手动验证，后端缓存 Cookie

### 3.5 Emby/Jellyfin 适配器

**认证**: `X-Emby-Token: {apiKey}` 或 `?api_key={apiKey}`

**核心端点**:
- 分类: `GET /Library/VirtualFolders`
- 列表: `GET /Users/{uid}/Items?IncludeItemTypes=Movie,Series&Recursive=true`
- 搜索: `GET /Users/{uid}/Items?SearchTerm={keyword}`
- 详情: `GET /Users/{uid}/Items/{id}`
- 播放: `GET /Videos/{id}/stream?static=true` (直接 HTTP)
- HLS: `GET /Videos/{id}/master.m3u8`

**Jellyfin vs Emby 区分**: `GET /System/Info/Public` 返回的 `ServerName` 字段

### 3.6 Alist 适配器

**认证**: `POST /api/auth/login` → `{ token }`

**核心端点**:
- 文件列表: `POST /api/fs/list` `{ dir, page, per_page }`
- 文件详情: `POST /api/fs/get` `{ path }` → `raw_url` (直接播放链接)
- 搜索: `POST /api/fs/search` `{ parent, keyword }`

Alist 返回的 `raw_url` 可直接用于 `<video>` 标签播放。

### 3.7 协议代理

**路由**: `GET /api/proxy/stream?src={encoded_url}&sourceId={id}`

**处理流程**:
1. 解析 `src` 参数，判断协议类型
2. 根据 `sourceId` 从 SQLite 获取认证信息
3. 建立连接：
   - SMB: `pavao` crate
   - WebDAV: `reqwest` + PROPFIND/GET
   - 本地文件: `tokio::fs::File`
4. 返回 `StreamBody`（流式响应）
5. Content-Type 根据文件扩展名推断
6. 支持 Range 请求（`Content-Range` header）

**安全约束**:
- 仅监听 127.0.0.1（默认）
- src 参数必须是合法的协议 URL
- 禁止 SSRF（不允许 127.0.0.1/10.x/192.168.x 等内网地址作为 src）

## 4. 前端设计

### 4.1 路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/` | Home | 源选择 + 分类入口 + 继续观看 |
| `/browse/:sourceId` | Browse | 分类标签 + 视频网格 + 分页 |
| `/detail/:sourceId/:videoId` | Detail | 封面 + 信息 + 多线路选集 |
| `/play/:sourceId/:videoId` | Player | 全屏播放器 + 选集面板 |
| `/search?q=` | Search | 跨源搜索结果 |
| `/settings` | Settings | 源管理 + 通用设置 |

### 4.2 状态管理

```typescript
// Zustand stores
interface PlayerStore {
  currentVideo: VideoDetail | null;
  currentEpisode: Episode | null;
  playPosition: number;
  isPlaying: boolean;
}

interface SourceStore {
  sources: SourceMeta[];
  activeSourceId: string | null;
}

// TanStack Query keys
const queryKeys = {
  sources: ['sources'] as const,
  categories: (sourceId: string) => ['categories', sourceId] as const,
  videoList: (sourceId: string, catId: string, page: number) =>
    ['videos', sourceId, catId, page] as const,
  videoDetail: (sourceId: string, videoId: string) =>
    ['video', sourceId, videoId] as const,
  search: (keyword: string) => ['search', keyword] as const,
};
```

### 4.3 播放器

```typescript
// 播放地址解析逻辑
function resolvePlayUrl(episode: Episode, sourceId: string): string {
  const url = episode.url;

  // HTTP/HTTPS 直链或 m3u8 → 直接使用
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  // SMB/WebDAV/本地文件 → 走协议代理
  return `/api/proxy/stream?src=${encodeURIComponent(url)}&sourceId=${sourceId}`;
}
```

播放器组件：
- 使用 hls.js 处理 m3u8 流
- 使用原生 `<video>` 处理 mp4/直链
- 自动检测协议类型，用户无需关心

### 4.4 UI 设计方向

- **风格**: 深色影院风
- **组件库**: shadcn/ui (Radix 基础)
- **响应式**: 移动端优先，适配 iPad/手机/桌面
- **关键交互**:
  - 首页: 源选择下拉 + 分类横向滚动 + 继续观看行
  - 浏览: 视频卡片网格 + 无限滚动或分页
  - 详情: 大封面 + 线路切换 Tab + 剧集网格
  - 播放: 全屏 + 手势控制（移动端）+ 进度条 + 音量

## 5. 项目结构

```
vidbox/
├── packages/
│   └── core/                    # @vidbox/core — 前后端共享类型
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── models.ts        # VideoItem, SourceConfig, etc.
│           └── types.ts         # Category, PaginatedResult, etc.
│
├── apps/
│   └── web/
│       ├── server/              # Rust Axum 后端
│       │   ├── Cargo.toml
│       │   ├── src/
│       │   │   ├── main.rs
│       │   │   ├── config.rs
│       │   │   ├── error.rs
│       │   │   ├── routes/
│       │   │   │   ├── mod.rs
│       │   │   │   ├── sources.rs
│       │   │   │   ├── videos.rs
│       │   │   │   ├── proxy.rs
│       │   │   │   └── user.rs
│       │   │   ├── source/
│       │   │   │   ├── mod.rs
│       │   │   │   ├── traits.rs
│       │   │   │   ├── maccms.rs
│       │   │   │   ├── emby.rs
│       │   │   │   ├── alist.rs
│       │   │   │   ├── webdav.rs
│       │   │   │   ├── smb.rs
│       │   │   │   └── local.rs
│       │   │   ├── proxy/
│       │   │   │   ├── mod.rs
│       │   │   │   ├── smb_client.rs
│       │   │   │   ├── webdav_client.rs
│       │   │   │   └── local_client.rs
│       │   │   └── db/
│       │   │       ├── mod.rs
│       │   │       └── migrations/
│       │   └── tests/
│       │
│       └── client/              # React 前端
│           ├── package.json
│           ├── vite.config.ts
│           ├── index.html
│           ├── src/
│           │   ├── main.tsx
│           │   ├── App.tsx
│           │   ├── api/
│           │   │   ├── client.ts
│           │   │   ├── sources.ts
│           │   │   ├── videos.ts
│           │   │   └── user.ts
│           │   ├── stores/
│           │   │   ├── player.ts
│           │   │   └── source.ts
│           │   ├── hooks/
│           │   │   ├── useSources.ts
│           │   │   ├── useVideos.ts
│           │   │   └── usePlayer.ts
│           │   ├── components/
│           │   │   ├── layout/
│           │   │   ├── source/
│           │   │   ├── browse/
│           │   │   ├── detail/
│           │   │   ├── player/
│           │   │   ├── search/
│           │   │   └── settings/
│           │   ├── pages/
│           │   └── styles/
│           └── public/
│
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── tsconfig.base.json
```

## 6. 测试策略

### 单元测试

| 模块 | 测试内容 |
|------|---------|
| MacCMS 解析 | vod_play_url 三层分隔符解析、各种边界情况（空字符串、单来源、多来源） |
| Emby 适配器 | 认证流程、响应解析、Jellyfin/Emby 区分 |
| Alist 适配器 | 文件列表解析、raw_url 提取 |
| 协议代理 | URL 解析、协议类型判断、Range 请求处理 |
| 错误处理 | 各种错误类型的序列化和 HTTP 状态码映射 |

### 集成测试

- 启动 Axum 测试服务器
- 使用 mock server 模拟外部 API（MacCMS、Emby、Alist）
- 测试完整的 API 请求链路
- 测试 SQLite 数据库操作

### E2E 测试（后续阶段）

- Playwright 测试关键用户流程
- 添加源 → 浏览分类 → 查看详情 → 播放视频

## 7. 风险与缓解

| 风险 | 等级 | 缓解措施 |
|------|------|---------|
| 大文件（>4GB）流式传输 | MEDIUM | tokio 流式读取，不读入内存；测试大文件场景 |
| SMB 连接稳定性 | MEDIUM | 连接超时 + 自动重试 2 次 |
| MacCMS 站点 API 格式不一致 | LOW | 容错解析，缺失字段用默认值 |
| CF 验证窗口跨域问题 | MEDIUM | 前端弹窗指向后端代理的 URL |
| WebDAV 大目录列举慢 | LOW | 分页 + 加载指示器 |
| hls.js 兼容性 | LOW | hls.js 成熟库，fallback 到原生 HLS |
