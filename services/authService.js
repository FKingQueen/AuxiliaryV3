import { initializeApp } from "firebase/app";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createUserProfile, getUserByUsername, getUserByStudentNumber, checkEmailExists, checkStudentNumberExists } from "./firestoreService";

const firebaseConfig = {
    apiKey: "AIzaSyA8M9Y36I3tU_p6xHPYhctKH0XrtBHfRp4",
    authDomain: "auxiliaryv2-87fa0.firebaseapp.com",
    projectId: "auxiliaryv2-87fa0",
    storageBucket: "auxiliaryv2-87fa0.firebasestorage.app",
    messagingSenderId: "844145231386",
    appId: "1:844145231386:web:bbfc388294fa68f2d4f3a3",
    measurementId: "G-9KZ40GCY4T"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export const registerUser = async (email, password, username, studentNumber) => {
    try {
        console.log("Attempting registration with email:", email);
        
        // Check if email already exists
        const emailExists = await checkEmailExists(email);
        if (emailExists) {
            throw new Error("This email is already registered. Please use a different email.");
        }
        
        // Check if student number already exists
        const studentNumberExists = await checkStudentNumberExists(studentNumber);
        if (studentNumberExists) {
            throw new Error("This student/employee number is already registered. Please use a different number.");
        }
        
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        console.log("Registration successful:", userCredential.user.email);

        // Save user profile with default canteen and additional info
        const userData = {
            uid: userCredential.user.uid,
            email: userCredential.user.email,
            username: username,
            studentNumber: studentNumber,
            defaultCanteen: "CAFSD", // Default canteen
            createdAt: new Date().toISOString(),
        };

        await createUserProfile(userCredential.user.uid, userData);
        console.log("User profile saved with username and student number");

        return userCredential.user;
    } catch (error) {
        console.error("Registration error:", error.code, error.message);
        throw error;
    }
};

export const loginUser = async (credential, password) => {
    try {
        let emailToUse = credential;

        // Auto-detect credential type
        const isEmail = credential.includes("@");
        const isStudentNumber = /^[0-9\-]+$/.test(credential); // Digits and hyphens
        const isUsername = !isEmail && !isStudentNumber;

        console.log("🔐 Login attempt with credential:", credential);
        console.log("   isEmail:", isEmail);
        console.log("   isStudentNumber:", isStudentNumber);
        console.log("   isUsername:", isUsername);

        // If using username, find the user's email
        if (isUsername) {
            console.log("🔍 Looking up user by username:", credential);
            const userEmail = await getUserByUsername(credential);
            if (!userEmail) {
                throw new Error("Username not found");
            }
            emailToUse = userEmail;
        }

        // If using student number, find the user's email
        if (isStudentNumber) {
            console.log("🔍 Looking up user by student number:", credential);
            const userEmail = await getUserByStudentNumber(credential);
            if (!userEmail) {
                throw new Error("Student number not found");
            }
            emailToUse = userEmail;
        }

        console.log("🔑 Attempting login with email:", emailToUse);
        const userCredential = await signInWithEmailAndPassword(auth, emailToUse, password);
        console.log("✅ Login successful:", userCredential.user.email);
        return userCredential.user;
    } catch (error) {
        console.error("❌ Login error:", error.code, error.message);
        throw error;
    }
};

export const logoutUser = async () => {
    try {
        // Clear AsyncStorage BEFORE signOut to prevent race condition
        // (onAuthStateChanged fires immediately on signOut and would restore from cache)
        await AsyncStorage.removeItem("@auth_user");
        await signOut(auth);
        console.log("🗑️ User logged out and AsyncStorage cleared");
    } catch (error) {
        console.error("Logout error:", error);
        throw error;
    }
};

export const subscribeToAuthChanges = (callback) => {
    return onAuthStateChanged(auth, callback);
};

export { auth };
