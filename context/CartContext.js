import React, { createContext, useState, useEffect, useContext, useRef } from "react";
import { saveCartToFirebase, loadCartFromFirebase, clearCartFromFirebase } from "@/services/firestoreService";
import { AuthContext } from "./AuthContext";

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState([]);
    const [selectedCanteen, setSelectedCanteen] = useState(null); // Start as null, wait for user's defaultCanteen
    const { user } = useContext(AuthContext);
    const [isLoading, setIsLoading] = useState(true);
    const [hasLoadedFromFirebase, setHasLoadedFromFirebase] = useState(false); // Track initial load
    const selectedCanteenRef = useRef(null); // Stable reference to current canteen

    // Keep ref in sync with selectedCanteen
    useEffect(() => {
        console.log("🔄 Canteen ref updated to:", selectedCanteen);
        selectedCanteenRef.current = selectedCanteen;
    }, [selectedCanteen]);

    // Update selectedCanteen when user's defaultCanteen is loaded
    // This MUST run before the cart loading effect
    useEffect(() => {
        if (user && user.defaultCanteen) {
            console.log("🏪 Setting selected canteen from user profile:", user.defaultCanteen);
            setSelectedCanteen(user.defaultCanteen);
        } else if (user && !user.defaultCanteen) {
            // User is loaded but has no defaultCanteen, use fallback
            console.log("🏪 No defaultCanteen, using fallback: CAFSD");
            setSelectedCanteen("CAFSD");
        }
    }, [user?.uid]); // Only re-run when user.uid changes (login/logout)

    // Load cart from Firebase when BOTH user is ready AND selectedCanteen is set
    useEffect(() => {
        console.log("🏪 CartContext selectedCanteen effect triggered:", { selectedCanteen, userReady: !!user?.uid });
        const loadCart = async () => {
            // Only load if user exists AND selectedCanteen has been properly set
            if (user && user.uid && selectedCanteen) {
                try {
                    // IMPORTANT: Reset hasLoadedFromFirebase BEFORE clearing cartItems
                    // This prevents the save effect from firing with old data to new canteen
                    setHasLoadedFromFirebase(false);
                    setIsLoading(true);
                    console.log("📦 Loading cart from Firebase for canteen:", selectedCanteen);
                    const savedCart = await loadCartFromFirebase(user.uid, selectedCanteen);
                    console.log("📦 Loaded", savedCart.length, "items from cart");
                    setCartItems(savedCart);
                    setHasLoadedFromFirebase(true); // Mark load as complete AFTER data is loaded
                } catch (error) {
                    console.error("Failed to load cart from Firebase:", error);
                    setCartItems([]);
                    setHasLoadedFromFirebase(true);
                } finally {
                    setIsLoading(false);
                }
            } else {
                console.log("⏳ Waiting for user and canteen to load...", { userReady: !!user, uid: user?.uid, canteenSet: !!selectedCanteen });
                setCartItems([]);
                setHasLoadedFromFirebase(false);
                setIsLoading(false);
            }
        };

        loadCart();
    }, [user?.uid, selectedCanteen]); // Only re-run when user.uid or selectedCanteen changes

    // Save cart to Firebase whenever cartItems change (but ONLY AFTER initial load)
    // NOTE: selectedCanteen is NOT in dependencies - we read it from ref instead
    // This prevents save effect from firing when just switching canteens
    useEffect(() => {
        const saveCart = async () => {
            // Important: Only save AFTER we've successfully loaded from Firebase
            // This prevents saving empty cart during initial load
            // Also use getCurrentCanteen from ref to avoid stale closure
            const currentCanteen = selectedCanteenRef.current;
            if (user && user.uid && hasLoadedFromFirebase && currentCanteen && !isLoading) {
                try {
                    console.log("💾 Saving cart to Firebase - Canteen:", currentCanteen, "Items:", cartItems.length);
                    await saveCartToFirebase(user.uid, cartItems, currentCanteen);
                } catch (error) {
                    console.error("Failed to save cart to Firebase:", error);
                }
            } else {
                console.log("⏭️ Skipping save - Guards:", { userReady: !!user?.uid, hasLoaded: hasLoadedFromFirebase, canteenSet: !!currentCanteen, notLoading: !isLoading });
            }
        };

        saveCart();
    }, [cartItems, user?.uid, hasLoadedFromFirebase, isLoading]); // Removed selectedCanteen

    const addToCart = (item) => {
        const existingItem = cartItems.find((i) => i.id === item.id);
        if (existingItem) {
            setCartItems(
                cartItems.map((i) =>
                    i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
                )
            );
        } else {
            setCartItems([...cartItems, { ...item, quantity: 1 }]);
        }
    };

    const removeFromCart = (itemId) => {
        setCartItems(cartItems.filter((i) => i.id !== itemId));
    };

    const updateQuantity = (itemId, quantity) => {
        if (quantity === 0) {
            removeFromCart(itemId);
        } else {
            setCartItems(
                cartItems.map((i) =>
                    i.id === itemId ? { ...i, quantity } : i
                )
            );
        }
    };

    const clearCart = async () => {
        setCartItems([]);
        if (user && user.uid) {
            try {
                const currentCanteen = selectedCanteenRef.current;
                await clearCartFromFirebase(user.uid, currentCanteen);
            } catch (error) {
                console.error("Failed to clear cart from Firebase:", error);
            }
        }
    };

    const getTotalPrice = () => {
        return cartItems.reduce((total, item) => total + item.price * item.quantity, 0);
    };

    return (
        <CartContext.Provider
            value={{
                cartItems,
                selectedCanteen,
                setSelectedCanteen,
                addToCart,
                removeFromCart,
                updateQuantity,
                clearCart,
                getTotalPrice,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};
