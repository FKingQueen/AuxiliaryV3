import React, { useEffect, useState, useRef } from "react";
import {
    Animated,
    View,
    Text,
    StyleSheet,
    Platform,
    StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/constants/theme";

interface ToastProps {
    visible: boolean;
    message: string;
    type?: "success" | "error" | "info" | "warning";
    onDismiss?: () => void;
    duration?: number;
    colors: typeof Colors.light;
}

export default function Toast({
    visible,
    message,
    type = "info",
    onDismiss,
    duration = 3000,
    colors,
}: ToastProps) {
    const slideAnim = useRef(new Animated.Value(-100)).current;
    const [isVisible, setIsVisible] = useState(visible);

    useEffect(() => {
        if (visible) {
            setIsVisible(true);
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 400,
                useNativeDriver: true,
            }).start();

            const timer = setTimeout(() => {
                Animated.timing(slideAnim, {
                    toValue: -100,
                    duration: 400,
                    useNativeDriver: true,
                }).start(() => {
                    setIsVisible(false);
                    onDismiss?.();
                });
            }, duration);

            return () => clearTimeout(timer);
        }
    }, [visible]);

    if (!isVisible) return null;

    const getIconName = (): keyof typeof Ionicons.glyphMap => {
        switch (type) {
            case "success":
                return "checkmark-circle-outline";
            case "error":
                return "close-circle-outline";
            case "warning":
                return "warning-outline";
            default:
                return "information-circle-outline";
        }
    };

    const getIconColor = () => {
        switch (type) {
            case "success":
                return colors.accentGreen;
            case "error":
                return "#ef4444";
            case "warning":
                return "#f59e0b";
            default:
                return colors.text;
        }
    };

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    transform: [{ translateY: slideAnim }],
                    backgroundColor: colors.softHighlight,
                },
            ]}
            pointerEvents="box-none"
        >
            <View style={styles.content}>
                <Ionicons name={getIconName()} size={20} color={getIconColor()} style={styles.icon} />
                <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        paddingTop: 14,
        paddingBottom: 14,
        paddingHorizontal: 16,
        borderRadius: 0,
        zIndex: 9999,
        elevation: 8,
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
    icon: {
        marginRight: 10,
    },
    message: {
        fontSize: 14,
        fontWeight: "600",
        flex: 1,
        textAlign: "left",
    },
});
