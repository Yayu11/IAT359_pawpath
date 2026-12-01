import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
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

import { signOut, updateProfile } from "firebase/auth";

// Image picker and image compression
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

import { initializeProfileDB, getPets, deletePet } from "../../utils/profileDB";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

export default function ProfileScreen({ navigation }) {
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [pets, setPets] = useState([]);

  // Logged activities
  const [loggedActivities, setLogActivities] = useState([]);

  // Current authenticated Firebase user
  const user = firebase_auth.currentUser;

  const [username, setUsername] = useState(user?.displayName || "Pet Parent");

  // Edit username
  const [showUsernameModal, setShowUsernameModal] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);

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

  // --------------------------------------------------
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

  // --------------------------------------------------
  // Delete logged activity

  const deleteActivity = async (activityId) => {
    if (!user) return;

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
  // Open edit username popup

  function handleEditUsername() {
    if (!user || savingUsername || signingOut) return;

    // Display current username in the input
    setNewUsername(username);
    setShowUsernameModal(true);
  }

  // --------------------------------------------------
  // Save updated username

  async function handleSaveUsername() {
    if (!user || savingUsername || signingOut) return;

    const updatedUsername = newUsername.trim();

    // Validate username
    if (!updatedUsername) {
      Alert.alert("Missing Information", "Please enter a username.");

      return;
    }

    if (updatedUsername.length > 30) {
      Alert.alert("Invalid Username", "Username cannot exceed 30 characters.");

      return;
    }

    // Close the popup if username has not changed
    if (updatedUsername === username) {
      setShowUsernameModal(false);
      return;
    }

    try {
      setSavingUsername(true);

      // Reference current user's Firestore document
      const userReference = doc(db, "users", user.uid);

      // Update username in Firestore
      await setDoc(
        userReference,
        {
          username: updatedUsername,
        },
        {
          merge: true,
        },
      );

      // Update displayed username
      setUsername(updatedUsername);

      // Update Firebase Authentication display name
      try {
        await updateProfile(user, {
          displayName: updatedUsername,
        });
      } catch (error) {
        console.log("Display name sync error:", error);

        Alert.alert(
          "Username Saved",
          "Your username was saved, but the authentication display name could not be updated.",
        );
      }

      // Close edit username popup
      setShowUsernameModal(false);
    } catch (error) {
      console.log("Username update error:", error);

      Alert.alert("Error", "Unable to update username.");
    } finally {
      setSavingUsername(false);
    }
  }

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
    if (signingOut || savingPhoto || savingUsername) return;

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

            // App.js redirects the user to LogInScreen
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
  // Delete pet profile with confirmation

  function handleDeletePet(pet) {
    if (!user) return;

    Alert.alert(
      "Delete Pet Profile",
      `Are you sure you want to delete ${pet.name}'s profile? This action cannot be undone.`,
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
              // Delete pet from SQLite
              await deletePet(pet.id, user.uid);

              // Remove pet from the displayed list
              setPets((previousPets) =>
                previousPets.filter((item) => item.id !== pet.id),
              );

              Alert.alert("Deleted", "Pet profile deleted successfully.");
            } catch (error) {
              console.log("Delete pet error:", error);

              Alert.alert("Error", "Unable to delete pet profile.");
            }
          },
        },
      ],
    );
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
      keyboardShouldPersistTaps="handled"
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

        {/* Username and edit button */}
        <View style={styles.usernameContainer}>
          <Text style={styles.username}>{username}</Text>

          <Pressable
            style={styles.editUsernameButton}
            onPress={handleEditUsername}
            disabled={savingUsername || signingOut}
            accessibilityLabel="Edit username"
          >
            <Ionicons name="pencil-outline" size={14} color="#333" />
          </Pressable>
        </View>
      </View>

      {/* -------------------------------------------- */}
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
            source={require("../../../assets/img/dog_icon.png")}
            style={styles.dogIcon}
            resizeMode="contain"
          />

          <Text style={styles.addPetText}>Add your Pet Profile</Text>
        </Pressable>
      ) : (
        // Display saved pet profiles from SQLite
        pets.map((pet) => (
          <View key={pet.id} style={styles.petCard}>
            {/* Open pet details */}
            <Pressable
              style={styles.petCardContent}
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

            {/* Delete pet button */}
            <Pressable
              style={styles.deletePetButton}
              onPress={() => handleDeletePet(pet)}
              accessibilityLabel={`Delete ${pet.name}'s profile`}
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={20} color="#333333" />
            </Pressable>
          </View>
        ))
      )}

      {/* -------------------------------------------- */}
      {/* Logged Activities Info */}

      <View style={styles.logSectionHeader}>
        <Text style={styles.sectionTitle}>Logged Activities</Text>
      </View>
      {/* Add placeholder if no activity is logged*/}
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
        //show logged activity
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
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={isDarkMode ? colors.text : "#0f0e0f"}
                  />
                </Pressable>
              </View>

              <View style={styles.detailLayout}>
                <Text style={styles.activityDetail}>
                  Distance: {activity.distance}
                </Text>

                <Text style={styles.activityDetail}>Time: {activity.time}</Text>
              </View>

              <Text style={styles.activityDetail}>
                Bathroom Breaks: {activity.breaks ?? "Not specified"}
              </Text>

              {activity.createdAt && (
                <Text style={styles.activityDate}>
                  {activity.createdAt.toDate().toLocaleDateString("en-CA", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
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
            (signingOut || savingPhoto || savingUsername) &&
              styles.disabledButton,
          ]}
          onPress={handleSignOut}
          disabled={signingOut || savingPhoto || savingUsername}
        >
          <Text style={styles.signOutText}>
            {signingOut ? "Signing Out..." : "Sign Out"}
          </Text>
        </Pressable>
      </View>

      {/* -------------------------------------------- */}
      {/* Edit username modal */}

      <Modal
        visible={showUsernameModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!savingUsername) {
            setShowUsernameModal(false);
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.usernameModalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {/* Close popup by tapping outside */}
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => {
              if (!savingUsername) {
                setShowUsernameModal(false);
              }
            }}
          />

          <View style={styles.usernameModalContent}>
            <Text style={styles.usernameModalTitle}>Edit Username</Text>

            {/* Username input */}
            <TextInput
              style={styles.usernameInput}
              value={newUsername}
              onChangeText={setNewUsername}
              placeholder="Enter your username"
              placeholderTextColor={isDarkMode ? colors.placeholder : "#666"}
              maxLength={30}
              autoFocus
              editable={!savingUsername}
              returnKeyType="done"
              onSubmitEditing={handleSaveUsername}
            />

            {/* Save changes button */}
            <Pressable
              style={[
                styles.saveUsernameButton,
                savingUsername && styles.disabledButton,
              ]}
              onPress={handleSaveUsername}
              disabled={savingUsername}
            >
              {savingUsername ? (
                <ActivityIndicator size="small" color="#333" />
              ) : (
                <Text style={styles.saveUsernameText}>Save Changes</Text>
              )}
            </Pressable>

            {/* Cancel button */}
            <Pressable
              style={styles.cancelUsernameButton}
              onPress={() => setShowUsernameModal(false)}
              disabled={savingUsername}
            >
              <Text style={styles.cancelUsernameText}>Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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

    usernameContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },

    username: {
      fontFamily: "PawPath-Medium",
      fontSize: 27,
      color: colors.text,
      flexShrink: 1,
    },

    editUsernameButton: {
      backgroundColor: colors.green,
      width: 25,
      height: 25,
      borderRadius: 6,
      justifyContent: "center",
      alignItems: "center",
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
      borderRadius: 12,
      height: 125,
      justifyContent: "center",
      alignItems: "center",
      gap: 9,
    },

    catIcon: {
      width: 48,
      height: 48,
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
      overflow: "hidden",
      minHeight: 130,
      marginBottom: 14,
      position: "relative",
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
      paddingRight: 40,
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

    petCardContent: {
      flexDirection: "row",
      minHeight: 130,
    },

    deletePetButton: {
      position: "absolute",
      top: 12,
      right: 12,
      width: 28,
      height: 28,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1,
    },

    // --------------------------------------------------
    // Logged activities section

    logSectionHeader: {
      marginTop: 15,
      marginBottom: 15,
    },

    activityCard: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 20,
      overflow: "hidden",
      marginBottom: 18,
      gap: 5,
    },

    activityInfo: {
      paddingHorizontal: 18,
      marginBottom: 10,
      gap: 5,
    },

    activityTitle: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 16,
      color: colors.text,
      flexShrink: 1,
    },

    activityDetail: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      lineHeight: 15,
      color: isDarkMode ? colors.text : "#666",
    },

    activityDate: {
      fontFamily: "PawPath-Regular",
      fontSize: 12,
      color: isDarkMode ? colors.text : "#555",
    },

    detailLayout: {
      flexDirection: "row",
      gap: 20,
      alignItems: "center",
      flexWrap: "wrap",
    },

    deleteIcon: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 15,
      gap: 10,
    },

    deleteButton: {},

    activityImage: {
      width: "100%",
      height: 200,
    },

    // --------------------------------------------------
    // Empty activity state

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

    // --------------------------------------------------
    // Edit username modal

    usernameModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 30,
    },

    modalBackdrop: {
      ...StyleSheet.absoluteFillObject,
    },

    usernameModalContent: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: colors.modal,
      borderRadius: 18,
      padding: 24,
      gap: 12,
    },

    usernameModalTitle: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 18,
      color: colors.text,
      textAlign: "center",
      marginBottom: 8,
    },

    usernameInput: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontFamily: "PawPath-Regular",
      fontSize: 14,
      color: colors.text,
      marginBottom: 8,
    },

    saveUsernameButton: {
      backgroundColor: colors.green,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
    },

    saveUsernameText: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 13,
      color: colors.cardText,
    },

    cancelUsernameButton: {
      borderWidth: 1,
      borderColor: colors.green,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
    },

    cancelUsernameText: {
      fontFamily: "PawPath-Regular",
      fontSize: 13,
      color: colors.text,
    },
  });
