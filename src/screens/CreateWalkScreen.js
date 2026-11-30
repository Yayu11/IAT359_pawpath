import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";

import { Ionicons } from "@expo/vector-icons";

// Appearance
import { useTheme } from "../utils/ThemeContext";

export default function CreateWalkScreen({ navigation }) {
  // Appearance
  const { colors, isDarkMode } = useTheme();
  const styles = createStyles(colors, isDarkMode);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.container}>
        {/* Header */}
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

          <Text style={styles.title}>Create a Walk</Text>
        </View>

        {/* Begin Walk */}
        <Pressable
          style={styles.walkButton}
          onPress={() =>
            navigation.navigate("Home", {
              screen: "SelectPet",
            })
          }
        >
          <Text style={styles.buttonText}>Begin Walk</Text>

          <Text style={styles.subText}>
            Start a walk and track your route wherever you go.
          </Text>
        </Pressable>

        {/* Plan Walk */}
        <Pressable
          style={styles.walkButton}
          onPress={() =>
            navigation.navigate("Calendar", {
              screen: "PlanWalk",
              initial: false,
              params: {
                from: "CreateWalk", //Identifies CreateWalkScreen as the originating screen
              },
            })
          }
        >
          <Text style={styles.buttonText}>Plan Walk</Text>

          <Text style={styles.subText}>
            Create a weekly itinerary by selecting a trail for each day.
          </Text>
        </Pressable>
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
      padding: 15,
    },

    content: {
      flexGrow: 1,
    },

    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    title: {
      fontSize: 25,
      fontFamily: "PawPath-SemiBold",
      marginTop: 50,
      marginBottom: 20,
      color: colors.text,
    },

    // Back button
    backButton: {
      padding: 5,
      marginTop: 25,
      borderRadius: 25,
      backgroundColor: isDarkMode ? "#FFF" : "#333",
      borderColor: isDarkMode ? "#FFF" : "#333",
      borderWidth: 1,
    },

    // Walk buttons
    walkButton: {
      backgroundColor: colors.green,
      padding: 25,
      borderRadius: 12,
      marginBottom: 15,
    },

    // Keep dark text on green buttons
    buttonText: {
      fontFamily: "PawPath-SemiBold",
      color: colors.cardText,
    },

    subText: {
      fontFamily: "PawPath-Regular",
      fontSize: 14,
      color: colors.cardText,
    },
  });
