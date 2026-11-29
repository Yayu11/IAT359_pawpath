import { useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
  ScrollView,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db, firebase_auth } from "../../firebaseConfig";

export default function LogWalkScreen({ navigation, route }) {
  const [title, setTitle] = useState("");
  const [distance, setDistance] = useState(route.params?.distance ?? "");
  const [time, setTime] = useState(route.params?.time ?? "");
  const [breaks, setBreaks] = useState("");
  const [behaviour, setBehaviour] = useState("");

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
      });

      // Clear previous activity info
      setTitle("");
      setDistance("");
      setTime("");
      setBreaks("");
      setBehaviour("");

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

          {/* Add Stamp Photo */}
          <Text style={styles.inputLabel}>Create a Stamp</Text>

          <Pressable
            style={styles.imageBox}
            // onPress={showPhotoOptions}
            // disabled={loading}
          >
            {/* {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.selectedImage}
              resizeMode="cover"
            />
          ) : ( */}
            <View style={styles.imagePlaceholder}>
              <Ionicons name="image" size={43} color="#333" />

              <Text style={styles.imageText}>
                Add your furry friend's photos
              </Text>
            </View>
            {/* )} */}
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

const styles = StyleSheet.create({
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
  inputLabel: {
    fontFamily: "PawPath-Regular",
    marginTop: 2,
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

  // Photo box container
  imageBox: {
    height: 150,
    borderWidth: 2,
    borderColor: "#CFE5FD",
    borderStyle: "dashed",
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 25,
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
    color: "#333",
  },
});
