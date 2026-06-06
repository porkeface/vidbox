# VidBox iPad App 改造方案

## 目标

将 VidBox 从「需要电脑运行后端」改造成「iPad 独立运行的 App」，通过 GitHub Actions 云编译，免费 Apple ID 安装到 iPad。

## 核心思路

**去掉 Rust 后端，全部逻辑移到前端**。用 Capacitor 打包为 iOS App。

```
当前架构：React 前端 ←API→ Rust 后端 (Axum + SQLite + ffmpeg)
目标架构：React + Capacitor (IndexedDB + ffmpeg.wasm + Capacitor HTTP/File 插件)
```

## 技术选型

| 组件 | 当前 | 改造后 | 原因 |
|------|------|--------|------|
| 数据库 | SQLite (sqlx) | **IndexedDB (Dexie.js)** | 浏览器原生，无需后端 |
| HTTP 请求 | Rust reqwest | **Capacitor HTTP 插件** | 绕过 CORS，无需代理 |
| HLS 播放 | 后端代理 + hls.js | **Safari 原生 HLS** | iPad Safari 原生支持 m3u8 |
| 视频下载 | Rust + ffmpeg CLI | **JS 下载 + ffmpeg.wasm** | 浏览器内完成 |
| 文件存储 | 文件系统 (downloads/) | **Capacitor File System** | iPad 本地存储 |
| 打包 | 无 | **Capacitor + GitHub Actions** | 免费云编译 iOS |

## CORS 问题解决

当前项目有一个后端代理 (`/api/proxy`) 用于：
1. **HLS 播放**：重写 m3u8 中的 segment URL 绕过 CORS
2. **视频源 API**：MacCMS 等 API 可能有 CORS 限制

**解决方案**：
- **Capacitor HTTP 插件** (`@capacitor/core` 的 `Http`) 绕过浏览器 CORS 限制，直接发原生 HTTP 请求
- **HLS 播放**：iPad Safari 原生支持 m3u8，不需要代理
- **开发环境 (Web)**：保留 Vite proxy 或使用公共 CORS 代理

## 改造分 3 个阶段

---

### 阶段 1：数据层替换（SQLite → IndexedDB）

**涉及文件：**
- `apps/web/client/src/db/` — 新建，Dexie.js 数据库层
- `apps/web/client/src/hooks/useSources.ts` — 改用 IndexedDB
- `apps/web/client/src/hooks/useUserData.ts` — 改用 IndexedDB
- `apps/web/client/src/api/sources.ts` — 保留，改为调用本地 adapter
- `apps/web/client/src/api/videos.ts` — 保留，改为调用本地 adapter

**具体改动：**

1. **新建 `src/db/database.ts`**：
```ts
import Dexie from 'dexie';
const db = new Dexie('vidbox');
db.version(1).stores({
  sources: 'id, type, enabled, sort_order',
  favorites: 'id, [source_id+video_id], added_at',
  watchHistory: 'id, [source_id+video_id+episode_index], watched_at',
  downloads: 'id, status, created_at',
});
```

2. **新建 `src/db/sources.ts`** — sources CRUD 操作
3. **新建 `src/db/favorites.ts`** — favorites CRUD 操作
4. **新建 `src/db/history.ts`** — watch history CRUD 操作
5. **新建 `src/db/downloads.ts`** — downloads CRUD 操作
6. **修改 hooks** — 所有 React Query hooks 改为读写 IndexedDB
7. **移除** `/api/auth/verify-download-key` — 改为本地验证（密码硬编码或配置）

---

### 阶段 2：网络层改造（代理 → Capacitor HTTP）

**涉及文件：**
- `apps/web/client/src/api/client.ts` — 重写，支持 Capacitor HTTP
- `apps/web/client/src/api/sources.ts` — 改为直接调用视频源 API
- `apps/web/client/src/source/` — 新建，视频源适配器（JS 版）
- `apps/web/client/src/components/video/VideoPlayer.tsx` — 移除代理逻辑

**具体改动：**

1. **新建 `src/api/http.ts`** — 统一 HTTP 客户端：
```ts
import { Capacitor } from '@capacitor/core';
import { Http } from '@capacitor/core';

export async function httpGet(url: string, headers?: Record<string, string>) {
  if (Capacitor.isNativePlatform()) {
    return Http.get({ url, headers });
  }
  return fetch(url, { headers });
}
```

2. **新建 `src/source/adapter.ts`** — 源适配器接口：
```ts
interface SourceAdapter {
  getCategories(config: SourceConfig): Promise<Category[]>;
  getVideoList(config: SourceConfig, catId: string, page: number): Promise<PaginatedResult>;
  searchVideos(config: SourceConfig, query: string, page: number): Promise<PaginatedResult>;
  getVideoDetail(config: SourceConfig, videoId: string): Promise<VideoDetail>;
}
```

3. **新建 `src/source/maccms.ts`** — MacCMS 适配器（从 Rust 移植）
4. **新建 `src/source/emby.ts`** — Emby/Jellyfin 适配器（从 Rust 移植）
5. **新建 `src/source/alist.ts`** — Alist 适配器（从 Rust 移植）
6. **新建 `src/source/index.ts`** — 适配器工厂
7. **修改 VideoPlayer.tsx** — HLS 播放改为 Safari 原生，移除 `/api/proxy` 依赖
8. **修改 `vite.config.ts`** — 开发环境保留 proxy，生产环境不用

---

### 阶段 3：下载引擎改造（Rust + ffmpeg → JS + ffmpeg.wasm）

**涉及文件：**
- `apps/web/client/src/download/` — 新建，下载引擎
- `apps/web/client/src/pages/DownloadsPage.tsx` — 改用本地下载引擎
- `apps/web/client/src/pages/PlayerPage.tsx` — 改用本地下载引擎

**具体改动：**

1. **新建 `src/download/m3u8.ts`** — m3u8 解析器：
   - `parseMasterPlaylist(body: string, baseUrl: string)` — 解析主播放列表，返回 variants
   - `parseMediaPlaylist(body: string, baseUrl: string)` — 解析媒体播放列表，返回 segments
   - `selectVariant(variants, quality)` — 选择画质

2. **新建 `src/download/downloader.ts`** — 下载引擎：
   - `downloadDirect(url: string)` — 直接下载文件
   - `downloadM3U8(url: string, quality: string)` — m3u8 下载流程：
     1. 获取 m3u8（处理 HTML 包装页面）
     2. 解析主播放列表 → 选择画质
     3. 解析媒体播放列表 → 获取 segment URLs
     4. 逐个下载 segments（4 并发，3 次重试）
     5. 合并 TS segments
     6. ffmpeg.wasm 转封装为 MP4
     7. 存储到 Capacitor File System

3. **新建 `src/download/ffmpeg.ts`** — ffmpeg.wasm 封装：
```ts
import { FFmpeg } from '@ffmpeg/ffmpeg';
const ffmpeg = new FFmpeg();
await ffmpeg.load();
// TS → MP4 转封装
await ffmpeg.writeFile('input.ts', mergedData);
await ffmpeg.exec(['-i', 'input.ts', '-c', 'copy', '-movflags', '+faststart', 'output.mp4']);
const output = await ffmpeg.readFile('output.mp4');
```

4. **新建 `src/download/storage.ts`** — 文件存储管理：
   - 使用 Capacitor File System API 存储视频文件
   - 文件名清理、路径管理

5. **修改 DownloadsPage.tsx** — 改为使用本地下载引擎（不再轮询 API）
6. **修改 PlayerPage.tsx** — 下载按钮调用本地下载引擎

---

### 阶段 4：Capacitor 打包 + GitHub Actions 编译

**新增文件：**
- `capacitor.config.ts` — Capacitor 配置
- `.github/workflows/build-ios.yml` — GitHub Actions 编译脚本

**步骤：**

1. **安装 Capacitor**：
```bash
cd apps/web/client
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/filesystem @capacitor/http
npx cap init "VidBox" "com.vidbox.app" --web-dir dist
```

2. **配置 `capacitor.config.ts`**：
```ts
const config = {
  appId: 'com.vidbox.app',
  appName: 'VidBox',
  webDir: 'dist',
  server: {
    // 允许加载外部视频源
    allowNavigation: ['*'],
  },
  ios: {
    preferredContentMode: 'tablet',
  },
};
```

3. **GitHub Actions 编译脚本**：
```yaml
name: Build iOS
on: workflow_dispatch
jobs:
  build:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: cd apps/web/client && npm install && npm run build
      - run: cd apps/web/client && npx cap sync ios
      - run: cd apps/web/client/ios && xcodebuild -workspace App.xcworkspace -scheme App -sdk iphoneos -configuration Release archive -archivePath build/App.xcarchive
      - uses: actions/upload-artifact@v4
        with: { name: vidbox-ipa, path: apps/web/client/ios/build/App.xcarchive }
```

4. **安装到 iPad**：
   - 下载 .ipa 文件
   - 用 [Sideloadly](https://sideloadly.io/) 或 [AltStore](https://altstore.io/) 安装到 iPad
   - 免费 Apple ID 签名，7 天有效期，到期重签

---

## 文件清单

### 新建文件
```
apps/web/client/src/
├── db/
│   ├── database.ts          # Dexie.js 数据库定义
│   ├── sources.ts           # Sources CRUD
│   ├── favorites.ts         # Favorites CRUD
│   ├── history.ts           # Watch History CRUD
│   └── downloads.ts         # Downloads CRUD
├── source/
│   ├── adapter.ts           # 源适配器接口
│   ├── maccms.ts            # MacCMS 适配器
│   ├── emby.ts              # Emby/Jellyfin 适配器
│   ├── alist.ts             # Alist 适配器
│   └── index.ts             # 适配器工厂
├── download/
│   ├── m3u8.ts              # m3u8 解析器
│   ├── downloader.ts        # 下载引擎
│   ├── ffmpeg.ts            # ffmpeg.wasm 封装
│   └── storage.ts           # 文件存储管理
├── api/
│   └── http.ts              # 统一 HTTP 客户端（Capacitor HTTP + fetch）
capacitor.config.ts
.github/workflows/build-ios.yml
```

### 修改文件
```
apps/web/client/src/
├── App.tsx                   # 移除后端相关路由
├── api/client.ts             # 改用 http.ts
├── api/sources.ts            # 改用本地 adapter
├── api/videos.ts             # 改用本地 adapter
├── api/userData.ts           # 改用 IndexedDB
├── hooks/useSources.ts       # 改用 IndexedDB
├── hooks/useUserData.ts      # 改用 IndexedDB
├── hooks/useVideos.ts        # 改用本地 adapter
├── components/video/VideoPlayer.tsx  # 移除代理，Safari 原生 HLS
├── pages/DownloadsPage.tsx   # 改用本地下载引擎
├── pages/PlayerPage.tsx      # 改用本地下载引擎
├── pages/OfflinePlayerPage.tsx # 改用本地文件
├── pages/SettingsPage.tsx    # 改为本地验证
├── vite.config.ts            # 调整配置
package.json                  # 新增依赖
```

### 删除文件（不再需要）
```
apps/web/server/              # 整个 Rust 后端
```

---

## 依赖变更

### 新增
```json
{
  "dexie": "^4.0.0",
  "@ffmpeg/ffmpeg": "^0.12.0",
  "@ffmpeg/util": "^0.12.0",
  "@capacitor/core": "^6.0.0",
  "@capacitor/cli": "^6.0.0",
  "@capacitor/ios": "^6.0.0",
  "@capacitor/filesystem": "^6.0.0",
  "@capacitor/preferences": "^6.0.0"
}
```

### 保留
- `hls.js` — 开发环境 Web 端仍需要
- `@tanstack/react-query` — 可选，IndexedDB 操作简单可以直接用 state
- `zustand` — 保留

---

## 风险与应对

| 风险 | 影响 | 应对 |
|------|------|------|
| ffmpeg.wasm 在 Safari 上兼容性 | 下载功能不可用 | 测试单线程版本；降级方案：跳过转封装，直接存 TS |
| iPad 内存限制（4GB） | 大文件下载 OOM | 流式处理，不把整个文件读入内存 |
| CORS 限制（Web 开发环境） | 开发不便 | Capacitor HTTP 绕过；开发时保留 Vite proxy |
| 免费签名 7 天过期 | 需要重签 | GitHub Actions 自动编译，一键重签 |
| ffmpeg.wasm 文件大（~30MB） | 首次加载慢 | 懒加载，下载时才初始化 |

---

## 执行顺序

1. 阶段 1（数据层）→ 验证 IndexedDB 正常工作
2. 阶段 2（网络层）→ 验证视频源 API 直接调用
3. 阶段 3（下载引擎）→ 验证 m3u8 下载 + ffmpeg.wasm 转封装
4. 阶段 4（打包）→ GitHub Actions 编译 + iPad 安装测试

每个阶段完成后 git commit，确保可回退。
