import React from "react";
import {
    Modal,
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/constants/theme";

interface AlertModalProps {
    visible: boolean;
    title: string;
    message: string;
    type?: "success" | "error" | "info" | "warning";
    onDismiss: () => void;
    buttonText?: string;
    colors: typeof Colors.light;
}

export default function AlertModal({
    visible,
    title,
    message,
    type = "info",
    onDismiss,
    buttonText = "OK",
    colors,
}: AlertModalProps) {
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
                return colors.buttonPrimary;
        }
    };

    const getButtonColor = () => {
        switch (type) {
            case "success":
                return colors.accentGreen;
            case "error":
                return "#ef4444";
            case "warning":
                return "#f59e0b";
            default:
                return colors.buttonPrimary;
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onDismiss}
            presentationStyle="overFullScreen"
        >
            <TouchableOpacity
                style={styles.overlay}
                activeOpacity={1}
            >
                <View style={[styles.container, { backgroundColor: colors.backgroundSecondary }]}>
                    <Ionicons name={getIconName()} size={40} color={getIconColor()} style={styles.icon} />

                    <Text style={[styles.title, { color: colors.text }]}>
                        {title}
                    </Text>

                    <Text style={[styles.message, { color: colors.textSecondary }]}>
                        {message}
                    </Text>

                    <TouchableOpacity
                        style={[styles.button, { backgroundColor: getButtonColor() }]}
                        onPress={onDismiss}
                    >
                        <Text style={[styles.buttonText, { color: colors.buttonText }]}>
                            {buttonText}
                        </Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        justifyContent: "center",
        alignItems: "center",
    },
    container: {
        width: "80%",
        borderRadius: 16,
        padding: 24,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
    },
    icon: {
        marginBottom: 12,
    },
    title: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 8,
        textAlign: "center",
    },
    message: {
        fontSize: 14,
        textAlign: "center",
        marginBottom: 20,
        lineHeight: 20,
    },
    button: {
        width: "100%",
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: "center",
    },
    buttonText: {
        fontWeight: "bold",
        fontSize: 14,
    },
});
