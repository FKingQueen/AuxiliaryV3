import React, { useState, useRef, useMemo } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Modal,
    FlatList,
    Alert,
    Image,
    ActivityIndicator,
    Dimensions,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { updateUserProfile, getSnackByBarcode, createPreOrder } from "@/services/firestoreService";
import AlertModal from "@/components/AlertModal";
import Toast from "@/components/Toast";
import { CartContext } from "@/context/CartContext";
import { AuthContext } from "@/context/AuthContext";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFontSize } from "@/context/FontSizeContext";
import { scaleStyles } from "@/utils/fontScale";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function Header() {
    const [modalVisible, setModalVisible] = useState(false);
    const [scannerVisible, setScannerVisible] = useState(false);
    const [scannedSnack, setScannedSnack] = useState(null);
    const [snackModalVisible, setSnackModalVisible] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedQuantity, setSelectedQuantity] = useState(1);
    const [alertModal, setAlertModal] = useState({ visible: false, title: "", message: "", type: "info" });
    const [toast, setToast] = useState({ visible: false, message: "", type: "success" });
    const scanLockRef = useRef(false);

    const { selectedCanteen, setSelectedCanteen, addToCart } = React.useContext(CartContext);
    const { user, updateUser } = React.useContext(AuthContext);
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const { fontScale } = useFontSize();
    const styles = useMemo(() => scaleStyles(baseStyles, fontScale), [fontScale]);
    const [permission, requestPermission] = useCameraPermissions();

    // Static canteen data
    const canteens = [
        { id: "ADMIN", name: "ADMIN" },
        { id: "CAFSD", name: "CAFSD" },
        { id: "CCIS", name: "CCIS" },
        { id: "CHS", name: "CHS" },
        { id: "COE", name: "COE" },
    ];

    const handleCanteenSelect = async (canteenId) => {
        console.log("🔘 Canteen selected:", canteenId);
        setModalVisible(false);
        if (canteenId === selectedCanteen) return;

        setSelectedCanteen(canteenId);
        console.log("🔘 setSelectedCanteen called with:", canteenId);

        if (user) {
            try {
                await updateUserProfile(user.uid, {
                    defaultCanteen: canteenId,
                });
                console.log("📄 Firestore defaultCanteen updated to:", canteenId);
                updateUser({ defaultCanteen: canteenId });
                console.log("🔄 AuthContext user object updated with new defaultCanteen:", canteenId);
            } catch (error) {
                console.error("❌ Error updating canteen:", error);
                Alert.alert("Error", "Failed to update canteen preference");
            }
        }
    };

    const handleBarcodeScan = async () => {
        if (!selectedCanteen) {
            Alert.alert("Select a Canteen", "Please select a canteen first before scanning.");
            return;
        }

        if (!permission?.granted) {
            const { granted } = await requestPermission();
            if (!granted) {
                Alert.alert("Camera Permission", "Camera access is needed to scan barcodes.");
                return;
            }
        }

        scanLockRef.current = false;
        setScannerVisible(true);
    };

    const handleBarcodeScanned = async ({ data }) => {
        if (scanLockRef.current) return;
        scanLockRef.current = true;

        console.log("📷 Barcode scanned:", data);
        setIsSearching(true);

        try {
            const snack = await getSnackByBarcode(data, selectedCanteen);
            if (snack) {
                console.log("✅ Snack found:", snack.name);
                setScannedSnack(snack);
                setSelectedQuantity(1);
                setScannerVisible(false);
                setSnackModalVisible(true);
            } else {
                Alert.alert(
                    "Snack Not Found",
                    `No snack with barcode "${data}" was found in ${selectedCanteen}.`,
                    [
                        { text: "Scan Again", onPress: () => { scanLockRef.current = false; } },
                        { text: "Close", onPress: () => setScannerVisible(false) },
                    ]
                );
            }
        } catch (error) {
            console.error("❌ Barcode lookup error:", error);
            Alert.alert("Error", "Failed to look up barcode. Please try again.");
            scanLockRef.current = false;
        } finally {
            setIsSearching(false);
        }
    };

    const handleAddToCart = () => {
        if (!scannedSnack) return;
        for (let i = 0; i < selectedQuantity; i++) {
            addToCart(scannedSnack);
        }
        setToast({
            visible: true,
            message: `${scannedSnack.name} x${selectedQuantity} added to cart`,
            type: "success",
        });
        setSnackModalVisible(false);
        setScannedSnack(null);
    };

    const handleOrderNow = () => {
        if (!scannedSnack) return;
        Alert.alert(
            "Payment Method",
            "How would you like to pay for your order?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Pay at Cashier", onPress: () => proceedWithOrder("cashier") },
                { text: "GCash", onPress: () => proceedWithOrder("gcash") },
            ]
        );
    };

    const proceedWithOrder = async (paymentMethod) => {
        try {
            if (!user || !user.uid) {
                Alert.alert("Error", "User not authenticated");
                return;
            }
            const totalPrice = scannedSnack.price * selectedQuantity;
            const order = await createPreOrder(
                user.uid,
                [{ ...scannedSnack, quantity: selectedQuantity }],
                totalPrice,
                paymentMethod
            );
            Alert.alert(
                "Order Confirmed",
                `Order for ${scannedSnack.name} x${selectedQuantity} (₱${totalPrice.toFixed(2)}) has been placed!\n\nPayment: ${paymentMethod === "cashier" ? "Pay at Cashier" : "GCash"}\nOrder ID: ${order.id.slice(0, 8)}`,
                [{ text: "OK", onPress: () => { setSnackModalVisible(false); setScannedSnack(null); } }]
            );
        } catch (error) {
            console.error("❌ Error creating order:", error);
            Alert.alert("Error", "Failed to place order");
        }
    };

    const renderCanteenItem = ({ item }) => (
        <TouchableOpacity
            style={[
                styles.canteenCard,
                selectedCanteen === item.id && styles.canteenCardSelected,
                {
                    backgroundColor: selectedCanteen === item.id ? colors.buttonPrimary : colors.backgroundSecondary,
                }
            ]}
            onPress={() => handleCanteenSelect(item.id)}
        >
            <View style={styles.canteenCardContent}>
                <Text style={[
                    styles.canteenCardNameText,
                    {
                        color: selectedCanteen === item.id ? colors.buttonText : colors.text
                    }
                ]}>
                    {item.name}
                </Text>
                {selectedCanteen === item.id && (
                    <Text style={[styles.checkmark, { color: colors.buttonText }]}>
                        <Ionicons name="checkmark" size={16} color={colors.buttonText} />
                    </Text>
                )}
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.headerContainer, { backgroundColor: colors.background, borderBottomColor: colors.divider }]}>
            <TouchableOpacity
                style={[styles.headerButton, { backgroundColor: colors.buttonPrimaryPressed }]}
                onPress={handleBarcodeScan}
            >
                <Text style={[styles.buttonText, { color: colors.buttonText }]}>
                    <Ionicons name="barcode-outline" size={14} color={colors.buttonText} /> Scan
                </Text>
            </TouchableOpacity>

            <View style={styles.mmsuContainer}>
                <Text style={[styles.mmsuTitleText, { color: colors.text }]}>MMSU</Text>
                <Text style={[styles.canteenSubtitleText, { color: colors.textSecondary }]}>
                    {selectedCanteen ? canteens.find(c => c.id === selectedCanteen)?.name : "Select Canteen"}
                </Text>
            </View>

            <TouchableOpacity
                style={[styles.headerButton, { backgroundColor: colors.buttonPrimaryPressed }]}
                onPress={() => setModalVisible(true)}
            >
                <Text style={[styles.buttonText, { color: colors.buttonText }]}>
                    <Ionicons name="storefront-outline" size={14} color={colors.buttonText} /> {selectedCanteen ? "Change" : "Select"}
                </Text>
            </TouchableOpacity>

            {/* Canteen Selection Modal */}
            <Modal visible={modalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.floatingModal, { backgroundColor: colors.background }]}>
                        <View style={styles.modalHeaderContent}>
                            <Text style={[styles.modalTitleText, { color: colors.text }]}>Select Auxiliary</Text>
                            <TouchableOpacity
                                style={styles.closeButtonContainer}
                                onPress={() => setModalVisible(false)}
                            >
                                <Ionicons name="close" size={22} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.divider }]} />

                        <FlatList
                            data={canteens}
                            renderItem={renderCanteenItem}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={styles.canteensListContainer}
                            scrollEnabled={true}
                            nestedScrollEnabled={true}
                        />
                    </View>
                </View>
            </Modal>

            {/* Barcode Scanner Modal */}
            <Modal visible={scannerVisible} animationType="slide" onRequestClose={() => setScannerVisible(false)}>
                <View style={styles.scannerContainer}>
                    <CameraView
                        style={StyleSheet.absoluteFillObject}
                        barcodeScannerSettings={{
                            barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "qr"],
                        }}
                        onBarcodeScanned={handleBarcodeScanned}
                    />

                    {/* Scanner overlay */}
                    <View style={styles.scannerOverlay}>
                        <View style={styles.scannerTopBar}>
                            <TouchableOpacity
                                style={styles.scannerCloseBtn}
                                onPress={() => setScannerVisible(false)}
                            >
                                <Text style={styles.scannerCloseBtnText}>
                                    <Ionicons name="close" size={24} color="#fff" />
                                </Text>
                            </TouchableOpacity>
                            <Text style={styles.scannerTitle}>Scan Barcode</Text>
                            <View style={{ width: 40 }} />
                        </View>

                        <View style={styles.scannerFrameContainer}>
                            <View style={styles.scannerFrame}>
                                {/* Corner markers */}
                                <View style={[styles.corner, styles.cornerTL]} />
                                <View style={[styles.corner, styles.cornerTR]} />
                                <View style={[styles.corner, styles.cornerBL]} />
                                <View style={[styles.corner, styles.cornerBR]} />
                            </View>
                        </View>

                        <View style={styles.scannerBottomBar}>
                            {isSearching ? (
                                <View style={styles.searchingContainer}>
                                    <ActivityIndicator size="small" color="#fff" />
                                    <Text style={styles.scannerHintText}>Looking up snack...</Text>
                                </View>
                            ) : (
                                <Text style={styles.scannerHintText}>
                                    Point camera at a barcode on any snack package
                                </Text>
                            )}
                            <Text style={styles.scannerCanteenText}>
                                Canteen: {selectedCanteen}
                            </Text>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Scanned Snack Detail Modal */}
            <Modal
                visible={snackModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => { setSnackModalVisible(false); setScannedSnack(null); }}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.snackModalContent, { backgroundColor: colors.backgroundSecondary }]}>
                        {scannedSnack && (
                            <>
                                <TouchableOpacity
                                    style={styles.snackCloseButton}
                                    onPress={() => { setSnackModalVisible(false); setScannedSnack(null); }}
                                >
                                    <Ionicons name="close" size={28} color={colors.text} />
                                </TouchableOpacity>

                                <Image
                                    source={{ uri: scannedSnack.image }}
                                    style={styles.snackModalImage}
                                />

                                <Text style={[styles.snackModalName, { color: colors.text }]}>
                                    {scannedSnack.name}
                                </Text>

                                <Text style={[styles.snackModalPrice, { color: colors.accentGreen }]}>
                                    ₱{scannedSnack.price.toFixed(2)}
                                </Text>

                                <Text style={[styles.snackModalDescription, { color: colors.textSecondary }]}>
                                    {scannedSnack.description}
                                </Text>

                                <View style={[styles.snackInfoContainer, { borderColor: colors.divider }]}>
                                    <View style={styles.snackInfoRow}>
                                        <Text style={[styles.snackInfoLabel, { color: colors.text }]}>Category:</Text>
                                        <Text style={[styles.snackInfoValue, { color: colors.textSecondary }]}>
                                            {scannedSnack.category}
                                        </Text>
                                    </View>
                                    <View style={styles.snackInfoRow}>
                                        <Text style={[styles.snackInfoLabel, { color: colors.text }]}>Available:</Text>
                                        <Text style={[styles.snackInfoValue, { color: colors.textSecondary }]}>
                                            {scannedSnack.available ? "Yes" : "No"}
                                        </Text>
                                    </View>
                                    <View style={styles.snackInfoRow}>
                                        <Text style={[styles.snackInfoLabel, { color: colors.text }]}>Stock:</Text>
                                        <Text style={[styles.snackInfoValue, { color: colors.textSecondary }]}>
                                            {scannedSnack.quantity} left
                                        </Text>
                                    </View>
                                </View>

                                {/* Quantity selector */}
                                <View style={[styles.snackQuantityContainer, { borderColor: colors.divider }]}>
                                    <Text style={[styles.snackQuantityLabel, { color: colors.text }]}>Quantity:</Text>
                                    <View style={styles.snackQuantitySelector}>
                                        <TouchableOpacity
                                            style={[styles.snackQuantityBtn, { backgroundColor: colors.buttonSecondary }]}
                                            onPress={() => setSelectedQuantity(Math.max(1, selectedQuantity - 1))}
                                        >
                                            <Text style={[styles.snackQuantityBtnText, { color: colors.text }]}>−</Text>
                                        </TouchableOpacity>
                                        <Text style={[styles.snackQuantityValue, { color: colors.text }]}>{selectedQuantity}</Text>
                                        <TouchableOpacity
                                            style={[styles.snackQuantityBtn, { backgroundColor: colors.buttonSecondary }]}
                                            onPress={() => setSelectedQuantity(selectedQuantity + 1)}
                                        >
                                            <Text style={[styles.snackQuantityBtnText, { color: colors.text }]}>+</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <View style={[styles.snackTotalContainer, { borderColor: colors.divider }]}>
                                    <Text style={[styles.snackTotalLabel, { color: colors.textSecondary }]}>Total Price:</Text>
                                    <Text style={[styles.snackTotalValue, { color: colors.accentGreen }]}>
                                        ₱{(scannedSnack.price * selectedQuantity).toFixed(2)}
                                    </Text>
                                </View>

                                <View style={styles.snackButtonContainer}>
                                    <TouchableOpacity
                                        style={[styles.snackActionBtn, { backgroundColor: colors.buttonPrimary }]}
                                        onPress={handleAddToCart}
                                    >
                                        <Text style={[styles.snackActionBtnText, { color: colors.buttonText }]}>
                                            Add to Cart
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.snackActionBtn, { backgroundColor: colors.accentGreen }]}
                                        onPress={handleOrderNow}
                                    >
                                        <Text style={[styles.snackActionBtnText, { color: colors.buttonText }]}>
                                            Order Now
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </View>
                </View>
            </Modal>
            <AlertModal
                visible={alertModal.visible}
                title={alertModal.title}
                message={alertModal.message}
                type={alertModal.type}
                onDismiss={() => setAlertModal({ ...alertModal, visible: false })}
                colors={colors}
            />
            <Toast
                visible={toast.visible}
                message={toast.message}
                type={toast.type}
                onDismiss={() => setToast({ ...toast, visible: false })}
                colors={colors}
            />
        </View>
    );
}

const baseStyles = StyleSheet.create({
    headerContainer: {
        flexDirection: "row",
        paddingVertical: 12,
        paddingHorizontal: 10,
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        borderBottomWidth: 2,
        borderBottomColor: "transparent",
    },
    headerButton: {
        width: "25%",
        paddingVertical: 8,
        paddingHorizontal: 4,
        borderRadius: 5,
        alignItems: "center",
    },
    mmsuContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    mmsuTitleText: {
        fontSize: 20,
        fontWeight: "bold",
        textAlign: "center",
    },
    canteenSubtitleText: {
        fontSize: 11,
        fontWeight: "500",
        textAlign: "center",
        marginTop: 2,
    },
    buttonText: {
        fontWeight: "bold",
        fontSize: 12,
    },
    // Canteen modal styles
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "center",
        alignItems: "center",
    },
    floatingModal: {
        borderRadius: 24,
        paddingTop: 24,
        paddingBottom: 24,
        paddingHorizontal: 24,
        width: "88%",
        maxHeight: "75%",
        elevation: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    modalHeaderContent: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
    },
    modalTitleText: {
        fontSize: 22,
        fontWeight: "700",
        letterSpacing: 0.5,
    },
    closeButtonContainer: {
        padding: 8,
        borderRadius: 50,
    },
    closeButtonIcon: {
        fontSize: 28,
        fontWeight: "300",
    },
    divider: {
        height: 1,
        marginBottom: 16,
    },
    canteensListContainer: {
        paddingBottom: 8,
    },
    canteenCard: {
        paddingVertical: 16,
        paddingHorizontal: 16,
        marginVertical: 8,
        borderRadius: 14,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
    },
    canteenCardSelected: {
        elevation: 4,
        shadowOpacity: 0.15,
    },
    canteenCardContent: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    canteenCardNameText: {
        fontSize: 16,
        fontWeight: "600",
        letterSpacing: 0.3,
    },
    checkmark: {
        fontSize: 20,
        fontWeight: "700",
        marginLeft: 12,
    },
    // Scanner styles
    scannerContainer: {
        flex: 1,
        backgroundColor: "#000",
    },
    scannerOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: "space-between",
    },
    scannerTopBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 60,
        paddingHorizontal: 20,
        paddingBottom: 16,
        backgroundColor: "rgba(0,0,0,0.5)",
    },
    scannerCloseBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.2)",
        justifyContent: "center",
        alignItems: "center",
    },
    scannerCloseBtnText: {
        color: "#fff",
        fontSize: 22,
        fontWeight: "600",
    },
    scannerTitle: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "700",
    },
    scannerFrameContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    scannerFrame: {
        width: SCREEN_WIDTH * 0.7,
        height: SCREEN_WIDTH * 0.45,
        borderRadius: 12,
    },
    corner: {
        position: "absolute",
        width: 28,
        height: 28,
        borderColor: "#fff",
    },
    cornerTL: {
        top: 0,
        left: 0,
        borderTopWidth: 3,
        borderLeftWidth: 3,
        borderTopLeftRadius: 12,
    },
    cornerTR: {
        top: 0,
        right: 0,
        borderTopWidth: 3,
        borderRightWidth: 3,
        borderTopRightRadius: 12,
    },
    cornerBL: {
        bottom: 0,
        left: 0,
        borderBottomWidth: 3,
        borderLeftWidth: 3,
        borderBottomLeftRadius: 12,
    },
    cornerBR: {
        bottom: 0,
        right: 0,
        borderBottomWidth: 3,
        borderRightWidth: 3,
        borderBottomRightRadius: 12,
    },
    scannerBottomBar: {
        paddingBottom: 50,
        paddingTop: 20,
        paddingHorizontal: 30,
        backgroundColor: "rgba(0,0,0,0.5)",
        alignItems: "center",
    },
    searchingContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    scannerHintText: {
        color: "#fff",
        fontSize: 14,
        textAlign: "center",
        marginBottom: 6,
    },
    scannerCanteenText: {
        color: "rgba(255,255,255,0.7)",
        fontSize: 12,
        textAlign: "center",
    },
    // Scanned snack modal styles
    snackModalContent: {
        width: "85%",
        borderRadius: 16,
        padding: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
    },
    snackCloseButton: {
        alignSelf: "flex-end",
        width: 36,
        height: 36,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 4,
    },
    snackModalImage: {
        width: "100%",
        height: 180,
        borderRadius: 12,
        marginBottom: 12,
        resizeMode: "cover",
    },
    snackModalName: {
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 4,
    },
    snackModalPrice: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 8,
    },
    snackModalDescription: {
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 10,
    },
    snackInfoContainer: {
        marginVertical: 8,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "transparent",
    },
    snackInfoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginVertical: 3,
    },
    snackInfoLabel: {
        fontWeight: "600",
        fontSize: 12,
    },
    snackInfoValue: {
        fontSize: 12,
    },
    snackQuantityContainer: {
        marginVertical: 8,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "transparent",
    },
    snackQuantityLabel: {
        fontSize: 13,
        fontWeight: "600",
        marginBottom: 6,
    },
    snackQuantitySelector: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
    },
    snackQuantityBtn: {
        width: 38,
        height: 38,
        borderRadius: 8,
        justifyContent: "center",
        alignItems: "center",
    },
    snackQuantityBtnText: {
        fontSize: 18,
        fontWeight: "bold",
    },
    snackQuantityValue: {
        fontSize: 16,
        fontWeight: "bold",
        minWidth: 36,
        textAlign: "center",
    },
    snackTotalContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginVertical: 8,
        paddingVertical: 6,
        borderTopWidth: 1,
        borderColor: "transparent",
    },
    snackTotalLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
    snackTotalValue: {
        fontSize: 18,
        fontWeight: "bold",
    },
    snackButtonContainer: {
        flexDirection: "row",
        gap: 10,
        marginTop: 10,
    },
    snackActionBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: "center",
    },
    snackActionBtnText: {
        fontWeight: "bold",
        fontSize: 14,
    },
});
