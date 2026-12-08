$ErrorActionPreference = "Stop"

if (-not $env:JAVA_HOME -or -not (Test-Path $env:JAVA_HOME)) {
  if (Test-Path "C:\Program Files\Java\jdk-21.0.12") {
    $env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.12"
  }
}
if (-not $env:ANDROID_HOME -or -not (Test-Path $env:ANDROID_HOME)) {
  if (Test-Path "F:\Android\Sdk") {
    $env:ANDROID_HOME = "F:\Android\Sdk"
  }
}
if ($env:ANDROID_HOME) {
  $env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
}
if (-not $env:GRADLE_USER_HOME -and (Test-Path "F:\Android\gradle-home")) {
  $env:GRADLE_USER_HOME = "F:\Android\gradle-home"
}

Set-Location $PSScriptRoot
npm.cmd run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

npx.cmd cap sync android
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Set-Location "$PSScriptRoot\android"
.\gradlew.bat assembleDebug
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$apk = "$PSScriptRoot\android\app\build\outputs\apk\debug\app-debug.apk"
Write-Host ""
Write-Host "APK generado correctamente en: $apk" -ForegroundColor Green
