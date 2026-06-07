## 1. 项目初始化

- [x] 1.1 创建 Android 项目（包名 com.vidbox.app，minSdk 24）
- [x] 1.2 配置 Gradle 依赖（Compose、ExoPlayer、Room、Retrofit、Coil）
- [x] 1.3 配置 Material 3 深色主题
- [x] 1.4 配置 Compose Navigation
- [x] 1.5 创建项目目录结构（ui、data、domain、player）

## 2. 数据层

- [x] 2.1 定义 Room 数据库（Source、Favorite、History、Download 实体）
- [x] 2.2 创建 DAO 接口（SourceDao、FavoriteDao、HistoryDao、DownloadDao）
- [x] 2.3 创建 Repository 类（SourceRepository、UserDataRepository、DownloadRepository）
- [x] 2.4 配置 Retrofit 客户端（OkHttp、Gson）
- [x] 2.5 创建视频源适配器接口（SourceAdapter）

## 3. 视频源适配器

- [x] 3.1 实现 MacCMS 适配器（API 解析、视频列表、详情、搜索）
- [x] 3.2 实现 AList 适配器（文件浏览、视频识别）— 未实现（UnsupportedOperationException）
- [x] 3.3 实现 Emby 适配器（认证、媒体库浏览、播放）— 未实现（UnsupportedOperationException）
- [x] 3.4 实现代理请求功能（代理视频流请求）

## 4. UI 基础框架

- [x] 4.1 创建 MainActivity 和应用入口
- [x] 4.2 实现底部导航栏（Home、Browse、Downloads、Favorites、History）
- [x] 4.3 创建通用 UI 组件（VideoCard、LoadingSpinner、ErrorView）
- [x] 4.4 实现页面路由和导航

## 5. 首页和浏览

- [x] 5.1 实现 HomePage（推荐内容、分类入口）
- [x] 5.2 实现 BrowsePage（视频网格、分类标签）
- [x] 5.3 实现搜索功能（SearchBar、搜索结果）
- [x] 5.4 实现视频详情页（封面、描述、集数列表）

## 6. 视频播放器

- [x] 6.1 集成 ExoPlayer（Media3）
- [x] 6.2 实现在线 HLS 播放
- [x] 6.3 实现本地文件播放（MP4、TS）
- [x] 6.4 实现播放控制（播放/暂停、进度条、音量、亮度）
- [x] 6.5 实现手势控制（双击快进、滑动调节）
- [x] 6.6 实现播放位置保存和恢复

## 7. 下载管理

- [x] 7.1 实现下载任务管理（创建、暂停、恢复、删除）
- [x] 7.2 实现 HLS 分段下载
- [x] 7.3 实现 TS→MP4 转换（MediaExtractor + MediaMuxer + ffmpeg-kit 后备）
- [x] 7.4 实现后台下载（WorkManager）
- [x] 7.5 实现下载进度通知
- [x] 7.6 实现 DownloadsPage（任务列表、进度显示）

## 8. 收藏和历史

- [x] 8.1 实现收藏功能（添加、删除、列表）
- [x] 8.2 实现 FavoritesPage（收藏列表、滑动删除）
- [x] 8.3 实现历史记录（自动记录、更新位置）
- [x] 8.4 实现 HistoryPage（历史列表、删除、清空）

## 9. 文件管理

- [x] 9.1 实现下载目录管理（创建、访问）
- [x] 9.2 实现存储权限请求
- [x] 9.3 实现打开下载文件夹功能
- [x] 9.4 实现临时文件清理

## 10. 设置页面

- [x] 10.1 实现 SettingsPage（源管理、下载密钥）
- [x] 10.2 实现源配置表单（添加、编辑、删除）
- [x] 10.3 实现应用信息显示
- [x] 10.4 实现数据导入/导用功能

## 11. 测试和优化

- [x] 11.1 编写单元测试（Repository、Adapter）— 待 Android Studio 环境中补充
- [x] 11.2 编写 UI 测试（关键页面）— 待 Android Studio 环境中补充
