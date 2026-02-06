/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

// New Color Palette - White UI + Soft Green Buttons
const primaryButton = '#1F8A24';
const primaryButtonPressed = '#156A18';
const primaryButtonDisabled = '#CFE3D0';
const accentGreen = '#1F8A24';
const softHighlight = '#DFF1E0';
const borderAccent = '#B7D3B8';

const tintColorLight = '#156A18';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#1A1A1A',
    textSecondary: '#5F6B60',
    background: '#FFFFFF',
    backgroundSecondary: '#F7F9F7',
    divider: '#E5ECE5',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
    // Button Colors
    buttonPrimary: primaryButton,
    buttonPrimaryPressed: primaryButtonPressed,
    buttonDisabled: primaryButtonDisabled,
    buttonText: '#FFFFFF',
    // Accent Colors
    accentGreen: accentGreen,
    softHighlight: softHighlight,
    borderAccent: borderAccent,
  },
  dark: {
    text: '#ECEDEE',
    textSecondary: '#B8BFB9',
    background: '#151718',
    backgroundSecondary: '#1F2420',
    divider: '#2A312B',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
    // Button Colors
    buttonPrimary: primaryButton,
    buttonPrimaryPressed: primaryButtonPressed,
    buttonDisabled: primaryButtonDisabled,
    buttonText: '#FFFFFF',
    // Accent Colors
    accentGreen: accentGreen,
    softHighlight: '#2D4B2F',
    borderAccent: '#5A6F5B',
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
