import { createContext, useContext, useEffect, useState } from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

const ThemeContext = createContext();

const THEME_KEY = "pawpath_appearance";

// Light Mode
const lightColors = {
  background: "#FEFCFA",
  text: "#000000",
  secondaryText: "#454545",

  green: "#D4D88E",
  greenPlaceholder: "#C6CE88",
  cardText: "#000000",

  grey: "#E0E0E0",
  card: "#FFFFFF",
  input: "#F5F5F5",
  border: "#E0E0E0",
  placeholder: "#888888",

  tabBar: "#FAF9F6",
  activeTint: "#8F9E42",
  inactiveTint: "#3F3F3F",

  modal: "#FFFFFF",
  blue: "#CFE5FD",
  error: "#D32F2F",
};

// Dark Mode
const darkColors = {
  background: "#202020",
  text: "#FFFFFF",
  secondaryText: "#D0D0D0",

  green: "#D4D88E",
  greenPlaceholder: "#C6CE88",
  cardText: "#000000",

  grey: "#444444",
  card: "#2C2C2C",
  input: "#333333",
  border: "#444444",
  placeholder: "#AAAAAA",

  tabBar: "#292929",
  activeTint: "#D4D88E",
  inactiveTint: "#B0B0B0",

  modal: "#292929",
  blue: "#CFE5FD",
  error: "#FF7777",
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");
  const [themeLoading, setThemeLoading] = useState(true);

  // Retrieve saved appearance
  useEffect(() => {
    async function loadTheme() {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_KEY);

        if (savedTheme === "light" || savedTheme === "dark") {
          setTheme(savedTheme);
        }
      } catch (error) {
        console.log("Load theme error:", error);
      } finally {
        setThemeLoading(false);
      }
    }

    loadTheme();
  }, []);

  // Save and update appearance
  async function changeTheme(newTheme) {
    if (newTheme !== "light" && newTheme !== "dark") {
      return;
    }

    try {
      await AsyncStorage.setItem(THEME_KEY, newTheme);

      setTheme(newTheme);
    } catch (error) {
      console.log("Save theme error:", error);
      throw error;
    }
  }

  const isDarkMode = theme === "dark";

  const colors = isDarkMode ? darkColors : lightColors;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDarkMode,
        colors,
        changeTheme,
        themeLoading,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
