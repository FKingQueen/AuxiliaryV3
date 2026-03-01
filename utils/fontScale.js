/**
 * Utility to scale all fontSize properties in a StyleSheet object.
 * Used with FontSizeContext to apply user's font size preference globally.
 *
 * Usage:
 *   const baseStyles = StyleSheet.create({ ... });
 *   // Inside component:
 *   const { fontScale } = useFontSize();
 *   const styles = useMemo(() => scaleStyles(baseStyles, fontScale), [fontScale]);
 */
export const scaleStyles = (styles, scale) => {
    if (scale === 1) return styles;
    const result = {};
    for (const key in styles) {
        const style = styles[key];
        if (style && typeof style === "object" && style.fontSize !== undefined) {
            result[key] = { ...style, fontSize: Math.round(style.fontSize * scale) };
        } else {
            result[key] = style;
        }
    }
    return result;
};
