#!/bin/bash

# Exit on error
set -e

echo "🚀 Starting LifeSet Android Release Build Process..."

# Navigate to android directory
cd android

# Clean the project
echo "🧹 Cleaning project..."
./gradlew clean

# Build the release APK
echo "🏗️ Building Release APK..."
./gradlew assembleRelease

# Check if build was successful
if [ $? -eq 0 ]; then
  APK_PATH="app/build/outputs/apk/release/app-release.apk"
  echo "✅ Build Successful!"
  echo "📦 APK location: android/$APK_PATH"
  
  # Go back to root
  cd ..
  
  # Optional: Install on device if --install flag is provided
  if [[ "$1" == "--install" ]]; then
    echo "📲 Installing APK on connected device..."
    adb install -r android/$APK_PATH
  fi
else
  echo "❌ Build Failed!"
  exit 1
fi
