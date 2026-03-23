import React from "react";
import {
    Modal,
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from "react-native";
import { Colors } from "@/constants/theme";

export interface ConfirmationOption {
    text: string;
    onPress: () => void;
    style?: "primary" | "secondary" | "destructive" | "muted";
}

interface ConfirmationModalProps {
    visible: boolean;
    title: string;
    message: string;
    options: ConfirmationOption[];
    colors: typeof Colors.light;
}

export default function ConfirmationModal({
    visible,
    title,
    message,
    options,
    colors,
}: ConfirmationModalProps) {
    const getButtonColor = (style?: string) => {
        switch (style) {
            case "destructive":
                return "#ef4444";
            case "secondary":
                return colors.borderAccent;
            case "muted":
                return colors.textSecondary;
            default:
                return colors.buttonPrimary;
        }
    };

    const getButtonTextColor = (style?: string) => {
        switch (style) {
            case "secondary":
                return colors.text;
            default:
                return colors.buttonText;
        }
    };

    const handleOverlayPress = () => {
        // Allow dismissing by tapping outside (optional)
        // Uncomment if you want overlay tap to close
        // const cancelOption = options.find(opt => opt.style === "secondary");
        // if (cancelOption) cancelOption.onPress();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={() => {
                // On Android, back button press - optional close logic
            }}
            presentationStyle="overFullScreen"
        >
            <TouchableOpacity
                style={styles.overlay}
                onPress={handleOverlayPress}
                activeOpacity={1}
            >
                <View style={[styles.container, { backgroundColor: colors.backgroundSecondary }]}>
                    <Text style={[styles.title, { color: colors.text }]}>
                        {title}
                    </Text>

                    <Text style={[styles.message, { color: colors.textSecondary }]}>
                        {message}
                    </Text>

                    <View style={styles.buttonContainer}>
                        <View style={styles.actionButtonsContainer}>
                            {options.slice(0, -1).map((option, index) => (
                                <TouchableOpacity
                                    key={index}
                                    style={[
                                        styles.button,
                                        { backgroundColor: getButtonColor(option.style) },
                                    ]}
                                    onPress={option.onPress}
                                >
                                    <Text
                                        style={[
                                            styles.buttonText,
                                            { color: getButtonTextColor(option.style) },
                                        ]}
                                    >
                                        {option.text}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        {options.length > 0 && (
                            <>
                                <View style={[styles.separator, { backgroundColor: colors.borderAccent }]} />
                                <TouchableOpacity
                                    style={[
                                        styles.button,
                                        styles.cancelButton,
                                        { backgroundColor: getButtonColor(options[options.length - 1].style) },
                                    ]}
                                    onPress={options[options.length - 1].onPress}
                                >
                                    <Text
                                        style={[
                                            styles.buttonText,
                                            { color: getButtonTextColor(options[options.length - 1].style) },
                                        ]}
                                    >
                                        {options[options.length - 1].text}
                                    </Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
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
        width: "85%",
        borderRadius: 16,
        padding: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
    },
    title: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 12,
        textAlign: "center",
    },
    message: {
        fontSize: 14,
        textAlign: "center",
        marginBottom: 24,
        lineHeight: 20,
    },
    buttonContainer: {
        gap: 0,
    },
    actionButtonsContainer: {
        gap: 10,
    },
    separator: {
        height: 1,
        marginVertical: 12,
    },
    button: {
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: "center",
    },
    cancelButton: {
        marginTop: 0,
    },
    buttonText: {
        fontWeight: "bold",
        fontSize: 14,
    },
});
