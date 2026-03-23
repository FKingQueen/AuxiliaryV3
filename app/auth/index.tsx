import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { loginUser, registerUser } from "@/services/authService";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import AlertModal from "@/components/AlertModal";
import Toast from "@/components/Toast";

// Map Firebase error codes to user-friendly messages
const getErrorMessage = (error: any) => {
  const errorCode = error?.code || error?.message || "";
  
  // Firebase auth error codes
  if (errorCode.includes("auth/user-not-found") || errorCode.includes("not found")) {
    return "Invalid email, username, or student number. Please check and try again.";
  }
  if (errorCode.includes("auth/invalid-credential")) {
    return "Wrong Credentials";
  }
  if (errorCode.includes("auth/wrong-password") || errorCode.includes("password")) {
    return "Invalid password. Please try again.";
  }
  if (errorCode.includes("auth/email-already-in-use")) {
    return "This email is already registered.";
  }
  if (errorCode.includes("auth/weak-password")) {
    return "Password should be at least 6 characters long.";
  }
  if (errorCode.includes("auth/invalid-email")) {
    return "Please enter a valid email address.";
  }
  if (errorCode.includes("auth/too-many-requests")) {
    return "Too many login attempts. Please try again later.";
  }
  if (errorCode.includes("already registered")) {
    return error.message;
  }
  
  // Default message for unknown errors
  return "An error occurred. Please try again.";
};

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [credential, setCredential] = useState(""); // Single input for email, username, or student number
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [alertModal, setAlertModal] = useState({ visible: false, title: "", message: "", type: "info" as "success" | "error" | "warning" | "info" });
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" as "success" | "error" | "info" | "warning" });
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const handleLogin = async () => {
    if (isSignUp) {
      if (!email || !password || !username || !studentNumber) {
        setAlertModal({
          visible: true,
          title: "Error",
          message: "Please fill in all fields",
          type: "error"
        });
        return;
      }
    } else {
      if (!credential || !password) {
        setAlertModal({
          visible: true,
          title: "Error",
          message: "Please fill in all fields",
          type: "error"
        });
        return;
      }
    }

    try {
      setLoading(true);
      if (isSignUp) {
        console.log("Creating account...");
        await registerUser(email, password, username, studentNumber);
        Keyboard.dismiss();
        setToast({
          visible: true,
          message: "Account created successfully. Please log in.",
          type: "success"
        });
        setIsSignUp(false);
        setEmail("");
        setPassword("");
        setUsername("");
        setStudentNumber("");
      } else {
        console.log("Logging in with credential:", credential);
        const user = await loginUser(credential, password);
        console.log("Login successful, user:", user.email);
        Keyboard.dismiss();
        setToast({
          visible: true,
          message: "Logged in successfully!",
          type: "success"
        });
        setCredential("");
        setPassword("");
      }
    } catch (error) {
      const message = getErrorMessage(error);
      console.error("Auth error:", error);
      setAlertModal({
        visible: true,
        title: "Error",
        message: message,
        type: "error"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <View style={{ flex: 1, position: "relative" }}>
          <Toast
            visible={toast.visible}
            message={toast.message}
            type={toast.type}
            onDismiss={() => setToast({ ...toast, visible: false })}
            colors={colors}
          />
          <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <Image
              source={require("@/assets/images/Auxiliary-Icon.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={[styles.universityName, { color: colors.text }]}>
              Mariano Marcos State University
            </Text>
            <Text style={[styles.auxiliaryText, { color: colors.textSecondary }]}>
              University Auxiliary
            </Text>
          </View>

          <View style={[styles.formContainer, { backgroundColor: colors.backgroundSecondary }]}>
            <Text style={[styles.formTitle, { color: colors.text }]}>
              {isSignUp ? "Create Account" : "Login"}
            </Text>

            {!isSignUp && (
              <TextInput
                style={[styles.input, { borderColor: colors.borderAccent, color: colors.text }]}
                placeholder="Email, Username, or Student Number"
                placeholderTextColor={colors.textSecondary}
                value={credential}
                onChangeText={setCredential}
                editable={!loading}
              />
            )}

            {isSignUp && (
              <TextInput
                style={[styles.input, { borderColor: colors.borderAccent, color: colors.text }]}
                placeholder="Email"
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                editable={!loading}
              />
            )}

            <View style={styles.passwordContainer}>
              <TextInput
                style={[styles.input, styles.passwordInput, { borderColor: colors.borderAccent, color: colors.text }]}
                placeholder="Password"
                placeholderTextColor={colors.textSecondary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!passwordVisible}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setPasswordVisible(!passwordVisible)}
                disabled={loading}
              >
                <Ionicons
                  name={passwordVisible ? "eye-off-outline" : "eye-outline"}
                  size={24}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            {isSignUp && (
              <>
                <TextInput
                  style={[styles.input, { borderColor: colors.borderAccent, color: colors.text }]}
                  placeholder="Username"
                  placeholderTextColor={colors.textSecondary}
                  value={username}
                  onChangeText={setUsername}
                  editable={!loading}
                />

                <TextInput
                  style={[styles.input, { borderColor: colors.borderAccent, color: colors.text }]}
                  placeholder="Student/Employee Number"
                  placeholderTextColor={colors.textSecondary}
                  value={studentNumber}
                  onChangeText={setStudentNumber}
                  editable={!loading}
                />
              </>
            )}

            <TouchableOpacity
              style={[styles.loginButton, { backgroundColor: colors.buttonPrimary }]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.buttonText} />
              ) : (
                <Text style={[styles.loginButtonText, { color: colors.buttonText }]}>
                  {isSignUp ? "Sign Up" : "Login"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setIsSignUp(!isSignUp)}
              disabled={loading}
            >
              <Text style={[styles.toggleButtonText, { color: colors.accentGreen }]}>
                {isSignUp
                  ? "Already have an account? Login"
                  : "Don't have an account? Sign Up"}
              </Text>
            </TouchableOpacity>
          </View>
          </ScrollView>

          <AlertModal
            visible={alertModal.visible}
            title={alertModal.title}
            message={alertModal.message}
            type={alertModal.type}
            onDismiss={() => setAlertModal({ ...alertModal, visible: false })}
            colors={colors}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 20,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  logo: {
    width: 160,
    height: 160,
    marginBottom: 20,
  },
  universityName: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 5,
    textAlign: "center",
  },
  auxiliaryText: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 20,
    textAlign: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
  },
  formContainer: {
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  formTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center",
  },
  input: {
    borderWidth: 1,
    padding: 12,
    marginBottom: 15,
    borderRadius: 5,
    fontSize: 16,
  },
  passwordContainer: {
    position: "relative",
    marginBottom: 15,
  },
  passwordInput: {
    marginBottom: 0,
    paddingRight: 50,
  },
  eyeIcon: {
    position: "absolute",
    right: 12,
    top: "50%",
    transform: [{ translateY: -18 }],
    padding: 4,
  },
  loginButton: {
    paddingVertical: 12,
    borderRadius: 5,
    alignItems: "center",
    marginTop: 10,
  },
  loginButtonText: {
    fontWeight: "bold",
    fontSize: 16,
  },
  toggleButton: {
    marginTop: 15,
    paddingVertical: 10,
    alignItems: "center",
  },
  toggleButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
