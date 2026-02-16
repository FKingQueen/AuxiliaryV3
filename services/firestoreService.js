import {
    getFirestore,
    collection,
    getDocs,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    addDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    onSnapshot,
} from "firebase/firestore";
import { app } from "./authService";

const db = getFirestore(app);

// Export db and firestore functions for use in other files
export { db, updateDoc, doc };

// Snacks Collection (Nested under Canteens)
export const getSnacksByCanteen = async (canteenId) => {
    try {
        const snacksRef = collection(db, "canteens", canteenId, "snacks");
        const querySnapshot = await getDocs(snacksRef);
        const snacks = [];
        querySnapshot.forEach((doc) => {
            snacks.push({ id: doc.id, canteenId: canteenId, ...doc.data() });
        });
        console.log("✅ Fetched", snacks.length, "snacks from", canteenId);
        return snacks;
    } catch (error) {
        throw error;
    }
};

export const getSnackById = async (snackId, canteenId) => {
    try {
        const docRef = doc(db, "canteens", canteenId, "snacks", snackId);
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
        throw error;
    }
};

export const getSnackByBarcode = async (barcode, canteenId) => {
    try {
        const snacksRef = collection(db, "canteens", canteenId, "snacks");
        const q = query(snacksRef, where("barcode", "==", barcode));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) return null;
        const snackDoc = querySnapshot.docs[0];
        return { id: snackDoc.id, canteenId, ...snackDoc.data() };
    } catch (error) {
        console.error("❌ Error fetching snack by barcode:", error);
        throw error;
    }
};

export const getAllSnacks = async () => {
    try {
        const allSnacks = [];
        const canteensRef = collection(db, "canteens");
        const canteensSnapshot = await getDocs(canteensRef);

        for (const canteenDoc of canteensSnapshot.docs) {
            const snacksRef = collection(db, "canteens", canteenDoc.id, "snacks");
            const snacksSnapshot = await getDocs(snacksRef);

            snacksSnapshot.forEach((snackDoc) => {
                allSnacks.push({ id: snackDoc.id, canteenId: canteenDoc.id, ...snackDoc.data() });
            });
        }

        return allSnacks;
    } catch (error) {
        throw error;
    }
};

// Canteens Collection
export const getAllCanteens = async () => {
    try {
        const querySnapshot = await getDocs(collection(db, "canteens"));
        const canteens = [];
        querySnapshot.forEach((doc) => {
            canteens.push({ id: doc.id, ...doc.data() });
        });
        return canteens;
    } catch (error) {
        throw error;
    }
};

export const getCanteenById = async (canteenId) => {
    try {
        const docRef = doc(db, "canteens", canteenId);
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
        throw error;
    }
};

// Orders Collection
export const createPreOrder = async (userId, items, totalPrice, paymentMethod) => {
    try {
        // Ensure all items have required fields - this is critical for order creation
        const processedItems = items.map(item => {
            if (!item.canteenId) {
                console.warn("⚠️ Item missing canteenId:", item.name || item.id);
            }
            return {
                ...(item.id && { id: item.id }), // Only include id if it exists
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                category: item.category || "Uncategorized",
                canteenId: item.canteenId || "UNKNOWN", // Fallback to UNKNOWN if missing
                ...(item.image && { image: item.image }),
                ...(item.description && { description: item.description }),
            };
        });

        const orderData = {
            userId,
            items: processedItems,
            totalPrice,
            paymentMethod,
            paymentStatus: paymentMethod === "cashier" ? "To Be Paid" : "Pending Payment",
            createdAt: new Date().toISOString(),
            status: "pending",
        };
        console.log("📋 Creating order with data:", {
            userId,
            itemsCount: processedItems.length,
            totalPrice,
            paymentMethod,
            canteenIds: processedItems.map(i => i.canteenId)
        });
        const docRef = await addDoc(collection(db, "orders"), orderData);
        console.log("✅ Order created successfully with ID:", docRef.id, "Payment Status:", orderData.paymentStatus);
        return { id: docRef.id, ...orderData };
    } catch (error) {
        console.error("❌ Error creating order:", error);
        throw error;
    }
};

export const getUserOrders = async (userId) => {
    try {
        if (!userId) {
            console.warn("⚠️ getUserOrders called with empty userId:", userId);
            return [];
        }
        console.log("🔍 Querying orders for userId:", userId);
        const q = query(
            collection(db, "orders"),
            where("userId", "==", userId)
        );
        const querySnapshot = await getDocs(q);
        console.log("📊 Query returned snapshot with size:", querySnapshot.size);
        const orders = [];
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            console.log("📄 Order doc:", doc.id, data);
            orders.push({ id: doc.id, ...data });
        });
        // Sort by createdAt descending in JavaScript instead of Firestore
        orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        console.log("✅ Retrieved", orders.length, "orders from Firebase:", orders);
        return orders;
    } catch (error) {
        console.error("❌ Error fetching user orders:", error.code, error.message, error);
        throw error;
    }
};

export const updateOrderStatus = async (orderId, status, paymentStatus) => {
    try {
        const orderRef = doc(db, "orders", orderId);
        await updateDoc(orderRef, { status, paymentStatus });
    } catch (error) {
        throw error;
    }
};

export const deleteOrder = async (orderId) => {
    try {
        const orderRef = doc(db, "orders", orderId);
        await deleteDoc(orderRef);
        console.log("✅ Order deleted successfully:", orderId);
    } catch (error) {
        console.error("❌ Error deleting order:", error);
        throw error;
    }
};

// Purchases Collection
export const createPurchase = async (userId, snackId, quantity, price, totalPrice, canteenId) => {
    try {
        const purchaseData = {
            userId,
            snackId,
            quantity,
            price,
            totalPrice,
            canteenId: canteenId || "UNKNOWN", // Store canteen info for filtering
            purchasedAt: new Date().toISOString(),
        };
        const docRef = await addDoc(collection(db, "purchases"), purchaseData);
        console.log("🛍️ Purchase created:", docRef.id, "canteen:", canteenId);
        return { id: docRef.id, ...purchaseData };
    } catch (error) {
        console.error("❌ Error creating purchase:", error);
        throw error;
    }
};

// Create purchase records from a paid order
export const createPurchasesFromOrder = async (orderId, order) => {
    try {
        const purchasePromises = order.items.map((item) =>
            createPurchase(
                order.userId,
                item.id,
                item.quantity,
                item.price,
                item.price * item.quantity,
                item.canteenId
            )
        );
        await Promise.all(purchasePromises);
        console.log("🛍️ Created", order.items.length, "purchase records for order:", orderId);
    } catch (error) {
        console.error("❌ Error creating purchases from order:", error);
        throw error;
    }
};

export const getUserPurchases = async (userId) => {
    try {
        const q = query(
            collection(db, "purchases"),
            where("userId", "==", userId)
        );
        const querySnapshot = await getDocs(q);
        const purchases = [];
        querySnapshot.forEach((doc) => {
            const purchase = { id: doc.id, ...doc.data() };
            purchases.push(purchase);
            console.log("🛍️ Purchase:", purchase.id.slice(0, 8), "canteen:", purchase.canteenId || "UNKNOWN");
        });
        // Sort by purchasedAt descending (client-side, no index needed)
        purchases.sort((a, b) => {
            const dateA = new Date(a.purchasedAt || 0);
            const dateB = new Date(b.purchasedAt || 0);
            return dateB - dateA;
        });
        console.log("✅ Retrieved", purchases.length, "purchases");
        return purchases;
    } catch (error) {
        console.error("❌ Error fetching purchases:", error);
        throw error;
    }
};

// Real-time listener for user orders
export const subscribeToUserOrders = (userId, callback) => {
    const q = query(
        collection(db, "orders"),
        where("userId", "==", userId)
    );
    return onSnapshot(q, (snapshot) => {
        const orders = [];
        snapshot.forEach((doc) => {
            orders.push({ id: doc.id, ...doc.data() });
        });
        orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        console.log("🔴 Real-time orders update:", orders.length, "orders");
        callback(orders);
    }, (error) => {
        console.error("❌ Orders listener error:", error);
    });
};

// Real-time listener for a specific order (for payment status updates)
export const subscribeToOrder = (orderId, callback) => {
    const orderRef = doc(db, "orders", orderId);
    return onSnapshot(orderRef, (docSnapshot) => {
        if (docSnapshot.exists()) {
            const order = { id: docSnapshot.id, ...docSnapshot.data() };
            console.log("🔴 Order update:", orderId.slice(0, 8), "Payment Status:", order.paymentStatus);
            callback(order);
        }
    }, (error) => {
        console.error("❌ Order listener error:", error);
    });
};

// Real-time listener for user purchases
export const subscribeToUserPurchases = (userId, callback) => {
    const q = query(
        collection(db, "purchases"),
        where("userId", "==", userId)
    );
    return onSnapshot(q, (snapshot) => {
        const purchasesMap = {};

        // Group purchases by orderId
        snapshot.forEach((doc) => {
            const purchase = { id: doc.id, ...doc.data() };
            const orderId = purchase.orderId;

            if (!purchasesMap[orderId]) {
                // Convert Firestore timestamp to milliseconds if needed
                let purchasedAt = purchase.purchasedAt;
                if (purchasedAt && typeof purchasedAt === 'object' && purchasedAt.toMillis) {
                    purchasedAt = purchasedAt.toMillis();
                } else if (purchasedAt && typeof purchasedAt === 'object' && purchasedAt.seconds) {
                    purchasedAt = purchasedAt.seconds * 1000;
                }

                purchasesMap[orderId] = {
                    id: orderId,
                    orderId: orderId,
                    userId: purchase.userId,
                    purchasedAt: purchasedAt,
                    canteenId: purchase.canteenId,
                    paymentMethod: purchase.paymentMethod,
                    totalPrice: 0,
                    items: []
                };
            }

            // Add item to the order
            purchasesMap[orderId].items.push({
                name: purchase.snackName,
                quantity: purchase.quantity,
                price: purchase.price,
                canteenId: purchase.canteenId
            });

            // Update total price
            purchasesMap[orderId].totalPrice += purchase.totalPrice;
        });

        // Convert map to array and sort by date
        const purchases = Object.values(purchasesMap);
        purchases.sort((a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0));

        console.log("🔴 Real-time purchases update:", purchases.length, "orders (aggregated)");
        callback(purchases);
    }, (error) => {
        console.error("❌ Purchases listener error:", error);
    });
};

// User Profile Collection
export const createUserProfile = async (userId, userData) => {
    try {
        await setDoc(doc(db, "users", userId), userData);
    } catch (error) {
        throw error;
    }
};

export const getUserProfile = async (userId) => {
    try {
        const docRef = doc(db, "users", userId);
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
        throw error;
    }
};

export const updateUserProfile = async (userId, userData) => {
    try {
        const userRef = doc(db, "users", userId);
        await updateDoc(userRef, userData);
    } catch (error) {
        throw error;
    }
};

// Find user by username and return email
export const getUserByUsername = async (username) => {
    try {
        const q = query(collection(db, "users"), where("username", "==", username));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
            return null;
        }
        const userDoc = querySnapshot.docs[0];
        return userDoc.data().email;
    } catch (error) {
        console.error("Error finding user by username:", error);
        throw error;
    }
};

// Find user by student number and return email
export const getUserByStudentNumber = async (studentNumber) => {
    try {
        const q = query(collection(db, "users"), where("studentNumber", "==", studentNumber));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
            return null;
        }
        const userDoc = querySnapshot.docs[0];
        return userDoc.data().email;
    } catch (error) {
        console.error("Error finding user by student number:", error);
        throw error;
    }
};

// Cart Functions - Store cart items in Firebase
export const saveCartToFirebase = async (userId, cartItems, canteenId) => {
    try {
        console.log("🔥 Firebase: Saving", cartItems.length, "items to", canteenId);
        const cartRef = doc(db, "users", userId, "cart", canteenId);
        await setDoc(cartRef, {
            items: cartItems,
            canteenId: canteenId,
            updatedAt: new Date(),
        });
        console.log("✅ Cart saved successfully");
    } catch (error) {
        console.error("Error saving cart to Firebase:", error);
        throw error;
    }
};

// Load cart items from Firebase
export const loadCartFromFirebase = async (userId, canteenId) => {
    try {
        console.log("🔥 Firebase: Loading cart from", canteenId);
        const cartRef = doc(db, "users", userId, "cart", canteenId);
        const cartSnap = await getDoc(cartRef);

        if (cartSnap.exists()) {
            const items = cartSnap.data().items || [];
            console.log("✅ Loaded", items.length, "items from Firebase");
            return items;
        }
        console.log("✅ No cart found in Firebase, returning empty");
        return [];
    } catch (error) {
        console.error("Error loading cart from Firebase:", error);
        return [];
    }
};

// Clear cart from Firebase
export const clearCartFromFirebase = async (userId, canteenId) => {
    try {
        const cartRef = doc(db, "users", userId, "cart", canteenId);
        await setDoc(cartRef, { items: [], canteenId: canteenId, updatedAt: new Date() });
    } catch (error) {
        console.error("Error clearing cart from Firebase:", error);
        throw error;
    }
};
