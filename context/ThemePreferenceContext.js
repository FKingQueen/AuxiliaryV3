import React, { createContext, useState, useEffect, useContext } from "react";
import { useColorScheme as useRNColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const THEME_PREF_KEY = "@theme_preference";

export const ThemePreferenceContext = createContext({
    themeMode: "system", // 'system' | 'light' | 'dark'
    effectiveColorScheme: "light",
    setThemeMode: () => { },
});

export const ThemePreferenceProvider = ({ children }) => {
    const systemScheme = useRNColorScheme();
    const [themeMode, setThemeModeState] = useState("system");
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        AsyncStorage.getItem(THEME_PREF_KEY).then((saved) => {
            if (saved === "light" || saved === "dark" || saved === "system") {
                setThemeModeState(saved);
            }
            setLoaded(true);
        });
    }, []);

    const setThemeMode = async (mode) => {
        setThemeModeState(mode);
        await AsyncStorage.setItem(THEME_PREF_KEY, mode);
    };

    const effectiveColorScheme =
        themeMode === "system" ? (systemScheme || "light") : themeMode;

    return (
        <ThemePreferenceContext.Provider
            value={{ themeMode, effectiveColorScheme, setThemeMode }}
        >
            {children}
        </ThemePreferenceContext.Provider>
    );
};

export const useThemePreference = () => useContext(ThemePreferenceContext);
