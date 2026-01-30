import { FontAwesome5, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Snackbar } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmergencyType, useMesh } from "../../src/mesh";

export default function App() {
  /* -------------------- MESH INTEGRATION -------------------- */
  const { 
    status, 
    startMesh, 
    reportEmergency, 
    error, 
    hasPermissions,
    isConnected,
    requestPermissions 
  } = useMesh();

  /* -------------------- STATE -------------------- */
  const [activeReport, setActiveReport] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState("");
  const [reporting, setReporting] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const insets = useSafeAreaInsets();

  /* -------------------- SOS ANIMS -------------------- */
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const sosRipple = useRef(new Animated.Value(0)).current;
  const sosLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  /* -------------------- CATEGORY RIPPLE MAP -------------------- */
  const rippleMap = useRef<Record<string, Animated.Value>>({}).current;
  const rippleLoopMap = useRef<Record<string, Animated.CompositeAnimation>>({}).current;

  /* -------------------- START MESH HANDLER -------------------- */
  const handleStartMesh = async () => {
    setIsStarting(true);
    
    // Request permissions first
    if (!hasPermissions) {
      const granted = await requestPermissions();
      if (!granted) {
        Alert.alert(
          'Permissions Required',
          'Please enable Bluetooth permissions in Settings to use this app.',
          [{ text: 'OK' }]
        );
        setIsStarting(false);
        return;
      }
    }
    
    // Start mesh
    try {
      await startMesh();
      setSnackbar('Mesh network started successfully');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to start mesh network');
    } finally {
      setIsStarting(false);
    }
  };

  /* -------------------- MAIN SOS -------------------- */
  const startSOSReporting = async () => {
    if (reporting || !status.isRunning) {
      if (!status.isRunning) {
        setSnackbar('Please start mesh network first');
      }
      return;
    }

    setReporting(true);
    sosRipple.setValue(0);

    // Button pulse
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.94, duration: 120, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();

    // Infinite radial waves
    sosLoopRef.current = Animated.loop(
      Animated.timing(sosRipple, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      { iterations: -1 }
    );

    sosLoopRef.current.start();

    // Report to mesh network (generic emergency)
    try {
      await reportEmergency('MEDICAL'); // Use MEDICAL as default SOS
    } catch (err) {
      console.error('Failed to report SOS:', err);
      setSnackbar('Failed to report SOS');
    }

    setTimeout(() => {
      sosLoopRef.current?.stop();
      sosRipple.setValue(0);
      setReporting(false);
      setSnackbar("SOS successfully reported. Nearby responders alerted.");
    }, 3000);
  };

  /* -------------------- CATEGORY REPORT -------------------- */
  const startCategoryReport = async (label: string) => {
    if (activeReport || !status.isRunning) {
      if (!status.isRunning) {
        setSnackbar('Please start mesh network first');
      }
      return;
    }

    setActiveReport(label);
    setSnackbar("");

    if (!rippleMap[label]) {
      rippleMap[label] = new Animated.Value(0);
    }

    rippleMap[label].setValue(0);

    rippleLoopMap[label] = Animated.loop(
      Animated.timing(rippleMap[label], {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      { iterations: -1 }
    );

    rippleLoopMap[label].start();

    // Report to mesh network
    try {
      await reportEmergency(label.toUpperCase() as EmergencyType);
    } catch (err) {
      console.error('Failed to report emergency:', err);
      setSnackbar(`Failed to report ${label}`);
    }

    setTimeout(() => {
      rippleLoopMap[label]?.stop();
      rippleMap[label].setValue(0);
      setActiveReport(null);
      setSnackbar(`${label} incident successfully reported`);
    }, 3000);
  };

  /* -------------------- RENDER STATUS -------------------- */
  const renderMeshStatus = () => {
    if (!status.isRunning) {
      return (
        <View style={{ alignItems: 'center', marginBottom: 32 }}>
          <TouchableOpacity
            onPress={handleStartMesh}
            disabled={isStarting}
            style={{
              backgroundColor: '#2563EB',
              paddingHorizontal: 32,
              paddingVertical: 16,
              borderRadius: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            {isStarting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Ionicons name="bluetooth" size={24} color="#fff" />
            )}
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>
              {isStarting ? 'Starting...' : 'Start Mesh Network'}
            </Text>
          </TouchableOpacity>
          
          <Text style={{ color: '#9CA3AF', marginTop: 12, textAlign: 'center' }}>
            {!hasPermissions 
              ? 'Bluetooth permissions required' 
              : 'Tap to connect to nearby devices'}
          </Text>
        </View>
      );
    }

    return null;
  };

  return (
    <LinearGradient colors={["#0F2027", "#203A43", "#2C5364"]} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        {/* HEADER */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ color: "#fff", fontSize: 22 }}>Emergency Network</Text>

          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12 }}>
            <Ionicons 
              name="bluetooth" 
              size={18} 
              color={status.isRunning ? "#4ADE80" : "#9CA3AF"} 
            />
            <Text style={{ color: "#E5E7EB", marginLeft: 8 }}>
              Device ID: {status.nodeId}
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
            <Ionicons name="location-outline" size={18} color="#60A5FA" />
            <Text style={{ color: "#E5E7EB", marginLeft: 8 }}>Nyeri, Kenya</Text>
          </View>
        </View>

        {/* ALERTS */}
        <View style={{ backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 16, padding: 16, marginBottom: 32 }}>
          <Text style={{ color: "#F9FAFB", marginBottom: 8, fontWeight: '600' }}>
            Nearby Alerts
          </Text>
          {status.isRunning ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {status.isAdvertising && (
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ADE80' }} />
                )}
                <Text style={{ color: "#E5E7EB" }}>
                  {status.peerCount > 0 
                    ? `Connected to ${status.peerCount} device${status.peerCount > 1 ? 's' : ''}`
                    : 'Scanning for nearby devices...'}
                </Text>
              </View>
              {status.isAdvertising && status.isScanning && (
                <Text style={{ color: '#4ADE80', fontSize: 12, marginTop: 4 }}>
                  ● Broadcasting & Scanning Active
                </Text>
              )}
            </View>
          ) : (
            <Text style={{ color: "#9CA3AF" }}>
              Network offline - Start mesh to connect
            </Text>
          )}
        </View>

        {/* START MESH BUTTON (shown when not running) */}
        {renderMeshStatus()}

        {/* SOS BUTTON (only active when mesh running) */}
        <View style={{ alignItems: "center", marginBottom: 40, opacity: status.isRunning ? 1 : 0.5 }}>
          <View style={{ position: "relative" }}>
            <Animated.View
              style={{
                position: "absolute",
                width: 180,
                height: 180,
                borderRadius: 90,
                borderWidth: 2,
                borderColor: "#F87171",
                opacity: sosRipple.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                transform: [{ scale: sosRipple.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
              }}
            />

            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <TouchableOpacity
                onPress={startSOSReporting}
                activeOpacity={0.9}
                disabled={!status.isRunning}
                style={{
                  width: 160,
                  height: 160,
                  borderRadius: 80,
                  backgroundColor: "#DC2626",
                  justifyContent: "center",
                  alignItems: "center",
                  shadowOpacity: 0.4,
                  shadowRadius: 20,
                }}
              >
                <Text style={{ color: "#fff", fontSize: 26, fontWeight: "600" }}>
                  {reporting ? "REPORTING" : "SOS"}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>

        {/* CATEGORY GRID (only active when mesh running) */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 16, opacity: status.isRunning ? 1 : 0.5 }}>
          {[
            { label: "Earthquake", icon: <MaterialCommunityIcons name="earth" size={26} color="#FBBF24" /> },
            { label: "Flood", icon: <MaterialCommunityIcons name="waves" size={26} color="#38BDF8" /> },
            { label: "Fire", icon: <MaterialCommunityIcons name="fire" size={26} color="#F97316" /> },
            { label: "Assault", icon: <FontAwesome5 name="user-shield" size={24} color="#F43F5E" /> },
            { label: "Medical", icon: <MaterialCommunityIcons name="medical-bag" size={26} color="#4ADE80" /> },
            { label: "Accident", icon: <MaterialCommunityIcons name="car" size={26} color="#A78BFA" /> },
          ].map((item) => {
            const ripple = rippleMap[item.label];
            const isReporting = activeReport === item.label;

            return (
              <TouchableOpacity
                key={item.label}
                onPress={() => startCategoryReport(item.label)}
                disabled={!status.isRunning}
                style={{
                  width: "47%",
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderRadius: 18,
                  paddingVertical: 22,
                  alignItems: "center",
                  overflow: "hidden",
                }}
              >
                {isReporting && ripple && (
                  <Animated.View
                    style={{
                      position: "absolute",
                      width: 120,
                      height: 120,
                      borderRadius: 60,
                      borderWidth: 2,
                      borderColor: "#FFFFFF",
                      opacity: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
                      transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 3.8] }) }],
                    }}
                  />
                )}

                {item.icon}
                <Text style={{ color: "#E5E7EB", marginTop: 10 }}>
                  {isReporting ? "REPORTING…" : item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

      </ScrollView>
      <Snackbar
        visible={!!snackbar}
        onDismiss={() => setSnackbar("")}
        duration={2500}
        style={{
          backgroundColor: snackbar.includes('Failed') || snackbar.includes('Please') ? '#EF4444' : "#16A34A",
          borderRadius: 14,
        }}
        wrapperStyle={{
          position: "absolute",
          top: insets.top + 20,
          left: 25,
          right: 25,
          zIndex: 999,
        }}
      >
        <Text
          style={{
            color: "#FFFFFF",
            fontWeight: "700",
            textAlign: "center",
            fontSize: 14,
          }}
        >
          {snackbar}
        </Text>
      </Snackbar>
    </LinearGradient>
  );
}