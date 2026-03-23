import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Image,
  TextInput,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { subscribeToSnacksByCanteen, createPreOrder } from "@/services/firestoreService";
import { createQRPayment } from "@/services/paymentService";
import QRPaymentModal from "@/components/QRPaymentModal";
import AlertModal from "@/components/AlertModal";
import Toast from "@/components/Toast";
import ConfirmationModal, { ConfirmationOption } from "@/components/ConfirmationModal";
import { CartContext } from "@/context/CartContext";
import { AuthContext } from "@/context/AuthContext";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFontSize } from "@/context/FontSizeContext";
import { scaleStyles } from "@/utils/fontScale";

interface Snack {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  available: boolean;
  quantity: number;
  image: string;
  canteenId: string;
  createdAt?: any;
}

export default function HomeScreen() {
  const [snacks, setSnacks] = useState<Snack[]>([]);
  const [allSnacks, setAllSnacks] = useState<Snack[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSnack, setSelectedSnack] = useState<Snack | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [priceRange, setPriceRange] = useState({ min: 0, max: 1000 });
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrData, setQrData] = useState<any>(null);
  const [alertModal, setAlertModal] = useState({ visible: false, title: "", message: "", type: "info" as "success" | "error" | "info" | "warning" });
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" as "success" | "error" | "info" | "warning" });
  const [confirmationModal, setConfirmationModal] = useState({ visible: false, title: "", message: "", options: [] as ConfirmationOption[] });
  const { selectedCanteen, addToCart } = React.useContext(CartContext);
  const { user } = React.useContext(AuthContext);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { fontScale } = useFontSize();
  const styles = useMemo(() => scaleStyles(baseStyles, fontScale), [fontScale]);

  // Real-time listener for snacks - auto-updates when cashier changes availability
  useEffect(() => {
    if (!selectedCanteen) {
      setLoading(false);
      return;
    }

    setLoading(true);
    console.log("🔔 Setting up real-time snack listener for:", selectedCanteen);

    const unsubscribe = subscribeToSnacksByCanteen(selectedCanteen, (snacksData: Snack[]) => {
      setAllSnacks(snacksData);
      setSnacks(snacksData);
      setLoading(false);
    });

    return () => {
      console.log("🔔 Cleaning up snack listener for:", selectedCanteen);
      unsubscribe();
    };
  }, [selectedCanteen]);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = [...new Set(allSnacks.map(s => s.category))];
    return cats.filter(cat => cat);
  }, [allSnacks]);

  // Filter snacks based on search and filters
  useEffect(() => {
    let filtered = allSnacks;

    // Apply search filter
    if (searchText.trim()) {
      filtered = filtered.filter(snack =>
        snack.name.toLowerCase().includes(searchText.toLowerCase()) ||
        snack.description.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    // Apply category filter
    if (selectedCategory) {
      filtered = filtered.filter(snack => snack.category === selectedCategory);
    }

    // Apply price filter
    filtered = filtered.filter(snack =>
      snack.price >= priceRange.min && snack.price <= priceRange.max
    );

    setSnacks(filtered);
  }, [searchText, selectedCategory, priceRange, allSnacks]);



  const resetFilters = () => {
    setSearchText("");
    setSelectedCategory(null);
    setPriceRange({ min: 0, max: 1000 });
  };

  const handleAddToCart = (snack: Snack) => {
    addToCart(snack);
    setToast({
      visible: true,
      message: `${snack.name} added to cart`,
      type: "success",
    });
    setModalVisible(false);
  };

  const handleOrderNow = (snack: Snack) => {
    // Close the snack modal first (iOS doesn't support stacked modals)
    setModalVisible(false);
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
              proceedWithOrder(snack, "gcash");
            },
          },
          {
            text: "Pay at Cashier",
            onPress: () => {
              setConfirmationModal(prev => ({ ...prev, visible: false }));
              proceedWithOrder(snack, "cashier");
            },
            style: "muted",
          },
          {
            text: "Cancel",
            onPress: () => {
              setConfirmationModal(prev => ({ ...prev, visible: false }));
              setTimeout(() => {
                setModalVisible(true);
              }, 400);
            },
            style: "secondary",
          },
        ],
      });
    }, 400);
  };

  const proceedWithOrder = async (snack: Snack, paymentMethod: string) => {
    try {
      if (!user || !user.uid) {
        setAlertModal({
          visible: true,
          title: "Error",
          message: "User not authenticated",
          type: "error",
        });
        return;
      }

      // Verify snack has correct canteenId
      if (!snack.canteenId) {
        console.warn("⚠️ Snack missing canteenId:", snack.name);
        setAlertModal({
          visible: true,
          title: "Error",
          message: "Snack data is incomplete. Please try again.",
          type: "error",
        });
        return;
      }

      if (snack.canteenId !== selectedCanteen) {
        console.error("❌ Snack canteen mismatch:", { snackCanteen: snack.canteenId, selectedCanteen });
        setAlertModal({
          visible: true,
          title: "Error",
          message: "Snack is from a different canteen. Please select the correct canteen.",
          type: "error",
        });
        return;
      }

      const totalPrice = snack.price * selectedQuantity;
      console.log("📦 Creating order for snack:", snack.name, "Quantity:", selectedQuantity, "Canteen:", snack.canteenId, "Payment method:", paymentMethod);

      // Emoney minimum ₱100 (PayMongo requirement)
      if (paymentMethod === "gcash" && totalPrice < 100) {
        setAlertModal({
          visible: true,
          title: "Minimum Amount",
          message: "Emoney payments require a minimum of ₱100.00. Please increase quantity or pay at the cashier.",
          type: "warning",
        });
        return;
      }

      // Create order with selected quantity
      const order = await createPreOrder(
        user.uid,
        [{ ...snack, quantity: selectedQuantity }],
        totalPrice,
        paymentMethod
      );

      console.log("✅ Order created successfully:", order.id);

      if (paymentMethod === "gcash") {
        // Emoney payment - show QR
        const qrPaymentData = await createQRPayment(
          order.id,
          totalPrice,
          `Order ${snack.name} x${selectedQuantity} from ${selectedCanteen}`
        );
        setQrData(qrPaymentData);
        setShowQRModal(true);
        setModalVisible(false);
      } else {
        // Cashier payment
        setAlertModal({
          visible: true,
          title: "Order Confirmed",
          message: `Order for ${snack.name} x${selectedQuantity} (₱${totalPrice.toFixed(2)}) has been placed!\n\nPayment Method: Pay at Cashier\n\nOrder ID: ${order.id.slice(0, 8)}\nStatus: ${order.paymentStatus}\n\nYour order has been sent to the canteen.`,
          type: "success",
        });
        setModalVisible(false);
      }
    } catch (error) {
      console.error("❌ Error creating order:", error);
      setAlertModal({
        visible: true,
        title: "Error",
        message: "Failed to place order",
        type: "error",
      });
    }
  };

  const openSnackModal = (snack: Snack) => {
    setSelectedSnack(snack);
    setSelectedQuantity(1);
    setModalVisible(true);
  };

  const renderSnack = ({ item }: { item: Snack }) => (
    <TouchableOpacity
      style={[styles.snackBox, { backgroundColor: colors.backgroundSecondary }]}
      onPress={() => openSnackModal(item)}
    >
      <Image
        source={{ uri: item.image }}
        style={styles.snackImage}
      />
      <Text style={[styles.snackName, { color: colors.text }]} numberOfLines={2}>{item.name}</Text>
      <Text style={[styles.snackPrice, { color: colors.accentGreen }]}>₱{item.price.toFixed(2)}</Text>
      <Text style={[styles.snackCategory, { color: colors.textSecondary }]}>{item.category}</Text>
    </TouchableOpacity>
  );

  const renderSnackModal = () => (
    <Modal
      animationType="fade"
      transparent={true}
      visible={modalVisible}
      onRequestClose={() => setModalVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: colors.backgroundSecondary }]}>
          {selectedSnack && (
            <>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setModalVisible(false)}
              >
                <Ionicons name="close" size={28} color={colors.text} />
              </TouchableOpacity>

              <Image
                source={{ uri: selectedSnack.image }}
                style={styles.modalSnackImage}
              />

              <Text style={[styles.modalSnackName, { color: colors.text }]}>
                {selectedSnack.name}
              </Text>

              <Text style={[styles.modalSnackPrice, { color: colors.accentGreen }]}>
                ₱{selectedSnack.price.toFixed(2)}
              </Text>

              <Text style={[styles.modalSnackDescription, { color: colors.textSecondary }]}>
                {selectedSnack.description}
              </Text>

              <View style={[styles.infoContainer, { borderColor: colors.divider }]}>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: colors.text }]}>Category:</Text>
                  <Text style={[styles.infoValue, { color: colors.textSecondary }]}>
                    {selectedSnack.category}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: colors.text }]}>Available:</Text>
                  <Text style={[styles.infoValue, { color: colors.textSecondary }]}>
                    {selectedSnack.available ? "Yes" : "No"}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: colors.text }]}>Stock:</Text>
                  <Text style={[styles.infoValue, { color: colors.textSecondary }]}>
                    {selectedSnack.quantity} left
                  </Text>
                </View>
              </View>

              <View style={[styles.quantityContainer, { borderColor: colors.divider }]}>
                <Text style={[styles.quantityLabel, { color: colors.text }]}>Quantity:</Text>
                <View style={styles.quantitySelector}>
                  <TouchableOpacity
                    style={[styles.quantityButton, { backgroundColor: colors.borderAccent }]}
                    onPress={() => setSelectedQuantity(Math.max(1, selectedQuantity - 1))}
                  >
                    <Text style={[styles.quantityButtonText, { color: colors.text }]}>−</Text>
                  </TouchableOpacity>
                  <Text style={[styles.quantityValue, { color: colors.text }]}>{selectedQuantity}</Text>
                  <TouchableOpacity
                    style={[styles.quantityButton, { backgroundColor: colors.borderAccent }]}
                    onPress={() => setSelectedQuantity(selectedQuantity + 1)}
                  >
                    <Text style={[styles.quantityButtonText, { color: colors.text }]}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={[styles.totalPriceContainer, { borderColor: colors.divider }]}>
                <Text style={[styles.totalPriceLabel, { color: colors.textSecondary }]}>Total Price:</Text>
                <Text style={[styles.totalPriceValue, { color: colors.accentGreen }]}>
                  ₱{(selectedSnack.price * selectedQuantity).toFixed(2)}
                </Text>
              </View>

              <View style={styles.modalButtonContainer}>
                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: colors.buttonPrimary }]}
                  onPress={() => handleAddToCart(selectedSnack)}
                >
                  <Text style={[styles.modalButtonText, { color: colors.buttonText }]}>
                    Add to Cart
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: colors.accentGreen }]}
                  onPress={() => handleOrderNow(selectedSnack)}
                >
                  <Text style={[styles.modalButtonText, { color: colors.buttonText }]}>
                    Order Now
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );

  const renderFilterModal = () => (
    <Modal
      animationType="fade"
      transparent={true}
      visible={filterModalVisible}
      onRequestClose={() => setFilterModalVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.filterModalContent, { backgroundColor: colors.backgroundSecondary }]}>
          <View style={styles.filterHeader}>
            <Text style={[styles.filterHeaderText, { color: colors.text }]}>Filters</Text>
            <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
              <Ionicons name="close" size={28} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Price Range Filter */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterSectionTitle, { color: colors.text }]}>Price Range</Text>
              <View style={styles.priceInputRow}>
                <View style={styles.priceInput}>
                  <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Min</Text>
                  <TextInput
                    style={[styles.priceField, { color: colors.text, borderColor: colors.borderAccent }]}
                    placeholder="0"
                    keyboardType="numeric"
                    value={priceRange.min.toString()}
                    onChangeText={(val) => setPriceRange({ ...priceRange, min: parseInt(val) || 0 })}
                  />
                </View>
                <View style={styles.priceInput}>
                  <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Max</Text>
                  <TextInput
                    style={[styles.priceField, { color: colors.text, borderColor: colors.borderAccent }]}
                    placeholder="1000"
                    keyboardType="numeric"
                    value={priceRange.max.toString()}
                    onChangeText={(val) => setPriceRange({ ...priceRange, max: parseInt(val) || 1000 })}
                  />
                </View>
              </View>
              <Text style={[styles.priceDisplay, { color: colors.textSecondary }]}>
                ₱{priceRange.min} - ₱{priceRange.max}
              </Text>
            </View>

            {/* Category Filter */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterSectionTitle, { color: colors.text }]}>Category</Text>
              {categories.map((category) => (
                <TouchableOpacity
                  key={category}
                  style={[
                    styles.categoryOption,
                    selectedCategory === category && {
                      backgroundColor: colors.buttonPrimary,
                    },
                    { borderColor: colors.borderAccent }
                  ]}
                  onPress={() => setSelectedCategory(selectedCategory === category ? null : category)}
                >
                  <Text
                    style={[
                      styles.categoryOptionText,
                      { color: selectedCategory === category ? colors.buttonText : colors.text }
                    ]}
                  >
                    {category.charAt(0).toUpperCase() + category.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <View style={styles.filterButtonContainer}>
            <TouchableOpacity
              style={[styles.filterButton, { backgroundColor: colors.borderAccent }]}
              onPress={resetFilters}
            >
              <Text style={[styles.filterButtonText, { color: colors.text }]}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterButton, { backgroundColor: colors.buttonPrimary }]}
              onPress={() => setFilterModalVisible(false)}
            >
              <Text style={[styles.filterButtonText, { color: colors.buttonText }]}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accentGreen} />
      </View>
    );
  }

  if (!selectedCanteen) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.selectText, { color: colors.textSecondary }]}>Please select a canteen</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, overflow: 'hidden' }]}>
      {/* Background Decorations */}
      <View style={{ position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: colors.accentGreen, opacity: 0.15 }} />
      <View style={{ position: 'absolute', bottom: -50, left: -80, width: 200, height: 200, borderRadius: 100, backgroundColor: colors.accentGreen, opacity: 0.15 }} />
      {/* Search Bar and Filter */}
      <View style={[styles.searchFilterContainer, { backgroundColor: colors.backgroundSecondary }]}>
        <TextInput
          style={[styles.searchBar, { color: colors.text, borderColor: colors.borderAccent }]}
          placeholder="Search snacks..."
          placeholderTextColor={colors.textSecondary}
          value={searchText}
          onChangeText={setSearchText}
        />
        <TouchableOpacity
          style={[styles.searchFilterButton, { backgroundColor: colors.buttonPrimary }]}
          onPress={() => setFilterModalVisible(true)}
        >
          <Ionicons name="options-outline" size={20} color={colors.buttonText} />
        </TouchableOpacity>
      </View>

      {/* Active Filters Display */}
      {(searchText || selectedCategory || priceRange.min > 0 || priceRange.max < 1000) && (
        <View style={[styles.activeFiltersContainer, { backgroundColor: colors.backgroundSecondary }]}>
          {searchText && (
            <View style={[styles.filterTag, { backgroundColor: colors.buttonPrimary }]}>
              <Text style={[styles.filterTagText, { color: colors.buttonText }]}>
                {searchText}
              </Text>
            </View>
          )}
          {selectedCategory && (
            <View style={[styles.filterTag, { backgroundColor: colors.buttonPrimary }]}>
              <Text style={[styles.filterTagText, { color: colors.buttonText }]}>
                {selectedCategory}
              </Text>
            </View>
          )}
          {(priceRange.min > 0 || priceRange.max < 1000) && (
            <View style={[styles.filterTag, { backgroundColor: colors.buttonPrimary }]}>
              <Text style={[styles.filterTagText, { color: colors.buttonText }]}>
                ₱{priceRange.min}-₱{priceRange.max}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Snacks Grid */}
      {snacks.length > 0 ? (
        <FlatList
          data={snacks}
          renderItem={renderSnack}
          keyExtractor={(item) => item.id}
          numColumns={3}
          contentContainerStyle={styles.listContent}
        />
      ) : (
        <View style={styles.centerContainer}>
          <Text style={[styles.selectText, { color: colors.textSecondary }]}>
            No snacks found
          </Text>
        </View>
      )}

      {renderSnackModal()}
      {renderFilterModal()}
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
          setAlertModal({
            visible: true,
            title: "Success",
            message: "Payment received! Your order is confirmed.",
            type: "success",
          });
        }}
      />

      <AlertModal
        visible={alertModal.visible}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type as "success" | "error" | "info" | "warning"}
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
        visible={confirmationModal.visible}
        title={confirmationModal.title}
        message={confirmationModal.message}
        options={confirmationModal.options}
        colors={colors}
      />
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  searchFilterContainer: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  searchBar: {
    flex: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  searchFilterButton: {
    flex: 1,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  filterButtonIcon: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  filterButtonLabel: {
    fontSize: 18,
  },
  activeFiltersContainer: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexWrap: "wrap",
    gap: 8,
  },
  filterTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 4,
    marginBottom: 4,
  },
  filterTagText: {
    fontSize: 12,
    fontWeight: "600",
  },
  listContent: {
    padding: 8,
  },
  snackBox: {
    flex: 1,
    margin: 8,
    borderRadius: 12,
    padding: 12,
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
    alignItems: "center",
  },
  snackImage: {
    width: "100%",
    height: 120,
    borderRadius: 8,
    marginBottom: 8,
    resizeMode: "cover",
  },
  snackName: {
    fontSize: 14,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
  },
  snackPrice: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 4,
  },
  snackCategory: {
    fontSize: 11,
    textAlign: "center",
  },
  // Modal Styles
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
  filterModalContent: {
    width: "90%",
    maxHeight: "80%",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  filterHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  filterHeaderText: {
    fontSize: 20,
    fontWeight: "bold",
  },
  filterSection: {
    marginBottom: 20,
  },
  filterSectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 12,
  },
  priceInputRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 8,
  },
  priceInput: {
    flex: 1,
  },
  priceLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  priceField: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  priceDisplay: {
    fontSize: 12,
    textAlign: "center",
    fontWeight: "600",
  },
  categoryOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  categoryOptionText: {
    fontSize: 14,
    fontWeight: "500",
  },
  filterButtonContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  filterButtonText: {
    fontWeight: "bold",
    fontSize: 14,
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
  selectText: {
    fontSize: 18,
    textAlign: "center",
  },
});
