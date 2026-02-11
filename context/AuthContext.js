import React, { createContext, useState, useEffect } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "../services/authService";
import { getUserProfile } from "../services/firestoreService";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        console.log("🔐 Setting up auth state listener...");
        console.log("📱 Current user at init:", auth.currentUser?.email || "No user");

        let isMounted = true;

        // First, try to restore from AsyncStorage immediately (for UI speed)
        const restoreSession = async () => {
            try {
                const cachedUser = await AsyncStorage.getItem("@auth_user");
                if (cachedUser && isMounted) {
                    const userData = JSON.parse(cachedUser);
                    console.log("💾 Restored user from AsyncStorage:", userData.email);
                    setUser(userData);
                }
            } catch (error) {
                console.error("Error reading AsyncStorage:", error);
            }
        };

        restoreSession();

        // Listen for auth state changes - Firebase will restore session here
        const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
            if (!isMounted) return;

            console.log("🔥 onAuthStateChanged fired");
            console.log("👤 Auth user:", authUser?.email || "No user");
            console.log("🔑 Auth UID:", authUser?.uid || "No UID");

            if (authUser) {
                // User is authenticated - fetch full profile from Firestore
                let userData = {
                    uid: authUser.uid,
                    email: authUser.email,
                    displayName: authUser.displayName,
                };

                try {
                    // Fetch full user profile to get defaultCanteen
                    const profile = await getUserProfile(authUser.uid);
                    if (profile) {
                        userData.defaultCanteen = profile.defaultCanteen || "CAFSD";
                        userData.username = profile.username;
                        userData.studentNumber = profile.studentNumber;
                        console.log("👤 Loaded user profile with default canteen:", profile.defaultCanteen);
                    } else {
                        userData.defaultCanteen = "CAFSD";
                    }
                } catch (error) {
                    console.error("Error fetching user profile:", error);
                    userData.defaultCanteen = "CAFSD";
                }

                try {
                    await AsyncStorage.setItem("@auth_user", JSON.stringify(userData));
                    console.log("💾 Saved user to AsyncStorage with canteen:", userData.defaultCanteen);
                } catch (error) {
                    console.error("Error saving to AsyncStorage:", error);
                }
                setUser(userData);
                console.log("✅ User is logged in - session restored with canteen:", userData.defaultCanteen);
            } else {
                // Firebase returned null - check if we have a cached session
                const cachedUser = await AsyncStorage.getItem("@auth_user");
                if (cachedUser) {
                    // Cache exists → Firebase still initializing, keep user logged in
                    const userData = JSON.parse(cachedUser);
                    console.log("💾 Firebase returned null but cache exists, keeping session:", userData.email);
                    setUser(userData);
                } else {
                    // No cache → user truly logged out
                    console.log("❌ No user session found");
                    setUser(null);
                }
            }

            setLoading(false);
        });

        return () => {
            console.log("🧹 Cleaning up auth listener");
            isMounted = false;
            unsubscribe();
        };
    }, []);

    // Function to update user profile in state (called after profile is updated in Firestore)
    const updateUser = (updates) => {
        setUser((prevUser) => {
            const updated = { ...prevUser, ...updates };
            console.log("✏️ Updated user in AuthContext:", { defaultCanteen: updated.defaultCanteen });
            return updated;
        });
    };

    // Explicit logout: clears cache first, then signs out, then nulls user
    const logout = async () => {
        try {
            await AsyncStorage.removeItem("@auth_user");
            await signOut(auth);
            setUser(null);
            console.log("🗑️ User logged out and state cleared");
        } catch (error) {
            console.error("Logout error:", error);
            throw error;
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, updateUser, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
