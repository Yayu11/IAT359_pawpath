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
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import * as ImagePicker from "expo-image-picker";

import { useTheme } from "../../utils/ThemeContext";
import { firebase_auth, db } from "../../firebaseConfig";
export default function LogWalkScreen({ navigation, route }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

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
          <Pressable style={styles.imageBox} onPress={pickImage}>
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
