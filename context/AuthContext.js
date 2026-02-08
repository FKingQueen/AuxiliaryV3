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
                // Firebase returned null - check if we have a cached user in AsyncStorage
                const cachedUser = await AsyncStorage.getItem("@auth_user");
                if (cachedUser) {
                    // We have a cached user - BUT fetch fresh profile to get updated defaultCanteen
                    const userData = JSON.parse(cachedUser);
                    try {
                        console.log("🔄 Fetching fresh profile for cached user:", userData.uid);
                        const profile = await getUserProfile(userData.uid);
                        if (profile && profile.defaultCanteen) {
                            userData.defaultCanteen = profile.defaultCanteen;
                            console.log("✅ Updated cached user with fresh canteen from Firestore:", profile.defaultCanteen);
                        } else {
                            console.log("⚠️ Profile missing or no defaultCanteen, keeping cached value:", userData.defaultCanteen);
                        }
                    } catch (error) {
                        console.error("❌ Error fetching profile for cached user, keeping cache:", error);
                    }
                    setUser(userData);
                    console.log("💾 Using cached user from AsyncStorage with canteen:", userData.defaultCanteen);
                } else {
                    // No cached user and Firebase has no user - truly logged out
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

    return (
        <AuthContext.Provider value={{ user, loading, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
};
