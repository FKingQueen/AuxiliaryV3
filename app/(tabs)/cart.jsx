import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  SectionList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CartContext } from "@/context/CartContext";
import { AuthContext } from "@/context/AuthContext";
import { createPreOrder } from "@/services/firestoreService";
import { createQRPayment } from "@/services/paymentService";
import QRPaymentModal from "@/components/QRPaymentModal";
import AlertModal from "@/components/AlertModal";
import Toast from "@/components/Toast";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFontSize } from "@/context/FontSizeContext";
import { scaleStyles } from "@/utils/fontScale";

export default function CartScreen() {
  const { cartItems, removeFromCart, updateQuantity, selectedCanteen, toggleItemSelection, setCartItems } =
    React.useContext(CartContext);
  const { user } = React.useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [showPaymentOptions, setShowPaymentOptions] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [alertModal, setAlertModal] = useState({ visible: false, title: "", message: "", type: "info" });
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { fontScale } = useFontSize();
  const styles = useMemo(() => scaleStyles(baseStyles, fontScale), [fontScale]);

  // Helper function to get date label
  const getDateLabel = (dateString) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const isSameDay = (d1, d2) =>
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate();

    if (isSameDay(date, today)) return "Today";
    if (isSameDay(date, yesterday)) return "Yesterday";

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Cart items are already filtered by selectedCanteen (loaded per-canteen from Firebase)
  // But we add safeguard filtering to ensure no cross-canteen items slip through
  const filteredCartItems = useMemo(() => {
    const filtered = cartItems.filter(item => {
      if (item.canteenId !== selectedCanteen) {
        console.warn("⚠️ Removing item with wrong canteen:", { itemName: item.name, itemCanteen: item.canteenId, selectedCanteen });
        return false;
      }
      return true;
    });
    // Sort by addedAt date (newest first)
    return filtered.sort((a, b) => {
      const dateA = a.addedAt ? new Date(a.addedAt) : new Date(0);
      const dateB = b.addedAt ? new Date(b.addedAt) : new Date(0);
      return dateB - dateA; // Newest first
    });
  }, [cartItems, selectedCanteen]);

  const selectedItems = useMemo(() =>
    filteredCartItems.filter(item => item.selected !== false),
    [filteredCartItems]
  );

  // Group items by date
  const groupedCartItems = useMemo(() => {
    const groups = {};
    filteredCartItems.forEach(item => {
      const dateLabel = getDateLabel(item.addedAt || new Date().toISOString());
      if (!groups[dateLabel]) {
        groups[dateLabel] = [];
      }
      groups[dateLabel].push(item);
    });

    // Convert to section list format
    return Object.keys(groups).map(dateLabel => ({
      title: dateLabel,
      data: groups[dateLabel]
    }));
  }, [filteredCartItems]);

  const handleCheckout = async (paymentMethod) => {
    if (selectedItems.length === 0) {
      setAlertModal({ visible: true, title: "No Items Selected", message: "Please select at least one item to checkout", type: "warning" });
      return;
    }

    try {
      setLoading(true);
      const totalPrice = selectedItems.reduce((total, item) => total + item.price * item.quantity, 0);
      console.log("🛒 Checkout initiated - Canteen:", selectedCanteen, "Items:", selectedItems.length, "Total:", totalPrice, "Payment:", paymentMethod);
      console.log("🛒 Cart item canteens:", selectedItems.map(i => ({ name: i.name, canteen: i.canteenId })));

      // Additional validation: all items must be from selected canteen
      const allItemsFromSelectedCanteen = selectedItems.every(item => item.canteenId === selectedCanteen);
      if (!allItemsFromSelectedCanteen) {
        setAlertModal({ visible: true, title: "Error", message: "Cart contains items from different canteens. Please clear your cart and try again.", type: "error" });
        return;
      }

      // Emoney minimum ₱100 (PayMongo requirement)
      if (paymentMethod === "gcash" && totalPrice < 100) {
        setAlertModal({ visible: true, title: "Minimum Amount", message: "Emoney payments require a minimum of ₱100.00. Please add more items or pay at the cashier.", type: "warning" });
        return;
      }

      // Create order in Firestore
      const orderResult = await createPreOrder(
        user.uid,
        selectedItems,
        totalPrice,
        paymentMethod
      );
      const orderId = orderResult.id;

      // If Emoney, generate QR code
      if (paymentMethod === "gcash") {
        const qrPaymentData = await createQRPayment(
          orderId,
          totalPrice,
          `Order ${selectedItems.length} items from ${selectedCanteen}`
        );

        setQrData(qrPaymentData);
        setShowQRModal(true);
        setShowPaymentOptions(false);
      } else {
        // Cashier payment - proceed normally
        console.log("🧹 Removing checked out items from cart");

        // Show toast first
        setToast({ visible: true, message: "Order placed successfully! Your order is now available in your Pre-Orders section.", type: "success" });

        // Then clear cart after a short delay to ensure toast renders
        setTimeout(() => {
          const remainingItems = cartItems.filter(item =>
            selectedItems.every(selectedItem => selectedItem.id !== item.id)
          );
          setCartItems(remainingItems);
          setShowPaymentOptions(false);
        }, 100);
      }
    } catch (_error) {
      console.error("❌ Checkout error:", _error);
      setAlertModal({ visible: true, title: "Error", message: "Failed to place order: " + _error.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const renderCartItem = ({ item }) => (
    <View style={[styles.cartItem, { backgroundColor: colors.backgroundSecondary }]}>
      <TouchableOpacity
        style={styles.checkbox}
        onPress={() => toggleItemSelection(item.id)}
      >
        <View style={[styles.checkboxBox, { borderColor: colors.buttonPrimary }]}>
          {item.selected !== false && (
            <Ionicons name="checkmark" size={16} color={colors.buttonPrimary} />
          )}
        </View>
      </TouchableOpacity>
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
        <Ionicons name="close" size={20} color={colors.accentGreen} />
      </TouchableOpacity>
    </View>
  );

  if (filteredCartItems.length === 0) {
    return (
      <View style={{ flex: 1, position: "relative", backgroundColor: colors.background, overflow: 'hidden' }}>
        {/* Background Decorations */}
        <View style={{ position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: colors.accentGreen, opacity: 0.15 }} />
        <View style={{ position: 'absolute', bottom: -50, left: -80, width: 200, height: 200, borderRadius: 100, backgroundColor: colors.accentGreen, opacity: 0.15 }} />
        <Toast
          visible={toast.visible}
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast({ ...toast, visible: false })}
          colors={colors}
        />
        <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Your cart is empty for this canteen</Text>
        </View>
        <AlertModal
          visible={alertModal.visible}
          title={alertModal.title}
          message={alertModal.message}
          type={alertModal.type}
          onDismiss={() => setAlertModal({ ...alertModal, visible: false })}
          colors={colors}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, position: "relative", backgroundColor: colors.background, overflow: 'hidden' }}>
      {/* Background Decorations */}
      <View style={{ position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: colors.accentGreen, opacity: 0.15 }} />
      <View style={{ position: 'absolute', bottom: -50, left: -80, width: 200, height: 200, borderRadius: 100, backgroundColor: colors.accentGreen, opacity: 0.15 }} />
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onDismiss={() => setToast({ ...toast, visible: false })}
        colors={colors}
      />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <SectionList
          sections={groupedCartItems}
          renderItem={renderCartItem}
          renderSectionHeader={({ section: { title } }) => (
            <View style={[styles.dateHeader, { backgroundColor: colors.background }]}>
              <Text style={[styles.dateHeaderText, { color: colors.textSecondary }]}>{title}</Text>
            </View>
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
        />
        <View style={[styles.summaryContainer, { backgroundColor: colors.backgroundSecondary, borderTopColor: colors.divider }]}>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>Total ({selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''}):</Text>
            <Text style={[styles.totalPrice, { color: colors.accentGreen }]}>₱{selectedItems.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2)}</Text>
          </View>
          {!showPaymentOptions ? (
            <TouchableOpacity
              style={[styles.checkoutButton, { backgroundColor: colors.buttonPrimary }]}
              onPress={() => {
                if (selectedItems.length === 0) {
                  setAlertModal({ visible: true, title: "No Items Selected", message: "Please select at least one item to checkout", type: "warning" });
                } else {
                  setShowPaymentOptions(true);
                }
              }}
              disabled={loading || selectedItems.length === 0}
            >
              <Text style={[styles.checkoutText, { color: colors.buttonText }]}>Checkout</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                style={[styles.checkoutButton, { backgroundColor: colors.buttonPrimary }]}
                onPress={() => handleCheckout("gcash")}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.buttonText} />
                ) : (
                  <Text style={[styles.checkoutText, { color: colors.buttonText }]}>Emoney</Text>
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
                  <Text style={[styles.checkoutText, { color: colors.buttonText }]}>Pay at Cashier</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.cancelButton, { borderColor: colors.textSecondary }]}
                onPress={() => setShowPaymentOptions(false)}
                disabled={loading}
              >
                <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* QR Payment Modal */}
        <QRPaymentModal
          visible={showQRModal}
          qrData={qrData}
          onClose={() => {
            setShowQRModal(false);
            setQrData(null);
          }}
          onPaymentConfirmed={() => {
            setShowQRModal(false);
            setQrData(null);
            // Remove checked out items
            const remainingItems = cartItems.filter(item =>
              selectedItems.every(selectedItem => selectedItem.id !== item.id)
            );
            setCartItems(remainingItems);
            setAlertModal({ visible: true, title: "Success", message: "Payment received! Your order is confirmed.", type: "success" });
          }}
        />
        <AlertModal
          visible={alertModal.visible}
          title={alertModal.title}
          message={alertModal.message}
          type={alertModal.type}
          onDismiss={() => setAlertModal({ ...alertModal, visible: false })}
          colors={colors}
        />
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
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
  dateHeader: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    marginTop: 5,
  },
  dateHeaderText: {
    fontSize: 14,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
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
  checkbox: {
    marginRight: 12,
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxCheck: {
    fontSize: 16,
    fontWeight: "bold",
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
  cancelButton: {
    paddingVertical: 12,
    borderRadius: 5,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
  },
  cancelText: {
    fontWeight: "bold",
    fontSize: 16,
  },
});
