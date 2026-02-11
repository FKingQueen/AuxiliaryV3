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
        console.log("🟢 Canteen init effect triggered. User:", {
            hasUser: !!user,
            uid: user?.uid?.slice(0, 4),
            defaultCanteen: user?.defaultCanteen,
        });
        if (user && user.defaultCanteen) {
            // Only update if the value actually changed - prevents double-triggering
            // when Header already called setSelectedCanteen directly
            setSelectedCanteen(prev => {
                if (prev === user.defaultCanteen) {
                    console.log("🎪 Canteen already set to", user.defaultCanteen, "- skipping");
                    return prev;
                }
                console.log("🎪 Setting selected canteen from user.defaultCanteen:", user.defaultCanteen);
                return user.defaultCanteen;
            });
        } else if (user && !user.defaultCanteen) {
            // User is loaded but has no defaultCanteen, use fallback
            console.log("🎪 No defaultCanteen on user object, using fallback: CAFSD");
            setSelectedCanteen(prev => prev || "CAFSD");
        } else {
            console.log("🎪 Waiting for user to load...");
        }
    }, [user?.defaultCanteen, user?.uid]); // Watch both uid and defaultCanteen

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

                    // Clear cart items immediately when switching canteens to prevent mixing items
                    setCartItems([]);
                    console.log("🧹 Cleared cart, switching to canteen:", selectedCanteen);

                    console.log("📦 Loading cart from Firebase for canteen:", selectedCanteen);
                    const savedCart = await loadCartFromFirebase(user.uid, selectedCanteen);
                    console.log("📦 Loaded", savedCart.length, "items from", selectedCanteen, "items canteenIds:", savedCart.map(i => i.canteenId));
                    // Normalize items to ensure they have selected and addedAt properties
                    const normalizedCart = savedCart.map(item => ({
                        ...item,
                        selected: item.selected !== undefined ? item.selected : false,
                        addedAt: item.addedAt || new Date().toISOString()
                    }));
                    setCartItems(normalizedCart);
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
            setCartItems([...cartItems, { ...item, quantity: 1, addedAt: new Date().toISOString(), selected: false }]);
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

    const toggleItemSelection = (itemId) => {
        setCartItems(
            cartItems.map((item) =>
                item.id === itemId ? { ...item, selected: item.selected !== false ? false : true } : item
            )
        );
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
                toggleItemSelection,
                setCartItems,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};
