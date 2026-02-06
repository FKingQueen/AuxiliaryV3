import {
    getFirestore,
    collection,
    getDocs,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    addDoc,
    query,
    where,
    orderBy,
} from "firebase/firestore";
import { app } from "./authService";

const db = getFirestore(app);

// Snacks Collection (Nested under Canteens)
export const getSnacksByCanteen = async (canteenId) => {
    try {
        const snacksRef = collection(db, "canteens", canteenId, "snacks");
        const querySnapshot = await getDocs(snacksRef);
        const snacks = [];
        querySnapshot.forEach((doc) => {
            snacks.push({ id: doc.id, ...doc.data() });
        });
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
        const orderData = {
            userId,
            items,
            totalPrice,
            paymentMethod,
            paymentStatus: paymentMethod === "cashier" ? "To Be Paid" : "Pending Payment",
            createdAt: new Date().toISOString(),
            status: "pending",
        };
        console.log("📋 Creating order with data:", { userId, itemsCount: items.length, totalPrice, paymentMethod });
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
        console.log("🔍 Querying orders for userId:", userId);
        const q = query(
            collection(db, "orders"),
            where("userId", "==", userId)
        );
        const querySnapshot = await getDocs(q);
        const orders = [];
        querySnapshot.forEach((doc) => {
            orders.push({ id: doc.id, ...doc.data() });
        });
        // Sort by createdAt descending in JavaScript instead of Firestore
        orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        console.log("✅ Retrieved", orders.length, "orders from Firebase:", orders);
        return orders;
    } catch (error) {
        console.error("❌ Error fetching user orders:", error);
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

// Purchases Collection
export const createPurchase = async (userId, snackId, quantity, price, totalPrice) => {
    try {
        const purchaseData = {
            userId,
            snackId,
            quantity,
            price,
            totalPrice,
            purchasedAt: new Date().toISOString(),
        };
        const docRef = await addDoc(collection(db, "purchases"), purchaseData);
        return { id: docRef.id, ...purchaseData };
    } catch (error) {
        throw error;
    }
};

export const getUserPurchases = async (userId) => {
    try {
        const q = query(
            collection(db, "purchases"),
            where("userId", "==", userId),
            orderBy("purchasedAt", "desc")
        );
        const querySnapshot = await getDocs(q);
        const purchases = [];
        querySnapshot.forEach((doc) => {
            purchases.push({ id: doc.id, ...doc.data() });
        });
        return purchases;
    } catch (error) {
        throw error;
    }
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

export { db };
