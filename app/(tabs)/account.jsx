import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    ScrollView,
    RefreshControl,
    Modal,
    Image,
    FlatList,
    Dimensions,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LineChart from "react-native-chart-kit/dist/line-chart/LineChart";
import QRCode from "react-native-qrcode-svg";
import { AuthContext } from "@/context/AuthContext";
import { CartContext } from "@/context/CartContext";
// logoutUser moved to AuthContext as logout()
import { getUserProfile, subscribeToUserOrders, subscribeToUserPurchases, subscribeToOrder, createPreOrder, getSnacksByCanteen, deleteOrder, markOrderAsPaid, updateOrderPaymentMethod } from "@/services/firestoreService";
import { createQRPayment } from "@/services/paymentService";
import QRPaymentModal from "@/components/QRPaymentModal";
import AlertModal from "@/components/AlertModal";
import Toast from "@/components/Toast";
import ConfirmationModal from "@/components/ConfirmationModal";
import DigitalReceiptModal from "@/components/DigitalReceiptModal";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFontSize } from "@/context/FontSizeContext";
import { scaleStyles } from "@/utils/fontScale";

const PROFILE_IMAGE_KEY = "@profile_image_uri";

export default function AccountScreen() {
    const { user, logout } = React.useContext(AuthContext);
    const { selectedCanteen, addToCart } = React.useContext(CartContext);
    const router = useRouter();
    const [activeTab, setActiveTab] = useState("preorder");
    const [orders, setOrders] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [loading, setLoading] = useState(false);
    const [userProfile, setUserProfile] = useState(null);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [detailsModalVisible, setDetailsModalVisible] = useState(false);
    const [snacks, setSnacks] = useState([]);
    const [qrModalVisible, setQrModalVisible] = useState(false);
    const [selectedOrderForQR, setSelectedOrderForQR] = useState(null);
    const [showPaymentQRModal, setShowPaymentQRModal] = useState(false);
    const [paymentQrData, setPaymentQrData] = useState(null);
    const [confirmationModal, setConfirmationModal] = useState({ visible: false, title: "", message: "", options: [] });
    const [alertModal, setAlertModal] = useState({ visible: false, title: "", message: "", type: "info" });
    const [toast, setToast] = useState({ visible: false, message: "", type: "success" });
    const [profileImage, setProfileImage] = useState(null);
    const [cancelOrderConfirmModal, setCancelOrderConfirmModal] = useState({ visible: false, title: "", message: "", options: [] });
    const [receiptModalVisible, setReceiptModalVisible] = useState(false);
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const { fontScale } = useFontSize();
    const styles = useMemo(() => scaleStyles(baseStyles, fontScale), [fontScale]);

    // Real-time subscriptions for orders and purchases
    useEffect(() => {
        if (!user?.uid) return;

        setLoading(true);
        console.log("🔴 Setting up real-time listeners for user:", user.uid);

        // Subscribe to real-time order updates
        const unsubOrders = subscribeToUserOrders(user.uid, (ordersData) => {
            console.log("📦 Real-time: received", ordersData.length, "orders");
            setOrders(ordersData);
            setLoading(false);
        });

        // Subscribe to real-time purchase updates
        const unsubPurchases = subscribeToUserPurchases(user.uid, (purchasesData) => {
            console.log("🛍️ Real-time: received", purchasesData.length, "purchases");
            setPurchases(purchasesData);
            setLoading(false);
        });

        // Fetch user profile once
        const fetchUserProfile = async () => {
            try {
                const profile = await getUserProfile(user.uid);
                setUserProfile(profile);
            } catch (error) {
                console.error("Error fetching user profile:", error);
            }
        };
        fetchUserProfile();

        // Load profile image from local storage
        const loadProfileImage = async () => {
            try {
                const savedImage = await AsyncStorage.getItem(PROFILE_IMAGE_KEY);
                if (savedImage) {
                    setProfileImage(savedImage);
                }
            } catch (error) {
                console.error("Error loading profile image:", error);
            }
        };
        loadProfileImage();

        // Cleanup listeners on unmount or user change
        return () => {
            console.log("🔴 Cleaning up real-time listeners");
            unsubOrders();
            unsubPurchases();
        };
    }, [user?.uid]);

    // Close order QR modal automatically when cashier marks the order as paid
    useEffect(() => {
        if (!qrModalVisible || !selectedOrderForQR?.id) return;

        // If already paid when modal opens, don't subscribe — nothing to wait for
        if (selectedOrderForQR.paymentStatus === "Paid") return;

        let isInitialSnapshot = true;

        const unsubscribe = subscribeToOrder(selectedOrderForQR.id, (order) => {
            // Skip the very first snapshot (current state) — only react to changes
            if (isInitialSnapshot) {
                isInitialSnapshot = false;
                return;
            }
            if (order.paymentStatus === "Paid") {
                setQrModalVisible(false);
                setTimeout(() => setSelectedOrderForQR(null), 300);
                setAlertModal({
                    visible: true,
                    title: "Payment Confirmed!",
                    message: "Your payment has been received.",
                    type: "success",
                });
            }
        });

        return () => unsubscribe();
    }, [qrModalVisible, selectedOrderForQR?.id]);

    // Fetch snacks for recommendations
    useEffect(() => {
        const fetchSnacks = async () => {
            if (!selectedCanteen) return;

            try {
                const snacksData = await getSnacksByCanteen(selectedCanteen);
                setSnacks(snacksData);
            } catch (error) {
                console.error("Error fetching snacks:", error);
            }
        };
        fetchSnacks();
    }, [selectedCanteen]);

    // Reload profile image whenever screen comes into focus
    useFocusEffect(
        useCallback(() => {
            const loadProfileImage = async () => {
                try {
                    const savedImage = await AsyncStorage.getItem(PROFILE_IMAGE_KEY);
                    if (savedImage) {
                        setProfileImage(savedImage);
                    } else {
                        setProfileImage(null);
                    }
                } catch (error) {
                    console.error("Error loading profile image:", error);
                }
            };
            loadProfileImage();
        }, [])
    );

    const handleLogout = async () => {
        try {
            await logout();
            // Navigation handled by _layout.tsx auth state listener
        } catch (_error) {
            setAlertModal({
                visible: true,
                title: "Error",
                message: "Failed to logout",
                type: "error"
            });
        }
    };

    // Helper: Calculate daily budget from last 7 purchase days (only days with purchases)
    const calculateDailyBudgetFromPurchaseDays = (purchases, selectedCanteen) => {
        // Filter purchases for the selected canteen
        const canteenPurchases = purchases.filter(p => p.canteenId === selectedCanteen);

        if (canteenPurchases.length === 0) {
            return 0;
        }

        // Group purchases by date (using toLocaleDateString to group by day)
        const purchasesByDate = {};
        canteenPurchases.forEach(purchase => {
            const date = new Date(purchase.purchasedAt).toLocaleDateString();
            if (!purchasesByDate[date]) {
                purchasesByDate[date] = [];
            }
            purchasesByDate[date].push(purchase);
        });

        // Get unique purchase dates sorted in descending order (most recent first)
        const purchaseDates = Object.keys(purchasesByDate).sort((a, b) => {
            return new Date(b) - new Date(a);
        });

        // Take the last 7 purchase days
        const last7PurchaseDates = purchaseDates.slice(0, 7);

        // Calculate total expense for each day and compute average
        const dayExpenses = last7PurchaseDates.map(date => {
            return purchasesByDate[date].reduce((sum, purchase) => sum + purchase.totalPrice, 0);
        });

        const totalExpense = dayExpenses.reduce((sum, expense) => sum + expense, 0);
        const averageDailyExpense = totalExpense / last7PurchaseDates.length;

        return averageDailyExpense;
    };

    // Helper: Aggregate expenses by month (last 6 months, all canteens)
    const aggregateExpensesByMonth = (purchases) => {
        const months = [];
        const now = new Date();

        // Generate last 6 months
        for (let i = 5; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({
                label: date.toLocaleDateString('en-US', { month: 'short' }),
                month: date.getMonth(),
                year: date.getFullYear(),
                total: 0
            });
        }

        // Aggregate purchases by month
        purchases.forEach(purchase => {
            const date = new Date(purchase.purchasedAt);
            const month = date.getMonth();
            const year = date.getFullYear();

            const monthData = months.find(m => m.month === month && m.year === year);
            if (monthData) {
                monthData.total += purchase.totalPrice;
            }
        });

        return months;
    };

    // Helper: Get recommended snacks based on budget and purchase frequency
    const getRecommendedSnacks = (purchases, snacks, selectedCanteen) => {
        // Calculate daily budget from last 7 purchase days
        const dailyBudget = calculateDailyBudgetFromPurchaseDays(purchases, selectedCanteen);

        // Get available snacks from selected canteen
        const canteenSnacks = snacks.filter(snack =>
            snack.available && snack.canteenId === selectedCanteen
        );

        if (canteenSnacks.length === 0) {
            return {
                snacks: [],
                dailyBudget
            };
        }

        // Count purchase frequency per snack
        const frequencyMap = {};
        purchases
            .filter(p => p.canteenId === selectedCanteen)
            .forEach(p => {
                frequencyMap[p.snackId] = (frequencyMap[p.snackId] || 0) + 1;
            });

        // Add metadata to snacks for scoring
        const snacksWithMetadata = canteenSnacks.map(snack => {
            const frequency = frequencyMap[snack.id] || 0;
            const priceDifference = dailyBudget > 0 ? Math.abs(snack.price - dailyBudget) : snack.price;
            const isWithinBudget = dailyBudget > 0 && snack.price <= dailyBudget;

            return {
                ...snack,
                frequency,
                priceDifference,
                isWithinBudget
            };
        });

        // Sort by:
        // 1. Purchase frequency (descending - most frequent first)
        // 2. Snacks within budget come before snacks over budget
        // 3. Proximity to daily budget (ascending - closest first)
        const resultSnacks = snacksWithMetadata.sort((a, b) => {
            // Primary: Higher frequency first
            if (a.frequency !== b.frequency) {
                return b.frequency - a.frequency;
            }

            // Secondary: Within budget snacks prioritized over over-budget snacks
            if (a.isWithinBudget !== b.isWithinBudget) {
                return a.isWithinBudget ? -1 : 1;
            }

            // Tertiary: Closer to budget first
            return a.priceDifference - b.priceDifference;
        });

        // Return top 5 recommended snacks
        return {
            snacks: resultSnacks.slice(0, 5),
            dailyBudget
        };
    };

    const renderOrderDetailsModal = () => {
        if (!selectedOrder) return null;

        // Handle both order (with items array) and purchase (individual item) structures
        const itemsSubtotal = selectedOrder.items && Array.isArray(selectedOrder.items)
            ? selectedOrder.items.reduce(
                (total, item) => total + item.price * item.quantity,
                0
            )
            : (selectedOrder.price * selectedOrder.quantity) || selectedOrder.totalPrice;

        return (
            <Modal
                visible={detailsModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setDetailsModalVisible(false)}
            >
                <View style={[styles.detailsModalOverlay, { backgroundColor: "rgba(0, 0, 0, 0.6)" }]}>
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        activeOpacity={1}
                        onPress={() => setDetailsModalVisible(false)}
                    />
                    <View
                        style={[
                            styles.detailsModalContent,
                            { backgroundColor: colors.backgroundSecondary },
                        ]}
                    >
                        <ScrollView contentContainerStyle={styles.detailsScrollContent}>
                            {/* Close Button */}
                            <TouchableOpacity
                                style={styles.detailsCloseButton}
                                onPress={() => setDetailsModalVisible(false)}
                            >
                                <Ionicons name="close" size={28} color={colors.text} />
                            </TouchableOpacity>

                            {/* Order Header */}
                            <Text style={[styles.detailsTitle, { color: colors.text }]}>
                                Order Details
                            </Text>

                            {/* Order ID and Status */}
                            <View
                                style={[
                                    styles.detailsHeaderSection,
                                    { borderBottomColor: colors.divider },
                                ]}
                            >
                                <View style={styles.detailsRow}>
                                    <Text style={[styles.detailsLabel, { color: colors.textSecondary }]}>
                                        Order ID:
                                    </Text>
                                    <Text style={[styles.detailsValue, { color: colors.text }]}>
                                        {selectedOrder.id}
                                    </Text>
                                </View>
                                <View style={styles.detailsRow}>
                                    <Text style={[styles.detailsLabel, { color: colors.textSecondary }]}>
                                        Status:
                                    </Text>
                                    <Text
                                        style={[{
                                            color: (() => {
                                                if (selectedOrder.purchasedAt) return colors.accentGreen;
                                                if (selectedOrder.paymentStatus === "Paid") return colors.accentGreen;
                                                if (selectedOrder.paymentStatus === "Pending Payment") return "#f59e0b";
                                                return "#dc3545";
                                            })(),
                                            fontWeight: "bold",
                                            fontSize: 14,
                                        }]}
                                    >
                                        {(() => {
                                            if (selectedOrder.purchasedAt) return "Completed";
                                            if (selectedOrder.paymentStatus === "Paid") {
                                                if (selectedOrder.paymentMethod === "cashier") {
                                                    return selectedOrder.status === "Picked Up" ? "Paid" : "Paid | Preparing";
                                                }
                                                if (selectedOrder.status === "Ready") return "Paid | Ready for Pickup";
                                                if (selectedOrder.status === "Picked Up") return "Paid | Picked Up";
                                                return "Paid | Preparing";
                                            }
                                            if (selectedOrder.paymentStatus === "Pending Payment") return "Pending Payment";
                                            return selectedOrder.paymentStatus || "To Be Paid";
                                        })()}
                                    </Text>
                                </View>
                            </View>

                            {/* Date and Payment Method */}
                            <View
                                style={[
                                    styles.detailsInfoSection,
                                    { borderBottomColor: colors.divider },
                                ]}
                            >
                                <View style={styles.detailsRow}>
                                    <Text style={[styles.detailsLabel, { color: colors.textSecondary }]}>
                                        Date:
                                    </Text>
                                    <Text style={[styles.detailsValue, { color: colors.text }]}>
                                        {new Date(selectedOrder.createdAt || selectedOrder.purchasedAt).toLocaleDateString()}{" "}
                                        {new Date(selectedOrder.createdAt || selectedOrder.purchasedAt).toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        })}
                                    </Text>
                                </View>
                                <View style={styles.detailsRow}>
                                    <Text style={[styles.detailsLabel, { color: colors.textSecondary }]}>
                                        Payment Method:
                                    </Text>
                                    <Text style={[styles.detailsValue, { color: colors.text }]}>
                                        {selectedOrder.paymentMethod === "cashier"
                                            ? "Pay at Cashier"
                                            : "Emoney"}
                                    </Text>
                                </View>
                            </View>

                            {/* Items Section */}
                            <View
                                style={[
                                    styles.detailsItemsSection,
                                    { borderBottomColor: colors.divider },
                                ]}
                            >
                                <Text style={[styles.detailsSectionTitle, { color: colors.text }]}>
                                    Items Ordered
                                </Text>
                                {selectedOrder.items && selectedOrder.items.length > 0 ? (
                                    selectedOrder.items.map((item, index) => (
                                        <View key={index} style={[styles.detailsItemRow, { backgroundColor: colorScheme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }]}>
                                            <View style={styles.detailsItemInfo}>
                                                <Text style={[styles.detailsItemName, { color: colors.text }]}>
                                                    {item.name}
                                                </Text>
                                                <Text
                                                    style={[
                                                        styles.detailsItemQuantity,
                                                        { color: colors.textSecondary },
                                                    ]}
                                                >
                                                    {item.quantity}x @ ₱{item.price.toFixed(2)} each
                                                </Text>
                                            </View>
                                            <Text
                                                style={[
                                                    styles.detailsItemPrice,
                                                    { color: colors.accentGreen },
                                                ]}
                                            >
                                                ₱{(item.price * item.quantity).toFixed(2)}
                                            </Text>
                                        </View>
                                    ))
                                ) : (
                                    <View style={[styles.detailsItemRow, { backgroundColor: colorScheme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }]}>
                                        <View style={styles.detailsItemInfo}>
                                            <Text style={[styles.detailsItemName, { color: colors.text }]}>
                                                {selectedOrder.snackName || "Item"}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.detailsItemQuantity,
                                                    { color: colors.textSecondary },
                                                ]}
                                            >
                                                {selectedOrder.quantity}x @ ₱{(selectedOrder.price || 0).toFixed(2)} each
                                            </Text>
                                        </View>
                                        <Text
                                            style={[
                                                styles.detailsItemPrice,
                                                { color: colors.accentGreen },
                                            ]}
                                        >
                                            ₱{((selectedOrder.price || 0) * (selectedOrder.quantity || 1)).toFixed(2)}
                                        </Text>
                                    </View>
                                )}
                            </View>

                            {/* Price Breakdown */}
                            <View style={styles.detailsPriceSection}>
                                <View style={styles.priceRow}>
                                    <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>
                                        Subtotal:
                                    </Text>
                                    <Text style={[styles.priceValue, { color: colors.text }]}>
                                        ₱{itemsSubtotal.toFixed(2)}
                                    </Text>
                                </View>
                                <View
                                    style={[
                                        styles.priceRow,
                                        styles.totalRow,
                                        { borderTopColor: colors.divider },
                                    ]}
                                >
                                    <Text
                                        style={[styles.totalLabel, { color: colors.text }]}
                                    >
                                        Total:
                                    </Text>
                                    <Text
                                        style={[styles.totalPrice, { color: colors.accentGreen }]}
                                    >
                                        ₱{(selectedOrder.totalPrice || 0).toFixed(2)}
                                    </Text>
                                </View>
                            </View>
                        </ScrollView>

                        {/* Action Buttons */}
                        <View style={[styles.detailsButtonContainer, { borderTopColor: colors.divider }]}>
                            {/* Cancel Order button - show for all unpaid/unpurchased orders */}
                            {!selectedOrder.purchasedAt && selectedOrder.paymentStatus !== "Paid" && (
                                <TouchableOpacity
                                    style={[
                                        styles.detailsButton,
                                        { backgroundColor: "#B91C1C", flex: 1 },
                                    ]}
                                    onPress={() => {
                                        setDetailsModalVisible(false);
                                        setTimeout(() => {
                                            handleCancelOrder(selectedOrder);
                                        }, 400);
                                    }}
                                >
                                    <Text style={[styles.detailsButtonText, { color: "white" }]}>
                                        Cancel Order
                                    </Text>
                                </TouchableOpacity>
                            )}
                            {/* Pay Now button - for Pending Payment orders (Emoney) */}
                            {!selectedOrder.purchasedAt && selectedOrder.paymentStatus === "Pending Payment" && (
                                <TouchableOpacity
                                    style={[
                                        styles.detailsButton,
                                        { backgroundColor: colors.accentGreen, flex: 1 },
                                    ]}
                                    onPress={() => {
                                        handleProceedWithPayment(selectedOrder);
                                    }}
                                >
                                    <Text style={[styles.detailsButtonText, { color: "white" }]} numberOfLines={1} adjustsFontSizeToFit>
                                        Pay Now
                                    </Text>
                                </TouchableOpacity>
                            )}
                            {/* Switch Payment button - for To Be Paid orders (Cashier) */}
                            {!selectedOrder.purchasedAt && (selectedOrder.paymentStatus === "To Be Paid" || (!selectedOrder.paymentStatus)) && (
                                <TouchableOpacity
                                    style={[
                                        styles.detailsButton,
                                        { backgroundColor: "#f59e0b", flex: 1 },
                                    ]}
                                    onPress={() => {
                                        handleChangePayment(selectedOrder);
                                    }}
                                >
                                    <Text style={[styles.detailsButtonText, { color: "white" }]} numberOfLines={1} adjustsFontSizeToFit>
                                        Switch Payment
                                    </Text>
                                </TouchableOpacity>
                            )}
                            {/* Show Order Again for purchases (completed orders) */}
                            {selectedOrder.purchasedAt && (
                                <TouchableOpacity
                                    style={[
                                        styles.detailsButton,
                                        { backgroundColor: colors.buttonPrimary, flex: 1 },
                                    ]}
                                    onPress={() => {
                                        setDetailsModalVisible(false);
                                        setTimeout(() => {
                                            handleBuyAgain(selectedOrder);
                                        }, 400);
                                    }}
                                >
                                    <Text style={[styles.detailsButtonText, { color: colors.buttonText }]}>
                                        Order Again
                                    </Text>
                                </TouchableOpacity>
                            )}
                            {/* Digital Receipt button — only for completed purchases */}
                            {selectedOrder.purchasedAt && (
                                <TouchableOpacity
                                    style={[
                                        styles.detailsButton,
                                        {
                                            backgroundColor: "transparent",
                                            borderWidth: 1.5,
                                            borderColor: colors.accentGreen,
                                            flex: 1,
                                            flexDirection: "row",
                                        },
                                    ]}
                                    onPress={() => {
                                        setDetailsModalVisible(false);
                                        setTimeout(() => setReceiptModalVisible(true), 350);
                                    }}
                                >
                                    <Ionicons name="receipt-outline" size={15} color={colors.accentGreen} style={{ marginRight: 4 }} />
                                    <Text style={[styles.detailsButtonText, { color: colors.accentGreen }]}>
                                        Receipt
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        activeOpacity={1}
                        onPress={() => setDetailsModalVisible(false)}
                    />
                </View>
            </Modal>
        );
    };

    const handleBuyAgain = async (purchase) => {
        try {
            console.log("🛒 Order Again for purchase:", purchase.id, "Items:", purchase.items?.length || 1);

            // Calculate total price from all items
            const totalPrice = purchase.items && purchase.items.length > 0
                ? purchase.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
                : purchase.totalPrice;

            // Close the purchases tab modal/screen (iOS doesn't support stacked modals)
            setTimeout(() => {
                setConfirmationModal({
                    visible: true,
                    title: "Payment Method",
                    message: "How would you like to pay for your order?",
                    options: [
                        {
                            text: "Emoney",
                            onPress: () => {
                                setConfirmationModal(prev => ({ ...prev, visible: false }));
                                proceedWithPurchaseOrder(purchase, "gcash", totalPrice);
                            },
                        },
                        {
                            text: "Pay at Cashier",
                            onPress: () => {
                                setConfirmationModal(prev => ({ ...prev, visible: false }));
                                proceedWithPurchaseOrder(purchase, "cashier", totalPrice);
                            },
                            style: "muted",
                        },
                        {
                            text: "Cancel",
                            onPress: () => {
                                setConfirmationModal(prev => ({ ...prev, visible: false }));
                            },
                            style: "secondary",
                        },
                    ],
                });
            }, 400);
        } catch (error) {
            console.error("❌ Error in Order Again:", error);
            setAlertModal({
                visible: true,
                title: "Error",
                message: "Failed to process order again",
                type: "error"
            });
        }
    };

    const handleCancelOrder = (order) => {
        setCancelOrderConfirmModal({
            visible: true,
            title: "Cancel Order",
            message: `Are you sure you want to cancel order #${order.id.slice(0, 8)}?\n\nThis action cannot be undone.`,
            options: [
                {
                    text: "Yes, Cancel Order",
                    onPress: async () => {
                        setCancelOrderConfirmModal(prev => ({ ...prev, visible: false }));
                        try {
                            await deleteOrder(order.id);
                            setToast({
                                visible: true,
                                message: "Order canceled successfully",
                                type: "success",
                            });
                        } catch (error) {
                            console.error("❌ Error canceling order:", error);
                            setAlertModal({
                                visible: true,
                                title: "Error",
                                message: "Failed to cancel order",
                                type: "error"
                            });
                        }
                    },
                    style: "destructive",
                },
                {
                    text: "Keep Order",
                    onPress: () => {
                        setCancelOrderConfirmModal(prev => ({ ...prev, visible: false }));
                    },
                    style: "secondary",
                },
            ],
        });
    };

    const handleChangePayment = (order) => {
        // Calculate total price
        const totalPrice = order.items && order.items.length > 0
            ? order.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
            : order.totalPrice;

        // Close the details modal first (iOS doesn't support stacked modals)
        setDetailsModalVisible(false);

        setTimeout(() => {
            setConfirmationModal({
                visible: true,
                title: "Switch Payment",
                message: `Current: Pay at Cashier\n\nSwitch to a different payment method?`,
                options: [
                    {
                        text: "Switch to Emoney",
                        onPress: async () => {
                            setConfirmationModal(prev => ({ ...prev, visible: false }));
                            // Emoney minimum ₱100 (PayMongo requirement)
                            if (totalPrice < 100) {
                                setAlertModal({
                                    visible: true,
                                    title: "Minimum Amount",
                                    message: "Emoney payments require a minimum of ₱100.00.",
                                    type: "warning"
                                });
                                return;
                            }
                            try {
                                // Update payment method in Firestore
                                await updateOrderPaymentMethod(order.id, "gcash", "Pending Payment");
                                // Create QR payment
                                const itemsText = order.items.map(item => `${item.name} x${item.quantity}`).join(", ");
                                const qrPaymentData = await createQRPayment(
                                    order.id,
                                    totalPrice,
                                    `Payment for: ${itemsText}`
                                );
                                setPaymentQrData(qrPaymentData);
                                setShowPaymentQRModal(true);
                            } catch (error) {
                                console.error("❌ Error switching payment:", error);
                                setAlertModal({
                                    visible: true,
                                    title: "Error",
                                    message: "Failed to switch payment method: " + (error.message || "Unknown error"),
                                    type: "error"
                                });
                            }
                        },
                    },
                    {
                        text: "Cancel",
                        onPress: () => {
                            setConfirmationModal(prev => ({ ...prev, visible: false }));
                        },
                        style: "secondary",
                    },
                ],
            });
        }, 400);
    };

    const handleProceedWithPayment = (order) => {
        // Calculate total price
        const totalPrice = order.items && order.items.length > 0
            ? order.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
            : order.totalPrice;

        // Close the details modal first (iOS doesn't support stacked modals)
        setDetailsModalVisible(false);

        setTimeout(() => {
            setConfirmationModal({
                visible: true,
                title: "Complete Payment",
                message: "How would you like to pay for this order?",
                options: [
                    {
                        text: "Emoney",
                        onPress: () => {
                            setConfirmationModal(prev => ({ ...prev, visible: false }));
                            proceedWithPendingPayment(order, "gcash", totalPrice);
                        },
                    },
                    {
                        text: "Pay at Cashier",
                        onPress: () => {
                            setConfirmationModal(prev => ({ ...prev, visible: false }));
                            proceedWithPendingPayment(order, "cashier", totalPrice);
                        },
                        style: "muted",
                    },
                    {
                        text: "Cancel",
                        onPress: () => {
                            setConfirmationModal(prev => ({ ...prev, visible: false }));
                        },
                        style: "secondary",
                    },
                ],
            });
        }, 400);
    };

    const proceedWithPendingPayment = async (order, paymentMethod, totalPrice) => {
        try {
            if (!user || !user.uid) {
                setAlertModal({
                    visible: true,
                    title: "Error",
                    message: "User not authenticated",
                    type: "error"
                });
                return;
            }

            // Emoney minimum ₱100 (PayMongo requirement)
            if (paymentMethod === "gcash" && totalPrice < 100) {
                setAlertModal({
                    visible: true,
                    title: "Minimum Amount",
                    message: "Emoney payments require a minimum of ₱100.00. Please pay at the cashier instead.",
                    type: "warning"
                });
                return;
            }

            const itemsText = order.items.map(item => `${item.name} x${item.quantity}`).join(", ");

            if (paymentMethod === "gcash") {
                // Emoney payment - show QR
                const qrPaymentData = await createQRPayment(
                    order.id,
                    totalPrice,
                    `Payment for order: ${itemsText}`
                );
                setPaymentQrData(qrPaymentData);
                setShowPaymentQRModal(true);
            } else {
                // Cashier payment - update payment method to cashier, status to "To Be Paid"
                await updateOrderPaymentMethod(order.id, "cashier", "To Be Paid");
                setAlertModal({
                    visible: true,
                    title: "Payment Method Updated",
                    message: `Order #${order.id.slice(0, 8)} has been switched to Pay at Cashier.\n\nItems: ${itemsText}\nTotal: ₱${totalPrice.toFixed(2)}\n\nPlease pay at the cashier to complete your order.`,
                    type: "success"
                });
            }
        } catch (error) {
            console.error("❌ Error processing payment:", error);
            setAlertModal({
                visible: true,
                title: "Error",
                message: "Failed to process payment: " + (error.message || "Unknown error"),
                type: "error"
            });
        }
    };

    const proceedWithPurchaseOrder = async (purchase, paymentMethod, totalPrice) => {
        try {
            if (!user || !user.uid) {
                setAlertModal({
                    visible: true,
                    title: "Error",
                    message: "User not authenticated",
                    type: "error"
                });
                return;
            }

            // Check if canteen is selected
            if (!selectedCanteen) {
                setAlertModal({
                    visible: true,
                    title: "Error",
                    message: "Please select a canteen first",
                    type: "error"
                });
                return;
            }

            // Emoney minimum ₱100 (PayMongo requirement)
            if (paymentMethod === "gcash" && totalPrice < 100) {
                setAlertModal({
                    visible: true,
                    title: "Minimum Amount",
                    message: "Emoney payments require a minimum of ₱100.00. Please pay at the cashier instead.",
                    type: "warning"
                });
                return;
            }

            // Prepare items for new order - filter by selected canteen
            let itemsToOrder = [];
            if (purchase.items && purchase.items.length > 0) {
                itemsToOrder = purchase.items
                    .filter(item => item.canteenId === selectedCanteen)
                    .map(item => ({
                        // Map purchase item structure to order item structure
                        name: item.name,
                        quantity: item.quantity,
                        price: item.price,
                        canteenId: item.canteenId,
                        category: item.category || "Uncategorized",
                        image: item.image,
                        description: item.description
                    }));
            }

            if (itemsToOrder.length === 0) {
                setAlertModal({
                    visible: true,
                    title: "Error",
                    message: "No items from this canteen in the order",
                    type: "error"
                });
                return;
            }

            console.log("📦 Creating reorder with items:", itemsToOrder);

            // Create new order with the same items
            const order = await createPreOrder(
                user.uid,
                itemsToOrder,
                totalPrice,
                paymentMethod
            );

            console.log("✅ Order created successfully from purchase:", order.id);

            // Build item names string for confirmation
            const itemsText = itemsToOrder.map(item => `${item.name} x${item.quantity}`).join(", ");

            if (paymentMethod === "gcash") {
                // Emoney payment - show QR
                const qrPaymentData = await createQRPayment(
                    order.id,
                    totalPrice,
                    `Reorder: ${itemsText} from ${selectedCanteen}`
                );
                setPaymentQrData(qrPaymentData);
                setShowPaymentQRModal(true);
            } else {
                // Cashier payment
                setAlertModal({
                    visible: true,
                    title: "Order Confirmed",
                    message: `Reorder placed!\n\nItems: ${itemsText}\nTotal: ₱${totalPrice.toFixed(2)}\n\nPayment Method: Pay at Cashier\n\nOrder ID: ${order.id.slice(0, 8)}\nStatus: ${order.paymentStatus}\n\nYour order has been sent to the canteen.`,
                    type: "success"
                });
            }
        } catch (error) {
            console.error("❌ Error creating reorder:", error);
            setAlertModal({
                visible: true,
                title: "Error",
                message: "Failed to place order: " + (error.message || "Unknown error"),
                type: "error"
            });
        }
    };

    const renderQRModal = () => (
        <Modal
            visible={qrModalVisible}
            transparent
            animationType="fade"
            onRequestClose={() => {
                setQrModalVisible(false);
                setTimeout(() => setSelectedOrderForQR(null), 300);
            }}
        >
            <View style={styles.modalOverlay}>
                <View style={[styles.qrModalContent, { backgroundColor: colors.background }]}>
                    <TouchableOpacity
                        style={styles.qrCloseButton}
                        onPress={() => {
                            setQrModalVisible(false);
                            setTimeout(() => setSelectedOrderForQR(null), 300);
                        }}
                    >
                        <Ionicons name="close" size={28} color={colors.text} />
                    </TouchableOpacity>

                    {selectedOrderForQR && qrModalVisible && (
                        <>
                            <Text style={[styles.qrModalTitle, { color: colors.text }]}>
                                Order QR Code
                            </Text>

                            <View style={styles.qrCodeContainer}>
                                <QRCode
                                    value={`MMSU_ORDER: ${selectedOrderForQR.id}`}
                                    size={250}
                                    backgroundColor="white"
                                    color="black"
                                />
                            </View>

                            <View style={[styles.qrOrderDetails, { borderColor: colors.divider }]}>
                                <Text style={[styles.qrOrderId, { color: colors.text }]}>
                                    Order #{selectedOrderForQR.id.slice(0, 8)}
                                </Text>
                                <Text style={[styles.qrOrderDate, { color: colors.textSecondary }]}>
                                    {new Date(selectedOrderForQR.createdAt).toLocaleDateString()}
                                </Text>
                                <Text style={[styles.qrOrderItems, { color: colors.textSecondary }]}>
                                    {selectedOrderForQR.items?.length || 0} item(s)
                                </Text>
                                <Text style={[styles.qrOrderTotal, { color: colors.accentGreen }]}>
                                    Total: ₱{selectedOrderForQR.items
                                        .filter((item) => item.canteenId === selectedCanteen)
                                        .reduce((sum, item) => sum + item.price * item.quantity, 0)
                                        .toFixed(2)}
                                </Text>
                                <Text style={[styles.qrOrderStatus, { color: "#dc3545" }]}>
                                    Status: {selectedOrderForQR.paymentStatus}
                                </Text>
                            </View>

                            <Text style={[styles.qrInstructions, { color: colors.textSecondary }]}>
                                Show this QR code to the cashier to complete your order
                            </Text>
                        </>
                    )}
                </View>
            </View>
        </Modal>
    );

    const renderPreOrders = () => {
        if (loading) {
            return (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.accentGreen} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading orders...</Text>
                </View>
            );
        }

        // Use selectedCanteen from CartContext (synced in real-time when canteen changes in Header)
        const currentCanteen = selectedCanteen || "CAFSD";
        console.log("🔍 Filtering pre-orders for canteen:", currentCanteen, "Total orders:", orders.length, "Source: CartContext");

        // Filter orders: show unpaid orders + paid orders until picked up
        const filteredOrders = orders.filter((order) => {
            // For cashier payments: hide immediately when paid (no preparation workflow)
            if (order.paymentMethod === "cashier" && order.paymentStatus === "Paid") {
                console.log("🔽 Cashier order", order.id.slice(0, 8), "filtered out - already paid");
                return false;
            }

            // For other payment methods:
            // Show orders if:
            // 1. Not yet paid (To Be Paid, Pending Payment), OR
            // 2. Paid but not picked up yet (status !== "Picked Up")
            const isPendingPayment = order.paymentStatus !== "Paid";
            const isPaidButNotPickedUp = order.paymentStatus === "Paid" &&
                order.status !== "Picked Up";

            if (!isPendingPayment && !isPaidButNotPickedUp) {
                console.log("🔽 Order", order.id.slice(0, 8), "filtered out. Status:", order.paymentStatus, "| Order Status:", order.status);
                return false;
            }

            // Check if order has items from selected canteen
            const hasMatchingItem = order.items && order.items.some((item) => item.canteenId === currentCanteen);
            if (!hasMatchingItem && order.items) {
                console.log("🔽 Order", order.id.slice(0, 8), "filtered out. Items canteens:", order.items.map(i => i.canteenId));
            }
            return hasMatchingItem;
        });
        console.log("✅ Filtered pre-orders for", currentCanteen, ":", filteredOrders.length);

        if (filteredOrders.length === 0) {
            return (
                <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No pre-orders yet for {currentCanteen || "your canteen"}</Text>
                    <Text style={[styles.subText, { color: colors.textSecondary }]}>Orders update automatically when status changes</Text>
                </View>
            );
        }

        return (
            <ScrollView
                contentContainerStyle={styles.listContent}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { }} />}
            >
                {filteredOrders.map((order) => {
                    // Determine display status
                    let displayStatus = order.paymentStatus || "To Be Paid";
                    let statusColor = "#dc3545"; // Default red for unpaid

                    if (order.paymentStatus === "Paid") {
                        statusColor = colors.accentGreen;
                        // Different status display for cashier vs emoney payments
                        if (order.paymentMethod === "cashier") {
                            // Cashier payments skip preparation workflow
                            displayStatus = order.status === "Picked Up" ? "Paid" : "Paid | Preparing";
                        } else {
                            // Emoney payments show full preparation workflow
                            if (order.status === "Ready") {
                                displayStatus = "Paid | Ready for Pickup";
                            } else if (order.status === "Picked Up") {
                                displayStatus = "Paid | Picked Up";
                            } else {
                                displayStatus = "Paid | Preparing";
                            }
                        }
                    } else if (order.paymentStatus === "Pending Payment") {
                        statusColor = "#f59e0b"; // Amber for pending
                    }

                    return (
                        <View key={order.id} style={[styles.orderCard, { backgroundColor: colors.backgroundSecondary }]}>
                            <View style={styles.orderHeader}>
                                <Text style={[styles.orderId, { color: colors.text }]}>Order #{order.id.slice(0, 8)}</Text>
                                <Text
                                    style={[
                                        styles.paymentStatus,
                                        { color: statusColor },
                                    ]}
                                >
                                    {displayStatus}
                                </Text>
                            </View>
                            <Text style={[styles.orderDate, { color: colors.textSecondary }]}>
                                {new Date(order.createdAt).toLocaleDateString()}
                            </Text>

                            {/* Display ordered items/snacks - only from selected canteen */}
                            <View style={styles.itemsContainer}>
                                <Text style={[styles.itemsLabel, { color: colors.text }]}>Items:</Text>
                                {order.items && order.items.length > 0 ? (
                                    order.items
                                        .filter((item) => item.canteenId === selectedCanteen)
                                        .map((item, index) => (
                                            <View key={index} style={styles.itemRow}>
                                                <Text style={[styles.itemName, { color: colors.text }]}>
                                                    {item.name} x{item.quantity} @ ₱{item.price.toFixed(2)} each
                                                </Text>
                                                <Text style={[styles.itemPrice, { color: colors.accentGreen }]}>
                                                    ₱{(item.price * item.quantity).toFixed(2)}
                                                </Text>
                                            </View>
                                        ))
                                ) : (
                                    <Text style={[styles.noItems, { color: colors.textSecondary }]}>No items</Text>
                                )}
                            </View>

                            {/* Calculate total for only items from selected canteen */}
                            {(() => {
                                const canteenItemsTotal = order.items
                                    .filter((item) => item.canteenId === selectedCanteen)
                                    .reduce((sum, item) => sum + item.price * item.quantity, 0);
                                return (
                                    <Text style={[styles.orderTotal, { color: colors.accentGreen }]}>
                                        Total: ₱{canteenItemsTotal.toFixed(2)}
                                    </Text>
                                );
                            })()}
                            <Text style={[styles.paymentMethod, { color: colors.textSecondary }]}>
                                Payment: {order.paymentMethod === "cashier" ? "Pay at Cashier" : "Emoney"}
                            </Text>
                            <View style={styles.buttonRow}>
                                {!(order.paymentMethod === "gcash" && order.paymentStatus === "Paid" && order.status !== "Ready" && order.status !== "Picked Up") && (
                                    <TouchableOpacity
                                        style={[styles.qrcodeButton, { backgroundColor: colors.softHighlight, flex: 1 }]}
                                        onPress={() => {
                                            setSelectedOrderForQR(order);
                                            setQrModalVisible(true);
                                        }}
                                    >
                                        <Text style={[styles.qrcodeButtonText, { color: colors.text }]}>QRcode</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    style={[styles.viewButton, { backgroundColor: colors.buttonPrimary, flex: 1 }]}
                                    onPress={() => {
                                        setSelectedOrder(order);
                                        setDetailsModalVisible(true);
                                    }}
                                >
                                    <Text style={[styles.viewButtonText, { color: colors.buttonText }]}>View Details</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    );
                })}
            </ScrollView>
        );
    };

    const renderPurchases = () => {
        if (loading) {
            return (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.accentGreen} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading purchases...</Text>
                </View>
            );
        }

        // Use selectedCanteen from CartContext (synced in real-time when canteen changes in Header)
        const currentCanteen = selectedCanteen || "CAFSD";
        console.log("?? Filtering purchases for canteen:", currentCanteen, "Total purchases:", purchases.length, "Source: CartContext");

        // Filter purchases based on selected canteen
        const filteredPurchases = purchases.filter((purchase) => {
            // Purchases can be individual items or orders with items array
            if (purchase.items && Array.isArray(purchase.items)) {
                // Order-type purchase with items array
                const hasMatchingItem = purchase.items.some((item) => item.canteenId === currentCanteen);
                if (!hasMatchingItem) {
                    console.log("? Purchase", purchase.id.slice(0, 8), "filtered out. Items canteens:", purchase.items.map(i => i.canteenId));
                }
                return hasMatchingItem;
            } else if (purchase.canteenId) {
                // Individual item purchase with top-level canteenId
                const match = purchase.canteenId === currentCanteen;
                if (!match) {
                    console.log(`?? Purchase ${purchase.id.slice(0, 8)}: canteen = '${purchase.canteenId}' vs selected = '${currentCanteen}' MISMATCH`);
                }
                return match;
            }
            // If no canteenId info, show it (fallback)
            console.log("?? Purchase", purchase.id.slice(0, 8), "has NO canteenId field, showing anyway");
            return true;
        });
        console.log("? Filtered purchases for", currentCanteen, ":", filteredPurchases.length);

        if (filteredPurchases.length === 0) {
            return (
                <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No purchases yet for {currentCanteen || "your canteen"}</Text>
                    <Text style={[styles.subText, { color: colors.textSecondary }]}>Your purchase history will appear here</Text>
                </View>
            );
        }

        return (
            <ScrollView
                contentContainerStyle={styles.listContent}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { }} />}
            >
                {filteredPurchases.map((purchase) => {
                    return (
                        <View key={purchase.id} style={[styles.orderCard, { backgroundColor: colors.backgroundSecondary }]}>
                            <View style={styles.orderHeader}>
                                <Text style={[styles.orderId, { color: colors.text }]}>Order #{purchase.id.slice(0, 8)}</Text>
                                <Text style={[styles.paymentStatus, { color: colors.accentGreen }]}>Completed</Text>
                            </View>
                            <Text style={[styles.orderDate, { color: colors.textSecondary }]}>
                                {purchase.purchasedAt && !isNaN(new Date(purchase.purchasedAt)) ? new Date(purchase.purchasedAt).toLocaleDateString() : "Date unavailable"}
                            </Text>

                            {/* Display purchased items */}
                            <View style={styles.itemsContainer}>
                                <Text style={[styles.itemsLabel, { color: colors.text }]}>Items:</Text>
                                {purchase.items && purchase.items.length > 0 ? (
                                    purchase.items
                                        .filter((item) => item.canteenId === selectedCanteen)
                                        .map((item, index) => (
                                            <View key={index} style={styles.itemRow}>
                                                <Text style={[styles.itemName, { color: colors.text }]}>
                                                    {item.name} x{item.quantity} @ ₱{item.price.toFixed(2)} each
                                                </Text>
                                                <Text style={[styles.itemPrice, { color: colors.accentGreen }]}>
                                                    ₱{(item.price * item.quantity).toFixed(2)}
                                                </Text>
                                            </View>
                                        ))
                                ) : (
                                    <View style={styles.itemRow}>
                                        <Text style={[styles.itemName, { color: colors.text }]}>
                                            {purchase.snackName || "Snack"} x{purchase.quantity} @ ₱{purchase.price.toFixed(2)} each
                                        </Text>
                                        <Text style={[styles.itemPrice, { color: colors.accentGreen }]}>
                                            ₱{(purchase.price * purchase.quantity).toFixed(2)}
                                        </Text>
                                    </View>
                                )}
                            </View>

                            {/* Calculate total */}
                            {(() => {
                                let total = purchase.totalPrice;
                                if (purchase.items && purchase.items.length > 0) {
                                    total = purchase.items
                                        .filter((item) => item.canteenId === selectedCanteen)
                                        .reduce((sum, item) => sum + item.price * item.quantity, 0);
                                }
                                return (
                                    <Text style={[styles.orderTotal, { color: colors.accentGreen }]}>
                                        Total: ₱{total.toFixed(2)}
                                    </Text>
                                );
                            })()}

                            <Text style={[styles.paymentMethod, { color: colors.textSecondary }]}>
                                Canteen: {purchase.canteenId || "Unknown"}
                            </Text>

                            <View style={styles.buttonRow}>
                                <TouchableOpacity
                                    style={[styles.buyAgainButton, { backgroundColor: colors.buttonPrimary, flex: 1 }]}
                                    onPress={() => handleBuyAgain(purchase)}
                                >
                                    <Text style={[styles.viewButtonText, { color: colors.buttonText }]}>Order Again</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.viewButton, { backgroundColor: colors.buttonPrimary, flex: 1 }]}
                                    onPress={() => {
                                        setSelectedOrder(purchase);
                                        setDetailsModalVisible(true);
                                    }}
                                >
                                    <Text style={[styles.viewButtonText, { color: colors.buttonText }]}>View Details</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    );
                })}
            </ScrollView>
        );
    };

    const renderAnalytics = () => {
        // Get 6-month data for chart (all canteens)
        const monthlyData = aggregateExpensesByMonth(purchases);

        // Get recommendations (per selected canteen)
        const { snacks: recommendedSnacks, dailyBudget } = getRecommendedSnacks(
            purchases,
            snacks,
            selectedCanteen
        );

        const screenWidth = Dimensions.get('window').width;

        return (
            <ScrollView contentContainerStyle={styles.analyticsContent}>
                {/* Monthly Expense Chart */}
                <View style={[styles.chartContainer, { backgroundColor: colors.backgroundSecondary }]}>
                    <Text style={[styles.chartTitle, { color: colors.text }]}>6-Month Expense Trend</Text>
                    <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>All Canteens</Text>
                    <LineChart
                        data={{
                            labels: monthlyData.map(m => m.label),
                            datasets: [{
                                data: monthlyData.map(m => m.total || 0.01)
                            }]
                        }}
                        width={screenWidth - 60}
                        height={220}
                        chartConfig={{
                            backgroundColor: colors.backgroundSecondary,
                            backgroundGradientFrom: colors.backgroundSecondary,
                            backgroundGradientTo: colors.backgroundSecondary,
                            decimalPlaces: 0,
                            color: (opacity = 1) => colors.accentGreen,
                            labelColor: (opacity = 1) => colors.textSecondary,
                            style: {
                                borderRadius: 8
                            },
                            propsForDots: {
                                r: "4",
                                strokeWidth: "2",
                                stroke: colors.accentGreen
                            }
                        }}
                        bezier
                        style={styles.chart}
                    />
                </View>

                {/* Recommended Snacks */}
                {recommendedSnacks.length > 0 && (
                    <View style={styles.recommendedSection}>
                        <View style={styles.recommendedHeader}>
                            <Text style={[styles.recommendedTitle, { color: colors.text }]}>
                                Recommended For You
                            </Text>
                            {dailyBudget > 0 && (
                                <Text style={[styles.budgetLabel, { color: colors.textSecondary }]}>
                                    Daily Budget: ₱{dailyBudget.toFixed(2)}
                                </Text>
                            )}
                        </View>
                        <Text style={[styles.recommendedSubtitle, { color: colors.textSecondary }]}>
                            {dailyBudget > 0
                                ? `Based on your spending habits • ${selectedCanteen}`
                                : `Best value picks • ${selectedCanteen}`
                            }
                        </Text>
                        <FlatList
                            data={recommendedSnacks}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={styles.recommendedList}
                            renderItem={({ item }) => (
                                <View style={[styles.recommendedCard, { backgroundColor: colors.backgroundSecondary }]}>
                                    {item.image ? (
                                        <Image source={{ uri: item.image }} style={styles.recommendedImage} />
                                    ) : (
                                        <View style={[styles.recommendedImagePlaceholder, { backgroundColor: colors.borderAccent }]}>
                                            <Ionicons name="fast-food-outline" size={28} color={colors.textSecondary} />
                                        </View>
                                    )}
                                    <Text style={[styles.recommendedName, { color: colors.text }]} numberOfLines={2}>
                                        {item.name}
                                    </Text>
                                    <Text style={[styles.recommendedPrice, { color: colors.accentGreen }]}>
                                        ₱{item.price.toFixed(2)}
                                    </Text>
                                    {item.frequency > 0 && (
                                        <Text style={[styles.frequencyBadge, { color: colors.textSecondary }]}>
                                            Bought {item.frequency}x
                                        </Text>
                                    )}
                                    <TouchableOpacity
                                        style={[styles.addToCartBtnSmall, { backgroundColor: colors.buttonPrimary }]}
                                        onPress={() => {
                                            addToCart(item, 1);
                                            setToast({
                                                visible: true,
                                                message: `${item.name} added to cart`,
                                                type: "success",
                                            });
                                        }}
                                    >
                                        <Text style={[styles.addToCartBtnText, { color: colors.buttonText }]}>+ Cart</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        />
                    </View>
                )}
            </ScrollView>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background, overflow: 'hidden' }]}>
            {/* Background Decorations */}
            <View style={{ position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: colors.accentGreen, opacity: 0.15, zIndex: 0 }} />
            <View style={{ position: 'absolute', bottom: -50, left: -80, width: 200, height: 200, borderRadius: 100, backgroundColor: colors.accentGreen, opacity: 0.15, zIndex: 0 }} />
            <View style={[styles.profileContainer, { backgroundColor: colors.backgroundSecondary }]}>
                {profileImage && (
                    <Image
                        source={{ uri: profileImage }}
                        style={styles.profileAvatar}
                    />
                )}
                {!profileImage && (
                    <View style={[styles.profileAvatarPlaceholder, { backgroundColor: colors.accentGreen, opacity: 0.2 }]}>
                        <Ionicons name="person" size={40} color={colors.accentGreen} />
                    </View>
                )}
                <View style={styles.profileInfo}>
                    <Text style={[styles.profileText, { color: colors.text }]}>{userProfile?.email || user?.email}</Text>
                    {userProfile?.username && (
                        <Text style={[styles.profileSubtext, { color: colors.textSecondary }]}>Username: {userProfile.username}</Text>
                    )}
                    {userProfile?.studentNumber && (
                        <Text style={[styles.profileSubtext, { color: colors.textSecondary }]}>Student #: {userProfile.studentNumber}</Text>
                    )}
                </View>
                <TouchableOpacity style={styles.settingsButton} onPress={() => router.push('/settings')}>
                    <Ionicons name="settings-outline" size={24} color={colors.accentGreen} />
                </TouchableOpacity>
            </View>

            <View style={[styles.tabContainer, { borderBottomColor: colors.divider }]}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === "preorder" && [styles.activeTab, { borderBottomColor: colors.accentGreen }]]}
                    onPress={() => setActiveTab("preorder")}
                >
                    <Text
                        style={[
                            styles.tabText,
                            { color: colors.textSecondary },
                            activeTab === "preorder" && [styles.activeTabText, { color: colors.accentGreen }],
                        ]}
                    >
                        Pre-Orders
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === "purchases" && [styles.activeTab, { borderBottomColor: colors.accentGreen }]]}
                    onPress={() => setActiveTab("purchases")}
                >
                    <Text
                        style={[
                            styles.tabText,
                            { color: colors.textSecondary },
                            activeTab === "purchases" && [styles.activeTabText, { color: colors.accentGreen }],
                        ]}
                    >
                        Purchases
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === "analytics" && [styles.activeTab, { borderBottomColor: colors.accentGreen }]]}
                    onPress={() => setActiveTab("analytics")}
                >
                    <Text
                        style={[
                            styles.tabText,
                            { color: colors.textSecondary },
                            activeTab === "analytics" && [styles.activeTabText, { color: colors.accentGreen }],
                        ]}
                    >
                        Analytics
                    </Text>
                </TouchableOpacity>
            </View>

            <View style={styles.contentContainer}>
                {activeTab === "preorder" && renderPreOrders()}
                {activeTab === "purchases" && renderPurchases()}
                {activeTab === "analytics" && renderAnalytics()}
                {/* Order Details Modal */}
                {renderOrderDetailsModal()}
                {/* QR Code Modal */}
                {renderQRModal()}
            </View>
            {/* QR Payment Modal (for Emoney payments) */}
            <QRPaymentModal
                visible={showPaymentQRModal}
                qrData={paymentQrData}
                onClose={() => {
                    setShowPaymentQRModal(false);
                    setPaymentQrData(null);
                }}
                onPaymentConfirmed={() => {
                    setShowPaymentQRModal(false);
                    setPaymentQrData(null);
                    setAlertModal({
                        visible: true,
                        title: "Success",
                        message: "Payment received! Your order is confirmed.",
                        type: "success"
                    });
                }}
            />
            <ConfirmationModal
                visible={confirmationModal.visible}
                title={confirmationModal.title}
                message={confirmationModal.message}
                options={confirmationModal.options}
                colors={colors}
            />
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
            <ConfirmationModal
                visible={cancelOrderConfirmModal.visible}
                title={cancelOrderConfirmModal.title}
                message={cancelOrderConfirmModal.message}
                options={cancelOrderConfirmModal.options}
                colors={colors}
            />
            {/* Digital Receipt Modal */}
            <DigitalReceiptModal
                visible={receiptModalVisible}
                onClose={() => setReceiptModalVisible(false)}
                order={selectedOrder}
            />
        </View>
    );
}

const baseStyles = StyleSheet.create({
    container: {
        flex: 1,
    },
    profileContainer: {
        paddingVertical: 20,
        paddingHorizontal: 15,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
    },
    profileAvatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: "#f0f0f0",
        resizeMode: "cover",
    },
    profileAvatarPlaceholder: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: "center",
        alignItems: "center",
    },
    profileInfo: {
        flex: 1,
    },
    profileText: {
        fontSize: 16,
        fontWeight: "bold",
    },
    profileSubtext: {
        fontSize: 12,
        marginTop: 4,
    },
    settingsButton: {
        padding: 8,
        marginLeft: 10,
    },
    tabContainer: {
        flexDirection: "row",
        borderBottomWidth: 1,
    },
    tab: {
        flex: 1,
        paddingVertical: 12,
        alignItems: "center",
    },
    activeTab: {
        borderBottomWidth: 3,
    },
    tabText: {
        fontSize: 14,
        fontWeight: "600",
    },
    activeTabText: {},
    contentContainer: {
        flex: 1,
    },
    listContent: {
        padding: 10,
    },
    emptyText: {
        fontSize: 16,
        textAlign: "center",
        marginTop: 20,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 40,
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 40,
    },
    refreshButton: {
        marginTop: 20,
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 8,
    },
    refreshButtonText: {
        fontSize: 14,
        fontWeight: "600",
    },
    orderCard: {
        marginBottom: 10,
        padding: 15,
        borderRadius: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 3,
    },
    orderHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    orderId: {
        fontSize: 16,
        fontWeight: "bold",
    },
    paymentStatus: {
        fontSize: 14,
        fontWeight: "bold",
    },
    orderDate: {
        fontSize: 12,
        marginBottom: 5,
    },
    orderTotal: {
        fontSize: 16,
        fontWeight: "bold",
        marginBottom: 10,
    },
    viewButton: {
        paddingVertical: 8,
        borderRadius: 5,
        alignItems: "center",
    },
    viewButtonText: {
        fontWeight: "bold",
    },
    buttonRow: {
        flexDirection: "row",
        gap: 10,
        marginTop: 10,
    },
    qrcodeButton: {
        paddingVertical: 8,
        borderRadius: 5,
        alignItems: "center",
    },
    qrcodeButtonText: {
        fontWeight: "bold",
    },
    qrModalContent: {
        width: "90%",
        borderRadius: 20,
        padding: 24,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
    },
    qrCloseButton: {
        alignSelf: "flex-end",
        width: 36,
        height: 36,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 8,
    },
    qrModalTitle: {
        fontSize: 22,
        fontWeight: "bold",
        marginBottom: 24,
        textAlign: "center",
    },
    qrCodeContainer: {
        padding: 20,
        backgroundColor: "white",
        borderRadius: 16,
        marginBottom: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    qrOrderDetails: {
        width: "100%",
        alignItems: "center",
        marginBottom: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "transparent",
    },
    qrOrderId: {
        fontSize: 18,
        fontWeight: "700",
        marginBottom: 4,
    },
    qrOrderDate: {
        fontSize: 13,
        marginBottom: 4,
    },
    qrOrderItems: {
        fontSize: 13,
        marginBottom: 4,
    },
    qrOrderTotal: {
        fontSize: 18,
        fontWeight: "bold",
        marginTop: 8,
        marginBottom: 4,
    },
    qrOrderStatus: {
        fontSize: 14,
        fontWeight: "600",
        marginTop: 4,
    },
    qrInstructions: {
        fontSize: 12,
        textAlign: "center",
        fontStyle: "italic",
        paddingHorizontal: 16,
    },
    purchaseCard: {
        marginBottom: 10,
        padding: 15,
        borderRadius: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 3,
    },
    purchaseName: {
        fontSize: 16,
        fontWeight: "bold",
        marginBottom: 5,
    },
    purchaseDetails: {
        fontSize: 14,
        marginBottom: 5,
    },
    purchaseTotal: {
        fontSize: 14,
        fontWeight: "bold",
        marginBottom: 5,
    },
    purchaseDate: {
        fontSize: 12,
        marginBottom: 10,
    },
    buyAgainButton: {
        paddingVertical: 8,
        borderRadius: 5,
        alignItems: "center",
    },
    buyAgainText: {
        fontWeight: "bold",
    },
    analyticsContent: {
        padding: 15,
    },
    analyticsCard: {
        marginBottom: 15,
        padding: 20,
        borderRadius: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 3,
        alignItems: "center",
    },
    analyticsLabel: {
        fontSize: 14,
        marginBottom: 10,
    },
    analyticsValue: {
        fontSize: 28,
        fontWeight: "bold",
    },
    chartContainer: {
        marginTop: 10,
        marginBottom: 15,
        padding: 20,
        borderRadius: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 3,
        alignItems: "center",
    },
    chartTitle: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 5,
    },
    chartSubtitle: {
        fontSize: 12,
        marginBottom: 15,
    },
    chart: {
        marginVertical: 8,
        borderRadius: 8,
    },
    recommendedSection: {
        marginTop: 10,
        marginBottom: 15,
    },
    recommendedHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 5,
        paddingHorizontal: 5,
    },
    recommendedTitle: {
        fontSize: 18,
        fontWeight: "bold",
    },
    budgetLabel: {
        fontSize: 12,
        fontWeight: "600",
    },
    recommendedSubtitle: {
        fontSize: 12,
        marginBottom: 15,
        paddingHorizontal: 5,
    },
    recommendedList: {
        paddingHorizontal: 5,
        paddingBottom: 5,
    },
    recommendedCard: {
        width: 140,
        marginRight: 12,
        borderRadius: 12,
        overflow: "hidden",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    recommendedImage: {
        width: "100%",
        height: 110,
    },
    recommendedImagePlaceholder: {
        width: "100%",
        height: 110,
        justifyContent: "center",
        alignItems: "center",
    },
    recommendedName: {
        fontSize: 13,
        fontWeight: "600",
        paddingHorizontal: 10,
        paddingTop: 8,
        height: 42,
    },
    recommendedPrice: {
        fontSize: 15,
        fontWeight: "bold",
        paddingHorizontal: 10,
        paddingBottom: 4,
    },
    frequencyBadge: {
        fontSize: 10,
        fontStyle: "italic",
        paddingHorizontal: 10,
        paddingBottom: 4,
    },
    addToCartBtnSmall: {
        marginHorizontal: 10,
        marginBottom: 10,
        marginTop: 4,
        paddingVertical: 8,
        borderRadius: 6,
        alignItems: "center",
    },
    addToCartBtnText: {
        fontSize: 12,
        fontWeight: "bold",
    },
    itemsContainer: {
        marginVertical: 10,
        paddingVertical: 8,
        borderRadius: 5,
    },
    itemsLabel: {
        fontSize: 13,
        fontWeight: "600",
        marginBottom: 6,
    },
    itemRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 5,
        paddingHorizontal: 5,
        marginBottom: 4,
    },
    itemName: {
        fontSize: 12,
        flex: 1,
    },
    itemPrice: {
        fontSize: 12,
        fontWeight: "600",
        textAlign: "right",
    },
    noItems: {
        fontSize: 12,
        fontStyle: "italic",
    },
    paymentMethod: {
        fontSize: 12,
        marginBottom: 10,
    },
    detailsModalOverlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    detailsModalContent: {
        width: "90%",
        maxHeight: "80%",
        borderRadius: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
        overflow: "hidden",
    },
    detailsScrollContent: {
        padding: 20,
    },
    detailsCloseButton: {
        alignSelf: "flex-end",
        width: 40,
        height: 40,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 10,
        marginRight: -10,
    },
    detailsTitle: {
        fontSize: 22,
        fontWeight: "bold",
        marginBottom: 20,
        textAlign: "center",
    },
    detailsHeaderSection: {
        borderBottomWidth: 1,
        paddingBottom: 15,
        marginBottom: 15,
    },
    detailsInfoSection: {
        borderBottomWidth: 1,
        paddingBottom: 15,
        marginBottom: 15,
    },
    detailsItemsSection: {
        borderBottomWidth: 1,
        paddingBottom: 15,
        marginBottom: 15,
    },
    detailsPriceSection: {
        marginBottom: 20,
    },
    detailsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10,
    },
    detailsLabel: {
        fontSize: 13,
        fontWeight: "600",
        flex: 1,
    },
    detailsValue: {
        fontSize: 13,
        fontWeight: "500",
        flex: 1,
        textAlign: "right",
    },
    detailsSectionTitle: {
        fontSize: 15,
        fontWeight: "bold",
        marginBottom: 12,
    },
    detailsItemRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 8,
    },
    detailsItemInfo: {
        flex: 1,
    },
    detailsItemName: {
        fontSize: 13,
        fontWeight: "600",
        marginBottom: 4,
    },
    detailsItemQuantity: {
        fontSize: 11,
    },
    detailsItemPrice: {
        fontSize: 13,
        fontWeight: "bold",
        marginLeft: 10,
    },
    priceRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
    },
    totalRow: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 2,
    },
    priceLabel: {
        fontSize: 13,
        fontWeight: "500",
    },
    priceValue: {
        fontSize: 13,
        fontWeight: "600",
    },
    totalLabel: {
        fontSize: 15,
        fontWeight: "bold",
    },
    totalPrice: {
        fontSize: 18,
        fontWeight: "bold",
    },
    detailsButtonContainer: {
        flexDirection: "row",
        gap: 10,
        padding: 15,
        borderTopWidth: 1,
        borderTopColor: "transparent",
    },
    detailsButton: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
    },
    detailsButtonText: {
        fontWeight: "bold",
        fontSize: 13,
        textAlign: "center",
    },
    // Buy Again Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "center",
        alignItems: "center",
    },
    modalContent: {
        width: "85%",
        borderRadius: 16,
        padding: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
    },
    closeButton: {
        alignSelf: "flex-end",
        width: 36,
        height: 36,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 4,
    },
    modalSnackImage: {
        width: "100%",
        height: 180,
        borderRadius: 12,
        marginBottom: 12,
        resizeMode: "cover",
    },
    modalSnackName: {
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 4,
    },
    modalSnackPrice: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 8,
    },
    modalSnackDescription: {
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 10,
    },
    infoContainer: {
        marginVertical: 8,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "transparent",
    },
    infoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginVertical: 3,
    },
    infoLabel: {
        fontWeight: "600",
        fontSize: 12,
    },
    infoValue: {
        fontSize: 12,
    },
    quantityContainer: {
        marginVertical: 8,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "transparent",
    },
    quantityLabel: {
        fontSize: 13,
        fontWeight: "600",
        marginBottom: 6,
    },
    quantitySelector: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
    },
    quantityButton: {
        width: 38,
        height: 38,
        borderRadius: 8,
        justifyContent: "center",
        alignItems: "center",
    },
    quantityButtonText: {
        fontSize: 18,
        fontWeight: "bold",
    },
    quantityValue: {
        fontSize: 16,
        fontWeight: "bold",
        minWidth: 36,
        textAlign: "center",
    },
    totalPriceContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginVertical: 8,
        paddingVertical: 6,
        borderTopWidth: 1,
        borderColor: "transparent",
    },
    totalPriceLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
    totalPriceValue: {
        fontSize: 18,
        fontWeight: "bold",
    },
    modalButtonContainer: {
        flexDirection: "row",
        gap: 10,
        marginTop: 10,
    },
    modalButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: "center",
    },
    modalButtonText: {
        fontWeight: "bold",
        fontSize: 14,
    },
});
