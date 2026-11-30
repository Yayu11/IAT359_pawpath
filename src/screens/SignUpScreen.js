import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { useState } from "react";

import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from "react-native";

import { firebase_auth, db } from "../firebaseConfig";

export default function SignUpScreen({ navigation }) {
  // --------------------------------------------------
  // Registration form states
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // State for loading
  const [loading, setLoading] = useState(false);

  // --------------------------------------------------
  // Function to create a new user account
  async function handleSignUp() {
    // Validate required fields
    if (!username.trim() || !email.trim() || !password) {
      Alert.alert("Missing Information", "Please fill in all fields.");
      return;
    }

    // Validate password length
    if (password.length < 6) {
      Alert.alert(
        "Invalid Password",
        "Password must be at least 6 characters.",
      );
      return;
    }

    try {
      setLoading(true);

      // Create user with Firebase Authentication
      const response = await createUserWithEmailAndPassword(
        firebase_auth,
        email.trim(),
        password,
      );

      // Get the newly created user
      const user = response.user;

      // Save username to Firebase Authentication profile
      await updateProfile(user, {
        displayName: username.trim(),
      });

      // Save user information to Firestore
      await setDoc(doc(db, "users", user.uid), {
        username: username.trim(),
        email: user.email,
      });

      console.log("Account created:", user.email);
    } catch (error) {
      console.log(error.message);
      Alert.alert("Sign Up Failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // Screen interface
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.headerContainer}>
          <Image
            source={require("../../assets/img/PawPath-Logo icon.png")}
            style={styles.logoImg}
            resizeMode="contain"
            accessibilityLabel="PawPath Logo"
          />

          <Text style={styles.logoTitle}>Sign Up</Text>

          <Text style={styles.subtitle}>Create an account to get started!</Text>
        </View>

        {/* Registration Form */}
        <View style={styles.inputContainer}>
          {/* Username */}
          <TextInput
            style={styles.input}
            placeholder="USER NAME"
            placeholderTextColor="#5E5E5E"
            value={username}
            onChangeText={setUsername}
          />

          {/* Email */}
          <TextInput
            style={styles.input}
            placeholder="EMAIL"
            placeholderTextColor="#5E5E5E"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          {/* Password */}
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#5E5E5E"
            secureTextEntry={true}
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {/* Bottom Buttons */}
        <View style={styles.buttonContainer}>
          <Pressable
            style={styles.signUpButton}
            onPress={handleSignUp}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? "CREATING ACCOUNT" : "SIGN UP"}
            </Text>
          </Pressable>

          <Pressable onPress={() => navigation.navigate("LogIn")}>
            <Text style={styles.logInText}>Log In</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// --------------------------------------------------
// Stylesheet
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FEFCFA",
    fontFamily: "PawPath-Regular",
    paddingHorizontal: 25,
  },

  content: {
    flexGrow: 1,
    paddingTop: 140,
    paddingBottom: 65,
  },

  // --------------------------------------------------
  // Header
  headerContainer: {
    alignItems: "center",
    marginBottom: 50,
  },

  logoImg: {
    width: 85,
    height: 85,
  },

  logoTitle: {
    fontSize: 27,
    fontFamily: "PawPath-Bold",
    color: "#000",
    marginTop: 10,
    marginBottom: 5,
  },

  subtitle: {
    fontSize: 15,
    color: "#5E5E5E",
    fontFamily: "PawPath-Regular",
  },

  // --------------------------------------------------
  // Registration form
  inputContainer: {
    gap: 15,
    marginBottom: 20,
  },

  input: {
    padding: 18,
    backgroundColor: "#FEFCFA",
    borderColor: "#CFE5FD",
    borderWidth: 2,
    borderRadius: 10,
    fontSize: 14,
    fontFamily: "PawPath-Regular",
  },

  // --------------------------------------------------
  // Bottom buttons
  buttonContainer: {
    marginTop: "auto",
    gap: 14,
  },

  signUpButton: {
    padding: 15,
    backgroundColor: "#D4D88E",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  buttonText: {
    fontSize: 15,
    fontFamily: "PawPath-SemiBold",
    color: "#000",
  },

  logInText: {
    color: "#5E5E5E",
    fontSize: 15,
    fontFamily: "PawPath-SemiBold",
    textAlign: "center",
  },
});
