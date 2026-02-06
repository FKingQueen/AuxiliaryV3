import React, { useState, useEffect, useCallback } from "react";
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Alert,
} from "react-native";
import { getSnacksByCanteen } from "../services/firestoreService";
import { CartContext } from "../context/CartContext";

const HomeScreen = ({ navigation }) => {
    const [snacks, setSnacks] = useState([]);
    const [loading, setLoading] = useState(true);
    const { selectedCanteen, addToCart } = React.useContext(CartContext);

    const fetchSnacks = useCallback(async () => {
        try {
            setLoading(true);
            const snacksData = await getSnacksByCanteen(selectedCanteen);
            setSnacks(snacksData);
        } catch (_error) {
            Alert.alert("Error", "Failed to fetch snacks");
        } finally {
            setLoading(false);
        }
    }, [selectedCanteen]);

    useEffect(() => {
        if (selectedCanteen) {
            fetchSnacks();
        } else {
            setLoading(false);
        }
    }, [selectedCanteen, fetchSnacks]);

    const handleAddToCart = (snack) => {
        addToCart(snack);
        Alert.alert("Success", `${snack.name} added to cart`);
    };

    const handleOrderNow = (snack) => {
        Alert.alert("Order", `Proceeding to payment for ${snack.name}`);
    };

    const renderSnack = ({ item }) => (
        <View style={styles.snackCard}>
            <Text style={styles.snackName}>{item.name}</Text>
            <Text style={styles.snackPrice}>₱{item.price.toFixed(2)}</Text>
            <Text style={styles.snackDescription}>{item.description}</Text>
            <View style={styles.buttonContainer}>
                <TouchableOpacity
                    style={[styles.button, styles.addButton]}
                    onPress={() => handleAddToCart(item)}
                >
                    <Text style={styles.buttonText}>Add to Cart</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.button, styles.orderButton]}
                    onPress={() => handleOrderNow(item)}
                >
                    <Text style={styles.buttonText}>Order Now</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#0000ff" />
            </View>
        );
    }

    if (!selectedCanteen) {
        return (
            <View style={styles.centerContainer}>
                <Text style={styles.selectText}>Please select a canteen</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <FlatList
                data={snacks}
                renderItem={renderSnack}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f5f5f5",
    },
    centerContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    listContent: {
        padding: 10,
    },
    snackCard: {
        backgroundColor: "#fff",
        marginBottom: 10,
        padding: 15,
        borderRadius: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 3,
    },
    snackName: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 5,
    },
    snackPrice: {
        fontSize: 16,
        color: "#28a745",
        fontWeight: "bold",
        marginBottom: 5,
    },
    snackDescription: {
        fontSize: 14,
        color: "#666",
        marginBottom: 10,
    },
    buttonContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        gap: 10,
    },
    button: {
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 15,
        borderRadius: 5,
        alignItems: "center",
    },
    addButton: {
        backgroundColor: "#007bff",
    },
    orderButton: {
        backgroundColor: "#28a745",
    },
    buttonText: {
        color: "#fff",
        fontWeight: "bold",
        fontSize: 14,
    },
    selectText: {
        fontSize: 18,
        color: "#666",
        textAlign: "center",
    },
});

export default HomeScreen;
