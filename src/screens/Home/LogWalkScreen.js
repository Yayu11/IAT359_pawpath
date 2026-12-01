import { useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
  ScrollView,
  Image,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";

import { useTheme } from "../../utils/ThemeContext";
import { firebase_auth, db } from "../../firebaseConfig";
export default function LogWalkScreen({ navigation, route }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  // Folder used only for photos taken with PawPath's camera
  const CAMERA_FOLDER = `${FileSystem.documentDirectory}pawpath-camera/`;

  // Input field states
  const [title, setTitle] = useState("");
  const [distance, setDistance] = useState(route.params?.distance ?? "");
  const [time, setTime] = useState(route.params?.time ?? "");
  const [breaks, setBreaks] = useState("");
  const [behaviour, setBehaviour] = useState("");
  const [imageUri, setImageUri] = useState(null);

  // Photo menu and gallery states
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [showAppGallery, setShowAppGallery] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [deletingUri, setDeletingUri] = useState(null);

  //  Determine whether this is Create or Edit mode
  const memoryId = route.params?.memoryId;
  const isEditing = Boolean(memoryId);

  // Camera States
  const [showCamera, setShowCamera] = useState(false);

  const user = firebase_auth.currentUser;

  const saveActivity = async () => {
    if (!user) {
      Alert.alert("Error", "Please log in.");
      return;
    }
    try {
      await addDoc(collection(db, "users", user.uid, "activities"), {
        title: title.trim(),
        distance: distance,
        time: time,
        breaks: breaks,
        behaviour: behaviour,
        createdAt: serverTimestamp(),
        imageUri: imageUri || null,
      });

      // Clear previous activity info
      setTitle("");
      setDistance("");
      setTime("");
      setBreaks("");
      setBehaviour("");
      setImageUri(null);

      Alert.alert("Success", "Your walk has been saved");
      navigation.navigate("Profile");
    } catch (error) {
      console.log("Save activity error:", error);
      Alert.alert("Error", "Unable to save your activity.");
    }
  };

  // async function pickImage() {
  //   try {
  //     const photoPermission =
  //       await ImagePicker.requestMediaLibraryPermissionsAsync();

  //     if (!photoPermission.granted) {
  //       Alert.alert(
  //         "Permission Required",
  //         "Please allow access to your photos.",
  //       );
  //       return;
  //     }

  //     const result = await ImagePicker.launchImageLibraryAsync({
  //       mediaTypes: ["images"],
  //       allowsEditing: true,
  //       quality: 0.8,
  //     });

  //     if (!result.canceled && result.assets?.length > 0) {
  //       setImageUri(result.assets[0].uri);
  //     }
  //   } catch (error) {
  //     console.log("Image picker error:", error);
  //     Alert.alert("Error", "Unable to select a photo.");
  //   }
  // }

  // --------------------------------------------------
  // Load saved photos from PawPath's camera folder
  async function loadAppGallery() {
    try {
      setGalleryLoading(true);

      // Check whether the camera folder exists
      const folderInfo = await FileSystem.getInfoAsync(CAMERA_FOLDER);

      if (!folderInfo.exists) {
        setGalleryPhotos([]);
        return;
      }

      // Retrieve filenames saved in the camera folder
      const filenames = await FileSystem.readDirectoryAsync(CAMERA_FOLDER);

      // folder only contains PawPath camera photos
      const photos = filenames
        .sort((a, b) => b.localeCompare(a))
        .map((name) => `${CAMERA_FOLDER}${name}`);

      // Similar to setPhotos() in the lecture demo
      setGalleryPhotos(photos);
    } catch (error) {
      console.log("Gallery loading error:", error);
      Alert.alert("Error", "Unable to load PawPath Gallery.");
    } finally {
      setGalleryLoading(false);
    }
  }

  // --------------------------------------------------
  //Open PawPath Gallery
  async function openAppGallery() {
    setShowPhotoMenu(false);

    // Refresh photos whenever the gallery opens
    await loadAppGallery();

    setShowAppGallery(true);
  }

  //Select an existing photo from PawPath Gallery
  function selectAppPhoto(uri) {
    setImageUri(uri);
    setShowAppGallery(false);
  }

  // --------------------------------------------------
  // Delete a photo from PawPath Gallery
  function deleteAppPhoto(uri) {
    if (deletingUri) return;

    // Only allow deletion from PawPath's camera folder
    if (!uri.startsWith(CAMERA_FOLDER)) return;

    Alert.alert(
      "Delete Photo?",
      "This photo will be permanently removed from PawPath Gallery. Saved memories will not be affected.",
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
              setDeletingUri(uri);

              // Delete the actual photo from local storage
              await FileSystem.deleteAsync(uri, {
                idempotent: true,
              });

              // Remove the deleted photo from gallery state
              setGalleryPhotos((previousPhotos) =>
                previousPhotos.filter((photo) => photo !== uri),
              );

              // Clear the selected photo if it was deleted
              setImageUri((currentUri) =>
                currentUri === uri ? null : currentUri,
              );
            } catch (error) {
              console.log("Delete photo error:", error);
              Alert.alert("Error", "Unable to delete the photo.");
            } finally {
              setDeletingUri(null);
            }
          },
        },
      ],
    );
  }

  // Show photo source options
  function showPhotoOptions() {
    setShowPhotoMenu(true);
  }

  // --------------------------------------------------
  // Select a photo from the phone's photo library
  async function pickImage() {
    try {
      const photoPermission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!photoPermission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photos.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.log("Image picker error:", error);
      Alert.alert("Error", "Unable to select a photo.");
    }
  }

  return (
    <ScrollView>
      <View style={styles.container}>
        <Text style={styles.title}>Log your Activity</Text>
        <View style={styles.inputContainer}>
          {/* Title walk input */}
          <Text style={styles.inputLabel}>Title your Walk</Text>
          <TextInput
            style={styles.input}
            placeholder="Title"
            value={title}
            onChangeText={setTitle}
          />
          {/* Distance Input */}
          <Text style={styles.inputLabel}>Distance</Text>
          <TextInput
            style={styles.input}
            placeholder="Distance"
            value={distance}
            onChangeText={setDistance}
          />
          {/* Time Input */}
          <Text style={styles.inputLabel}>Time</Text>
          <TextInput
            style={styles.input}
            placeholder="Time"
            value={time}
            onChangeText={setTime}
          />
          {/* Bathroom Break Description */}
          <Text style={styles.inputLabel}>Bathroom Breaks</Text>
          <TextInput
            style={styles.input}
            placeholder="Describe your pet's potty habits."
            value={breaks}
            onChangeText={setBreaks}
          />
          {/* Behaviour Description */}
          <Text style={styles.inputLabel}>Behaviour</Text>
          <TextInput
            style={styles.input}
            placeholder="How was your pet's behaviour?"
            value={behaviour}
            onChangeText={setBehaviour}
          />
          {/* Add photo */}
          <Text style={styles.inputLabel}>Create a Stamp</Text>
          <Pressable style={styles.imageBox} onPress={showPhotoOptions}>
            {imageUri ? (
              <Image
                source={{ uri: imageUri }}
                style={styles.selectedImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons
                  name="image"
                  size={43}
                  color={isDarkMode ? colors.text : "#333"}
                />

                <Text style={styles.imageText}>
                  Add your furry friend's photos
                </Text>

                <Text style={styles.imageHint}>Tap to open Gallery</Text>
              </View>
            )}
          </Pressable>

          <View style={styles.buttonContainer}>
            <Pressable style={styles.saveActivityButton} onPress={saveActivity}>
              <Text style={styles.buttonText}> Save Activity</Text>
            </Pressable>
            <Pressable
              style={styles.discardButton}
              onPress={() => navigation.popToTop()}
            >
              <Text style={styles.buttonText}>Discard</Text>
            </Pressable>
          </View>
        </View>
      </View>
      {/*Photo source menu */}
      <Modal
        visible={showPhotoMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhotoMenu(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>
              {isEditing ? "Change Photo" : "Add Photo"}
            </Text>

            {/* Phone photo library */}
            <Pressable
              style={styles.optionRow}
              onPress={() => {
                setShowPhotoMenu(false);
                pickImage();
              }}
            >
              <Ionicons
                name="images-outline"
                size={22}
                color={isDarkMode ? colors.text : "#222"}
              />
              <Text style={styles.optionText}>Phone Photo Library</Text>
            </Pressable>

            {/* PawPath Gallery */}
            <Pressable style={styles.optionRow} onPress={openAppGallery}>
              <Ionicons
                name="albums-outline"
                size={22}
                color={isDarkMode ? colors.text : "#222"}
              />
              <Text style={styles.optionText}>PawPath Gallery</Text>
            </Pressable>

            {/* Cancel */}
            <Pressable
              style={styles.cancelOption}
              onPress={() => setShowPhotoMenu(false)}
            >
              <Text style={styles.optionText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* PawPath Gallery based on lecture demo */}
      <Modal
        visible={showAppGallery}
        animationType="slide"
        onRequestClose={() => setShowAppGallery(false)}
      >
        <View style={styles.galleryContainer}>
          {/* Gallery header */}
          <View style={styles.galleryHeader}>
            <Text style={styles.galleryTitle}>PawPath Gallery</Text>

            <Pressable onPress={() => setShowAppGallery(false)}>
              <Ionicons
                name="close"
                size={27}
                color={isDarkMode ? colors.text : "#222"}
              />
            </Pressable>
          </View>

          {/* Conditional rendering from lecture demo */}
          {galleryLoading ? (
            <Text style={styles.galleryMessage}>Loading photos...</Text>
          ) : galleryPhotos.length === 0 ? (
            <View style={styles.emptyGallery}>
              <Ionicons
                name="images-outline"
                size={45}
                color={isDarkMode ? colors.text : "#777"}
              />

              <Text style={styles.galleryMessage}>
                No photos yet. Take a photo using PawPath Camera!
              </Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.galleryGrid}>
              {/* .map() approach from lecture demo */}
              {galleryPhotos.map((uri) => (
                <View key={uri} style={styles.galleryCell}>
                  {/* Select photo */}
                  <Pressable
                    style={styles.galleryPhotoButton}
                    onPress={() => selectAppPhoto(uri)}
                    disabled={deletingUri !== null}
                    accessibilityLabel="Select photo"
                  >
                    <Image source={{ uri }} style={styles.galleryImage} />
                  </Pressable>

                  {/* Delete photo */}
                  <Pressable
                    style={styles.deletePhotoButton}
                    onPress={() => deleteAppPhoto(uri)}
                    disabled={deletingUri !== null}
                    accessibilityRole="button"
                    accessibilityLabel="Delete photo"
                  >
                    {deletingUri === uri ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Ionicons name="trash-outline" size={18} color="#FFF" />
                    )}
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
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

    container: {
      flex: 1,
      padding: 20,
      backgroundColor: "#fff",
    },
    title: {
      fontSize: 20,
      fontFamily: "PawPath-Bold",
      marginTop: 40,
      marginBottom: 20,
      textAlign: "center",
      fontFamily: "PawPath-Bold",
    },
    inputContainer: {
      flexDirection: "column",
      marginBottom: 20,
      gap: 10,
    },
    input: {
      backgroundColor: "#CFE5FD",
      borderRadius: 5,
      padding: 20,
      marginRight: 10,
      color: "#000",
    },
    buttonContainer: {
      marginTop: 15,
      gap: 10,
    },
    buttonText: {
      fontFamily: "PawPath-SemiBold",
    },
    discardButton: {
      borderWidth: 2,
      borderColor: "#D4D88E",
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },
    selectAll: {
      backgroundColor: "#fff",
      borderColor: "#D4D88E",
      borderWidth: 2,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },
    saveActivityButton: {
      backgroundColor: "#D4D88E",
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },
    // Add photo styling
    imageBox: {
      height: 200,
      borderWidth: 2,
      borderColor: "#CFE5FD",
      borderStyle: "dashed",
      borderRadius: 10,
      overflow: "hidden",
      marginBottom: 15,
    },

    selectedImage: {
      width: "100%",
      height: "100%",
    },

    imagePlaceholder: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },

    imageText: {
      fontFamily: "PawPath-Regular",
      fontSize: 13,
      color: isDarkMode ? colors.text : "#333",
    },

    imageHint: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: isDarkMode ? colors.text : "#777",
    },

    // Photo source menu styles
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "center",
      paddingHorizontal: 25,
    },

    dialog: {
      backgroundColor: colors.background,
      borderRadius: 14,
      padding: 20,
    },

    dialogTitle: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 19,
      marginBottom: 12,
      color: isDarkMode ? colors.text : "#222",
    },

    optionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? colors.border : "#EAEAEA",
    },

    optionText: {
      fontFamily: "PawPath-Regular",
      fontSize: 14,
      color: isDarkMode ? colors.text : "#222",
    },

    cancelOption: {
      alignItems: "center",
      paddingTop: 18,
    },

    // PawPath Gallery styles
    galleryContainer: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: 55,
    },

    galleryHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 22,
      paddingBottom: 18,
    },

    galleryTitle: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 22,
      color: isDarkMode ? colors.text : "#222",
    },

    // Grid layout adapted from lecture demo
    galleryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      padding: 10,
      justifyContent: "flex-start",
    },

    galleryCell: {
      width: "33.33%",
      padding: 5,
      aspectRatio: 3 / 4,
    },

    galleryImage: {
      width: "100%",
      height: "100%",
      borderRadius: 8,
      backgroundColor: isDarkMode ? colors.card : "#ccc",
    },

    emptyGallery: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 40,
    },

    galleryMessage: {
      fontFamily: "PawPath-Regular",
      fontSize: 14,
      color: isDarkMode ? colors.text : "#666",
      textAlign: "center",
      marginTop: 15,
    },
  });
