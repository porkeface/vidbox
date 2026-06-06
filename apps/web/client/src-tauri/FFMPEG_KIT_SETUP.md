# FFmpeg-Kit Android Integration

## Overview

The current Rust code calls `ffmpeg` via `tokio::process::Command`. On Android, we need a different approach since raw binaries cannot be executed directly from the APK.

## Option A: Gradle Dependency (Recommended for Production)

Add ffmpeg-kit as a Gradle dependency and create a Tauri plugin in Kotlin to wrap ffmpeg-kit calls.

### Steps

1. Add to `apps/web/client/src-tauri/gen/android/app/build.gradle`:

```gradle
dependencies {
    implementation 'com.arthenica:ffmpeg-kit-full:6.0-2'
}
```

2. Create a Kotlin Tauri plugin that exposes ffmpeg-kit functionality:

```kotlin
package com.vidbox.app

import android.app.Activity
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import app.tauri.plugin.Invoke

@TauriPlugin
class FFmpegPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun execute(invoke: Invoke) {
        val args = invoke.getString("args") ?: ""
        val session = com.arthenica.ffmpegkit.FFmpegKit.execute(args)
        val returnCode = session.returnCode
        val output = session.output
        val result = JSObject()
        result.put("code", returnCode.value)
        result.put("output", output)
        invoke.resolve(result)
    }
}
```

3. Register the plugin in the Tauri Android activity.

4. From Rust, call the plugin via Tauri's plugin system instead of `tokio::process::Command`.

### Pros
- Well-maintained, battle-tested library
- Supports all ffmpeg codecs
- No need to bundle separate binaries
- Proper Android lifecycle integration

### Cons
- Large APK size (~30-50MB for full variant)
- Requires Kotlin plugin wrapper code
- Need to modify existing Rust ffmpeg invocation code

## Option B: Bundled FFmpeg Binary

Bundle a statically compiled ffmpeg binary in the APK assets and call it from Rust.

### Steps

1. Download a static ffmpeg build for Android (arm64/armv7):
   - https://johnvansickle.com/ffmpeg/
   - Or build from source with Android NDK

2. Place the binary in `src-tauri/assets/ffmpeg-android-{arch}`

3. On app start, copy the binary from assets to the app's internal storage and make it executable:

```kotlin
// In a Kotlin plugin or activity
val ffmpegFile = File(filesDir, "ffmpeg")
if (!ffmpegFile.exists()) {
    assets.open("ffmpeg-android-arm64").use { input ->
        ffmpegFile.outputStream().use { output ->
            input.copyTo(output)
        }
    }
    ffmpegFile.setExecutable(true)
}
```

4. From Rust, use the path to the extracted binary:

```rust
let ffmpeg_path = app.path().app_data_dir()?.join("ffmpeg");
tokio::process::Command::new(ffmpeg_path)
    .args(&["-i", "input.mp4", ...])
    .output()
    .await?;
```

### Pros
- Minimal code changes to existing Rust logic
- Full control over ffmpeg version
- Can use a minimal build with only needed codecs

### Cons
- Must manage binary distribution per architecture
- SELinux restrictions may block execution on some devices
- Larger APK size for multi-arch
- Security considerations around executable extraction

## Recommendation

**Use Option A (Gradle dependency)** for production. It is the standard Android approach, well-maintained, and integrates properly with the Android lifecycle. The Kotlin plugin wrapper is a one-time cost.

Use Option B only if you need a very specific ffmpeg version or minimal build size with custom codec selection.

## Implementation Priority

1. First, ensure the Tauri Android build works without ffmpeg
2. Then add the ffmpeg-kit Gradle dependency
3. Create the Kotlin plugin wrapper
4. Modify Rust code to use the Tauri plugin API for ffmpeg calls
