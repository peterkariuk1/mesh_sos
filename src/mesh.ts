/**
 * React Native integration for Mesh Network
 * 
 * Import this in your App.tsx and use the hooks.
 * 
 * IMPORTANT: Bluetooth permissions must be requested BEFORE calling startMesh().
 * The native module will reject if permissions are missing.
 */

import { useEffect, useState } from 'react';
import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

const { MeshNetwork } = NativeModules;

/**
 * Flag indicating whether the native module is available.
 * Will be false when running in Expo Go or before native build.
 */
export const isNativeModuleAvailable = !!MeshNetwork;

// Log warning if native module is not available (development mode)
if (!MeshNetwork) {
  console.warn(
    '[MeshNetwork] Native module not found. Running in mock mode.\n' +
    'To use actual mesh networking:\n' +
    '1. Build the Android app (cd android && ./gradlew clean assembleDebug)\n' +
    '2. Restart Metro bundler\n' +
    '3. Reinstall the app'
  );
}

/**
 * Mock implementation for development when native module is not available.
 * Allows the app to run without crashing in Expo Go or before native build.
 */
const MockMeshNetwork = {
  startMesh: async () => {
    console.log('[MockMesh] startMesh called - native module not available');
    return Promise.resolve();
  },
  stopMesh: async () => {
    console.log('[MockMesh] stopMesh called - native module not available');
    return Promise.resolve();
  },
  reportEmergency: async (type: string) => {
    console.log(`[MockMesh] reportEmergency(${type}) called - native module not available`);
    return Promise.resolve();
  },
  getMeshStatus: async () => {
    console.log('[MockMesh] getMeshStatus called - native module not available');
    return {
      isRunning: false,
      nodeId: 'MOCK-000000',
      peerCount: 0,
      isAdvertising: false,
      isScanning: false,
    };
  },
  getNodeId: async () => {
    console.log('[MockMesh] getNodeId called - native module not available');
    return 'MOCK-000000';
  },
};

// Use the native module if available, otherwise use mock
const MeshNetworkModule = MeshNetwork || MockMeshNetwork;

// Create event emitter only if native module exists
const meshEventEmitter = MeshNetwork ? new NativeEventEmitter(MeshNetwork) : null;

/* -------------------- TYPES -------------------- */

export interface MeshStatus {
  isRunning: boolean;
  nodeId: string;
  peerCount: number;
  isAdvertising: boolean;
  isScanning: boolean;
}

export type EmergencyType = 
  | 'FIRE' 
  | 'FLOOD' 
  | 'ACCIDENT' 
  | 'ASSAULT' 
  | 'MEDICAL' 
  | 'EARTHQUAKE';

/* -------------------- NATIVE BRIDGE -------------------- */

/**
 * Request Bluetooth permissions.
 * Must be called before startMesh().
 * 
 * Returns true if granted, false if denied.
 */
export const requestBluetoothPermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return false; // iOS not supported
  }

  try {
    if (Platform.Version >= 31) {
      // Android 12+ (API 31+)
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
      ]);

      return (
        granted['android.permission.BLUETOOTH_SCAN'] === PermissionsAndroid.RESULTS.GRANTED &&
        granted['android.permission.BLUETOOTH_CONNECT'] === PermissionsAndroid.RESULTS.GRANTED &&
        granted['android.permission.BLUETOOTH_ADVERTISE'] === PermissionsAndroid.RESULTS.GRANTED
      );
    } else {
      // Android 11 and below - only need location permission
      // BLUETOOTH and BLUETOOTH_ADMIN are normal permissions (auto-granted)
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.error('Failed to request Bluetooth permissions:', err);
    return false;
  }
};

export const MeshAPI = {
  /**
   * Check if native module is available.
   */
  isAvailable: () => isNativeModuleAvailable,

  /**
   * Start the mesh network service.
   * Requires Bluetooth permissions to be granted first.
   */
  startMesh: async (): Promise<void> => {
    return MeshNetworkModule.startMesh();
  },

  /**
   * Stop the mesh network service.
   */
  stopMesh: async (): Promise<void> => {
    return MeshNetworkModule.stopMesh();
  },

  /**
   * Report an emergency to the network.
   */
  reportEmergency: async (type: EmergencyType): Promise<void> => {
    return MeshNetworkModule.reportEmergency(type);
  },

  /**
   * Get current mesh status.
   */
  getMeshStatus: async (): Promise<MeshStatus> => {
    return MeshNetworkModule.getMeshStatus();
  },

  /**
   * Get this device's Bluetooth ID.
   */
  getNodeId: async (): Promise<string> => {
    return MeshNetworkModule.getNodeId();
  },
};

/* -------------------- REACT HOOKS -------------------- */

/**
 * Hook to manage mesh lifecycle and get status.
 * 
 * Usage:
 * const { status, startMesh, reportEmergency, error } = useMesh();
 * 
 * Note: Call requestPermissions() before startMesh()
 */
export function useMesh() {
  const [status, setStatus] = useState<MeshStatus>({
    isRunning: false,
    nodeId: 'BT-Unknown',
    peerCount: 0,
    isAdvertising: false,
    isScanning: false,
  });

  const [error, setError] = useState<string | null>(null);
  const [hasPermissions, setHasPermissions] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  // Request permissions on mount
  useEffect(() => {
    requestBluetoothPermissions().then(setHasPermissions);
  }, []);

  // Listen for native events
  useEffect(() => {
    // Skip event listeners if native module is not available
    if (!meshEventEmitter) {
      return;
    }

    const onConnected = meshEventEmitter.addListener(
      'onMeshConnected',
      (event: { connected: boolean }) => {
        console.log('Mesh connected:', event.connected);
        setIsConnected(event.connected);
      }
    );

    const onStatusChanged = meshEventEmitter.addListener(
      'onMeshStatusChanged',
      (newStatus: MeshStatus) => {
        console.log('Mesh status update:', newStatus);
        setStatus(newStatus);
      }
    );

    const onPeerCountChanged = meshEventEmitter.addListener(
      'onPeerCountChanged',
      (event: { count: number }) => {
        console.log('Peer count changed:', event.count);
        setStatus(prev => ({ ...prev, peerCount: event.count }));
      }
    );

    return () => {
      onConnected.remove();
      onStatusChanged.remove();
      onPeerCountChanged.remove();
    };
  }, []);

  // Poll mesh status every 2 seconds when running (backup to native events)
  useEffect(() => {
    if (!status.isRunning) return;

    const interval = setInterval(async () => {
      try {
        const newStatus = await MeshAPI.getMeshStatus();
        setStatus(newStatus);
      } catch (err) {
        console.error('Failed to get mesh status:', err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [status.isRunning]);

  const requestPermissions = async () => {
    const granted = await requestBluetoothPermissions();
    setHasPermissions(granted);
    
    if (!granted) {
      setError('Bluetooth permissions denied');
    }
    
    return granted;
  };

  const startMesh = async () => {
    try {
      setError(null);
      
      // Ensure permissions
      if (!hasPermissions) {
        const granted = await requestPermissions();
        if (!granted) {
          setError('Bluetooth permissions required');
          return;
        }
      }
      
      await MeshAPI.startMesh();
      
      // Get initial status
      setTimeout(async () => {
        const newStatus = await MeshAPI.getMeshStatus();
        setStatus(newStatus);
      }, 500);
    } catch (err: any) {
      setError(err.message || 'Failed to start mesh');
      console.error('Failed to start mesh:', err);
    }
  };

  const stopMesh = async () => {
    try {
      setError(null);
      await MeshAPI.stopMesh();
      setStatus({
        isRunning: false,
        nodeId: 'BT-Unknown',
        peerCount: 0,
        isAdvertising: false,
        isScanning: false,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to stop mesh');
      console.error('Failed to stop mesh:', err);
    }
  };

  const reportEmergency = async (type: EmergencyType) => {
    try {
      setError(null);
      await MeshAPI.reportEmergency(type);
    } catch (err: any) {
      setError(err.message || 'Failed to report emergency');
      console.error('Failed to report emergency:', err);
      throw err;
    }
  };

  return {
    status,
    error,
    hasPermissions,
    isConnected,
    requestPermissions,
    startMesh,
    stopMesh,
    reportEmergency,
  };
}