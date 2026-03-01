import React, { createContext, useState, useEffect, useContext } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const FONT_SIZE_KEY = "@font_size_preference";

const FONT_SCALES = {
    small: 0.85,
    medium: 1.0,
    large: 1.2,
};

export const FontSizeContext = createContext({
    fontSizePref: "medium", // 'small' | 'medium' | 'large'
    fontScale: 1.0,
    setFontSizePref: () => { },
    scaled: (baseSize) => baseSize,
});

export const FontSizeProvider = ({ children }) => {
    const [fontSizePref, setFontSizePrefState] = useState("medium");

    useEffect(() => {
        AsyncStorage.getItem(FONT_SIZE_KEY).then((saved) => {
            if (saved && FONT_SCALES[saved] !== undefined) {
                setFontSizePrefState(saved);
            }
        });
    }, []);

    const setFontSizePref = async (pref) => {
        setFontSizePrefState(pref);
        await AsyncStorage.setItem(FONT_SIZE_KEY, pref);
    };

    const fontScale = FONT_SCALES[fontSizePref] || 1.0;
    const scaled = (baseSize) => Math.round(baseSize * fontScale);

    return (
        <FontSizeContext.Provider
            value={{ fontSizePref, fontScale, setFontSizePref, scaled }}
        >
            {children}
        </FontSizeContext.Provider>
    );
};

export const useFontSize = () => useContext(FontSizeContext);
