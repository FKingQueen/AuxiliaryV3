import React, { useRef, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Modal,
    ScrollView,
    Image,
    ActivityIndicator,
    Platform,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";
import { Ionicons } from "@expo/vector-icons";

const ACCENT_GREEN = "#1F8A24";
const LIGHT_GREEN = "#E8F5E9";
const BORDER_DASH = "#CCCCCC";

/**
 * DigitalReceiptModal
 * Props:
 *   visible       – boolean
 *   onClose       – () => void
 *   order         – the purchase/order object
 */
export default function DigitalReceiptModal({ visible, onClose, order }) {
    const receiptRef = useRef(null);
    const [saving, setSaving] = useState(false);
    const [actionLabel, setActionLabel] = useState("");

    if (!order) return null;

    // ─── Derived values ─────────────────────────────────────────────────────────
    const dateObj = new Date(order.purchasedAt || order.createdAt);
    const dateStr = dateObj.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
    const timeStr = dateObj.toLocaleTimeString("en-PH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });

    const items =
        order.items && Array.isArray(order.items) && order.items.length > 0
            ? order.items
            : [
                {
                    name: order.snackName || "Item",
                    quantity: order.quantity || 1,
                    price: order.price || 0,
                },
            ];

    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const total = order.totalPrice || subtotal;

    const paymentLabel =
        order.paymentMethod === "cashier" ? "Pay at Cashier" : "E-Money";

    const shortId = order.id
        ? order.id.slice(-8).toUpperCase()
        : "--------";

    // ─── Capture & Save ──────────────────────────────────────────────────────────
    const handleDownload = async () => {
        try {
            setSaving(true);
            setActionLabel("Saving…");

            // Request media library permission (writeOnly=true avoids READ_MEDIA_AUDIO on Android 13+)
            const { status } = await MediaLibrary.requestPermissionsAsync(true);
            if (status !== "granted") {
                setActionLabel("Permission denied");
                setTimeout(() => setActionLabel(""), 2000);
                setSaving(false);
                return;
            }

            // Capture the receipt view as PNG
            const uri = await captureRef(receiptRef, {
                format: "png",
                quality: 1,
                result: "tmpfile",
            });

            // Save to camera roll
            await MediaLibrary.saveToLibraryAsync(uri);

            setActionLabel("✔ Saved to Gallery!");
            setTimeout(() => setActionLabel(""), 2500);
        } catch (err) {
            console.error("Receipt capture error:", err);
            setActionLabel("Error saving");
            setTimeout(() => setActionLabel(""), 2500);
        } finally {
            setSaving(false);
        }
    };

    const handleShare = async () => {
        try {
            setSaving(true);
            setActionLabel("Preparing…");

            const uri = await captureRef(receiptRef, {
                format: "png",
                quality: 1,
                result: "tmpfile",
            });

            const available = await Sharing.isAvailableAsync();
            if (available) {
                await Sharing.shareAsync(uri, {
                    mimeType: "image/png",
                    dialogTitle: "Share Receipt",
                });
            }
            setActionLabel("");
        } catch (err) {
            console.error("Share error:", err);
            setActionLabel("Error sharing");
            setTimeout(() => setActionLabel(""), 2500);
        } finally {
            setSaving(false);
        }
    };

    // ─── Render ──────────────────────────────────────────────────────────────────
    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                {/* Backdrop tap to close */}
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={onClose}
                />

                <View style={styles.sheet}>
                    {/* ── Sheet header ── */}
                    <View style={styles.sheetHeader}>
                        <Text style={styles.sheetTitle}>Digital Receipt</Text>
                        <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="close" size={24} color="#555" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* ══════════════════════════════════════════════════════════════
                The ref'd receipt — this gets captured as the image
              ══════════════════════════════════════════════════════════════ */}
                        <View ref={receiptRef} style={styles.receipt} collapsable={false}>
                            {/* ── Receipt top branding ── */}
                            <View style={styles.brandRow}>
                                <Image
                                    source={require("@/assets/images/mmsu-logo.png")}
                                    style={styles.logo}
                                    resizeMode="contain"
                                />
                                <View style={styles.brandText}>
                                    <Text style={styles.brandTitle}>MMSU Auxiliary</Text>
                                </View>
                            </View>

                            {/* ── Dashed divider ── */}
                            <DashedLine />

                            {/* ── RECEIPT label ── */}
                            <Text style={styles.receiptLabel}>OFFICIAL RECEIPT</Text>

                            {/* ── Order ID badge ── */}
                            <View style={styles.orderIdBadge}>
                                <Text style={styles.orderIdBadgeLabel}>Order ID</Text>
                                <Text style={styles.orderIdBadgeValue}>#{shortId}</Text>
                            </View>

                            <DashedLine />

                            {/* ── Date / Time / Payment ── */}
                            <InfoRow label="Date" value={dateStr} />
                            <InfoRow label="Time" value={timeStr} />
                            <InfoRow label="Payment" value={paymentLabel} />

                            <DashedLine />

                            {/* ── Items ── */}
                            <Text style={styles.itemsHeader}>Items Ordered</Text>
                            <View style={styles.itemsTableHeader}>
                                <Text style={[styles.itemColItem, styles.colHeaderText]}>Item</Text>
                                <Text style={[styles.itemColQty, styles.colHeaderText]}>Qty</Text>
                                <Text style={[styles.itemColPrice, styles.colHeaderText]}>Price</Text>
                                <Text style={[styles.itemColTotal, styles.colHeaderText]}>Total</Text>
                            </View>
                            {items.map((item, idx) => (
                                <View
                                    key={idx}
                                    style={[
                                        styles.itemRow,
                                        { backgroundColor: idx % 2 === 0 ? "#F9FFF9" : "#FFFFFF" },
                                    ]}
                                >
                                    <Text style={[styles.itemColItem, styles.itemText]} numberOfLines={2}>
                                        {item.name}
                                    </Text>
                                    <Text style={[styles.itemColQty, styles.itemText]}>{item.quantity}</Text>
                                    <Text style={[styles.itemColPrice, styles.itemText]}>
                                        ₱{item.price.toFixed(2)}
                                    </Text>
                                    <Text style={[styles.itemColTotal, styles.itemPriceText]}>
                                        ₱{(item.price * item.quantity).toFixed(2)}
                                    </Text>
                                </View>
                            ))}

                            <DashedLine style={{ marginTop: 6 }} />

                            {/* ── Subtotal / Total ── */}
                            {subtotal !== total && (
                                <View style={styles.priceRow}>
                                    <Text style={styles.priceLabel}>Subtotal</Text>
                                    <Text style={styles.priceValue}>₱{subtotal.toFixed(2)}</Text>
                                </View>
                            )}
                            <View style={[styles.priceRow, styles.totalRow]}>
                                <Text style={styles.totalLabel}>TOTAL</Text>
                                <Text style={styles.totalValue}>₱{total.toFixed(2)}</Text>
                            </View>

                            <DashedLine style={{ marginTop: 8 }} />

                            {/* ── Footer ── */}
                            <Text style={styles.footerThank}>Thank you for your order!</Text>
                            <Text style={styles.footerSub}>Mariano Marcos State University</Text>
                            <Text style={styles.footerGenerated}>
                                Generated: {new Date().toLocaleString("en-PH")}
                            </Text>
                        </View>

                        {/* ── Action feedback ── */}
                        {actionLabel ? (
                            <Text style={styles.feedbackText}>{actionLabel}</Text>
                        ) : null}

                        {/* ── Action buttons ── */}
                        <View style={styles.actionRow}>
                            <TouchableOpacity
                                style={[styles.actionBtn, styles.downloadBtn]}
                                onPress={handleDownload}
                                disabled={saving}
                            >
                                {saving ? (
                                    <ActivityIndicator color="#fff" size="small" />
                                ) : (
                                    <Ionicons name="download-outline" size={18} color="#fff" />
                                )}
                                <Text style={styles.actionBtnText}>
                                    {saving ? "Please wait" : "Save to Gallery"}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.actionBtn, styles.shareBtn]}
                                onPress={handleShare}
                                disabled={saving}
                            >
                                <Ionicons name="share-outline" size={18} color={ACCENT_GREEN} />
                                <Text style={[styles.actionBtnText, { color: ACCENT_GREEN }]}>
                                    Share
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

const DashedLine = ({ style }) => (
    <View style={[dashedStyles.container, style]}>
        {Array.from({ length: 35 }).map((_, i) => (
            <View key={i} style={dashedStyles.dash} />
        ))}
    </View>
);

const InfoRow = ({ label, value, valueStyle }) => (
    <View style={infoRowStyles.row}>
        <Text style={infoRowStyles.label}>{label}</Text>
        <Text style={[infoRowStyles.value, valueStyle]} numberOfLines={1} adjustsFontSizeToFit>
            {value}
        </Text>
    </View>
);

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.55)",
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: "#F2F2F2",
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: "92%",
        paddingBottom: 30,
    },
    sheetHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#E0E0E0",
    },
    sheetTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1A1A1A",
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 8,
        alignItems: "center",
    },

    // ── Receipt card ──
    receipt: {
        backgroundColor: "#FFFFFF",
        width: "100%",
        borderRadius: 12,
        paddingHorizontal: 20,
        paddingVertical: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
    },

    // ── Branding ──
    brandRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 14,
    },
    logo: {
        width: 52,
        height: 52,
        marginRight: 12,
    },
    brandText: {
        flex: 1,
    },
    brandTitle: {
        fontSize: 17,
        fontWeight: "800",
        color: ACCENT_GREEN,
        letterSpacing: 0.3,
    },
    brandSub: {
        fontSize: 11,
        color: "#666",
        marginTop: 1,
    },

    // ── RECEIPT label ──
    receiptLabel: {
        textAlign: "center",
        fontSize: 13,
        letterSpacing: 3,
        fontWeight: "700",
        color: "#444",
        marginVertical: 10,
    },

    // ── Order ID badge ──
    orderIdBadge: {
        backgroundColor: LIGHT_GREEN,
        borderRadius: 8,
        paddingVertical: 10,
        paddingHorizontal: 16,
        alignItems: "center",
        marginVertical: 8,
    },
    orderIdBadgeLabel: {
        fontSize: 10,
        color: "#555",
        letterSpacing: 1.5,
        textTransform: "uppercase",
        marginBottom: 2,
    },
    orderIdBadgeValue: {
        fontSize: 20,
        fontWeight: "800",
        color: ACCENT_GREEN,
        letterSpacing: 2,
        fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    },

    // ── Items table ──
    itemsHeader: {
        fontSize: 11,
        fontWeight: "700",
        color: "#444",
        letterSpacing: 1.5,
        textTransform: "uppercase",
        marginBottom: 8,
        marginTop: 4,
    },
    itemsTableHeader: {
        flexDirection: "row",
        borderBottomWidth: 1,
        borderBottomColor: "#E0E0E0",
        paddingBottom: 6,
        marginBottom: 2,
    },
    colHeaderText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#888",
        textTransform: "uppercase",
    },
    itemRow: {
        flexDirection: "row",
        paddingVertical: 6,
        paddingHorizontal: 4,
        borderRadius: 4,
    },
    itemColItem: { flex: 2.5 },
    itemColQty: { flex: 0.7, textAlign: "center" },
    itemColPrice: { flex: 1.3, textAlign: "right" },
    itemColTotal: { flex: 1.3, textAlign: "right" },
    itemText: { fontSize: 12, color: "#333" },
    itemPriceText: { fontSize: 12, color: ACCENT_GREEN, fontWeight: "600" },

    // ── Price rows ──
    priceRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 3,
        paddingHorizontal: 4,
    },
    priceLabel: { fontSize: 13, color: "#666" },
    priceValue: { fontSize: 13, color: "#333" },
    totalRow: {
        marginTop: 6,
        paddingTop: 8,
        borderTopWidth: 1.5,
        borderTopColor: ACCENT_GREEN,
    },
    totalLabel: {
        fontSize: 15,
        fontWeight: "800",
        color: "#1A1A1A",
        letterSpacing: 1,
    },
    totalValue: {
        fontSize: 17,
        fontWeight: "800",
        color: ACCENT_GREEN,
    },

    // ── Footer ──
    footerThank: {
        textAlign: "center",
        fontSize: 13,
        fontWeight: "700",
        color: ACCENT_GREEN,
        marginTop: 12,
        letterSpacing: 0.3,
    },
    footerSub: {
        textAlign: "center",
        fontSize: 10,
        color: "#888",
        marginTop: 3,
    },
    footerGenerated: {
        textAlign: "center",
        fontSize: 9,
        color: "#BBBBBB",
        marginTop: 8,
    },

    // ── Action area ──
    feedbackText: {
        marginTop: 10,
        fontSize: 13,
        fontWeight: "600",
        color: ACCENT_GREEN,
        textAlign: "center",
    },
    actionRow: {
        flexDirection: "row",
        gap: 12,
        marginTop: 16,
        width: "100%",
        paddingHorizontal: 4,
    },
    actionBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 13,
        borderRadius: 10,
        gap: 7,
    },
    downloadBtn: {
        backgroundColor: ACCENT_GREEN,
    },
    shareBtn: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1.5,
        borderColor: ACCENT_GREEN,
    },
    actionBtnText: {
        fontSize: 14,
        fontWeight: "700",
        color: "#FFFFFF",
    },
});

const dashedStyles = StyleSheet.create({
    container: {
        flexDirection: "row",
        overflow: "hidden",
        marginVertical: 8,
        gap: 3,
    },
    dash: {
        width: 5,
        height: 1,
        backgroundColor: BORDER_DASH,
    },
});

const infoRowStyles = StyleSheet.create({
    row: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 4,
        paddingHorizontal: 2,
    },
    label: {
        fontSize: 12,
        color: "#888",
        flex: 1,
    },
    value: {
        fontSize: 12,
        fontWeight: "600",
        color: "#1A1A1A",
        flex: 2,
        textAlign: "right",
    },
});
