# VidBox 产品设计文档

> 自托管视频资源聚合平台 - 产品方案 v1.0

---

## 一、产品定位

**一句话描述**：一个自托管的视频资源聚合器，接入多个视频源（MacCMS 站点、Emby/媒体服务器、网盘、本地文件），在一个统一界面浏览和播放。

**目标用户**：
- 有自建影视库的技术用户（NAS 用户、自建 Emby/Jellyfin）
- 使用 MacCMS 等 CMS 建站的资源聚合站站长
- 有网盘影视资源的用户（115、阿里云盘等）

**核心价值**：
- 跨源统一搜索，不用逐个站点翻
- 统一播放体验，支持多源切换
- 自托管，数据完全掌控在自己手里

---

## 二、核心功能清单

### P0 - 必须有（MVP）

| # | 功能 | 说明 |
|---|------|------|
| 1 | 视频源管理 | 添加/删除/编辑/启用/禁用视频源 |
| 2 | MacCMS 源接入 | 填 URL 即可接入，自动解析分类/列表/详情/播放地址 |
| 3 | 统一浏览 | 按分类浏览（电影/剧集/综艺/动漫），支持筛选和排序 |
| 4 | 全局搜索 | 跨所有已启用视频源的统一搜索，结果去重合并 |
| 5 | 视频详情页 | 展示封面、简介、评分、演员、导演、多线路/多集数 |
| 6 | 在线播放 | 内置播放器，支持 HLS/Direct Play，倍速/画质切换 |
| 7 | 播放历史 | 自动记录观看进度，支持续播 |
| 8 | 收藏功能 | 收藏/取消收藏视频 |
| 9 | 响应式 Web UI | 桌面 + 移动端自适应 |

### P1 - 重要功能

| # | 功能 | 说明 |
|---|------|------|
| 10 | Emby/Jellyfin 源接入 | 服务器地址 + API Key，自动同步媒体库 |
| 11 | 本地文件源接入 | 指定目录，自动扫描视频文件并提取元数据 |
| 12 | Alist 网盘接入 | 通过 Alist API 接入 115/阿里云盘等网盘资源 |
| 13 | 多源合并 | 同一部影片的不同来源自动合并为一个条目 |
| 14 | 源配置导入/导出 | JSON 格式的源配置，方便备份和分享 |
| 15 | 用户系统 | 多用户支持，独立的观看历史和收藏 |
| 16 | 投屏功能 | DLNA/Chromecast 投屏到电视 |
| 17 | 字幕支持 | 外挂字幕加载、字幕搜索 |

### P2 - 锦上添花

| # | 功能 | 说明 |
|---|------|------|
| 18 | TMDB/豆瓣元数据增强 | 自动匹配并补充海报、评分、演职员信息 |
| 19 | RSS 订阅 | 订阅视频源的更新，新资源推送 |
| 20 | WebDAV 挂载 | 通过 WebDAV 协议挂载播放 |
| 21 | PWA 支持 | 安装为本地应用，离线缓存元数据 |
| 22 | 主题切换 | 深色/浅色/跟随系统 |
| 23 | 播放统计 | 观看时长统计、热门排行 |
| 24 | 插件系统 | 用户自定义源解析器 |

---

## 三、用户体验流程

### 3.1 首次使用流程

```
首次访问 → 欢迎页 → 创建管理员账号 → 选择语言 → 添加第一个视频源 → 进入首页
```

**欢迎页设计**：
- 简洁的品牌展示 + 3 步引导卡片
- Step 1: 创建账号（用户名 + 密码）
- Step 2: 选择界面语言（中文/English）
- Step 3: 添加第一个视频源（提供快捷模板）

**添加第一个源的引导**：
```
┌─────────────────────────────────────────┐
│  选择你的视频源类型                        │
│                                          │
│  ┌──────────┐  ┌──────────┐  ┌────────┐ │
│  │ MacCMS   │  │ Emby/    │  │ 本地   │ │
│  │ 站点     │  │ Jellyfin │  │ 文件   │ │
│  └──────────┘  └──────────┘  └────────┘ │
│  ┌──────────┐  ┌──────────┐             │
│  │ Alist    │  │ WebDAV   │             │
│  │ 网盘     │  │ 服务     │             │
│  └──────────┘  └──────────┘             │
└─────────────────────────────────────────┘
```

### 3.2 日常使用流程

**浏览流程**：
```
首页（推荐/继续观看/最近更新）
  → 分类页（电影/剧集/综艺/动漫）
    → 筛选（年份/地区/来源/评分）
      → 详情页
        → 播放页
```

**搜索流程**：
```
全局搜索框（顶部常驻）
  → 输入关键词（防抖 300ms）
    → 搜索结果列表（按来源分组，支持去重合并）
      → 点击结果 → 详情页 → 播放页
```

**播放流程**：
```
点击播放 → 加载源列表（多线路）
  → 选择线路/集数
    → 播放器加载
      → 自动记录进度
        → 播放完成 → 推荐下一集/相关视频
```

### 3.3 源管理流程

```
设置页 → 视频源管理
  → 源列表（拖拽排序、启用/禁用开关）
    → 点击源 → 编辑配置
    → 点击「添加」→ 选择类型 → 填写配置 → 测试连接 → 保存
    → 导入/导出按钮 → JSON 文件
```

---

## 四、视频源配置方案

### 4.1 通用源配置模型

所有视频源共享一个基础配置接口，不同类型有不同的配置字段：

```typescript
interface VideoSourceConfig {
  // 基础信息
  id: string;                    // UUID
  name: string;                  // 用户自定义名称
  type: SourceType;              // 源类型枚举
  enabled: boolean;              // 是否启用
  priority: number;              // 排序优先级（数字越小越靠前）
  icon?: string;                 // 自定义图标 URL

  // 类型特定配置（多态）
  config: MacCMSSourceConfig
         | EmbySourceConfig
         | AlistSourceConfig
         | LocalFileSourceConfig
         | WebDAVSourceConfig;

  // 元数据
  createdAt: string;             // ISO 8601
  updatedAt: string;
  lastSyncAt?: string;           // 最后同步时间
}
```

### 4.2 各类型源的配置字段

#### MacCMS 站点

```typescript
interface MacCMSSourceConfig {
  type: 'macms';
  baseUrl: string;               // 站点地址，如 https://vidhub3.top
  apiPath?: string;              // API 路径，默认 /api.php/provide/vod/
  userAgent?: string;            // 自定义 UA（绕过 Cloudflare）
  timeout?: number;              // 请求超时（秒），默认 15
  searchInterval?: number;       // 搜索间隔（秒），默认 5

  // 可选的认证信息
  cookie?: string;               // 登录后的 cookie
  apiKey?: string;               // 部分站点需要的 API Key

  // 可选的解析覆盖
  categories?: CategoryRule[];   // 自定义分类规则
  parseRules?: ParseRules;       // 自定义解析规则（覆盖默认）

  // 反爬配置
  cloudflare?: boolean;          // 是否需要 Cloudflare 绕过
  verifyCode?: boolean;          // 搜索是否需要验证码
}

interface CategoryRule {
  name: string;                  // 分类名称
  path: string;                  // URL 路径模板，如 /vodshow/1--------{page}---.html
}
```

**MacCMS 源的配置界面**：
```
┌─────────────────────────────────────────────┐
│  添加 MacCMS 视频源                          │
│                                              │
│  名称: [VidHub影视                    ]      │
│  站点地址: [https://vidhub3.top        ]     │
│                                              │
│  [ ] 高级配置（默认即可）                      │
│  ┌─────────────────────────────────────────┐ │
│  │ API 路径: /api.php/provide/vod/         │ │
│  │ User-Agent: Mozilla/5.0 ...             │ │
│  │ 搜索间隔: 5 秒                          │ │
│  └─────────────────────────────────────────┘ │
│                                              │
│  [测试连接]  [保存]                           │
│                                              │
│  测试结果:                                    │
│  ✓ 连接成功，发现 4 个分类                     │
│  ✓ API 接口正常                               │
│  ⚠ 搜索接口有验证码限制                        │
└─────────────────────────────────────────────┘
```

#### Emby/Jellyfin 服务器

```typescript
interface EmbySourceConfig {
  type: 'emby';
  serverUrl: string;             // 服务器地址，如 http://192.168.1.100:8096
  apiKey: string;                // API Key
  userId?: string;               // 指定用户 ID（留空用默认用户）

  // 媒体库过滤
  libraries?: string[];          // 指定同步的媒体库 ID（空=全部）
  excludeLibraries?: string[];   // 排除的媒体库

  // 同步配置
  syncInterval?: number;         // 自动同步间隔（分钟），默认 30
  syncOnStart?: boolean;         // 启动时是否同步
}
```

**Emby 源的配置界面**：
```
┌─────────────────────────────────────────────┐
│  添加 Emby/Jellyfin 服务器                    │
│                                              │
│  名称: [家庭影院                      ]       │
│  服务器地址: [http://192.168.1.100:8096]      │
│  API Key:  [********************************]│
│                                              │
│  [测试连接]                                   │
│                                              │
│  连接成功后显示:                               │
│  ┌─────────────────────────────────────────┐ │
│  │ 选择要同步的媒体库:                       │ │
│  │ ☑ 电影库 (1,234 部)                      │ │
│  │ ☑ 电视剧 (89 部)                         │ │
│  │ ☐ 纪录片 (56 部)                         │ │
│  │ ☑ 动漫 (234 部)                          │ │
│  └─────────────────────────────────────────┘ │
│                                              │
│  [保存]                                       │
└─────────────────────────────────────────────┘
```

#### Alist 网盘

```typescript
interface AlistSourceConfig {
  type: 'alist';
  serverUrl: string;             // Alist 服务器地址
  token?: string;                // 认证 token（留空则匿名）
  username?: string;             // 登录用户名
  password?: string;             // 登录密码

  // 路径配置
  rootPaths: PathMapping[];      // 根目录映射

  // 扫描配置
  scanInterval?: number;         // 扫描间隔（分钟）
  fileExtensions?: string[];     // 识别的视频扩展名
}

interface PathMapping {
  name: string;                  // 显示名称，如 "电影"
  path: string;                  // Alist 路径，如 /115/电影
  type: 'movie' | 'tv' | 'anime'; // 内容类型
}
```

#### 本地文件

```typescript
interface LocalFileSourceConfig {
  type: 'local';
  directories: DirectoryMapping[];  // 目录映射列表

  // 扫描配置
  scanInterval?: number;            // 扫描间隔（分钟）
  fileExtensions?: string[];        // 视频文件扩展名
  nfoParsing?: boolean;             // 是否解析 NFO 元数据文件
  imageExtraction?: boolean;        // 是否提取视频缩略图

  // 刮削配置
  scraper?: 'tmdb' | 'douban' | 'none'; // 元数据刮削器
  scraperApiKey?: string;           // TMDB API Key
}

interface DirectoryMapping {
  path: string;                     // 本地目录绝对路径
  name: string;                     // 显示名称
  type: 'movie' | 'tv' | 'anime';  // 内容类型
  recursive?: boolean;              // 是否递归扫描子目录
}
```

#### WebDAV 服务

```typescript
interface WebDAVSourceConfig {
  type: 'webdav';
  serverUrl: string;             // WebDAV 服务器地址
  username: string;
  password: string;
  rootPath?: string;             // 根路径，默认 /

  // 同 Alist 的扫描配置
  scanInterval?: number;
  fileExtensions?: string[];
}
```

### 4.3 源配置导入/导出

```typescript
interface SourceConfigExport {
  version: '1.0';                // 格式版本
  exportedAt: string;            // 导出时间 ISO 8601
  sources: VideoSourceConfig[];  // 源配置数组（敏感信息脱敏）
}

// 导出时脱敏规则：
// - apiKey → "***REDACTED***"
// - password → "***REDACTED***"
// - token → "***REDACTED***"
// - cookie → "***REDACTED***"
// 导入时提示用户补填敏感信息
```

**导入/导出界面**：
```
┌─────────────────────────────────────────┐
│  源配置管理                              │
│                                          │
│  [导出所有源配置]  [导入源配置]            │
│                                          │
│  导出说明:                                │
│  - 导出为 JSON 文件                       │
│  - API Key、密码等敏感信息会脱敏           │
│  - 导入时需要重新填写敏感信息               │
│                                          │
│  导入说明:                                │
│  - 支持拖拽 JSON 文件到此区域              │
│  - 导入前会预览源列表供确认                 │
│  - 相同 ID 的源会提示覆盖或跳过             │
└─────────────────────────────────────────┘
```

---

## 五、数据模型设计

### 5.1 核心实体关系

```
VideoSource (视频源)
  ├── 1:N → Video (视频)
  │         ├── 1:N → Episode (剧集/分集)
  │         ├── 1:N → PlaySource (播放源/线路)
  │         └── 1:1 → VideoMetadata (元数据)
  │
  └── 1:N → Category (分类)

User (用户)
  ├── 1:N → WatchHistory (观看历史)
  ├── 1:N → Favorite (收藏)
  └── 1:N → UserPreference (偏好设置)

VideoGroup (视频组 - 用于多源合并)
  └── 1:N → Video (来自不同源的同一影片)
```

### 5.2 视频元数据模型

```typescript
// ==================== 视频核心模型 ====================

interface Video {
  id: string;                        // UUID，视频唯一标识
  sourceId: string;                  // 所属视频源 ID
  sourceVideoId: string;             // 源站的视频 ID（如 MacCMS 的 vod_id）

  // 基本信息
  title: string;                     // 标题
  originalTitle?: string;            // 原始标题（外文名）
  cover: string;                     // 封面图 URL
  backdrop?: string;                 // 背景图 URL
  description?: string;              // 简介/剧情
  year?: number;                     // 年份
  releaseDate?: string;              // 上映日期

  // 分类信息
  type: VideoType;                   // 类型枚举
  genres: string[];                  // 类型标签，如 ["动作", "科幻"]
  regions: string[];                 // 地区，如 ["中国大陆", "美国"]
  tags: string[];                    // 自定义标签

  // 人员信息
  director?: string;                 // 导演
  actors?: string[];                 // 演员列表
  writers?: string[];                // 编剧

  // 评分
  rating?: number;                   // 评分（0-10）
  ratingSource?: 'douban' | 'imdb' | 'site'; // 评分来源

  // 状态信息
  status: string;                    // 更新状态，如 "已完结"、"更新至第12集"
  totalEpisodes?: number;            // 总集数

  // 播放信息
  playSources: PlaySource[];         // 播放源列表（多线路）
  episodes: Episode[];               // 剧集列表

  // 外部关联
  tmdbId?: string;                   // TMDB ID
  doubanId?: string;                 // 豆瓣 ID
  imdbId?: string;                   // IMDB ID

  // 时间戳
  createdAt: string;
  updatedAt: string;
  syncedAt: string;                  // 从源同步的时间
}

type VideoType = 'movie' | 'tv' | 'anime' | 'variety' | 'documentary';

// ==================== 播放源模型 ====================

interface PlaySource {
  id: string;                        // UUID
  videoId: string;                   // 所属视频 ID
  name: string;                      // 线路名称，如 "线路1"、"量子m3u8"
  sourceType: PlaySourceType;        // 播放源类型
  url: string;                       // 播放地址（可能是 m3u8、mp4、iframe 等）
  quality?: VideoQuality;            // 画质标记
  headers?: Record<string, string>;  // 自定义请求头
  drm?: DRMConfig;                   // DRM 配置
  sortOrder: number;                 // 排序
}

type PlaySourceType = 'hls' | 'mp4' | 'iframe' | 'emby' | 'webdav' | 'local';
type VideoQuality = '4K' | '1080P' | '720P' | '480P' | 'unknown';

interface DRMConfig {
  type: 'widevine' | 'fairplay' | 'playready';
  licenseUrl: string;
}

// ==================== 剧集模型 ====================

interface Episode {
  id: string;                        // UUID
  videoId: string;                   // 所属视频 ID
  episodeNumber: number;             // 集数
  seasonNumber?: number;             // 季数
  title?: string;                    // 集标题
  description?: string;              // 集简介
  thumbnail?: string;                // 集缩略图
  duration?: number;                 // 时长（秒）
  airDate?: string;                  // 播出日期

  // 播放信息
  playSources: PlaySource[];         // 该集的播放源
}

// ==================== 分类模型 ====================

interface Category {
  id: string;                        // UUID
  sourceId: string;                  // 所属视频源
  name: string;                      // 分类名称
  slug: string;                      // URL 友好的标识
  type: VideoType;                   // 对应的视频类型
  path: string;                      // 源站的分类路径
  sortOrder: number;                 // 排序
  parentId?: string;                 // 父分类（支持子分类）
}
```

### 5.3 用户数据模型

```typescript
// ==================== 用户模型 ====================

interface User {
  id: string;                        // UUID
  username: string;
  passwordHash: string;              // bcrypt 哈希
  role: 'admin' | 'user';
  avatar?: string;
  createdAt: string;
  lastLoginAt?: string;
}

// ==================== 观看历史 ====================

interface WatchHistory {
  id: string;                        // UUID
  userId: string;
  videoId: string;
  episodeId?: string;                // 剧集时的具体集数
  playSourceId: string;              // 使用的播放源

  // 进度信息
  position: number;                  // 当前播放位置（秒）
  duration: number;                  // 视频总时长（秒）
  progress: number;                  // 进度百分比（0-100），计算字段

  // 上下文
  lastSourceId: string;              // 上次使用的视频源

  updatedAt: string;
}

// ==================== 收藏 ====================

interface Favorite {
  id: string;                        // UUID
  userId: string;
  videoId: string;
  note?: string;                     // 用户备注
  createdAt: string;
}

// ==================== 视频组（多源合并） ====================

interface VideoGroup {
  id: string;                        // UUID
  title: string;                     // 标准化标题
  primaryVideoId: string;            // 主视频 ID（默认展示的源）
  videoIds: string[];                // 关联的视频 ID 列表
  matchType: 'auto' | 'manual';     // 匹配方式
  confidence?: number;               // 自动匹配置信度（0-1）
  createdAt: string;
}
```

### 5.4 数据库选型

**推荐：SQLite + Drizzle ORM**

理由：
- 单文件部署，零运维
- 适合自托管场景（单机/小团队）
- Drizzle 提供类型安全的 ORM，迁移方便
- 后续可平迁 PostgreSQL

```
prisma/schema.prisma 或 drizzle schema
├── users
├── video_sources
├── videos
├── episodes
├── play_sources
├── categories
├── watch_history
├── favorites
├── video_groups
└── video_group_members
```

---

## 六、UI/UX 设计方向

### 6.1 设计参考

| 产品 | 参考点 |
|------|--------|
| **VidHub** | 源管理交互、视频详情页布局、多线路切换 |
| **Jellyfin** | 自托管场景的设置页、媒体库管理 |
| **Netflix** | 首页横向滚动行、hover 预览卡片、分类导航 |
| **Disney+** | 品牌感强烈的详情页、大图 hero 区域 |
| **Infuse** | 精致的元数据展示、刮削结果预览 |
| **Stremio** | 插件化的源管理、跨源搜索体验 |

### 6.2 设计风格

**方向：深色影院风（Dark Cinema）**

- 深色背景为主（#0a0a0a ~ #141414）
- 高对比度的卡片和内容区域
- 品牌色：紫色系（#7C3AED ~ #A78BFA），呼应「VidBox」的品牌调性
- 大面积使用封面图作为视觉主体
- 圆角卡片 + 微妙的阴影层次

### 6.3 关键页面设计

#### 首页（Home）

```
┌──────────────────────────────────────────────────────────────┐
│ [Logo] VidBox     [搜索框____________________]  [头像] [设置] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │              Hero Banner（轮播大图）                      │ │
│  │  标题                                                    │ │
│  │  简介                                                    │ │
│  │  评分 | 年份 | 类型                                       │ │
│  │  [▶ 立即播放]  [+ 收藏]                                  │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  继续观看 ▶                                                   │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐              │
│  │ 封面 │ │ 封面 │ │ 封面 │ │ 封面 │ │ 封面 │              │
│  │ 进度条│ │ 进度条│ │ 进度条│ │ 进度条│ │ 进度条│              │
│  │ 标题 │ │ 标题 │ │ 标题 │ │ 标题 │ │ 标题 │              │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘              │
│                                                              │
│  最近更新 ▶                                                   │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐              │
│  │      │ │      │ │      │ │      │ │      │              │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘              │
│                                                              │
│  电影 ▶                                                      │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐              │
│  │      │ │      │ │      │ │      │ │      │              │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘              │
│                                                              │
│  电视剧 ▶                                                    │
│  ...                                                         │
└──────────────────────────────────────────────────────────────┘
```

#### 分类页（Category）

```
┌──────────────────────────────────────────────────────────────┐
│ [Logo] VidBox     [搜索框____________________]  [头像] [设置] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  电影                                                        │
│  [全部] [动作] [喜剧] [科幻] [恐怖] [爱情] ...                │
│  排序: [最新▾] [评分▾]  来源: [全部▾]  年份: [全部▾]          │
│                                                              │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐    │
│  │      │ │      │ │      │ │      │ │      │ │      │    │
│  │ 封面 │ │ 封面 │ │ 封面 │ │ 封面 │ │ 封面 │ │ 封面 │    │
│  │      │ │      │ │      │ │      │ │      │ │      │    │
│  │ 标题 │ │ 标题 │ │ 标题 │ │ 标题 │ │ 标题 │ │ 标题 │    │
│  │ 评分 │ │ 评分 │ │ 评分 │ │ 评分 │ │ 评分 │ │ 评分 │    │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘    │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐    │
│  │ ...  │ │ ...  │ │ ...  │ │ ...  │ │ ...  │ │ ...  │    │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘    │
│                                                              │
│           [< 1 2 3 ... 25 >]                                 │
└──────────────────────────────────────────────────────────────┘
```

#### 详情页（Detail）

```
┌──────────────────────────────────────────────────────────────┐
│ [← 返回]                                    [+ 收藏] [分享]   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌────────────────────── 大幅背景图 ──────────────────────┐  │
│  │                                                        │  │
│  │  ┌─────────┐  标题                                     │  │
│  │  │         │  原始标题                                  │  │
│  │  │  封面   │  ★ 8.5 | 2024 | 中国大陆 | 动作/科幻       │  │
│  │  │  海报   │  导演: xxx                                 │  │
│  │  │         │  主演: xxx / xxx / xxx                     │  │
│  │  └─────────┘                                           │  │
│  │                                                        │  │
│  │  [▶ 立即播放]  [继续观看 - 上次看到第5集]                │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  ─────────────────────────────────────────────────────────── │
│                                                              │
│  播放源                                                       │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐                       │
│  │ 线路1   │ │ 线路2   │ │ 线路3   │                       │
│  │ (VidBox)│ │ (Emby)  │ │ (115)   │                       │
│  └─────────┘ └─────────┘ └─────────┘                       │
│                                                              │
│  选集 (共 24 集)                                              │
│  ┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐      │
│  │ 1 ││ 2 ││ 3 ││ 4 ││ 5 ││ 6 ││ 7 ││ 8 ││ 9 ││10│      │
│  └───┘└───┘└───┘└───┘└───┘└───┘└───┘└───┘└───┘└───┘      │
│  ┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐      │
│  │11 ││12 ││13 ││14 ││15 ││16 ││17 ││18 ││19 ││20│      │
│  └───┘└───┘└───┘└───┘└───┘└───┘└───┘└───┘└───┘└───┘      │
│                                                              │
│  剧情简介                                                     │
│  ████████████████████████████████████████████████████████    │
│  ████████████████████████████████████████████████████████    │
│  ████████████████████████████████████████████████████████    │
│                                                              │
│  相关推荐                                                     │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐              │
│  │      │ │      │ │      │ │      │ │      │              │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘              │
└──────────────────────────────────────────────────────────────┘
```

#### 播放页（Player）

```
┌──────────────────────────────────────────────────────────────┐
│ [← 返回]  视频标题 - 第5集                          [字幕] [⚙] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │                                                         │ │
│  │                                                         │ │
│  │                                                         │ │
│  │                   视频播放区域                           │ │
│  │                                                         │ │
│  │                                                         │ │
│  │                                                         │ │
│  ├─────────────────────────────────────────────────────────┤ │
│  │ ▶ ■  00:12:34 / 00:45:00  ─────●────────  [🔊] [⛶] [⚙]│ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  播放控制                                                     │
│  [线路1▾] [1080P▾] [1.0x▾] [音轨▾] [字幕▾]                  │
│                                                              │
│  选集                                                         │
│  [< 上一集]  ┌───┐┌───┐┌───┐┌───┐┌───┐  [下一集 >]          │
│              │ 3 ││ 4 ││★5 ││ 6 ││ 7 │                      │
│              └───┘└───┘└───┘└───┘└───┘                      │
└──────────────────────────────────────────────────────────────┘
```

#### 设置页（Settings）

```
┌──────────────────────────────────────────────────────────────┐
│ 设置                                                          │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  侧边导航          │  内容区域                                │
│                    │                                         │
│  视频源管理    ←── │  视频源管理                              │
│  账户设置          │                                         │
│  播放设置          │  [+ 添加视频源]  [导入] [导出]            │
│  界面设置          │                                         │
│  关于              │  ┌─────────────────────────────────────┐│
│                    │  │ 🟢 VidHub影视 (MacCMS)    [编辑][删除]││
│                    │  │    https://vidhub3.top              ││
│                    │  │    上次同步: 2分钟前   视频数: 12,345 ││
│                    │  ├─────────────────────────────────────┤│
│                    │  │ 🟢 家庭影院 (Emby)        [编辑][删除]││
│                    │  │    http://192.168.1.100:8096        ││
│                    │  │    上次同步: 5分钟前   视频数: 1,234  ││
│                    │  ├─────────────────────────────────────┤│
│                    │  │ 🔴 115网盘 (Alist)        [编辑][删除]││
│                    │  │    http://alist.local:5244          ││
│                    │  │    连接失败: 无法访问服务器           ││
│                    │  └─────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────┘
```

### 6.4 响应式设计策略

| 断点 | 布局调整 |
|------|---------|
| >= 1440px | 桌面宽屏，首页每行 6 个卡片 |
| 1024-1439px | 桌面标准，首页每行 5 个卡片 |
| 768-1023px | 平板，首页每行 3-4 个卡片，侧边导航折叠 |
| < 768px | 移动端，首页每行 2-3 个卡片，底部 Tab 导航 |

**移动端特殊处理**：
- 底部 Tab 导航：首页 / 分类 / 搜索 / 我的
- 详情页：封面图全宽，信息纵向排列
- 播放页：全屏播放，手势控制（左滑亮度、右滑音量、上滑进度）
- 搜索：独立搜索页，全屏输入框

### 6.5 组件库选型

**推荐技术栈**：

| 层级 | 技术 | 理由 |
|------|------|------|
| 框架 | Next.js 15 (App Router) | SSR/SSG、API Routes、成熟的生态 |
| UI 库 | shadcn/ui + Tailwind CSS | 可定制、无运行时、符合设计自由度 |
| 状态 | Zustand | 轻量、简单、TypeScript 友好 |
| 数据获取 | TanStack Query | 缓存、去重、乐观更新 |
| 播放器 | ArtPlayer / DPlayer | 开源、可定制、支持 HLS/DASH |
| 动画 | Framer Motion | 流畅的页面过渡和微交互 |
| 图标 | Lucide Icons | 轻量、风格统一 |

---

## 七、技术架构概览

```
┌─────────────────────────────────────────────────┐
│                  前端 (Next.js)                  │
│  ┌─────────┐ ┌──────────┐ ┌──────────────────┐ │
│  │ Pages   │ │Components│ │ State (Zustand)  │ │
│  │ /home   │ │ Player   │ │ Query (TanStack) │ │
│  /detail  │ │ Card     │ │                  │ │
│  /category│ │ Search   │ │                  │ │
│  /settings│ │ Layout   │ │                  │ │
│  └─────────┘ └──────────┘ └──────────────────┘ │
└───────────────────┬─────────────────────────────┘
                    │ API Routes / Server Actions
┌───────────────────┴─────────────────────────────┐
│                  后端 (Next.js API)               │
│  ┌─────────────────────────────────────────────┐ │
│  │            Source Plugin System              │ │
│  │  ┌────────┐ ┌──────┐ ┌─────┐ ┌──────────┐  │ │
│  │  │MacCMS  │ │Emby  │ │Alist│ │Local/WebDAV│ │ │
│  │  │Plugin  │ │Plugin│ │Plugin│ │  Plugin   │  │ │
│  │  └────────┘ └──────┘ └─────┘ └──────────┘  │ │
│  └─────────────────────────────────────────────┘ │
│  ┌──────────────┐ ┌──────────────┐               │
│  │ Video Service│ │ User Service │               │
│  │ (聚合/搜索)  │ │ (认证/历史)  │               │
│  └──────────────┘ └──────────────┘               │
└───────────────────┬─────────────────────────────┘
                    │
┌───────────────────┴─────────────────────────────┐
│              数据层                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ SQLite   │  │ 文件缓存  │  │ 定时任务     │  │
│  │ (Drizzle)│  │ (封面等)  │  │ (同步/扫描)  │  │
│  └──────────┘  └──────────┘  └──────────────┘  │
└─────────────────────────────────────────────────┘
```

### 源插件系统接口

```typescript
interface SourcePlugin {
  // 元信息
  readonly type: string;
  readonly name: string;
  readonly icon: string;

  // 生命周期
  initialize(config: SourceConfig): Promise<void>;
  testConnection(): Promise<ConnectionTestResult>;
  destroy(): Promise<void>;

  // 数据操作
  getCategories(): Promise<Category[]>;
  getVideoList(params: ListParams): Promise<PaginatedResult<Video>>;
  getVideoDetail(videoId: string): Promise<Video>;
  search(keyword: string, params: SearchParams): Promise<PaginatedResult<Video>>;

  // 同步操作（可选）
  sync?(): Promise<SyncResult>;
}

interface ListParams {
  category?: string;
  page: number;
  pageSize: number;
  sort?: 'latest' | 'rating' | 'popular';
  filters?: Record<string, string>;
}

interface SearchParams {
  keyword: string;
  page: number;
  pageSize: number;
}

interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
```

---

## 八、开发路线图

### Phase 1 - MVP（4 周）
- [ ] 项目初始化（Next.js + Drizzle + SQLite）
- [ ] 用户系统（注册/登录/JWT）
- [ ] MacCMS 源插件实现
- [ ] 视频浏览/详情/播放基础流程
- [ ] 播放历史 + 收藏
- [ ] 基础 UI 框架（首页/分类/详情/播放/设置）

### Phase 2 - 核心增强（3 周）
- [ ] Emby/Jellyfin 源插件
- [ ] 全局搜索（跨源聚合）
- [ ] 多源合并
- [ ] 源配置导入/导出
- [ ] 响应式优化

### Phase 3 - 扩展功能（3 周）
- [ ] Alist 网盘源插件
- [ ] 本地文件源插件
- [ ] TMDB/豆瓣元数据增强
- [ ] 投屏功能
- [ ] 字幕支持

### Phase 4 - 体验打磨（2 周）
- [ ] PWA 支持
- [ ] 主题切换
- [ ] 播放统计
- [ ] 插件系统规范化
- [ ] 性能优化 + 测试覆盖
