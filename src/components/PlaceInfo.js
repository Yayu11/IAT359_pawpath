import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../utils/ThemeContext";

// Shared location information component
export default function PlaceInfo({
  place,
  distanceLabel = "from search area",
}) {
  const isTrail = place.type === "Trail";

  const { colors, isDarkMode } = useTheme(); // Retrieve current theme colors
  const styles = createStyles(colors); // Create styles based on current theme

  // Determine icon color based on location type
  // and current appearance
  const typeIconColor = isTrail
    ? isDarkMode
      ? "#E9A563"
      : "#D88B45"
    : isDarkMode
      ? "#D4D88E"
      : "#8F9E42";

  // Handle unavailable place information
  if (place.detailsUnavailable || place.unavailable || !place.type) {
    return <Text style={styles.detailText}>Details currently unavailable</Text>;
  }

  return (
    <View style={styles.detailsRow}>
      {/* Location type with corresponding icon */}
      <View style={styles.typeContainer}>
        <Ionicons
          name={isTrail ? "footsteps-outline" : "leaf-outline"}
          size={14}
          color={typeIconColor} // Theme-dependent icon colors
        />

        <Text style={styles.detailText}>{place.type}</Text>
      </View>

      {/* Display distance when available */}
      {Number.isFinite(place.distanceKm) && (
        <View style={styles.typeContainer}>
          {/* Theme-dependent paw icon */}
          <Ionicons name="paw" size={14} color={colors.secondaryText} />

          <Text style={styles.detailText}>
            {place.distanceKm.toFixed(1)} km {distanceLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

// Dynamic stylesheet
const createStyles = (colors) =>
  StyleSheet.create({
    detailsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 7,
    },

    typeContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    detailText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: colors.secondaryText,
    },
  });
