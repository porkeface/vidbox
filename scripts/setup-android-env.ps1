# Android Build Environment Setup
# Run this once (as Administrator) to set up environment variables for Android builds.

[System.Environment]::SetEnvironmentVariable("ANDROID_HOME", "D:\SDK\androidSDK\Sdk", "User")
[System.Environment]::SetEnvironmentVariable("NDK_HOME", "D:\SDK\androidSDK\Sdk\ndk\27.2.12479018", "User")
[System.Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Users\Hxxim\.jdks\jdk17.0.19_10", "User")

Write-Host "Environment variables set successfully." -ForegroundColor Green
Write-Host "  ANDROID_HOME = D:\SDK\androidSDK\Sdk"
Write-Host "  NDK_HOME     = D:\SDK\androidSDK\Sdk\ndk\27.2.12479018"
Write-Host "  JAVA_HOME    = C:\Users\Hxxim\.jdks\jdk17.0.19_10"
Write-Host ""
Write-Host "Please restart your terminal/IDE for changes to take effect." -ForegroundColor Yellow
