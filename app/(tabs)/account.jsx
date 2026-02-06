import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { AuthContext } from "@/context/AuthContext";
import { logoutUser } from "@/services/authService";
import { getUserOrders, getUserPurchases, getUserProfile } from "@/services/firestoreService";
import { useRouter } from "expo-router";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

export default function AccountScreen() {
  const { user } = React.useContext(AuthContext);
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("preorder");
  const [orders, setOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      if (activeTab === "preorder") {
        console.log("📦 Fetching pre-orders for user:", user.uid);
        const ordersData = await getUserOrders(user.uid);
        console.log("✅ Fetched", ordersData.length, "pre-orders:", ordersData);
        setOrders(ordersData);
      } else if (activeTab === "purchases") {
        console.log("🛍️ Fetching purchases for user:", user.uid);
        const purchasesData = await getUserPurchases(user.uid);
        console.log("✅ Fetched", purchasesData.length, "purchases");
        setPurchases(purchasesData);
      }
    } catch (_error) {
      console.error("❌ Error fetching data:", _error);
      Alert.alert("Error", "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  }, [activeTab, user]);

  useEffect(() => {
    if (user) {
      fetchData();
      const fetchUserProfile = async () => {
        try {
          const profile = await getUserProfile(user.uid);
          setUserProfile(profile);
        } catch (error) {
          console.error("Error fetching user profile:", error);
        }
      };
      fetchUserProfile();
    }
  }, [user, activeTab, fetchData]);

  const handleLogout = async () => {
    try {
      await logoutUser();
      router.replace("/auth");
    } catch (_error) {
      Alert.alert("Error", "Failed to logout");
    }
  };

  const renderPreOrders = () => {
    if (loading) {
      return <ActivityIndicator size="large" color={colors.accentGreen} />;
    }

    if (orders.length === 0) {
      return <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No pre-orders yet</Text>;
    }

    return (
      <ScrollView contentContainerStyle={styles.listContent}>
        {orders.map((order) => (
          <View key={order.id} style={[styles.orderCard, { backgroundColor: colors.backgroundSecondary }]}>
            <View style={styles.orderHeader}>
              <Text style={[styles.orderId, { color: colors.text }]}>Order #{order.id.slice(0, 8)}</Text>
              <Text
                style={[
                  styles.paymentStatus,
                  {
                    color: order.paymentStatus === "Paid" ? colors.accentGreen : "#dc3545",
                  },
                ]}
              >
                {order.paymentStatus}
              </Text>
            </View>
            <Text style={[styles.orderDate, { color: colors.textSecondary }]}>
              {new Date(order.createdAt).toLocaleDateString()}
            </Text>

            {/* Display ordered items/snacks */}
            <View style={styles.itemsContainer}>
              <Text style={[styles.itemsLabel, { color: colors.text }]}>Items:</Text>
              {order.items && order.items.length > 0 ? (
                order.items.map((item, index) => (
                  <View key={index} style={styles.itemRow}>
                    <Text style={[styles.itemName, { color: colors.text }]}>
                      {item.name} x{item.quantity}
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

            <Text style={[styles.orderTotal, { color: colors.accentGreen }]}>
              Total: ₱{order.totalPrice.toFixed(2)}
            </Text>
            <Text style={[styles.paymentMethod, { color: colors.textSecondary }]}>
              Payment: {order.paymentMethod === "cashier" ? "💰 Pay at Cashier" : "📱 GCash"}
            </Text>
            <TouchableOpacity style={[styles.viewButton, { backgroundColor: colors.buttonPrimary }]}>
              <Text style={[styles.viewButtonText, { color: colors.buttonText }]}>View Details</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    );
  };

  const renderPurchases = () => {
    if (loading) {
      return <ActivityIndicator size="large" color={colors.accentGreen} />;
    }

    if (purchases.length === 0) {
      return <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No purchases yet</Text>;
    }

    return (
      <ScrollView contentContainerStyle={styles.listContent}>
        {purchases.map((purchase) => (
          <View key={purchase.id} style={[styles.purchaseCard, { backgroundColor: colors.backgroundSecondary }]}>
            <Text style={[styles.purchaseName, { color: colors.text }]}>Snack</Text>
            <Text style={[styles.purchaseDetails, { color: colors.textSecondary }]}>
              Qty: {purchase.quantity} | ₱{purchase.price.toFixed(2)} each
            </Text>
            <Text style={[styles.purchaseTotal, { color: colors.accentGreen }]}>
              Total: ₱{purchase.totalPrice.toFixed(2)}
            </Text>
            <Text style={[styles.purchaseDate, { color: colors.textSecondary }]}>
              {new Date(purchase.purchasedAt).toLocaleDateString()}
            </Text>
            <TouchableOpacity style={[styles.buyAgainButton, { backgroundColor: colors.buttonPrimary }]}>
              <Text style={[styles.buyAgainText, { color: colors.buttonText }]}>Buy Again</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    );
  };

  const renderAnalytics = () => {
    const monthlyExpense = purchases.reduce(
      (total, purchase) => total + purchase.totalPrice,
      0
    );

    return (
      <ScrollView contentContainerStyle={styles.analyticsContent}>
        <View style={[styles.analyticsCard, { backgroundColor: colors.backgroundSecondary }]}>
          <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Total Monthly Expense</Text>
          <Text style={[styles.analyticsValue, { color: colors.accentGreen }]}>₱{monthlyExpense.toFixed(2)}</Text>
        </View>
        <View style={[styles.analyticsCard, { backgroundColor: colors.backgroundSecondary }]}>
          <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Total Orders</Text>
          <Text style={[styles.analyticsValue, { color: colors.accentGreen }]}>{orders.length}</Text>
        </View>
        <View style={[styles.analyticsCard, { backgroundColor: colors.backgroundSecondary }]}>
          <Text style={[styles.analyticsLabel, { color: colors.textSecondary }]}>Total Purchases</Text>
          <Text style={[styles.analyticsValue, { color: colors.accentGreen }]}>{purchases.length}</Text>
        </View>
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.profileContainer, { backgroundColor: colors.backgroundSecondary }]}>
        <View style={styles.profileInfo}>
          <Text style={[styles.profileText, { color: colors.text }]}>{userProfile?.email || user?.email}</Text>
          {userProfile?.username && (
            <Text style={[styles.profileSubtext, { color: colors.textSecondary }]}>Username: {userProfile.username}</Text>
          )}
          {userProfile?.studentNumber && (
            <Text style={[styles.profileSubtext, { color: colors.textSecondary }]}>Student #: {userProfile.studentNumber}</Text>
          )}
        </View>
        <TouchableOpacity style={[styles.logoutButton, { backgroundColor: colors.accentGreen }]} onPress={handleLogout}>
          <Text style={[styles.logoutText, { color: colors.buttonText }]}>Logout</Text>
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileContainer: {
    paddingVertical: 20,
    paddingHorizontal: 15,
    flexDirection: "row",
    justifyContent: "space-between",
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
  logoutButton: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 5,
    marginLeft: 10,
  },
  logoutText: {
    fontWeight: "bold",
    fontSize: 14,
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
});
