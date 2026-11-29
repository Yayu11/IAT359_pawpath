import { useState } from "react";
import { StyleSheet, Text, TextInput, View, Pressable } from "react-native";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

export default function LogWalkScreen({ navigation, route }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  const [title, setTitle] = useState("");
  const [distance, setDistance] = useState(route.params?.distance ?? "");
  const [time, setTime] = useState(route.params?.time ?? "");
  const [breaks, setBreaks] = useState("");
  const [behaviour, setBehaviour] = useState("");

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Log your Activity</Text>

      <View style={styles.inputContainer}>
        {/* Title walk input */}
        <Text style={styles.inputLabel}>Title your Walk</Text>

        <TextInput
          style={styles.input}
          placeholder="Title"
          placeholderTextColor={isDarkMode ? colors.placeholder : "#666"}
          value={title}
          onChangeText={setTitle}
        />

        {/* Distance Input */}
        <Text style={styles.inputLabel}>Distance</Text>

        <TextInput
          style={styles.input}
          placeholder="Distance"
          placeholderTextColor={isDarkMode ? colors.placeholder : "#666"}
          value={distance}
          onChangeText={setDistance}
        />

        {/* Time Input */}
        <Text style={styles.inputLabel}>Time</Text>

        <TextInput
          style={styles.input}
          placeholder="Time"
          placeholderTextColor={isDarkMode ? colors.placeholder : "#666"}
          value={time}
          onChangeText={setTime}
        />

        {/* Bathroom Break Description */}
        <Text style={styles.inputLabel}>Bathroom Breaks</Text>

        <TextInput
          style={styles.input}
          placeholder="Describe your pet's potty habits."
          placeholderTextColor={isDarkMode ? colors.placeholder : "#666"}
          value={breaks}
          onChangeText={setBreaks}
        />

        {/* Behaviour Description */}
        <Text style={styles.inputLabel}>Behaviour</Text>

        <TextInput
          style={styles.input}
          placeholder="How was your pet's behaviour?"
          placeholderTextColor={isDarkMode ? colors.placeholder : "#666"}
          value={behaviour}
          onChangeText={setBehaviour}
        />

        {/* Save Activity and Discard buttons */}
        <View style={styles.buttonContainer}>
          <Pressable
            style={styles.saveActivityButton}
            onPress={() => navigation.navigate("Profile")}
          >
            <Text style={styles.saveButtonText}>Save Activity</Text>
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
  );
}

// --------------------------------------------------
// Dynamic styles based on Light Mode or Dark Mode
const createStyles = (colors, isDarkMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      padding: 20,
      backgroundColor: isDarkMode ? colors.background : "#fff",
    },

    title: {
      fontSize: 20,
      fontFamily: "PawPath-Bold",
      color: colors.text,
      marginTop: 40,
      marginBottom: 20,
      textAlign: "center",
    },

    inputContainer: {
      flexDirection: "column",
      marginBottom: 20,
      gap: 10,
    },

    // Input labels
    inputLabel: {
      color: colors.text,
    },

    // Input fields
    input: {
      backgroundColor: isDarkMode ? "#30465B" : "#CFE5FD",
      borderRadius: 5,
      padding: 20,
      marginRight: 10,
      color: colors.text,
    },

    buttonContainer: {
      marginTop: 15,
      gap: 10,
    },

    // Discard button text
    buttonText: {
      fontFamily: "PawPath-SemiBold",
      color: colors.text,
    },

    // Save Activity button text
    saveButtonText: {
      fontFamily: "PawPath-SemiBold",
      color: colors.cardText,
    },

    discardButton: {
      borderWidth: 2,
      borderColor: colors.green,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },

    selectAll: {
      backgroundColor: isDarkMode ? colors.background : "#fff",
      borderColor: colors.green,
      borderWidth: 2,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },

    saveActivityButton: {
      backgroundColor: colors.green,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },
  });
