# VidBox 团队讨论综合方案

> 四位专家（架构师、技术调研、产品经理、安全顾问）的讨论结论汇总

---

## 一、项目定位（最关键决策）

### ⚠️ 法律合规先行

安全顾问明确指出：**MacCMS 站点（如 VidHub3）提供的是盗版影视资源**，直接接入有"帮助侵权"的法律风险（参考快播案）。

**推荐模式：legado（阅读 App）模式**

```
┌─────────────────────────────────────────────┐
│              VidBox 核心框架                  │
│  - 播放引擎、源管理框架、UI                    │
│  - 不包含任何具体第三方视频源实现               │
└─────────────────────────────────────────────┘
         │                    │
         ▼                    ▼
┌─────────────────┐  ┌─────────────────────────┐
│  官方支持的合法源  │  │  用户自行安装的第三方插件  │
│  - Emby/Jellyfin │  │  - MacCMS 站点           │
│  - Alist 网盘    │  │  - TVBox JSON 源         │
│  - 本地文件       │  │  - 其他自定义源           │
│  - WebDAV/SMB    │  │  （项目不提供、不维护）     │
└─────────────────┘  └─────────────────────────┘
```

**参考案例**：

| 项目 | 策略 | 效果 |
|------|------|------|
| 阅读 (legado) | 纯工具，不内置源，用户自行导入 JSON | ✅ 法律风险最低，持续运营 |
| Kodi | 核心框架 + 官方插件仓库 + 第三方仓库分离 | ✅ 官方仓库合规 |
| TVBox | 内置盗版源 + 配置文件导入 | ❌ 持续被 DMCA，频繁迁移 |

---

## 二、技术栈选型（已确定）

| 层级 | 技术 | 理由 |
|------|------|------|
| **桌面框架** | Tauri 2.x | 包体积 3-8MB vs Electron 80-150MB，内存低，Rust 后端原生支持 SMB/WebDAV |
| **前端** | React 19 + TypeScript + Vite | 生态最丰富，与 Tauri 集成最好 |
| **UI 库** | shadcn/ui + Tailwind CSS | 快速构建高质量 UI |
| **状态管理** | Zustand (客户端) + TanStack Query (服务端缓存) | 各司其职 |
| **桌面后端** | Rust (Tauri) | reqwest 性能好，SMB/WebDAV crate 成熟 |
| **播放器** | hls.js + <video> (HTTP) + mpv (SMB/WebDAV/本地) | 分层方案 |
| **数据库** | SQLite (桌面) / IndexedDB (Web) | 本地持久化 |
| **Monorepo** | pnpm workspace + Turborepo | 共享核心逻辑 |
| **测试** | Vitest + Playwright | 单元 + E2E |

### Tauri vs Electron 决策依据

| 维度 | Tauri 2.x | Electron |
|------|-----------|----------|
| 包体积 | ~3-8MB | ~80-150MB |
| 内存占用 | ~30-80MB | ~150-400MB |
| SMB/WebDAV | Rust 原生支持 | 需要 Node.js 原生模块 |
| 移动端 | 支持 iOS/Android | 不支持 |
| 视频播放 | 需要额外处理（mpv集成） | Chromium 原生完美支持 |

---

## 三、核心架构设计

### 3.1 源适配器模式（核心抽象）

所有视频源实现统一接口：

```typescript
// 统一视频数据模型
interface VideoItem {
  id: string;            // 源内唯一ID
  sourceId: string;      // 所属源
  title: string;
  coverUrl?: string;
  year?: number;
  type?: string;         // 电影/连续剧/综艺/动漫
  director?: string;
  actors?: string[];
  description?: string;
  rating?: number;
}

// 播放线路
interface PlaySource {
  name: string;          // 线路名
  episodes: Episode[];
}

interface Episode {
  name: string;
  url: string;           // HTTP/m3u8/smb:// 等
}

interface VideoDetail extends VideoItem {
  playSources: PlaySource[];
}

// 源适配器接口
interface SourceAdapter {
  readonly type: string;
  testConnection(config: SourceConfig): Promise<boolean>;
  getCategories(config: SourceConfig): Promise<Category[]>;
  getVideoList(config: SourceConfig, categoryId: string, page: number): Promise<PaginatedResult<VideoItem>>;
  search(config: SourceConfig, keyword: string, page: number): Promise<PaginatedResult<VideoItem>>;
  getVideoDetail(config: SourceConfig, videoId: string): Promise<VideoDetail>;
}
```

### 3.2 源类型支持

| 源类型 | 配置项 | 接入方式 | 优先级 |
|--------|--------|---------|--------|
| MacCMS | baseUrl | JSON API (`/api.php/provide/vod/`) | P0 |
| Emby/Jellyfin | serverUrl + apiKey | REST API | P0 |
| Alist | serverUrl + token | REST API (`/api/fs/list`) | P1 |
| WebDAV | url + username + password | WebDAV 协议 | P1 |
| SMB | host + share + credentials | SMB 协议 | P1 |
| 本地文件 | rootPath | 文件系统扫描 | P1 |
| 阿里云盘 | refreshToken | 官方 API | P2 |
| 百度网盘 | accessToken | OAuth 2.0 | P2 |

### 3.3 源配置导入格式

兼容现有生态，降低用户迁移成本：

| 格式 | 来源 | 说明 |
|------|------|------|
| biu JSON | VidHub App | 已有调研数据 |
| legado JSON | 阅读 App | JSON 数组，每个元素一个源 |
| TVBox JSON | TVBox/影视工场 | spider + sites + lives + parses |
| MacCMS URL | 任意 MacCMS 站点 | 只需填 URL，自动检测 API |

### 3.4 网盘接入：通过 Alist

**不自己对接每个网盘**，通过 Alist 统一接入（49.6k stars，支持 30+ 网盘）：

```
VidBox → Alist REST API → 阿里云盘/百度网盘/115/夸克/...
```

Alist 核心端点：
- `POST /api/auth/login` — 认证
- `POST /api/fs/list` — 文件列表
- `POST /api/fs/get` — 获取播放链接（raw_url）

---

## 四、播放器方案

### 分层播放器架构

```
┌─────────────────────────────────────────┐
│          UnifiedVideoPlayer             │
│  ┌──────────────┐  ┌─────────────────┐  │
│  │ <video>      │  │  mpv (外部/嵌入) │  │
│  │ + hls.js     │  │  (SMB/WebDAV/   │  │
│  │ (HTTP/HLS)   │  │   本地文件)      │  │
│  └──────────────┘  └─────────────────┘  │
└─────────────────────────────────────────┘
         ▲                    ▲
         │                    │
    直接播放              本地代理桥接
    HTTP/m3u8         (localhost:port)
```

**协议处理策略**：

| 协议 | 播放方式 | 说明 |
|------|---------|------|
| HTTP/HTTPS 直链 | WebView `<video>` | 直接播放 |
| HLS (m3u8) | WebView + hls.js | 标准方案 |
| SMB | Rust 启动本地 HTTP 代理 | smb:// → http://localhost:port |
| WebDAV | Rust 启动本地 HTTP 代理 | dav:// → http://localhost:port |
| 本地文件 | Rust 启动本地 HTTP 代理 | /path → http://localhost:port |

### Cloudflare 反爬处理

分层策略：
1. **请求层** — 正确的 UA + Referer + Cookies
2. **Rust 层** — 通过 reqwest 发请求（绕过浏览器 CORS）
3. **挑战层** — 检测 403/503 → 弹出内嵌 WebView 让用户手动过验证
4. **缓存层** — 通过的请求缓存 Cookie
5. **备选** — FlareSolverr (Docker) 自动处理

---

## 五、数据库设计

```sql
-- 源配置
CREATE TABLE sources (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,  -- 'maccms', 'emby', 'alist', etc.
    config      TEXT NOT NULL,  -- JSON serialized SourceConfig
    enabled     INTEGER NOT NULL DEFAULT 1,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
);

-- 收藏
CREATE TABLE favorites (
    id          TEXT PRIMARY KEY,
    source_id   TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    video_id    TEXT NOT NULL,
    title       TEXT NOT NULL,
    cover_url   TEXT,
    added_at    INTEGER NOT NULL,
    UNIQUE(source_id, video_id)
);

-- 播放历史
CREATE TABLE watch_history (
    id           TEXT PRIMARY KEY,
    source_id    TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    video_id     TEXT NOT NULL,
    title        TEXT NOT NULL,
    cover_url    TEXT,
    episode_name TEXT,
    episode_index INTEGER,
    play_position REAL NOT NULL DEFAULT 0,  -- 秒
    duration     REAL,
    watched_at   INTEGER NOT NULL,
    UNIQUE(source_id, video_id, episode_index)
);

-- 缓存
CREATE TABLE cache (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);
```

---

## 六、项目结构（Monorepo）

```
vidbox/
├── packages/
│   └── core/                    # @vidbox/core — 共享逻辑
│       └── src/
│           ├── models/          # 统一数据模型
│           ├── adapters/        # 源适配器接口
│           ├── parsers/         # biu/legado/TVBox 格式解析
│           └── utils/
│
├── apps/
│   ├── desktop/                 # Tauri 桌面应用
│   │   ├── src-tauri/           # Rust 后端
│   │   │   └── src/
│   │   │       ├── commands/    # Tauri IPC 命令
│   │   │       ├── source/      # 源适配器实现
│   │   │       ├── protocol/    # SMB/WebDAV 客户端
│   │   │       ├── player/      # mpv IPC + 代理
│   │   │       └── db/          # SQLite
│   │   └── src/                 # React 前端
│   │       ├── components/
│   │       │   ├── source/      # 源管理 UI
│   │       │   ├── browse/      # 浏览/搜索
│   │       │   ├── player/      # 播放器
│   │       │   └── settings/    # 设置
│   │       ├── hooks/
│   │       ├── stores/
│   │       └── lib/
│   │
│   └── web/                     # Web 版本（共享核心逻辑）
│
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 七、产品功能设计

### 功能优先级

| 优先级 | 功能 | 说明 |
|--------|------|------|
| **P0** | 源管理（添加/删除/启用） | 核心功能 |
| **P0** | MacCMS 源接入 | JSON API |
| **P0** | 统一浏览（分类/列表/详情） | 基础体验 |
| **P0** | 搜索 | 跨源搜索 |
| **P0** | 视频播放（HTTP/HLS） | 基础播放 |
| **P0** | biu/legado 格式导入 | 降低迁移成本 |
| **P1** | Emby/Jellyfin 源 | 媒体服务器 |
| **P1** | Alist 网盘源 | 网盘聚合 |
| **P1** | WebDAV/SMB 源 | NAS 文件 |
| **P1** | 本地文件源 | 本机视频 |
| **P1** | 播放历史 + 收藏 | 用户数据 |
| **P1** | 续播功能 | 精确到秒 |
| **P1** | TVBox JSON 格式兼容 | 生态兼容 |
| **P2** | 跨源合并（同一影片不同源） | 高级功能 |
| **P2** | 源配置导入导出 | 便携性 |
| **P2** | 投屏 (DLNA) | 大屏播放 |
| **P2** | 字幕支持 | 增强体验 |
| **P2** | Web 版本 | 浏览器访问 |

### UI 设计方向

- **风格**：深色影院风，参考 Netflix + Jellyfin
- **首页**：Hero 大图 + 分类横向滚动行
- **分类页**：筛选栏 + 网格布局
- **详情页**：大封面 + 多线路选集
- **播放页**：全屏 + 手势控制
- **设置页**：侧边导航 + 源管理

---

## 八、安全措施

### 凭证管理

| 凭证 | 存储方式 |
|------|---------|
| Emby API Key | AES-256 加密存储 |
| 网盘 OAuth Token | AES-256 加密 + 自动刷新 |
| SMB 密码 | 系统 keychain (Tauri plugin-stronghold) |
| 源 URL | 配置文件（不含敏感信息） |

### 安全编码检查清单

- [ ] 无硬编码的 API Key / Token / 密码
- [ ] 所有外部数据 HTML 转义后渲染（防 XSS）
- [ ] 用户自定义 URL 经过 SSRF 防护校验（禁止内网地址）
- [ ] 所有网络请求强制 HTTPS
- [ ] 凭证加密存储，不入日志
- [ ] CSP 头正确配置
- [ ] 速率限制对外部源请求生效
- [ ] 不内置任何盗版站点配置
- [ ] 代理服务器仅监听 127.0.0.1

---

## 九、开发路线图

```
Phase 1 — MVP（4-6 周）
├── Tauri 项目脚手架 + monorepo 搭建
├── MacCMS 源适配器（HTTP JSON API）
├── 基础 UI（源列表 + 视频网格 + 搜索）
├── <video> + hls.js 播放器
├── SQLite 存储源配置
├── biu 格式导入
└── 基本的播放历史

Phase 2 — 多源支持（3-4 周）
├── Emby/Jellyfin 适配器
├── Alist 网盘适配器
├── WebDAV 适配器
├── 本地文件适配器
├── 本地 HTTP 代理（协议桥接）
├── 播放记录 + 收藏 + 续播
├── Cloudflare 验证窗口
└── TVBox JSON 格式兼容

Phase 3 — 完善体验（3-4 周）
├── SMB 适配器
├── 跨源搜索 + 结果合并
├── 性能优化（缓存、虚拟滚动）
├── legado 格式导入
├── 源配置导入导出
└── Web 版本（共享核心逻辑）

Phase 4 — 高级功能（持续）
├── 自定义源插件系统
├── 投屏 (DLNA)
├── 字幕支持
├── 源配置 URL 订阅
└── 移动端（Tauri Mobile）
```

---

## 十、关键架构决策记录

| 编号 | 决策 | 理由 | 替代方案 |
|------|------|------|---------|
| ADR-001 | 桌面框架选 Tauri 2.x | 体积小、内存低、Rust 原生支持协议 | Electron（太重） |
| ADR-002 | 源适配器在 Rust 侧实现 | reqwest 性能好，绕过 CORS，原生 SMB/WebDAV | TypeScript（无法处理 SMB） |
| ADR-003 | 播放器用协议代理方案 | 统一 WebView 内播放体验 | 直接嵌入 mpv（体验割裂） |
| ADR-004 | 网盘通过 Alist 接入 | 30+ 网盘统一接口，不重复造轮子 | 自己对接每个网盘 |
| ADR-005 | 合法源与第三方源严格分离 | 法律合规，参考 legado 模式 | 内置盗版源（高风险） |
| ADR-006 | Monorepo 共享核心逻辑 | 桌面和 Web 端复用数据模型和解析器 | 独立项目（代码重复） |

---

## 十一、风险与缓解

| 风险 | 等级 | 缓解措施 |
|------|------|---------|
| 法律风险（接入盗版源） | CRITICAL | 纯工具化设计，不内置第三方源 |
| Linux 下 WebView 视频播放不稳定 | HIGH | mpv 外部播放器兜底 |
| Cloudflare 反爬 | MEDIUM | FlareSolverr + Cookie 缓存 |
| 大文件（>4GB）流式传输 | MEDIUM | Rust 流式代理，需验证 |
| Tauri IPC 序列化开销 | LOW | 批量操作减少 IPC 次数 |

---

## 十二、下一步行动

1. **确认产品定位** — 采用 legado 模式（纯工具框架）
2. **搭建项目脚手架** — pnpm monorepo + Tauri 2.x + React + TypeScript
3. **实现 Phase 1 MVP** — MacCMS 适配器 + 基础 UI + 播放器
4. **编写法律声明** — README 中的免责声明
