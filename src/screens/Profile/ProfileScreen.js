import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import {
  collection,
  getDocs,
  query,
  orderBy,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db, firebase_auth } from "../../firebaseConfig";

// Firebase
import { firebase_auth, db } from "../../firebaseConfig";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";

// Image picker and image compression
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

// SQLite for pet profiles
import { initializeProfileDB, getPets } from "../../utils/profileDB";

// Retrieve saved memories from Firestore
import { getMemories, formatDisplayDate } from "../../utils/calendarStorage";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

export default function ProfileScreen({ navigation }) {
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [pets, setPets] = useState([]);
  const [loggedActivities, setLogActivities] = useState([]);

  // Saved memories
  const [memories, setMemories] = useState([]);
  const [loadingMemories, setLoadingMemories] = useState(true);
  const [memoriesError, setMemoriesError] = useState("");

  // Current authenticated Firebase user
  const user = firebase_auth.currentUser;

  const [username, setUsername] = useState(user?.displayName || "Pet Parent");

  const [savingPhoto, setSavingPhoto] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Retrieve current appearance
  const { theme, colors, isDarkMode, changeTheme } = useTheme();

  // Create styles based on current appearance
  const styles = createStyles(colors, isDarkMode);

  // --------------------------------------------------
  // Load user profile from Firestore
  // Load pet profiles from SQLite
  const loadProfile = useCallback(async () => {
    if (!user) return;

    try {
      // Load pets from SQLite
      await initializeProfileDB();

      const savedPets = await getPets(user.uid);
      setPets(savedPets);

      // Load user information from Firestore
      const userReference = doc(db, "users", user.uid);

      const snapshot = await getDoc(userReference);
      const profile = snapshot.data();

      // Retrieve username from Firestore
      setUsername(profile?.username || user.displayName || "Pet Parent");

      // Retrieve profile photo from Firestore
      setProfilePhoto(profile?.profilePhoto || null);
    } catch (error) {
      console.log("Profile loading error:", error);

      Alert.alert("Error", "Unable to load profile.");
    }
  }, [user?.uid]);

  // Get saved logged activities
  const loadActivities = useCallback(async () => {
    if (!user) return;

    try {
      const activitiesRef = collection(db, "users", user.uid, "activities");
      const q = query(activitiesRef, orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      const savedActivities = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setLogActivities(savedActivities);
    } catch (error) {
      console.log("Activity load error:", error);
    }
  }, [user?.uid]);

  const deleteActivity = async (activityId) => {
    try {
      const activityRef = doc(db, "users", user.uid, "activities", activityId);

      await deleteDoc(activityRef);

      // Remove the deleted activity from the screen
      setLogActivities((prevActivities) =>
        prevActivities.filter((activity) => activity.id !== activityId),
      );

      Alert.alert("Deleted", "Activity deleted successfully.");
    } catch (error) {
      console.log("Delete activity error:", error);
      Alert.alert("Error", "Unable to delete activity.");
    }
  };

  // --------------------------------------------------
  // Reload profile when returning to this screen
  useFocusEffect(
    useCallback(() => {
      loadProfile();
      loadActivities();
    }, [loadProfile, loadActivities]),
  );

  // --------------------------------------------------
  // Load saved memories from Firestore
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadMemories() {
        try {
          setLoadingMemories(true);
          setMemoriesError("");

          if (!user) {
            setMemories([]);
            return;
          }

          // Retrieve memories saved in Calendar
          const savedMemories = await getMemories();

          // Sort memories by date, newest first
          const sortedMemories = [...savedMemories].sort((a, b) =>
            (b.date || "").localeCompare(a.date || ""),
          );

          if (active) {
            setMemories(sortedMemories);
          }
        } catch (error) {
          console.log("Memory loading error:", error);

          if (active) {
            setMemoriesError("Unable to load logged activities.");
          }
        } finally {
          if (active) {
            setLoadingMemories(false);
          }
        }
      }

      loadMemories();

      return () => {
        active = false;
      };
    }, [user?.uid]),
  );

  // --------------------------------------------------
  // Change the user's profile photo
  async function handleChangePhoto() {
    if (!user || savingPhoto || signingOut) return;

    setSavingPhoto(true);

    try {
      // Request permission to access photo library
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        throw new Error("Photo library permission is required.");
      }

      // Open the device's photo library
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      // Stop if the user cancels
      if (result.canceled || !result.assets?.length) {
        return;
      }

      // Resize and compress the selected image
      const image = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 256 } }],
        {
          compress: 0.65,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        },
      );

      // Check whether the image is small enough
      if (!image.base64 || image.base64.length > 200000) {
        throw new Error("Unable to prepare a small profile image.");
      }

      // Convert image into Base64 data URI
      const photo = `data:image/jpeg;base64,${image.base64}`;

      // Reference current user's Firestore document
      const userReference = doc(db, "users", user.uid);

      // Save profile photo to Firestore
      await setDoc(
        userReference,
        {
          profilePhoto: photo,
        },
        {
          merge: true,
        },
      );

      // Update displayed profile photo
      setProfilePhoto(photo);
    } catch (error) {
      console.log("Profile photo error:", error);

      Alert.alert("Photo Error", error.message);
    } finally {
      setSavingPhoto(false);
    }
  }

  // --------------------------------------------------
  // Update appearance and save it to AsyncStorage
  async function updateAppearance(newTheme) {
    try {
      await changeTheme(newTheme);
    } catch (error) {
      console.log("Appearance error:", error);

      Alert.alert("Error", "Unable to update appearance.");
    }
  }

  // Show appearance selection popup
  function handleAppearance() {
    Alert.alert("Appearance", "Choose your preferred appearance.", [
      {
        text: theme === "light" ? "Light Mode ✓" : "Light Mode",

        onPress: () => updateAppearance("light"),
      },
      {
        text: theme === "dark" ? "Dark Mode ✓" : "Dark Mode",

        onPress: () => updateAppearance("dark"),
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  }

  // --------------------------------------------------
  // Sign out with confirmation
  function handleSignOut() {
    if (signingOut || savingPhoto) return;

    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Sign Out",
        style: "destructive",

        onPress: async () => {
          try {
            setSigningOut(true);

            // Firebase automatically removes the
            // authentication session from AsyncStorage
            await signOut(firebase_auth);

            // App.js redirects to LogInScreen
          } catch (error) {
            console.log("Sign out error:", error);

            Alert.alert("Error", "Unable to sign out. Please try again.");

            setSigningOut(false);
          }
        },
      },
    ]);
  }

  // --------------------------------------------------
  // Navigate to Add Pet screen
  function openAddPet() {
    navigation.navigate("PetForm");
  }

  // Navigate to Edit Pet screen
  function openEditPet() {
    if (pets.length === 1) {
      navigation.navigate("PetForm", {
        petId: pets[0].id,
      });
    } else if (pets.length > 1) {
      Alert.alert("Edit Pet", "Select a pet to edit.", [
        ...pets.map((pet) => ({
          text: pet.name,

          onPress: () =>
            navigation.navigate("PetForm", {
              petId: pet.id,
            }),
        })),
        {
          text: "Cancel",
          style: "cancel",
        },
      ]);
    }
  }

  // Navigate to Pet Detail screen
  function openPetDetail(petId) {
    navigation.navigate("PetDetail", {
      petId: petId,
    });
  }

  // --------------------------------------------------
  // Open saved memory in CalendarStack
  function openMemoryDetail(memory) {
    navigation.navigate("Calendar", {
      screen: "MemoryDetail",
      params: {
        date: memory.date,
      },
      initial: false,
    });
  }

  // --------------------------------------------------
  // Format birthday for display
  function formatBirthday(value) {
    if (!value) return "";

    const [year, month, day] = value.split("-");

    return `${day}-${month}-${year}`;
  }

  // --------------------------------------------------
  // Render one logged activity
  function renderMemory(memory) {
    return (
      <Pressable
        key={memory.id}
        style={styles.activityCard}
        onPress={() => openMemoryDetail(memory)}
      >
        {/* Memory information */}
        <View style={styles.activityInfo}>
          {/* Saved memory date */}
          {memory.date && (
            <Text style={styles.activityDate}>
              {formatDisplayDate(memory.date)}
            </Text>
          )}

          {/* Saved memory caption */}
          <Text style={styles.activityTitle}>
            {memory.caption?.trim() || "Walk Memory"}
          </Text>

          {/* Saved memory location */}
          {memory.location ? (
            <View style={styles.activityLocationRow}>
              <Ionicons
                name="location-outline"
                size={15}
                color={isDarkMode ? colors.text : "#555"}
              />

              <Text style={styles.activityLocation}>{memory.location}</Text>
            </View>
          ) : null}
        </View>

        {/* Saved memory photo */}
        {memory.imageUri ? (
          <Image
            source={{ uri: memory.imageUri }}
            style={styles.activityImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.activityImagePlaceholder}>
            <Ionicons
              name="image-outline"
              size={40}
              color={isDarkMode ? colors.text : "#555"}
            />

            <Text style={styles.activityPlaceholderText}>
              No photo available
            </Text>
          </View>
        )}
      </Pressable>
    );
  }

  // --------------------------------------------------
  // Screen interface
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* User profile */}
      <View style={styles.userRow}>
        <Pressable
          style={styles.avatarWrapper}
          onPress={handleChangePhoto}
          disabled={savingPhoto || signingOut}
        >
          {profilePhoto ? (
            <Image source={{ uri: profilePhoto }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person-outline" size={34} color="#555" />
            </View>
          )}

          {/* Edit profile photo icon */}
          <Image
            source={require("../../../assets/img/edit_profile_icon.png")}
            style={styles.editIcon}
            resizeMode="contain"
          />
        </Pressable>

        {/* Username retrieved from Firestore */}
        <Text style={styles.username}>{username}</Text>
      </View>

      {/* Pet section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Your furry friends</Text>

        {/* Add and Edit buttons */}
        {pets.length > 0 && (
          <View style={styles.actions}>
            <Pressable style={styles.smallButton} onPress={openAddPet}>
              <Text style={styles.smallButtonText}>Add</Text>
            </Pressable>

            <Pressable style={styles.smallButton} onPress={openEditPet}>
              <Text style={styles.smallButtonText}>Edit</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Empty pet state */}
      {pets.length === 0 ? (
        <Pressable style={styles.emptyPetCard} onPress={openAddPet}>
          <Image
            source={require("../../../assets/img/cat.png")}
            style={styles.catIcon}
            resizeMode="contain"
          />

          <Text style={styles.addPetText}>Add your Pet Profile</Text>
        </Pressable>
      ) : (
        // Display saved pet profiles from SQLite
        pets.map((pet) => (
          <Pressable
            key={pet.id}
            style={styles.petCard}
            onPress={() => openPetDetail(pet.id)}
          >
            {/* Pet profile photo */}
            {pet.photo_uri ? (
              <Image
                source={{ uri: pet.photo_uri }}
                style={styles.petPhoto}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.petPhotoPlaceholder}>
                <Image
                  source={require("../../../assets/img/cat.png")}
                  style={styles.catIcon}
                  resizeMode="contain"
                />
              </View>
            )}

            {/* Pet information */}
            <View style={styles.petInfo}>
              <Text style={styles.petName}>{pet.name}</Text>

              {pet.birthday && (
                <Text style={styles.petBirthday}>
                  Birthday: {formatBirthday(pet.birthday)}
                </Text>
              )}
            </View>
          </Pressable>
        ))
      )}

      {/* Logged Activities Info */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Logged Activities</Text>
      </View>
      {loggedActivities.length === 0 ? (
        <Text style={styles.emptyText}>No walks logged yet.</Text>
      ) : (
        loggedActivities.map((activity) => (
          <View key={activity.id} style={styles.activityCard}>
            <Text style={styles.activityTitle}>{activity.title || "Walk"}</Text>

            <Text style={styles.activityDetail}>
              Distance: {activity.distance}
            </Text>

            <Text style={styles.activityDetail}>Time: {activity.time}</Text>

            <Text style={styles.activityDetail}>
              Bathroom Breaks: {activity.breaks || "Not specified"}
            </Text>

            {activity.createdAt && (
              <Text style={styles.activityDate}>
                {activity.createdAt.toDate().toLocaleDateString()}
              </Text>
            )}
            <Pressable
              style={styles.deleteButton}
              onPress={() => deleteActivity(activity.id)}
            >
              <Text style={styles.deleteButtonText}>Delete Activity</Text>
            </Pressable>
          </View>
        ))
      )}
      {/* -------------------------------------------- */}
      {/* Logged activities section */}
      <View style={styles.activitiesSection}>
        <Text style={styles.activitiesTitle}>Logged activities</Text>

        {loadingMemories ? (
          // Loading state
          <View style={styles.activityStatus}>
            <ActivityIndicator size="small" color={colors.activeTint} />
          </View>
        ) : memoriesError ? (
          // Error state
          <View style={styles.activityStatus}>
            <Text style={styles.emptyActivityText}>{memoriesError}</Text>
          </View>
        ) : memories.length === 0 ? (
          // Empty activities state
          <View style={styles.emptyActivityCard}>
            <Ionicons
              name="images-outline"
              size={35}
              color={isDarkMode ? colors.text : "#555"}
            />

            <Text style={styles.emptyActivityTitle}>
              No logged activities yet
            </Text>

            <Text style={styles.emptyActivityText}>
              Create a memory in your calendar to see it here.
            </Text>

            <Pressable
              style={styles.createMemoryButton}
              onPress={() =>
                navigation.navigate("Calendar", {
                  screen: "CreateMemory",
                  initial: false,
                })
              }
            >
              <Text style={styles.createMemoryText}>Create Memory</Text>
            </Pressable>
          </View>
        ) : (
          // Display all saved memories
          memories.map((memory) => renderMemory(memory))
        )}
      </View>

      {/* -------------------------------------------- */}
      {/* Settings buttons at the bottom */}
      <View style={styles.settingsContainer}>
        {/* Thin grey divider */}
        <View style={styles.divider} />

        {/* Appearance button */}
        <Pressable
          style={[styles.appearanceButton, signingOut && styles.disabledButton]}
          onPress={handleAppearance}
          disabled={signingOut}
        >
          <Text style={styles.appearanceText}>Appearance</Text>
        </Pressable>

        {/* Sign Out button */}
        <Pressable
          style={[
            styles.signOutButton,
            (signingOut || savingPhoto) && styles.disabledButton,
          ]}
          onPress={handleSignOut}
          disabled={signingOut || savingPhoto}
        >
          <Text style={styles.signOutText}>
            {signingOut ? "Signing Out..." : "Sign Out"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// --------------------------------------------------
// Dynamic styles based on selected appearance
const createStyles = (colors, isDarkMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 55,
      paddingBottom: 40,
    },

    // --------------------------------------------------
    // User profile

    userRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 45,
      marginBottom: 40,
      gap: 16,
    },

    avatarWrapper: {
      width: 75,
      height: 75,
      position: "relative",
    },

    avatar: {
      width: 75,
      height: 75,
      borderRadius: 38,
    },

    avatarPlaceholder: {
      width: 75,
      height: 75,
      borderRadius: 38,
      backgroundColor: colors.green,
      alignItems: "center",
      justifyContent: "center",
    },

    editIcon: {
      width: 20,
      height: 20,
      position: "absolute",
      right: 0,
      bottom: 0,
    },

    username: {
      fontFamily: "PawPath-Medium",
      fontSize: 27,
      color: colors.text,
    },

    // --------------------------------------------------
    // Pet section header

    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 7,
    },

    sectionTitle: {
      fontFamily: "PawPath-Regular",
      fontSize: 15,
      color: isDarkMode ? colors.text : colors.secondaryText,
    },

    actions: {
      flexDirection: "row",
      gap: 8,
    },

    smallButton: {
      backgroundColor: colors.green,
      paddingHorizontal: 14,
      paddingVertical: 3,
      borderRadius: 5,
    },

    smallButtonText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: colors.cardText,
    },

    // --------------------------------------------------
    // Empty pet card

    emptyPetCard: {
      backgroundColor: colors.green,
      borderRadius: 6,
      height: 125,
      justifyContent: "center",
      alignItems: "center",
      gap: 9,
    },

    catIcon: {
      width: 48,
      height: 48,
    },

    addPetText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: colors.cardText,
    },

    // --------------------------------------------------
    // Saved pet cards

    petCard: {
      backgroundColor: colors.green,
      borderRadius: 20,
      flexDirection: "row",
      overflow: "hidden",
      minHeight: 130,
      marginBottom: 14,
    },

    petBirthday: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: "#555",
    },

    // Saved logged activites
    activityCard: {
      backgroundColor: "#CFE5FD",
      padding: 16,
      borderRadius: 20,
      marginBottom: 12,
    },
    activityTitle: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 16,
    },
    activityDetail: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: "#666",
      marginBottom: 2,
    },
    activityDate: {
      fontSize: 14,
      color: "#999",
      marginTop: 8,
    },
    emptyText: {
      color: "#888",
      textAlign: "center",
      marginVertical: 20,
    },

    petPhoto: {
      width: 130,
      height: 130,
    },

    petPhotoPlaceholder: {
      width: 130,
      height: 130,
      backgroundColor: colors.greenPlaceholder,
      alignItems: "center",
      justifyContent: "center",
    },

    petInfo: {
      flex: 1,
      padding: 15,
      justifyContent: "flex-start",
      gap: 7,
    },

    petName: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 16,
      color: colors.cardText,
    },

    petBirthday: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: "#555",
    },

    // --------------------------------------------------
    // Logged activities section

    activitiesSection: {
      marginTop: 28,
      marginBottom: 20,
    },

    activitiesTitle: {
      fontFamily: "PawPath-Regular",
      fontSize: 15,
      color: isDarkMode ? colors.text : colors.secondaryText,
      marginBottom: 18,
    },

    // Individual logged activity card
    activityCard: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 20,
      overflow: "hidden",
      marginBottom: 18,
    },

    // Information above the memory photo
    activityInfo: {
      paddingHorizontal: 15,
      paddingVertical: 18,
      gap: 5,
    },

    activityDate: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#555",
    },

    activityTitle: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 16,
      color: colors.text,
      marginBottom: 4,
    },

    activityLocationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    activityLocation: {
      flex: 1,
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#555",
    },

    // Memory photo
    activityImage: {
      width: "100%",
      height: 210,
    },

    activityImagePlaceholder: {
      width: "100%",
      height: 180,
      backgroundColor: isDarkMode ? "#405548" : "#B6CDB2",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },

    activityPlaceholderText: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#555",
    },

    // --------------------------------------------------
    // Activity loading and empty states

    activityStatus: {
      paddingVertical: 25,
      alignItems: "center",
      justifyContent: "center",
    },

    emptyActivityCard: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 15,
      paddingVertical: 25,
      paddingHorizontal: 20,
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },

    emptyActivityTitle: {
      fontFamily: "PawPath-Medium",
      fontSize: 13,
      color: colors.text,
      textAlign: "center",
    },

    emptyActivityText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: isDarkMode ? colors.text : "#555",
      textAlign: "center",
      lineHeight: 18,
    },

    createMemoryButton: {
      backgroundColor: colors.green,
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 7,
      marginTop: 5,
    },

    createMemoryText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: colors.cardText,
    },

    // --------------------------------------------------
    // Thin grey divider

    divider: {
      height: 1,
      backgroundColor: isDarkMode ? "#555555" : "#CCCCCC",
      width: "100%",
      marginTop: 10,
      marginBottom: 5,
    },

    // --------------------------------------------------
    // Settings buttons container

    settingsContainer: {
      marginTop: "auto",
      paddingTop: 25,
      marginBottom: 15,
      gap: 10,
    },

    // Appearance button
    appearanceButton: {
      backgroundColor: colors.green,
      borderRadius: 6,
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
    },

    appearanceText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: "#454545",
    },

    // Sign Out button
    signOutButton: {
      backgroundColor: colors.grey,
      borderRadius: 6,
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
    },

    signOutText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: isDarkMode ? colors.text : colors.secondaryText,
    },

    disabledButton: {
      opacity: 0.5,
    },
  });
