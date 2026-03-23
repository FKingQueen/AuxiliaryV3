import React, { useEffect, useRef } from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet,
    Linking,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Ionicons } from "@expo/vector-icons";
import { subscribeToOrder } from "@/services/paymentService";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface QRPaymentModalProps {
    visible: boolean;
    qrData?: {
        orderId: string;
        checkoutUrl: string;
        totalPrice: number;
        expiresAt: string;
    };
    onClose: () => void;
    onPaymentConfirmed: (order?: any) => void;
}

export default function QRPaymentModal({
    visible,
    qrData,
    onClose,
    onPaymentConfirmed,
}: QRPaymentModalProps) {
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? "light"];
    const listenerRef = useRef<(() => void) | null>(null);

    const onPaymentConfirmedRef = useRef(onPaymentConfirmed);
    onPaymentConfirmedRef.current = onPaymentConfirmed;

    useEffect(() => {
        if (visible && qrData?.orderId) {
            // Subscribe to order updates for payment confirmation
            const unsubscribe = subscribeToOrder(qrData.orderId, (order: any) => {
                if (order.paymentStatus === "Paid") {
                    console.log("✅ Payment confirmed for order:", qrData.orderId);
                    if (listenerRef.current) {
                        listenerRef.current();
                        listenerRef.current = null;
                    }
                    onPaymentConfirmedRef.current?.(order);
                }
            });
            listenerRef.current = unsubscribe;
        }

        return () => {
            if (listenerRef.current) {
                listenerRef.current();
                listenerRef.current = null;
            }
        };
    }, [visible, qrData?.orderId]);

    const handleClose = () => {
        if (listenerRef.current) {
            listenerRef.current();
            listenerRef.current = null;
        }
        onClose?.();
    };

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={handleClose}
        >
            <View style={styles.overlay}>
                <View style={[styles.content, { backgroundColor: colors.backgroundSecondary }]}>
                    <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
                        <Ionicons name="close" size={28} color={colors.text} />
                    </TouchableOpacity>

                    <Text style={[styles.title, { color: colors.text }]}>Scan to Pay</Text>

                    {qrData?.checkoutUrl ? (
                        <>
                            <View style={styles.qrContainer}>
                                <QRCode
                                    value={qrData.checkoutUrl}
                                    size={200}
                                    backgroundColor="white"
                                    color="black"
                                />
                            </View>

                            <Text style={[styles.amountText, { color: colors.text }]}>
                                ₱{qrData.totalPrice?.toFixed(2)}
                            </Text>

                            <View style={styles.instructions}>
                                <Text style={[styles.instructionText, { color: colors.textSecondary }]}>
                                    Scan the QR code with another device, or:
                                </Text>
                            </View>

                            <TouchableOpacity
                                style={[styles.openLinkButton, { backgroundColor: colors.accentGreen }]}
                                onPress={() => Linking.openURL(qrData.checkoutUrl)}
                            >
                                <Text style={styles.openLinkText}>Open Payment Link</Text>
                            </TouchableOpacity>

                            <Text style={[styles.statusText, { color: colors.accentGreen, marginTop: 16 }]}>
                                Waiting for payment...
                            </Text>
                            <ActivityIndicator size="small" color={colors.accentGreen} style={{ marginTop: 8 }} />
                        </>
                    ) : (
                        <ActivityIndicator size="large" color={colors.accentGreen} />
                    )}
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        justifyContent: "center",
        alignItems: "center",
    },
    content: {
        width: "90%",
        maxWidth: 400,
        borderRadius: 15,
        padding: 20,
        alignItems: "center",
    },
    closeButton: {
        position: "absolute",
        top: 10,
        right: 10,
        padding: 10,
        zIndex: 1,
    },
    closeButtonText: {
        fontSize: 24,
        fontWeight: "bold",
    },
    title: {
        fontSize: 20,
        fontWeight: "bold",
        marginTop: 10,
        marginBottom: 20,
        textAlign: "center",
    },
    qrContainer: {
        width: 230,
        height: 230,
        backgroundColor: "#fff",
        borderRadius: 10,
        padding: 15,
        marginBottom: 16,
        justifyContent: "center",
        alignItems: "center",
    },
    amountText: {
        fontSize: 24,
        fontWeight: "bold",
        marginBottom: 12,
        textAlign: "center",
    },
    instructions: {
        width: "100%",
        marginBottom: 12,
    },
    instructionText: {
        fontSize: 14,
        marginBottom: 8,
        textAlign: "center",
    },
    openLinkButton: {
        paddingVertical: 12,
        paddingHorizontal: 28,
        borderRadius: 8,
    },
    openLinkText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "bold",
        textAlign: "center",
    },
    statusText: {
        fontSize: 16,
        fontWeight: "600",
        textAlign: "center",
    },
});
