import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { CartContext } from "@/context/CartContext";
import { AuthContext } from "@/context/AuthContext";
import { createPreOrder } from "@/services/firestoreService";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

export default function CartScreen() {
  const { cartItems, removeFromCart, updateQuantity, clearCart, selectedCanteen } =
    React.useContext(CartContext);
  const { user } = React.useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Cart items are already filtered by selectedCanteen (loaded per-canteen from Firebase)
  // But we add safeguard filtering to ensure no cross-canteen items slip through
  const filteredCartItems = cartItems.filter(item => {
    if (item.canteenId !== selectedCanteen) {
      console.warn("⚠️ Removing item with wrong canteen:", { itemName: item.name, itemCanteen: item.canteenId, selectedCanteen });
      return false;
    }
    return true;
  });

  const handleCheckout = async (paymentMethod) => {
    if (filteredCartItems.length === 0) {
      Alert.alert("Cart Empty", "Please add items to cart for this canteen");
      return;
    }

    try {
      setLoading(true);
      const totalPrice = filteredCartItems.reduce((total, item) => total + item.price * item.quantity, 0);
      console.log("🛒 Checkout initiated - Canteen:", selectedCanteen, "Items:", filteredCartItems.length, "Total:", totalPrice, "Payment:", paymentMethod);
      console.log("🛒 Cart item canteens:", filteredCartItems.map(i => ({ name: i.name, canteen: i.canteenId })));

      // Additional validation: all items must be from selected canteen
      const allItemsFromSelectedCanteen = filteredCartItems.every(item => item.canteenId === selectedCanteen);
      if (!allItemsFromSelectedCanteen) {
        Alert.alert("Error", "Cart contains items from different canteens. Please clear your cart and try again.");
        return;
      }

      await createPreOrder(
        user.uid,
        filteredCartItems,
        totalPrice,
        paymentMethod
      );

      console.log("🧹 Clearing cart after successful order");
      await clearCart();
      Alert.alert("Success", "Order placed successfully!\n\nYour order is now available in your Pre-Orders section.");
    } catch (_error) {
      console.error("❌ Checkout error:", _error);
      Alert.alert("Error", "Failed to place order");
    } finally {
      setLoading(false);
    }
  };

  const renderCartItem = ({ item }) => (
    <View style={[styles.cartItem, { backgroundColor: colors.backgroundSecondary }]}>
      <View style={styles.itemInfo}>
        <Text style={[styles.itemName, { color: colors.text }]}>{item.name}</Text>
        <Text style={[styles.itemPrice, { color: colors.accentGreen }]}>₱{item.price.toFixed(2)}</Text>
      </View>
      <View style={styles.quantityContainer}>
        <TouchableOpacity onPress={() => updateQuantity(item.id, item.quantity - 1)}>
          <Text style={[styles.quantityButton, { color: colors.buttonPrimary }]}>-</Text>
        </TouchableOpacity>
        <Text style={[styles.quantity, { color: colors.text }]}>{item.quantity}</Text>
        <TouchableOpacity onPress={() => updateQuantity(item.id, item.quantity + 1)}>
          <Text style={[styles.quantityButton, { color: colors.buttonPrimary }]}>+</Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.subtotal, { color: colors.text }]}>
        ₱{(item.price * item.quantity).toFixed(2)}
      </Text>
      <TouchableOpacity onPress={() => removeFromCart(item.id)}>
        <Text style={[styles.deleteButton, { color: colors.accentGreen }]}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  if (filteredCartItems.length === 0) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Your cart is empty for this canteen</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredCartItems}
        renderItem={renderCartItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
      />
      <View style={[styles.summaryContainer, { backgroundColor: colors.backgroundSecondary, borderTopColor: colors.divider }]}>
        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Total:</Text>
          <Text style={[styles.totalPrice, { color: colors.accentGreen }]}>₱{filteredCartItems.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.checkoutButton, { backgroundColor: colors.buttonPrimary }]}
          onPress={() => handleCheckout("gcash")}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text style={[styles.checkoutText, { color: colors.buttonText }]}>📱 GCash</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.payLaterButton, { backgroundColor: colors.textSecondary }]}
          onPress={() => handleCheckout("cashier")}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text style={[styles.checkoutText, { color: colors.buttonText }]}>💰 Pay at Cashier</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 18,
  },
  listContent: {
    padding: 10,
  },
  cartItem: {
    flexDirection: "row",
    marginBottom: 10,
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "bold",
  },
  itemPrice: {
    fontSize: 14,
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 10,
  },
  quantityButton: {
    fontSize: 20,
    fontWeight: "bold",
    paddingHorizontal: 8,
  },
  quantity: {
    fontSize: 16,
    fontWeight: "bold",
    paddingHorizontal: 8,
  },
  subtotal: {
    fontSize: 14,
    fontWeight: "bold",
    marginRight: 10,
  },
  deleteButton: {
    fontSize: 20,
  },
  summaryContainer: {
    padding: 15,
    borderTopWidth: 1,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: "bold",
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: "bold",
  },
  checkoutButton: {
    paddingVertical: 12,
    borderRadius: 5,
    alignItems: "center",
    marginBottom: 10,
  },
  payLaterButton: {
    paddingVertical: 12,
    borderRadius: 5,
    alignItems: "center",
  },
  checkoutText: {
    fontWeight: "bold",
    fontSize: 16,
  },
});
