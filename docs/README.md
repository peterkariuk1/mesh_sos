# Complete Setup Guide 


## Step 1: Register the Expo Module

### 1.1 Create expo-module.config.json

Create `android/expo-module.config.json`:

```json
{
  "platforms": ["android"],
  "android": {
    "modules": ["com.yourapp.expo.MeshModule"]
  }
}
```

**Replace `com.yourapp` with your actual package name!**

### 1.2 Update build.gradle

Edit `android/app/build.gradle` and ensure you have:

```gradle
apply plugin: 'com.android.application'

// ADD THIS LINE if not present:
apply from: file("../../node_modules/@react-native-community/cli-platform-android/native_modules.gradle")
applyNativeModulesAppBuildGradle(project)
```

### 1.3 Update settings.gradle

Edit `android/settings.gradle` and ensure:

```gradle
apply from: file("../node_modules/@react-native-community/cli-platform-android/native_modules.gradle")
applyNativeModulesSettingsGradle(settings)

include ':app'
project(':app').projectDir = new File(rootProject.projectDir, './app')
```

## Step 2: Copy All Files

```bash
# Create directory structure
mkdir -p android/app/src/main/java/com/yourapp/mesh
mkdir -p android/app/src/main/java/com/yourapp/expo
mkdir -p android/app/src/main/java/com/yourapp/util

# Copy Kotlin files
cp mesh-network/android/app/src/main/java/com/yourapp/mesh/*.kt \
   your-project/android/app/src/main/java/com/yourapp/mesh/

cp mesh-network/android/app/src/main/java/com/yourapp/expo/MeshModule.kt \
   your-project/android/app/src/main/java/com/yourapp/expo/

cp mesh-network/android/app/src/main/java/com/yourapp/util/MeshLogger.kt \
   your-project/android/app/src/main/java/com/yourapp/util/

cp mesh-network/android/app/src/main/java/com/yourapp/ExpoMeshPackage.kt \
   your-project/android/app/src/main/java/com/yourapp/

# Copy config
cp mesh-network/android/expo-module.config.json \
   your-project/android/

# Copy TypeScript/React files
cp mesh-network/src/mesh.ts your-project/src/
cp mesh-network/app/layout.tsx your-project/app/
```

## Step 3: Replace Package Names

Replace `com.yourapp` with your actual package name (e.g., `com.company.emergencyapp`) in:

- All `.kt` files
- `AndroidManifest.xml`
- `expo-module.config.json`

**Use Find & Replace in your IDE:**
```
Find: com.yourapp
Replace: com.yourcompany.yourapp
```

## Step 4: Update AndroidManifest.xml

Merge these sections into your `android/app/src/main/AndroidManifest.xml`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.yourapp">  <!-- CHANGE THIS -->

    <!-- Bluetooth Permissions -->
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />
    
    <!-- Android 12+ -->
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" 
        android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADVERTISE" />
    
    <!-- Foreground Service -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE" />
    
    <!-- BLE Hardware -->
    <uses-feature android:name="android.hardware.bluetooth_le" android:required="true" />

    <application
        android:name=".MainApplication"
        android:label="@string/app_name"
        android:icon="@mipmap/ic_launcher"
        android:allowBackup="false"
        android:theme="@style/AppTheme">

        <!-- YOUR EXISTING ACTIVITIES HERE -->

        <!-- ADD THIS SERVICE -->
        <service
            android:name=".mesh.MeshService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="connectedDevice" />

    </application>

</manifest>
```

## Step 5: Clean Build

```bash
cd android

# Clean everything
./gradlew clean
rm -rf .gradle/
rm -rf app/build/

# Rebuild
./gradlew assembleDebug

cd ..
```

## Step 6: Verify Module Registration

Before running the app, let's verify the module is registered:

```bash
# Check if module is in build
cd android
./gradlew app:dependencies | grep -i mesh

# Should see output related to MeshModule
```

## Step 7: Test on Physical Device

**IMPORTANT: BLE requires physical device - emulator won't work!**

```bash
# Install on device
npm run android

# Or manually
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Step 8: Verify Logs

Open logcat to see what's happening:

```bash
adb logcat | grep -E "MeshNetwork|ReactNativeJS"
```

**Expected logs on app start:**

```
ReactNativeJS: 'MeshNetwork module found'
MeshNetwork: MeshModule created
```

**When you tap "Start Mesh Network":**

```
ReactNativeJS: 'Requesting Bluetooth permissions'
MeshNetwork: Mesh network start requested
MeshNetwork: MeshService onCreate
MeshNetwork: Node ID: BT-XXXXXXXX
MeshNetwork-BLE: Starting BLE advertising
MeshNetwork-BLE: Advertising started successfully
MeshNetwork-BLE: BLE scanning started
```

## Step 9: Test Flow

### 9.1 First Launch
1. Open app
2. Should see "Start Mesh Network" button
3. Device ID shows "BT-Unknown"
4. Nearby Alerts shows "Network offline"

### 9.2 Tap Start Mesh Network
1. Permission dialog appears
2. Grant "Nearby devices" / "Bluetooth" permission
3. Button changes to "Starting..."
4. After 1-2 seconds:
   - Button disappears
   - Device ID updates to "BT-XXXXXXXX"
   - Nearby Alerts shows "Scanning for nearby devices..."
   - Green dot appears
   - Bluetooth icon turns green

### 9.3 With Second Device
1. Repeat steps on second device
2. Both devices should show:
   - "Connected to 1 device"
   - Peer count = 1

### 9.4 Report Emergency
1. Tap any category button (e.g., "Fire")
2. Button shows "REPORTING..." with ripple animation
3. After 3 seconds: "Fire incident successfully reported"

## Troubleshooting

### Issue: "Cannot read property 'reportEmergency' of null"

**Cause**: Native module not registered

**Fix**:
1. Verify `expo-module.config.json` exists in `android/`
2. Package name matches everywhere
3. Clean rebuild: `cd android && ./gradlew clean && ./gradlew assembleDebug`
4. Restart Metro: `npm start -- --reset-cache`

**Verify module loads:**
```typescript
import { NativeModules } from 'react-native';
console.log('MeshNetwork module:', NativeModules.MeshNetwork);
// Should NOT be undefined
```

### Issue: Permission dialog not appearing

**Fix**:
1. Check `targetSdkVersion >= 31` in `build.gradle`
2. Verify permissions in `AndroidManifest.xml`
3. Manually trigger:
   ```typescript
   const { requestPermissions } = useMesh();
   await requestPermissions();
   ```

### Issue: "Mesh network starting..." forever

**Cause**: Service not starting or binding failing

**Fix**:
1. Check logcat for errors:
   ```bash
   adb logcat | grep -E "MeshService|MeshModule"
   ```
2. Verify service declaration in manifest
3. Check Bluetooth is enabled on device
4. Ensure `foregroundServiceType="connectedDevice"` is set

**Manual check:**
```bash
adb shell dumpsys activity services | grep MeshService
# Should show service running
```

### Issue: No peers discovered

**Fix**:
1. Both devices must have mesh running
2. Bluetooth must be ON
3. Devices within 10-30 meters
4. Check logs on both devices:
   ```bash
   adb logcat | grep "BLE"
   ```

**Expected on both devices:**
```
MeshNetwork-BLE: Advertising started successfully
MeshNetwork-BLE: BLE scanning started
MeshNetwork-BLE: Discovered peer: XX:XX:XX:XX:XX:XX (RSSI: -65)
```

### Issue: Service killed in background

**Cause**: Android OEM battery optimization

**Fix**:
1. User must whitelist app:
   - Settings → Apps → YourApp → Battery → Unrestricted
2. Disable battery optimization for app
3. On Xiaomi/Huawei: Manually enable "Autostart"

## State Flow Diagram

```
React Native Layout
    ↓ (user taps "Start Mesh")
requestPermissions()
    ↓ (permissions granted)
startMesh()
    ↓
MeshModule.startMesh()
    ↓
Start MeshService (foreground)
    ↓
Bind to MeshService
    ↓
serviceConnection.onServiceConnected()
    ↓
MeshModule emits "onMeshConnected"
    ↓
React Native receives event
    ↓
UI updates: isConnected = true
    ↓
MeshModule starts polling
    ↓
Every 2s: getMeshStatus() → emit "onMeshStatusChanged"
    ↓
React Native receives status updates
    ↓
UI shows: peer count, advertising, scanning
```

## Verification Checklist

Before considering Phase 1 complete:

- [ ] Module registered (no "null" errors)
- [ ] Permission dialog appears on first launch
- [ ] "Start Mesh Network" button works
- [ ] Device ID updates to "BT-XXXXXXXX"
- [ ] Bluetooth icon turns green when running
- [ ] Nearby Alerts shows current state
- [ ] With 2 devices: peer count increases
- [ ] Logcat shows advertising/scanning messages
- [ ] Emergency buttons are disabled when mesh off
- [ ] Emergency buttons work when mesh running
- [ ] Foreground notification appears
- [ ] Service survives app backgrounding

## Next Steps

Once all checklist items pass:
- Phase 1 is complete ✅
- Ready for Phase 2: GATT connections
- You can actually send messages between devices

---

**Still having issues?** Share:
1. Logcat output: `adb logcat | grep MeshNetwork`
2. Build output errors
3. Which step failed