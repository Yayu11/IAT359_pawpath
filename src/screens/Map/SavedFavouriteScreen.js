import { useCallback, useState, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

// Shared components
import PlacePhoto from "../../components/PlacePhoto";
import PlaceInfo from "../../components/PlaceInfo";

import {
  getFavouritesWithDetails,
  removeFavourite,
} from "../../utils/favouriteStorage";

const EMPTY_PLACES = [];

export default function SavedFavouriteScreen({ navigation, route }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  // Reuse nearby place information from MapScreen
  const places = route.params?.places ?? EMPTY_PLACES;

  // Get the current search area's coordinates
  const searchCenter = route.params?.searchCenter ?? null;

  const [favourites, setFavourites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState("");

  // Track which place is being removed
  const [removingId, setRemovingId] = useState(null);

  // --------------------------------------------------
  // Track visible rows for photo loading
  const [visibleIds, setVisibleIds] = useState([]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 30,
  }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    setVisibleIds(viewableItems.map((entry) => entry.item.id));
  }).current;

  // --------------------------------------------------
  // READ saved places from Firestore
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadFavourites() {
        try {
          setLoading(true);
          setLoadingError("");

          // Reuse nearby place information
          // and calculate distance from the search area.
          const results = await getFavouritesWithDetails(places, searchCenter);

          if (active) {
            setFavourites(results);
          }
        } catch (error) {
          console.log("Favourite loading error:", error.code, error.message);

          if (active) {
            setLoadingError("Unable to load saved places.");

            Alert.alert("Error", "Unable to load saved places.");
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      loadFavourites();

      return () => {
        active = false;
      };
    }, [places, searchCenter]),
  );

  // --------------------------------------------------
  // DELETE saved place from Firestore
  async function handleRemove(placeId) {
    // Prevent multiple removal requests
    if (removingId !== null) return;

    try {
      setRemovingId(placeId);

      await removeFavourite(placeId);

      setFavourites((previous) =>
        previous.filter((place) => place.id !== placeId),
      );
    } catch (error) {
      Alert.alert("Error", "Unable to remove saved place.");
    } finally {
      setRemovingId(null);
    }
  }

  // --------------------------------------------------
  // Render an individual saved place
  function renderPlace({ item: place }) {
    return (
      <View style={styles.placeRow}>
        {/* Open selected place details */}
        <Pressable
          style={styles.placeContent}
          onPress={() =>
            navigation.navigate("DetailPlace", {
              place,
            })
          }
          disabled={place.detailsUnavailable === true}
        >
          <PlacePhoto
            place={place}
            style={styles.placeImage}
            enabled={visibleIds.includes(place.id)}
          />

          <View style={styles.placeInfo}>
            <Text style={styles.placeName}>
              {place.name ?? "Unnamed Place"}
            </Text>

            <PlaceInfo place={place} />
          </View>
        </Pressable>

        {/* Remove favourite button */}
        <Pressable
          style={styles.heartButton}
          onPress={() => handleRemove(place.id)}
          disabled={removingId !== null}
        >
          <Ionicons name="heart" size={19} color="#F46C6C" />
        </Pressable>
      </View>
    );
  }

  // --------------------------------------------------
  // Screen interface
  return (
    <View style={styles.container}>
      {/* Back button */}
      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
        <Ionicons
          name="arrow-back"
          size={18}
          color={isDarkMode ? colors.text : "#333"}
        />

        <Text style={styles.backText}>Back</Text>
      </Pressable>

      {/* Page title */}
      <Text style={styles.title}>Saved Places</Text>

      {loading ? (
        // Loading state
        <ActivityIndicator
          size="large"
          color={colors.activeTint}
          style={styles.loader}
        />
      ) : loadingError ? (
        // Display the actual loading error
        <Text style={styles.emptyText}>{loadingError}</Text>
      ) : favourites.length === 0 ? (
        // Empty state
        <View style={styles.emptyContainer}>
          <Ionicons
            name="heart-outline"
            size={42}
            color={isDarkMode ? colors.green : "#B5BA74"}
          />

          <Text style={styles.emptyText}>No saved places yet.</Text>

          <Text style={styles.emptyDescription}>
            Explore nearby parks and trails, then tap the heart icon to save
            your favourite places.
          </Text>
        </View>
      ) : (
        <>
          {/* Source attribution */}
          <Text style={styles.sourceText}>Google Maps</Text>

          {/* Display real saved places */}
          <FlatList
            data={favourites}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderPlace}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            // Control photo loading
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={onViewableItemsChanged}
            extraData={{
              visibleIds,
              removingId,
              isDarkMode,
            }}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={3}
          />
        </>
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
      paddingHorizontal: 22,
      paddingTop: 55,
    },

    // --------------------------------------------------
    // Back button

    backButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 35,
    },

    backText: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#333",
    },

    // --------------------------------------------------
    // Page title

    title: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 21,
      color: isDarkMode ? colors.text : "#222",
      marginBottom: 20,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? colors.border : "#AAA",
    },

    // --------------------------------------------------
    // Loading state

    loader: {
      marginTop: 35,
    },

    emptyText: {
      fontFamily: "PawPath-Regular",
      fontSize: 13,
      color: isDarkMode ? colors.text : "#777",
      textAlign: "center",
      marginTop: 35,
    },

    // --------------------------------------------------
    // Saved place rows

    placeRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? colors.border : "#CCC",
      gap: 12,
    },

    placeImage: {
      width: 67,
      height: 67,
      borderRadius: 8,
    },

    placeInfo: {
      flex: 1,
      gap: 7,
    },

    placeName: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 14,
      color: isDarkMode ? colors.text : "#222",
    },

    detailsText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: isDarkMode ? colors.text : "#444",
    },

    // --------------------------------------------------
    // Favourite button

    heartButton: {
      borderWidth: 1,
      borderColor: colors.green,
      borderRadius: 7,
      padding: 5,
    },

    // --------------------------------------------------
    // Empty state

    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 25,
      paddingBottom: 100,
    },

    emptyDescription: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#777",
      textAlign: "center",
      marginTop: 10,
      lineHeight: 19,
    },

    // --------------------------------------------------
    // List styling

    list: {
      paddingBottom: 35,
    },

    // Google Maps attribution
    sourceText: {
      fontSize: 12,
      color: isDarkMode ? colors.text : "#555",
      textAlign: "right",
      marginBottom: 5,
    },

    detailsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    placeContent: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
  });
