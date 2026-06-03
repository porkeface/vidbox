## 任务清单

### Phase 1：项目脚手架

- [x] 初始化 pnpm monorepo（pnpm-workspace.yaml, turbo.json）
- [x] 创建 Rust Axum 后端项目（Cargo.toml, main.rs）
- [x] 创建 React 前端项目（Vite + TypeScript + shadcn/ui）
- [x] 创建 @vidbox/core 共享类型包
- [x] 配置开发环境（前后端联调、热更新）

### Phase 2：核心数据模型与适配器接口

- [x] 定义统一数据模型（VideoItem, VideoDetail, PlaySource, Episode, Category）
- [x] 定义源配置模型（SourceConfig discriminated union）
- [x] 定义源适配器 trait（SourceAdapter: test_connection, get_categories, get_video_list, search, get_video_detail）
- [x] 实现 SQLite 数据库 schema（sources, favorites, watch_history）

### Phase 3：MacCMS 源适配器

- [x] 实现 MacCMS JSON API 请求（/api.php/provide/vod/）
- [x] 实现 vod_play_url 三层分隔符解析（$$$ > # > $）
- [x] 实现分类、列表、搜索、详情的完整适配
- [x] 处理 Cloudflare 反爬（User-Agent + 检测 CF 挑战）

### Phase 4：Emby/Jellyfin 源适配器

- [x] 实现 Emby/Jellyfin 认证（API Key / AccessToken）
- [x] 实现媒体库列表获取（/Library/VirtualFolders）
- [x] 实现媒体项查询（/Users/{Id}/Items）
- [x] 实现播放流地址获取（/Videos/{Id}/stream）

### Phase 5：Alist 网盘适配器

- [x] 实现 Alist 认证（Authorization header）
- [x] 实现文件列表（/api/fs/list）
- [x] 实现播放链接获取（/api/fs/get → raw_url）

### Phase 6：协议代理与本地文件（后续阶段）

- [ ] 实现本地文件扫描（遍历目录，识别视频文件）
- [ ] 实现 WebDAV 协议适配（dav-client）
- [ ] 实现 SMB 协议适配（smb-client）
- [ ] 实现 localhost HTTP 代理（将非 HTTP 协议转为 HTTP 流）

### Phase 7：前端 UI — 源管理

- [x] 源列表页（显示已添加的源，删除）
- [x] 添加源表单（MacCMS URL 输入）
- [ ] 源连接测试
- [ ] biu/TVBox/legado 格式导入

### Phase 8：前端 UI — 浏览与搜索（后续阶段）

- [ ] 首页（源选择 + 分类入口）
- [ ] 分类页（视频网格 + 分页）
- [ ] 视频详情页（封面 + 多线路 + 选集）
- [ ] 搜索功能（跨源搜索 + 结果聚合）

### Phase 9：前端 UI — 播放器（后续阶段）

- [ ] 视频播放器组件（hls.js + <video>）
- [ ] 播放控制栏（播放/暂停、进度、音量、全屏）
- [ ] 选集面板（剧集列表 + 线路切换）
- [ ] 播放进度记录（精确到秒的续播）

### Phase 10：用户数据（后续阶段）

- [ ] 播放历史记录
- [ ] 收藏功能
- [ ] 续播功能（自动跳转到上次播放位置）

### Phase 11：API 路由与联调

- [x] 源管理 API（CRUD）
- [x] 视频数据 API（分类、列表、搜索、详情）
- [ ] 播放代理 API（resolve_play_url + stream proxy）
- [ ] 用户数据 API（历史、收藏）
- [ ] 前后端联调
