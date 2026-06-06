# 修复 Android 下载功能：TS → MP4 转封装

## 问题根因

原项目（Axum 服务器）和当前项目（Tauri）的下载逻辑完全一致：
1. 下载 M3U8 切片 → `temp_{id}/{idx:06}.ts`
2. 合并为 `merged.ts`
3. 用 `ffmpeg -y -i merged.ts -c copy -movflags +faststart output.mp4` 转封装
4. ffmpeg 失败则 fallback 为 `.ts` 文件

**Android 上没有 ffmpeg**，所以每次都 fallback 成 `.ts` 文件。

## 解决方案：打包静态 ffmpeg 二进制

### 步骤 1：获取 ffmpeg 静态二进制

从 https://johnvansickle.com/ffmpeg/ 下载 `aarch64` 静态构建：
- 文件：`ffmpeg-release-arm64-static.tar.xz`
- 解压后得到 `ffmpeg` 二进制文件（约 30MB）

### 步骤 2：放入项目

将 ffmpeg 二进制放到：
```
apps/web/client/src-tauri/ffmpeg/arm64-v8a/ffmpeg
```

### 步骤 3：Android 构建时复制到 jniLibs

在 Gradle 构建前，将 ffmpeg 复制到：
```
gen/android/app/src/main/jniLibs/arm64-v8a/ffmpeg
```

### 步骤 4：运行时提取并执行

在 Rust 代码中：
1. App 启动时，从 `jniLibs` 目录复制 ffmpeg 到 app 的 `cache` 目录
2. 设置可执行权限 (`chmod +x`)
3. 下载完成后，用提取的 ffmpeg 路径执行转封装

### 步骤 5：修改 `run_download_loop`

将 `tokio::process::Command::new("ffmpeg")` 改为使用提取后的 ffmpeg 路径：
```rust
let ffmpeg_path = get_ffmpeg_path(&app);
let ffmpeg_output = tokio::process::Command::new(&ffmpeg_path)
    .args([...])
    .output()
    .await;
```

## 备选方案（如果打包 ffmpeg 太大）

### 方案 B：首次启动时下载 ffmpeg

1. App 首次启动时，从 CDN 下载 ffmpeg 静态二进制
2. 保存到 app 的 cache 目录
3. 后续使用本地缓存

缺点：需要网络，首次使用体验差

### 方案 C：只保留 .ts 格式

直接保存合并后的 .ts 文件，不转 MP4。

缺点：用户体验差，部分播放器不支持 .ts

## 推荐方案

**方案 A（打包 ffmpeg）** 是最佳方案：
- 一次性解决
- 不依赖网络
- 用户体验好

APK 会增大约 30MB，但这是可接受的。
