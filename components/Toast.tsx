import React, { useEffect, useState, useRef } from "react";
import {
    Animated,
    View,
    Text,
    StyleSheet,
} from "react-native";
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

    const getIcon = () => {
        switch (type) {
            case "success":
                return "✅";
            case "error":
                return "❌";
            case "warning":
                return "⚠️";
            default:
                return "ℹ️";
        }
    };

    const getIconColor = () => {
        return colors.accentGreen;
    };

    const getMessageTextColor = () => {
        return colors.text;
    };

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    transform: [{ translateY: slideAnim }],
                    backgroundColor: "#FFFFFF",
                    borderLeftWidth: 4,
                    borderLeftColor: getIconColor(),
                },
            ]}
            pointerEvents="box-none"
        >
            <View style={styles.content}>
                <Text style={[styles.icon, { color: getIconColor() }]}>{getIcon()}</Text>
                <Text style={[styles.message, { color: getMessageTextColor() }]}>{message}</Text>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        top: 30,
        left: "10%",
        right: "10%",
        paddingTop: 8,
        paddingBottom: 16,
        paddingHorizontal: 16,
        borderRadius: 12,
        zIndex: 9999,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 8,
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
    icon: {
        fontSize: 20,
        marginRight: 12,
    },
    message: {
        fontSize: 14,
        fontWeight: "500",
        flex: 1,
        textAlign: "left",
    },
});
