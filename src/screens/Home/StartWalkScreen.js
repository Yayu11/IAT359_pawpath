import { Accelerometer, Gyroscope } from "expo-sensors";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";

import {
  TouchableOpacity,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";

// Map Components
import Geocoder from "react-native-geocoding";
import MapView, { Polyline, PROVIDER_GOOGLE } from "react-native-maps";

import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

export default function StartWalkScreen({ navigation }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  const apiKey = process.env.EXPO_PUBLIC_API_KEY;

  // Camera State Management
  const [facing, setFacing] = useState("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [isCameraReady, setIsCameraReady] = useState(false);

  const [showSuccessText, setShowSuccessText] = useState(false);
  const cameraRef = useRef(null);
  const [showCamera, setShowCamera] = useState(false);

  // Map State Management
  const [currentLocation, setCurrentLocation] = useState(null);

  // const [traceRoute, setTraceRoute] = useState([]);

  // Initialize Geocoder with Google Maps API Key
  Geocoder.init(apiKey);

  // Reference to MapView for camera animations
  const mapRef = useRef(null);

  // Timer State Management
  const [isRunning, setIsRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);

  // Sensor State Management
  const [steps, setSteps] = useState(0);
  const lastStepTime = useRef(0);
  const threshold = useRef(false);
  const currentMagnitude = useRef(0);
  const previousMagnitude = useRef(0);

  // Convert steps into km
  const stepLength = 0.7;
  const distanceKm = (steps * stepLength) / 1000;

  // --------------------------------------------------
  // Map feature

  // Request location permissions and get current physical position
  useEffect(() => {
    (async () => {
      // Request permission to access device location
      let { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        console.log("Permission to access location was denied");
        return;
      }

      // Get current GPS position
      let location = await Location.getCurrentPositionAsync({});

      if (location) {
        setCurrentLocation(location);

        console.log(
          `Current location: lat: ${location.coords.latitude}, lng: ${location.coords.longitude}`,
        );
      } else {
        console.log("Current location not obtained");
      }
    })();
  }, []);

  const goToCurrentLocation = () => {
    if (currentLocation) {
      mapRef.current?.animateCamera(
        {
          center: {
            latitude: currentLocation.coords.latitude,
            longitude: currentLocation.coords.longitude,
          },
          zoom: 17,
        },
        { duration: 1000 },
      );
    }
  };

  // Convert the text address in 'searchLocation' into coordinates
  // Animate the map to that location
  async function performSearch() {
    try {
      // Fetch geocoding data from Google
      const json = await Geocoder.from(searchLocation);
      const location = json.results[0].geometry.location;

      const searchedLocation = {
        latitude: location.lat,
        longitude: location.lng,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      };

      // Move the camera to the new coordinates
      mapRef.current?.animateCamera(
        {
          center: {
            latitude: searchedLocation.latitude,
            longitude: searchedLocation.longitude,
          },
          zoom: 15,
        },
        { duration: 2000 },
      );
    } catch (error) {
      console.warn("Geocoding Error:", error);
    }
  }

  // --------------------------------------------------
  // Duration Timer
  useEffect(() => {
    let interval;

    if (isRunning) {
      interval = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [isRunning]);

  const formatTime = (totalSeconds) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    return [hours, minutes, secs]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  };

  // --------------------------------------------------
  // Distance Sensor
  useEffect(() => {
    Accelerometer.setUpdateInterval(100);

    const accelSub = Accelerometer.addListener((event) => {
      // Calculate total acceleration
      const currentMagnitude = Math.sqrt(
        event.x * event.x + event.y * event.y + event.z * event.z,
      );

      const movement = Math.abs(currentMagnitude - previousMagnitude.current);

      const stepThreshold = 0.15;
      const currentTime = Date.now();

      if (
        movement > stepThreshold &&
        !threshold.current &&
        currentTime - lastStepTime.current > 350
      ) {
        setSteps((prevSteps) => prevSteps + 1);
        lastStepTime.current = currentTime;
        threshold.current = true;
      }

      // Reset step each activity
      if (movement < 0.08) {
        threshold.current = false;
      }

      previousMagnitude.current = currentMagnitude;
    });

    // Clean up subscriptions
    return () => {
      accelSub.remove();
    };
  }, []);

  // Keep distance and time values
  // Navigate to log activity screen
  const handleFinishWalk = () => {
    setIsRunning(false);

    navigation.navigate("LogWalk", {
      distance: `${distanceKm.toFixed(2)} km`,
      time: formatTime(seconds),
    });
  };

  // --------------------------------------------------
  // Open Camera Function
  const handleOpenCamera = async () => {
    try {
      let result = permission;

      // Request permission if it hasn't been granted
      if (!permission?.granted) {
        result = await requestPermission();
      }

      if (result.granted) {
        setIsCameraReady(false);
        setShowCamera(true);
      } else {
        alert("Camera permission is required.");
      }
    } catch (error) {
      console.log("Camera permission error:", error);
    }
  };

  // Change cameras front and back
  const toggleCamera = () =>
    setFacing((current) => (current === "back" ? "front" : "back"));

  // Function to take picture
  async function takePicture() {
    if (cameraRef.current && isCameraReady) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.5,
        });

        const base64Image = `data:image/jpg;base64,${photo.base64}`;

        addPhoto(base64Image);

        // Show the success message, then hide it after 1 second
        setShowSuccessText(true);

        setTimeout(() => {
          setShowSuccessText(false);
        }, 1000);
      } catch (error) {
        console.log("Capture error: ", error);
      }
    }
  }

  return (
    <View style={styles.container}>
      {showCamera ? (
        <View style={{ flex: 1, backgroundColor: "black" }}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing={facing}
            ref={cameraRef}
            onCameraReady={() => setIsCameraReady(true)}
          />

          {/* Conditional Success Message */}
          {showSuccessText && (
            <View style={styles.toastContainer}>
              <Text style={styles.toastText}>Photo Saved!</Text>
            </View>
          )}

          <View style={styles.cameraOverlay}>
            <View style={styles.sideControl}>
              <TouchableOpacity style={styles.camButton} onPress={toggleCamera}>
                <Text style={styles.camButtonText}>Flip</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.snapButton, !isCameraReady && { opacity: 0.5 }]}
              onPress={takePicture}
              disabled={!isCameraReady}
            >
              <Text style={styles.camButtonText}>Snap</Text>
            </TouchableOpacity>

            <View style={styles.sideControl}>
              <TouchableOpacity
                style={styles.camButton}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.camButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Map Component */}
          <MapView
            style={{ flex: 1 }}
            ref={mapRef}
            initialRegion={{
              latitude: 49.19418,
              longitude: -123.17505,
              latitudeDelta: 0.0922,
              longitudeDelta: 0.0421,
            }}
            // Map appearance
            userInterfaceStyle={isDarkMode ? "dark" : "light"}
            // Enable the custom Current Location button
            showsMyLocationButton={false}
            // Show the blue dot for user's position
            showsUserLocation
          />

          {/* Current location button */}
          <Pressable
            style={styles.locationButton}
            onPress={goToCurrentLocation}
            accessibilityLabel="Go to current location"
          >
            <Ionicons
              name="locate-outline"
              size={24}
              color={isDarkMode ? colors.text : "#333"}
            />
          </Pressable>

          {/* Walk Tracking Container */}
          <View style={styles.modalContainer}>
            <View style={styles.bottomSheet}>
              <Text style={styles.popTitle}>Your Walk</Text>

              <View style={styles.timerInfo}>
                <View style={styles.timerTextContainer}>
                  <Text style={styles.timerDisplay}>{formatTime(seconds)}</Text>

                  <Text style={styles.timerLabel}>Walk Duration</Text>
                </View>

                <View style={styles.distanceInfo}>
                  <Text style={styles.timerDisplay}>
                    {distanceKm.toFixed(2)}km
                  </Text>

                  <Text style={styles.timerLabel}>Distance</Text>
                </View>

                <Pressable
                  style={styles.timerButton}
                  onPress={() => setIsRunning(!isRunning)}
                >
                  <Ionicons
                    name={isRunning ? "pause" : "play"}
                    size={25}
                    color="#FFFFFF"
                  />
                </Pressable>
              </View>

              {/* Open camera button */}
              <View style={styles.buttonRow}>
                <Pressable
                  style={styles.endWalkButton}
                  onPress={handleOpenCamera}
                >
                  <Ionicons
                    name="camera-outline"
                    size={22}
                    color={isDarkMode ? colors.text : "#313131"}
                  />

                  <Text style={styles.finishText}>Open Camera</Text>
                </Pressable>

                {/* End walk button */}
                <Pressable
                  style={styles.endWalkButton}
                  onPress={handleFinishWalk}
                >
                  <Text style={styles.finishText}>Finish Walk</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

// --------------------------------------------------
// Dynamic styles based on Light Mode or Dark Mode
const createStyles = (colors, isDarkMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    map: {
      width: "100%",
      height: "100%",
    },

    modalContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    // Current location button
    locationButton: {
      position: "absolute",
      right: 15,
      bottom: 300,
      width: 45,
      height: 45,
      backgroundColor: isDarkMode ? colors.card : "#FEFCFA",
      borderRadius: 23,
      justifyContent: "center",
      alignItems: "center",
      elevation: 4,
      zIndex: 2,
    },

    // --------------------------------------------------
    // Bottom modal information
    bottomSheet: {
      backgroundColor: colors.background,
      padding: 25,
      paddingBottom: 20,
    },

    popTitle: {
      fontSize: 16,
      fontFamily: "PawPath-SemiBold",
      color: colors.text,
      marginBottom: 10,
    },

    buttonRow: {
      flexDirection: "row",
      alignItems: "center",
      width: "100%",
      gap: 12,
    },

    // Open Camera and Finish Walk buttons
    endWalkButton: {
      flexDirection: "row",
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      padding: 12,
      borderRadius: 7,
      width: "48%",
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },

    finishText: {
      fontSize: 14,
      fontFamily: "PawPath-Regular",
      color: isDarkMode ? colors.text : "#333",
    },

    // --------------------------------------------------
    // Timer button container items
    timerTextContainer: {
      alignItems: "flex-start",
    },

    timerDisplay: {
      fontFamily: "PawPath-Regular",
      fontSize: 20,
      fontWeight: "bold",
      color: "#333",
      left: 5,
    },

    timerLabel: {
      fontFamily: "PawPath-Regular",
      fontSize: 14,
      color: isDarkMode ? "#454545" : "#888",
    },

    // Green timer information card
    timerInfo: {
      flexDirection: "row",
      backgroundColor: colors.green,
      padding: 25,
      paddingTop: 25,
      paddingBottom: 20,
      alignItems: "center",
      justifyContent: "flex-start",
      width: "100%",
      position: "relative",
      marginBottom: 20,
      borderRadius: 7,
    },

    // Play and Pause button
    timerButton: {
      position: "absolute",
      left: "50%",
      padding: 15,
      borderRadius: 35,
      backgroundColor: "#333",
      alignItems: "center",
      justifyContent: "center",
    },

    distanceInfo: {
      alignItems: "flex-end",
      fontFamily: "PawPath-Regular",
      fontSize: 20,
      fontWeight: "bold",
      color: "#333",
      marginLeft: "auto",
      right: 15,
    },

    // --------------------------------------------------
    // CAMERA STYLING
    // Keep the same appearance in both modes
    cameraOverlay: {
      position: "absolute",
      bottom: 0,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      width: "100%",
      paddingHorizontal: 20,
      paddingBottom: 40,
      zIndex: 10,
    },

    sideControl: {
      width: 80,
      alignItems: "center",
    },

    camButton: {
      backgroundColor: "rgba(0,0,0,0.5)",
      paddingVertical: 10,
      paddingHorizontal: 15,
      borderRadius: 10,
    },

    camButtonText: {
      color: "white",
      fontSize: 16,
      fontWeight: "bold",
    },

    snapButton: {
      backgroundColor: "rgba(0,0,0,0.5)",
      width: 70,
      height: 70,
      borderRadius: 35,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 4,
      borderColor: "white",
    },

    // Photo saved success message
    toastContainer: {
      position: "absolute",
      top: 80,
      alignSelf: "center",
      backgroundColor: "rgba(0,0,0,0.7)",
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 10,
      zIndex: 20,
    },

    toastText: {
      fontFamily: "PawPath-Medium",
      fontSize: 14,
      color: "#FFFFFF",
    },
  });
