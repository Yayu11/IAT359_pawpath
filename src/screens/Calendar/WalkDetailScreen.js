import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { httpsCallable } from "firebase/functions";

import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { firebase_functions } from "../../firebaseConfig";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

// Shared components
import PlacePhoto from "../../components/PlacePhoto";
import PlaceInfo from "../../components/PlaceInfo";

// Firestore functions
import {
  deleteWalkPlan,
  formatDisplayDate,
  getWalkPlanById,
  formatDisplayTime,
} from "../../utils/calendarStorage";

// Weather forecast functions
import {
  getWalkWeather,
  getWeatherCondition,
} from "../../utils/weatherService";

export default function WalkDetailScreen({ navigation, route }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  const planId = route.params?.planId;

  // --------------------------------------------------
  // Walk plan states
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);

  // --------------------------------------------------
  // Location states
  const [place, setPlace] = useState(null);
  const [loadingPlace, setLoadingPlace] = useState(false);

  // --------------------------------------------------
  // Weather forecast states
  const [weather, setWeather] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(false);

  const [weatherError, setWeatherError] = useState("");

  // --------------------------------------------------
  // Retrieve walk plan, location and weather forecast
  // whenever WalkDetailScreen is focused
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadPlan() {
        // Reset previous information
        setLoading(true);
        setPlan(null);
        setPlace(null);
        setWeather(null);
        setWeatherError("");
        setLoadingPlace(false);
        setLoadingWeather(false);

        let savedPlan;

        // ----------------------------------------------
        // Retrieve the saved walk plan from Firestore
        try {
          savedPlan = planId ? await getWalkPlanById(planId) : null;

          if (!active) return;

          setPlan(savedPlan);

          // Only retrieve location details and weather
          // if the plan contains a Google Place ID
          setLoadingPlace(Boolean(savedPlan?.placeId));
          setLoadingWeather(Boolean(savedPlan?.placeId));
        } catch (error) {
          console.log("Walk detail error:", error);

          if (active) {
            Alert.alert("Error", "Unable to load walk details.");
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }

        // Stop if the plan has no Place ID
        // (exp. manually entered location)
        if (!active || !savedPlan?.placeId) {
          return;
        }

        // ----------------------------------------------
        // Retrieve actual location details
        // using the existing Firebase Cloud Function
        let selectedPlace;

        try {
          const getSavedPlaceDetails = httpsCallable(
            firebase_functions,
            "getSavedPlaceDetails",
          );

          const result = await getSavedPlaceDetails({
            placeId: savedPlan.placeId,
          });

          // Support wrapped or direct API response
          selectedPlace = result.data?.place ?? result.data;

          if (!selectedPlace?.id) {
            throw new Error("Location unavailable.");
          }

          if (!active) return;

          setPlace(selectedPlace);
        } catch (error) {
          console.log("Walk location error:", error.code, error.message);

          if (active) {
            setWeatherError("Destination information unavailable.");

            setLoadingWeather(false);
          }

          return;
        } finally {
          if (active) {
            setLoadingPlace(false);
          }
        }

        // ----------------------------------------------
        // Retrieve the forecast using the selected
        // location's coordinates and scheduled date/time
        try {
          const forecast = await getWalkWeather(
            selectedPlace.latitude,
            selectedPlace.longitude,
            savedPlan.date,
            savedPlan.time,
          );

          if (!active) return;

          setWeather(forecast);

          if (!forecast) {
            setWeatherError("Forecast not yet available for this date.");
          }
        } catch (error) {
          console.log("Walk weather error:", error);

          if (active) {
            setWeatherError("Unable to load weather forecast.");
          }
        } finally {
          if (active) {
            setLoadingWeather(false);
          }
        }
      }

      loadPlan();

      return () => {
        active = false;
      };
    }, [planId]),
  );

  // --------------------------------------------------
  // Delete walk plan
  // Original delete functionality
  function handleDelete() {
    Alert.alert(
      "Delete Walk Plan",
      "Are you sure you want to delete this plan?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",

          onPress: async () => {
            try {
              await deleteWalkPlan(planId);

              navigation.goBack();
            } catch (error) {
              console.log("Delete plan error:", error);

              Alert.alert("Error", "Unable to delete the plan.");
            }
          },
        },
      ],
    );
  }

  // --------------------------------------------------
  // Open external navigation application
  async function openDirections() {
    // Use actual coordinates when available.
    // Otherwise, use the saved location name.

    const destination =
      Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude)
        ? `${place.latitude},${place.longitude}`
        : plan.location;

    const googleMapsUrl =
      "https://www.google.com/maps/dir/?api=1" +
      `&destination=${encodeURIComponent(destination)}` +
      (plan.placeId
        ? `&destination_place_id=${encodeURIComponent(plan.placeId)}`
        : "");

    const appleMapsUrl =
      "https://maps.apple.com/" + `?daddr=${encodeURIComponent(destination)}`;

    async function openMap(url) {
      try {
        await Linking.openURL(url);
      } catch (error) {
        console.log("Directions error:", error);

        Alert.alert("Error", "Unable to open directions.");
      }
    }

    // iOS users can choose Google Maps or Apple Maps
    if (Platform.OS === "ios") {
      Alert.alert("Get Directions", "Choose a navigation application.", [
        {
          text: "Google Maps",
          onPress: () => openMap(googleMapsUrl),
        },
        {
          text: "Apple Maps",
          onPress: () => openMap(appleMapsUrl),
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ]);
    } else {
      // Android users open Google Maps
      await openMap(googleMapsUrl);
    }
  }

  // --------------------------------------------------
  // Loading state
  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.activeTint} />
      </View>
    );
  }

  // --------------------------------------------------
  // Missing walk plan
  if (!plan) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>Walk plan not found.</Text>

        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.linkText}>Back to Calendar</Text>
        </Pressable>
      </View>
    );
  }

  // Convert the returned weather code
  const condition = weather ? getWeatherCondition(weather.code) : null;

  // --------------------------------------------------
  // Render WalkDetailScreen
  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Back and Edit buttons */}
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons
              name="arrow-back"
              size={19}
              color={isDarkMode ? colors.text : "#333"}
            />

            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Pressable
            style={styles.editButton}
            onPress={() =>
              navigation.navigate("PlanWalk", {
                planId,
              })
            }
          >
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>

        {/* Walk plan title */}
        <Text style={styles.title}>{plan.title}</Text>

        {/* Date, time and weather forecast */}
        <View style={styles.scheduleContainer}>
          {/* Date and time card */}
          <View style={styles.dateCard}>
            <Text style={styles.dateText}>{formatDisplayDate(plan.date)}</Text>

            <Text style={styles.timeText}>{formatDisplayTime(plan.time)}</Text>
          </View>

          {/* Weather forecast */}
          <View style={styles.weatherCard}>
            {loadingWeather ? (
              <View style={styles.weatherStatus}>
                <ActivityIndicator size="small" color={colors.activeTint} />

                <Text style={styles.smallText}>Loading forecast...</Text>
              </View>
            ) : weather ? (
              <>
                <View style={styles.weatherRow}>
                  <Ionicons name={condition.icon} size={34} color="#98C8FA" />

                  <Text style={styles.temperature}>
                    {weather.temperature}°C
                  </Text>
                </View>

                <Text style={styles.weatherDescription}>
                  {condition.description}
                </Text>

                <Text style={styles.smallText}>
                  Forecast at{" "}
                  {formatDisplayTime(weather.forecastTime.split("T")[1])}
                </Text>

                {weather.precipitation !== null && (
                  <Text style={styles.smallText}>
                    Precipitation: {weather.precipitation}%
                  </Text>
                )}
              </>
            ) : (
              <View style={styles.weatherStatus}>
                <Ionicons
                  name="cloud-offline-outline"
                  size={28}
                  color={isDarkMode ? colors.secondaryText : "#999"}
                />

                <Text style={styles.smallText}>
                  {weatherError || "Select a listed place for a forecast."}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Location photo */}
        <View style={styles.imageContainer}>
          {loadingPlace ? (
            <>
              <ActivityIndicator size="large" color={colors.activeTint} />

              <Text style={styles.smallText}>Loading location...</Text>
            </>
          ) : place ? (
            // Reuse the existing PlacePhoto component
            <PlacePhoto place={place} style={styles.placeImage} />
          ) : (
            // Fallback for manually entered locations
            <>
              <Ionicons
                name="image-outline"
                size={40}
                color={colors.activeTint}
              />

              <Text style={styles.smallText}>Location photo unavailable</Text>
            </>
          )}
        </View>

        {/* Location name, information and directions */}
        <View style={styles.locationRow}>
          <View style={styles.locationInfo}>
            <Text style={styles.locationName}>{plan.location}</Text>

            {place ? (
              // Reuse the existing PlaceInfo component
              <PlaceInfo place={place} />
            ) : (
              <Text style={styles.smallText}>Walk destination</Text>
            )}
          </View>

          <Pressable
            style={styles.directionButton}
            onPress={openDirections}
            accessibilityRole="button"
          >
            <Text style={styles.directionText}>Get Directions</Text>
          </Pressable>
        </View>

        {/* Reminder status */}
        <View style={styles.reminderCard}>
          <View style={styles.detailRow}>
            <Ionicons
              name="notifications-outline"
              size={22}
              color={isDarkMode ? colors.text : "#333"}
            />

            <Text style={styles.detailText}>
              Reminder: {plan.reminder ? "On" : "Off"}
            </Text>
          </View>

          {/* Description stays inside the reminder box */}
          <Text style={styles.reminderDescription}>
            Preference only. Automatic notifications are not yet supported.
          </Text>
        </View>

        {/* Original Delete Plan button */}
        <Pressable style={styles.deleteButton} onPress={handleDelete}>
          <Text style={styles.deleteText}>Delete Plan</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

// --------------------------------------------------
// Dynamic styling based on Light Mode or Dark Mode
const createStyles = (colors, isDarkMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    centerContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      gap: 15,
    },

    content: {
      paddingHorizontal: 25,
      paddingTop: 75,
      paddingBottom: 40,
    },

    // --------------------------------------------------
    // Original header styling
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 50,
    },

    backButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    backText: {
      fontFamily: "PawPath-Regular",
      fontSize: 13,
      color: colors.text,
    },

    editButton: {
      backgroundColor: colors.green,
      paddingHorizontal: 22,
      paddingVertical: 8,
      borderRadius: 20,
    },

    editText: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 13,
      color: colors.cardText,
    },

    title: {
      fontFamily: "PawPath-Bold",
      fontSize: 23,
      marginBottom: 25,
      color: colors.text,
    },

    // --------------------------------------------------
    // Date and weather section
    scheduleContainer: {
      flexDirection: "row",
      alignItems: "stretch",
      gap: 15,
      marginBottom: 30,
    },

    dateCard: {
      flex: 1,
      backgroundColor: isDarkMode ? "#30465B" : "#EAF3FD",
      borderLeftWidth: 5,
      borderLeftColor: "#CFE5FD",
      padding: 12,
      justifyContent: "center",
      gap: 4,
    },

    dateText: {
      fontFamily: "PawPath-Medium",
      fontSize: 14,
      color: isDarkMode ? colors.text : "#333",
    },

    timeText: {
      fontFamily: "PawPath-Regular",
      fontSize: 13,
      color: isDarkMode ? colors.text : "#333",
    },

    // --------------------------------------------------
    // Weather styling
    weatherCard: {
      flex: 1,
      justifyContent: "center",
      gap: 4,
    },

    weatherRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 6,
    },

    temperature: {
      fontFamily: "PawPath-Medium",
      fontSize: 28,
      color: isDarkMode ? colors.text : "#333",
    },

    weatherDescription: {
      fontFamily: "PawPath-Medium",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#333",
    },

    weatherStatus: {
      justifyContent: "center",
      alignItems: "flex-start",
      gap: 6,
    },

    smallText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: isDarkMode ? colors.text : "#555",
      lineHeight: 17,
    },

    // --------------------------------------------------
    // Location photo styling
    imageContainer: {
      width: "100%",
      height: 170,
      borderRadius: 8,
      overflow: "hidden",
      backgroundColor: isDarkMode ? "#30465B" : "#EAF3FD",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },

    placeImage: {
      width: "100%",
      height: "100%",
    },

    // --------------------------------------------------
    // Location information styling
    locationRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
      marginTop: 14,
      marginBottom: 25,
    },

    locationInfo: {
      flex: 1,
      gap: 4,
    },

    locationName: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 16,
      color: isDarkMode ? colors.text : "#333",
    },

    directionButton: {
      backgroundColor: colors.green,
      borderRadius: 10,
      paddingHorizontal: 15,
      paddingVertical: 11,
      justifyContent: "center",
      alignItems: "center",
    },

    directionText: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 12,
      color: "#333",
    },

    // --------------------------------------------------
    // Reminder styling
    reminderCard: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 10,
      padding: 15,
      gap: 8,
    },

    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    detailText: {
      flex: 1,
      fontFamily: "PawPath-Regular",
      fontSize: 15,
      color: colors.text,
    },

    reminderDescription: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: isDarkMode ? colors.text : "#555",
      lineHeight: 17,
      marginLeft: 34,
    },

    // --------------------------------------------------
    // Original Delete Plan button styling
    deleteButton: {
      marginTop: 45,
      borderWidth: 2,
      borderColor: colors.green,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },

    deleteText: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 15,
      color: colors.text,
    },

    emptyText: {
      fontFamily: "PawPath-Regular",
      fontSize: 16,
      color: colors.text,
    },

    linkText: {
      fontFamily: "PawPath-Medium",
      color: colors.activeTint,
    },
  });
