import React, { useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Modal,
    FlatList,
    Alert,
} from "react-native";
import { updateUserProfile } from "@/services/firestoreService";
import { CartContext } from "@/context/CartContext";
import { AuthContext } from "@/context/AuthContext";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

export default function Header() {
    const [modalVisible, setModalVisible] = useState(false);
    const { selectedCanteen, setSelectedCanteen } = React.useContext(CartContext);
    const { user } = React.useContext(AuthContext);
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];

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
        setSelectedCanteen(canteenId);
        console.log("🔘 setSelectedCanteen called with:", canteenId);

        // Update user's default canteen in Firestore
        if (user) {
            try {
                await updateUserProfile(user.uid, {
                    defaultCanteen: canteenId,
                });
                console.log("User's default canteen updated to:", canteenId);
            } catch (error) {
                console.error("Error updating canteen:", error);
                Alert.alert("Error", "Failed to update canteen preference");
            }
        }

        setModalVisible(false);
    };

    const handleBarcodeScan = () => {
        Alert.alert("Barcode Scanner", "Barcode scanning feature coming soon");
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
                    <Text style={[styles.checkmark, { color: colors.buttonText }]}>✓</Text>
                )}
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.headerContainer, { backgroundColor: "#FFFFFF" }]}>
            <TouchableOpacity
                style={[styles.headerButton, { backgroundColor: colors.buttonPrimaryPressed }]}
                onPress={handleBarcodeScan}
            >
                <Text style={[styles.buttonText, { color: colors.buttonText }]}>📱 Scan</Text>
            </TouchableOpacity>

            <Text style={[styles.kioskText, { color: colors.text }]}>KIOSK</Text>

            <TouchableOpacity
                style={[styles.headerButton, { backgroundColor: colors.buttonPrimaryPressed }]}
                onPress={() => setModalVisible(true)}
            >
                <Text style={[styles.buttonText, { color: colors.buttonText }]}>
                    🏪 {selectedCanteen ? "Change" : "Select"}
                </Text>
            </TouchableOpacity>

            <Modal visible={modalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.floatingModal, { backgroundColor: colors.background }]}>
                        <View style={styles.modalHeaderContent}>
                            <Text style={[styles.modalTitleText, { color: colors.text }]}>Select Auxiliary</Text>
                            <TouchableOpacity
                                style={styles.closeButtonContainer}
                                onPress={() => setModalVisible(false)}
                            >
                                <Text style={[styles.closeButtonIcon, { color: colors.textSecondary }]}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.divider} />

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
        </View>
    );
}

const styles = StyleSheet.create({
    headerContainer: {
        flexDirection: "row",
        paddingVertical: 12,
        paddingHorizontal: 10,
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        borderBottomWidth: 2,
        borderBottomColor: "#A9A9A9",
    },
    headerButton: {
        flex: 1,
        paddingVertical: 8,
        paddingHorizontal: 4,
        borderRadius: 5,
        alignItems: "center",
    },
    kioskText: {
        flex: 1,
        fontSize: 20,
        fontWeight: "bold",
        textAlign: "center",
    },
    buttonText: {
        fontWeight: "bold",
        fontSize: 12,
    },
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
        backgroundColor: "#E8E8E8",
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
});
