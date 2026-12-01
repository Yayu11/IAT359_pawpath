import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from "@react-navigation/native";

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { onAuthStateChanged } from "firebase/auth";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";

import { ActivityIndicator, View, Text, StyleSheet } from "react-native";

// Fonts
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

// Firebase
import { firebase_auth } from "./src/firebaseConfig";

// Theme
import { ThemeProvider, useTheme } from "./src/utils/ThemeContext";

// Screens
import LogInScreen from "./src/screens/LogInScreen";
import SignUpScreen from "./src/screens/SignUpScreen";
import CreateWalkScreen from "./src/screens/CreateWalkScreen";

// Navigation
import CalendarStack from "./src/navigation/CalendarStack";
import ProfileStack from "./src/navigation/ProfileStack";
import HomeStack from "./src/navigation/HomeStack";
import MapStack from "./src/navigation/MapStack";

// Initialize navigators
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

// Bottom Tab Navigation
function ProtectedLayout() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,

        tabBarActiveTintColor: colors.activeTint,
        tabBarInactiveTintColor: colors.inactiveTint,

        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: colors.tabBar,
          },
        ],

        tabBarIcon: ({ color, size }) => {
          let iconName;

          if (route.name === "Home") {
            iconName = "home-outline";
          } else if (route.name === "Map") {
            iconName = "map-outline";
          } else if (route.name === "Add") {
            iconName = "add-circle-outline";
          } else if (route.name === "Calendar") {
            iconName = "calendar-outline";
          } else if (route.name === "Profile") {
            iconName = "paw-outline";
          }

          return (
            <Ionicons
              name={iconName}
              size={route.name === "Add" ? 42 : size}
              color={color}
            />
          );
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={{
          popToTopOnBlur: true,
        }}
      />

      <Tab.Screen
        name="Map"
        component={MapStack}
        options={{
          popToTopOnBlur: true,
        }}
      />

      <Tab.Screen
        name="Add"
        component={CreateWalkScreen}
        options={{
          tabBarLabel: "",
          tabBarIconStyle: styles.addTabIcon,
        }}
      />

      <Tab.Screen
        name="Calendar"
        component={CalendarStack}
        options={{
          popToTopOnBlur: true,
        }}
      />

      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}

// Main application
function AppContent() {
  // Store authenticated user
  const [user, setUser] = useState(null);

  // Check Firebase loading
  const [loading, setLoading] = useState(true);

  // Retrieve current appearance
  const { colors, isDarkMode, themeLoading } = useTheme();

  // Load custom fonts
  const [fontsLoaded, fontError] = useFonts({
    "PawPath-Regular": require("./assets/fonts/Poppins-Regular.ttf"),
    "PawPath-Bold": require("./assets/fonts/Poppins-Bold.ttf"),
    "PawPath-SemiBold": require("./assets/fonts/Poppins-SemiBold.ttf"),
    "PawPath-Medium": require("./assets/fonts/Poppins-Medium.ttf"),
  });

  // Listen for authentication changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebase_auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Hide splash screen when ready
  useEffect(() => {
    if ((fontsLoaded || fontError) && !loading && !themeLoading) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, loading, themeLoading]);

  // Wait for fonts, Firebase and saved theme
  if ((!fontsLoaded && !fontError) || loading || themeLoading) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
          },
        ]}
      >
        <ActivityIndicator size="large" color={colors.activeTint} />
      </View>
    );
  }

  // Font loading error
  if (fontError) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
          },
        ]}
      >
        <Text style={{ color: colors.text }}>Unable to load custom fonts.</Text>
      </View>
    );
  }

  // Set React Navigation appearance
  const baseTheme = isDarkMode ? DarkTheme : DefaultTheme;

  const navigationTheme = {
    ...baseTheme,

    colors: {
      ...baseTheme.colors,
      primary: colors.activeTint,
      background: colors.background,
      card: colors.tabBar,
      text: colors.text,
      border: isDarkMode ? "#444444" : "#E0E0E0",
    },
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style={isDarkMode ? "light" : "dark"} />

      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}
      >
        {user ? (
          <Stack.Screen name="ProtectedArea" component={ProtectedLayout} />
        ) : (
          <>
            <Stack.Screen name="LogIn" component={LogInScreen} />

            <Stack.Screen name="SignUp" component={SignUpScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// Wrap the entire application in ThemeProvider
export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    fontSize: 24,
    fontFamily: "PawPath-Bold",
    marginBottom: 15,
  },

  tabBar: {
    paddingTop: 5,
    paddingBottom: 8,
  },

  tabBarLabel: {
    fontFamily: "PawPath-Regular",
    fontSize: 11,
  },

  addTabIcon: {
    alignItems: "center",
    height: 40,
    width: 40,
  },
});
