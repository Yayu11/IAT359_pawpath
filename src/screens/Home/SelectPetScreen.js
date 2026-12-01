import { useCallback, useState } from "react";
import {
  Alert,
  ScrollView,
  Image,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";

import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { firebase_auth } from "../../firebaseConfig";
import { initializeProfileDB, getPets } from "../../utils/profileDB";

// Appearance
import { useTheme } from "../../utils/ThemeContext";

export default function SelectPetScreen({ navigation }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  const [pets, setPets] = useState([]);
  const [selectedPet, setSelectedPet] = useState(null);

  const user = firebase_auth.currentUser;

  // Load saved pets from profile
  const loadPets = useCallback(async () => {
    if (!user) return;

    try {
      await initializeProfileDB();

      const savedPets = await getPets(user.uid);

      setPets(savedPets);
    } catch (error) {
      console.log("Pet loading error:", error);

      Alert.alert("Error", "Unable to load pets");
    }
  }, [user?.uid]);

  // Display pets on screen
  useFocusEffect(
    useCallback(() => {
      loadPets();
    }, [loadPets]),
  );

  // Navigate to Add Pet screen
  function openAddPet() {
    navigation.navigate("Profile", {
      screen: "PetForm",
      // navigation.navigate("PetForm");
    });
  }

  return (
    <ScrollView style={styles.itemContainer}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons
              name="arrow-back"
              size={19}
              color={isDarkMode ? "#333" : "#FFF"}
            />
          </Pressable>

          <Text style={styles.title}>Select your Pet</Text>
        </View>

        {/* Display pets or placeholder if empty */}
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
            <Pressable
              key={pet.id}
              style={[
                styles.petCard,
                (selectedPet === pet.id || selectedPet === "ALL") &&
                  styles.selectedPetCard,
              ]}
              onPress={() =>
                setSelectedPet(selectedPet === pet.id ? null : pet.id)
              }
            >
              {pet.photo_uri ? (
                <Image
                  source={{ uri: pet.photo_uri }}
                  style={styles.petPhoto}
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

              <View style={styles.petInfo}>
                <Text style={styles.petName}>{pet.name}</Text>
              </View>
            </Pressable>
          ))
        )}

        {/* Select All and Start Walk buttons */}
        <View style={styles.buttonContainer}>
          <Pressable
            style={styles.selectAll}
            onPress={() => setSelectedPet(selectedPet === "ALL" ? null : "ALL")}
          >
            <Text style={styles.buttonText}>
              {selectedPet === "ALL" ? "Deselect All" : "Select All"}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.startWalkButton,
              !selectedPet && styles.disabledButton,
            ]}
            disabled={!selectedPet}
            onPress={() => navigation.navigate("StartWalk")}
          >
            <Text
              style={[
                styles.startWalkText,
                !selectedPet && styles.disabledButtonText,
              ]}
            >
              Start Walk
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

// --------------------------------------------------
// Dynamic styles based on Light Mode or Dark Mode
const createStyles = (colors, isDarkMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      padding: 20,
    },

    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    title: {
      fontSize: 25,
      fontFamily: "PawPath-SemiBold",
      color: colors.text,
      marginTop: 50,
      marginBottom: 20,
    },

    // Back button
    backButton: {
      padding: 5,
      marginTop: 25,
      borderRadius: 25,
      backgroundColor: isDarkMode ? "#FFFFFF" : "#333",
      borderColor: isDarkMode ? "#FFFFFF" : "#333",
      borderWidth: 1,
    },

    emptyPetCard: {
      backgroundColor: colors.green,
      borderRadius: 6,
      height: 125,
      justifyContent: "center",
      alignItems: "center",
      gap: 9,
    },

    addPetText: {
      fontFamily: "PawPath-Regular",
      fontSize: 11,
      color: colors.cardText,
    },

    // Pet card
    petCard: {
      backgroundColor: colors.green,
      borderRadius: 20,
      flexDirection: "row",
      overflow: "hidden",
      marginBottom: 14,
    },

    petPhoto: {
      width: 130,
      height: 130,
    },

    petPhotoPlaceholder: {
      width: 130,
      height: 130,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.greenPlaceholder,
    },

    dogIcon: {
      width: 80,
      height: 80,
    },

    petInfo: {
      flex: 1,
      justifyContent: "center",
      marginLeft: 15,
    },

    petName: {
      fontFamily: "PawPath-SemiBold",
      fontSize: 16,
      color: colors.cardText,
    },

    // Selected pet card
    selectedPetCard: {
      backgroundColor: "#9ca145",
    },

    // Button container
    itemContainer: {
      flex: 1,
    },
    content: {
      paddingBottom: 20,
    },
    buttonContainer: {
      gap: 12,
    },

    // Select All button text
    buttonText: {
      fontFamily: "PawPath-Regular",
      color: colors.text,
    },

    // Select All button
    selectAll: {
      backgroundColor: isDarkMode ? colors.background : "#fff",
      borderColor: colors.green,
      borderWidth: 2,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },

    // Start Walk button
    startWalkButton: {
      backgroundColor: colors.green,
      borderRadius: 10,
      padding: 15,
      alignItems: "center",
    },

    // Start Walk button text
    startWalkText: {
      fontFamily: "PawPath-Regular",
      color: colors.cardText,
    },

    // Disabled Start Walk button
    disabledButton: {
      backgroundColor: isDarkMode ? "#444444" : "#D3D3D3",
    },

    disabledButtonText: {
      color: isDarkMode ? "#AAAAAA" : "#333333",
    },
  });
