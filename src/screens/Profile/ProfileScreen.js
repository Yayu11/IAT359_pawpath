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

// Firebase
import { firebase_auth, db } from "../../firebaseConfig";
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  collection,
  query,
  orderBy,
  deleteDoc,
} from "firebase/firestore";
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

  // Logged activities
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
    const user = firebase_auth.currentUser;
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
  // Format birthday for display
  function formatBirthday(value) {
    if (!value) return "";

    const [year, month, day] = value.split("-");

    return `${day}-${month}-${year}`;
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
                  source={require("../../../assets/img/dog_icon.png")}
                  style={styles.dogIcon}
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
      <View style={styles.logSectionHeader}>
        <Text style={styles.sectionTitle}>Logged Activities</Text>
      </View>

      {loggedActivities.length === 0 ? (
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
            Begin a walk and log an activity to see it here.
          </Text>

          <Pressable
            style={styles.logActivityButton}
            onPress={() =>
              navigation.navigate("Home", {
                screen: "LogWalk",
                initial: false,
              })
            }
          >
            <Text style={styles.logActivityText}>Log Activity</Text>
          </Pressable>
        </View>
      ) : (
        loggedActivities.map((activity) => (
          <View key={activity.id} style={styles.activityCard}>
            <View style={styles.activityInfo}>
              <View style={styles.deleteIcon}>
                <Text style={styles.activityTitle}>
                  {activity.title || "Walk"}
                </Text>
                <Pressable
                  style={styles.deleteButton}
                  onPress={() => deleteActivity(activity.id)}
                >
                  <Ionicons name="trash-outline" size={20} color="#0f0e0f" />
                </Pressable>
              </View>

              <View style={styles.detailLayout}>
                <Text style={styles.activityDetail}>
                  Distance: {activity.distance}
                </Text>

                <Text style={styles.activityDetail}>Time: {activity.time}</Text>
              </View>
              <Text style={styles.activityDetail}>
                Bathroom Breaks: {activity.breaks || "Not specified"}
              </Text>

              {activity.createdAt && (
                <Text style={styles.activityDate}>
                  {activity.createdAt.toDate().toLocaleDateString()}
                </Text>
              )}
            </View>
            {/* Display photo */}
            {activity.imageUri && (
              <Image
                source={{ uri: activity.imageUri }}
                style={styles.activityImage}
                resizeMode="cover"
              />
            )}
          </View>
        ))
      )}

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

    dogIcon: {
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

    // Logged activities card
    logSectionHeader: {
      marginTop: 15,
      marginBottom: 15,
    },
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
      lineHeight: 15,
      color: "#666",
    },
    activityDate: {
      fontSize: 14,
      color: "#999",
    },
    detailLayout: {
      flexDirection: "row",
      gap: 20,
      alignItems: "center",
    },
    emptyText: {
      color: "#888",
      textAlign: "center",
      marginVertical: 20,
    },
    deleteIcon: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 15,
    },
    deleteButton: {},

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

    activitiesTitle: {
      fontFamily: "PawPath-Regular",
      fontSize: 15,
      color: isDarkMode ? colors.text : colors.secondaryText,
    },

    // Individual logged activity card
    activityCard: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 20,
      overflow: "hidden",
      marginBottom: 18,
      gap: 5,
    },

    // Information above the memory photo
    activityInfo: {
      paddingHorizontal: 18,
      marginBottom: 10,
      gap: 5,
    },

    activityDate: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#555",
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

    activityImage: {
      width: "auto",
      height: 200,
    },

    // Memory photo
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

    logActivityButton: {
      backgroundColor: colors.green,
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 7,
      marginTop: 5,
    },

    logActivityText: {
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
