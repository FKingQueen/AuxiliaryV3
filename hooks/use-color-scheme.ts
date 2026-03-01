import { useContext } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import { ThemePreferenceContext } from '@/context/ThemePreferenceContext';

/**
 * Returns the effective color scheme based on user preference.
 * Falls back to system scheme if context is not available.
 */
export function useColorScheme(): 'light' | 'dark' {
    const context = useContext(ThemePreferenceContext);
    // If context is available and initialized, use its effective scheme
    if (context && context.themeMode) {
        return context.effectiveColorScheme as 'light' | 'dark';
    }
    // Fallback to system
    return useRNColorScheme() ?? 'light';
}
