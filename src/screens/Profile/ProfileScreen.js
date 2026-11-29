import { useCallback, useState } from "react";

import {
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
import { doc, getDoc, setDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";

// Image picker and image compression
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

// SQLite for pet profiles
import { initializeProfileDB, getPets } from "../../utils/profileDB";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

export default function ProfileScreen({ navigation }) {
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [pets, setPets] = useState([]);

  // Current authenticated Firebase user
  const user = firebase_auth.currentUser;

  const [username, setUsername] = useState(user?.displayName || "Pet Parent");

  const [savingPhoto, setSavingPhoto] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Retrieve current appearance
  const { theme, colors, changeTheme } = useTheme();

  // Create styles based on current appearance
  const styles = createStyles(colors);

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

  // Reload profile when returning to this screen
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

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

  // Format birthday for display
  function formatBirthday(value) {
    if (!value) return "";

    const [year, month, day] = value.split("-");

    return `${day}-${month}-${year}`;
  }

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

      {/* Settings buttons */}
      <View style={styles.settingsContainer}>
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

// Dynamic styles based on selected appearance
const createStyles = (colors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      paddingHorizontal: 20,
      paddingTop: 55,
      paddingBottom: 40,
    },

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
      color: colors.secondaryText,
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

    // Saved pet cards
    petCard: {
      backgroundColor: colors.green,
      borderRadius: 20,
      flexDirection: "row",
      overflow: "hidden",
      minHeight: 130,
      marginBottom: 14,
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

    // Settings buttons container
    settingsContainer: {
      marginTop: 25,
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
      color: colors.secondaryText,
    },

    disabledButton: {
      opacity: 0.5,
    },
  });
