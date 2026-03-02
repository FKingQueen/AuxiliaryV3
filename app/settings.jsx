import React, { useState, useEffect, useContext, useMemo } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    TextInput,
    Image,
    Alert,
    ActivityIndicator,
    Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import {
    reauthenticateWithCredential,
    EmailAuthProvider,
    updatePassword,
} from "firebase/auth";
import { auth } from "@/services/authService";
import { AuthContext } from "@/context/AuthContext";
import { CartContext } from "@/context/CartContext";
import { getUserProfile, updateUserProfile } from "@/services/firestoreService";
import AlertModal from "@/components/AlertModal";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useThemePreference } from "@/context/ThemePreferenceContext";
import { useFontSize } from "@/context/FontSizeContext";
import { scaleStyles } from "@/utils/fontScale";

const CANTEENS = [
    { id: "ADMIN", name: "ADMIN" },
    { id: "CAFSD", name: "CAFSD" },
    { id: "CCIS", name: "CCIS" },
    { id: "CHS", name: "CHS" },
    { id: "COE", name: "COE" },
];

const THEME_OPTIONS = [
    { key: "light", label: "Light", icon: "sunny-outline" },
    { key: "dark", label: "Dark", icon: "moon-outline" },
    { key: "system", label: "System", icon: "phone-portrait-outline" },
];

const FONT_SIZES = [
    { key: "small", label: "Small", scale: 0.85 },
    { key: "medium", label: "Medium", scale: 1.0 },
    { key: "large", label: "Large", scale: 1.2 },
];

const PROFILE_IMAGE_KEY = "@profile_image_uri";

export default function SettingsScreen() {
    const router = useRouter();
    const { user, logout, updateUser } = useContext(AuthContext);
    const { selectedCanteen, setSelectedCanteen } = useContext(CartContext);
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? "light"];
    const { themeMode, setThemeMode } = useThemePreference();
    const { fontSizePref, setFontSizePref, fontScale, scaled } = useFontSize();
    const styles = useMemo(() => scaleStyles(baseStyles, fontScale), [fontScale]);

    // Profile state
    const [userProfile, setUserProfile] = useState(null);
    const [profileImage, setProfileImage] = useState(null);
    const [loading, setLoading] = useState(true);

    // Edit profile modal state
    const [editProfileVisible, setEditProfileVisible] = useState(false);
    const [editName, setEditName] = useState("");
    const [editEmail, setEditEmail] = useState("");
    const [editStudentNumber, setEditStudentNumber] = useState("");
    const [saving, setSaving] = useState(false);

    // Change password state
    const [changePasswordVisible, setChangePasswordVisible] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [changingPassword, setChangingPassword] = useState(false);

    // Alert modal state
    const [alertModal, setAlertModal] = useState({ visible: false, title: "", message: "", type: "info" });



    useEffect(() => {
        loadData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            // Load profile
            if (user?.uid) {
                const profile = await getUserProfile(user.uid);
                setUserProfile(profile);
                setEditName(profile?.username || "");
                setEditEmail(profile?.email || user?.email || "");
                setEditStudentNumber(profile?.studentNumber || "");
            }
            // Load locally saved profile image
            const savedImage = await AsyncStorage.getItem(PROFILE_IMAGE_KEY);
            if (savedImage) setProfileImage(savedImage);

        } catch (error) {
            console.error("Error loading settings data:", error);
        } finally {
            setLoading(false);
        }
    };

    // ─── Profile Image ───
    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
            setAlertModal({ visible: true, title: "Permission Required", message: "Camera roll permission is needed to select a profile photo.", type: "warning" });
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
            const uri = result.assets[0].uri;
            setProfileImage(uri);
            await AsyncStorage.setItem(PROFILE_IMAGE_KEY, uri);
        }
    };

    // ─── Save Profile ───
    const handleSaveProfile = async () => {
        if (!editName.trim()) {
            setAlertModal({ visible: true, title: "Validation", message: "Name cannot be empty.", type: "warning" });
            return;
        }
        try {
            setSaving(true);
            await updateUserProfile(user.uid, {
                username: editName.trim(),
                studentNumber: editStudentNumber.trim(),
            });
            setUserProfile((prev) => ({
                ...prev,
                username: editName.trim(),
                studentNumber: editStudentNumber.trim(),
            }));
            setEditProfileVisible(false);
            setAlertModal({ visible: true, title: "Success", message: "Profile updated successfully.", type: "success" });
        } catch (error) {
            console.error("Error saving profile:", error);
            setAlertModal({ visible: true, title: "Error", message: "Failed to update profile. Please try again.", type: "error" });
        } finally {
            setSaving(false);
        }
    };

    // ─── Change Password ───
    const handleChangePassword = async () => {
        if (!currentPassword || !newPassword || !confirmPassword) {
            setAlertModal({ visible: true, title: "Validation", message: "Please fill in all password fields.", type: "warning" });
            return;
        }
        if (newPassword.length < 6) {
            setAlertModal({ visible: true, title: "Validation", message: "New password must be at least 6 characters.", type: "warning" });
            return;
        }
        if (newPassword !== confirmPassword) {
            setAlertModal({ visible: true, title: "Validation", message: "New passwords do not match.", type: "warning" });
            return;
        }
        try {
            setChangingPassword(true);
            const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
            await reauthenticateWithCredential(auth.currentUser, credential);
            await updatePassword(auth.currentUser, newPassword);
            setChangePasswordVisible(false);
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setAlertModal({ visible: true, title: "Success", message: "Password changed successfully.", type: "success" });
        } catch (error) {
            console.error("Error changing password:", error);
            if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
                setAlertModal({ visible: true, title: "Error", message: "Current password is incorrect.", type: "error" });
            } else if (error.code === "auth/requires-recent-login") {
                setAlertModal({ visible: true, title: "Error", message: "Please log out and log back in before changing your password.", type: "error" });
            } else {
                setAlertModal({ visible: true, title: "Error", message: "Failed to change password. Please try again.", type: "error" });
            }
        } finally {
            setChangingPassword(false);
        }
    };

    // ─── Default Canteen ───
    const handleCanteenSelect = async (canteenId) => {
        setSelectedCanteen(canteenId);
        if (user?.uid) {
            try {
                await updateUserProfile(user.uid, { defaultCanteen: canteenId });
                if (updateUser) {
                    updateUser({ ...user, defaultCanteen: canteenId });
                }
            } catch (error) {
                console.error("Error updating default canteen:", error);
            }
        }
    };



    // ─── Logout ───
    const handleLogout = () => {
        Alert.alert("Logout", "Are you sure you want to logout?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Logout",
                style: "destructive",
                onPress: async () => {
                    try {
                        await logout();
                    } catch (error) {
                        console.error("Logout error:", error);
                    }
                },
            },
        ]);
    };

    const appVersion = Constants.expoConfig?.version || Constants.manifest?.version || "1.0.0";

    if (loading) {
        return (
            <View style={[styles.centered, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.accentGreen} />
            </View>
        );
    }

    // ─── Render ───
    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.backgroundSecondary, borderBottomColor: colors.divider }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.accentGreen} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
                {/* ═══ Account Section ═══ */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Account</Text>
                <View style={[styles.card, { backgroundColor: colors.backgroundSecondary }]}>
                    {/* Profile Information */}
                    <TouchableOpacity
                        style={[styles.row, { borderBottomColor: colors.divider }]}
                        onPress={() => setEditProfileVisible(true)}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="person-outline" size={20} color={colors.accentGreen} />
                            <Text style={[styles.rowLabel, { color: colors.text }]}>Profile Information</Text>
                        </View>
                        <View style={styles.rowRight}>
                            <Text style={[styles.rowValue, { color: colors.textSecondary }]} numberOfLines={1}>
                                {userProfile?.username || "Set up profile"}
                            </Text>
                            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                        </View>
                    </TouchableOpacity>
                    {/* Change Password */}
                    <TouchableOpacity
                        style={styles.row}
                        onPress={() => setChangePasswordVisible(true)}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="lock-closed-outline" size={20} color={colors.accentGreen} />
                            <Text style={[styles.rowLabel, { color: colors.text }]}>Change Password</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* ═══ Order Preferences Section ═══ */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Order Preferences</Text>
                <View style={[styles.card, { backgroundColor: colors.backgroundSecondary }]}>
                    <View style={[styles.rowColumn, { borderBottomWidth: 0 }]}>
                        <View style={styles.rowLeft}>
                            <Ionicons name="restaurant-outline" size={20} color={colors.accentGreen} />
                            <Text style={[styles.rowLabel, { color: colors.text }]}>Default Canteen</Text>
                        </View>
                        <View style={styles.canteenOptions}>
                            {CANTEENS.map((canteen) => {
                                const isSelected = selectedCanteen === canteen.id;
                                return (
                                    <TouchableOpacity
                                        key={canteen.id}
                                        style={[
                                            styles.canteenChip,
                                            {
                                                backgroundColor: isSelected ? colors.accentGreen : colors.background,
                                                borderColor: isSelected ? colors.accentGreen : colors.divider,
                                            },
                                        ]}
                                        onPress={() => handleCanteenSelect(canteen.id)}
                                    >
                                        <Text
                                            style={[
                                                styles.canteenChipText,
                                                { color: isSelected ? colors.buttonText : colors.text },
                                            ]}
                                        >
                                            {canteen.name}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </View>

                {/* ═══ App Preferences Section ═══ */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontSize: scaled(13) }]}>App Preferences</Text>
                <View style={[styles.card, { backgroundColor: colors.backgroundSecondary }]}>
                    {/* Theme */}
                    <View style={[styles.rowColumn, { borderBottomColor: colors.divider, borderBottomWidth: 1 }]}>
                        <View style={styles.rowLeft}>
                            <Ionicons
                                name={colorScheme === "dark" ? "moon-outline" : "sunny-outline"}
                                size={20}
                                color={colors.accentGreen}
                            />
                            <Text style={[styles.rowLabel, { color: colors.text, fontSize: scaled(15) }]}>Theme</Text>
                        </View>
                        <View style={styles.themeOptions}>
                            {THEME_OPTIONS.map((opt) => {
                                const isSelected = themeMode === opt.key;
                                return (
                                    <TouchableOpacity
                                        key={opt.key}
                                        style={[
                                            styles.themeChip,
                                            {
                                                backgroundColor: isSelected ? colors.accentGreen : colors.background,
                                                borderColor: isSelected ? colors.accentGreen : colors.divider,
                                            },
                                        ]}
                                        onPress={() => setThemeMode(opt.key)}
                                    >
                                        <Ionicons
                                            name={opt.icon}
                                            size={16}
                                            color={isSelected ? colors.buttonText : colors.text}
                                        />
                                        <Text
                                            style={[
                                                styles.themeChipText,
                                                { color: isSelected ? colors.buttonText : colors.text, fontSize: scaled(13) },
                                            ]}
                                        >
                                            {opt.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                    {/* Font Size */}
                    <View style={styles.rowColumn}>
                        <View style={styles.rowLeft}>
                            <Ionicons name="text-outline" size={20} color={colors.accentGreen} />
                            <Text style={[styles.rowLabel, { color: colors.text, fontSize: scaled(15) }]}>Font Size</Text>
                        </View>
                        <View style={styles.fontSizeOptions}>
                            {FONT_SIZES.map((size) => {
                                const isSelected = fontSizePref === size.key;
                                return (
                                    <TouchableOpacity
                                        key={size.key}
                                        style={[
                                            styles.fontSizeChip,
                                            {
                                                backgroundColor: isSelected ? colors.accentGreen : colors.background,
                                                borderColor: isSelected ? colors.accentGreen : colors.divider,
                                            },
                                        ]}
                                        onPress={() => setFontSizePref(size.key)}
                                    >
                                        <Text
                                            style={[
                                                styles.fontSizeChipText,
                                                {
                                                    color: isSelected ? colors.buttonText : colors.text,
                                                    fontSize: 13 * size.scale,
                                                },
                                            ]}
                                        >
                                            {size.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </View>

                {/* ═══ About Section ═══ */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontSize: scaled(13) }]}>About</Text>
                <View style={[styles.card, { backgroundColor: colors.backgroundSecondary }]}>
                    {/* App Version */}
                    <View style={styles.row}>
                        <View style={styles.rowLeft}>
                            <Ionicons name="information-circle-outline" size={20} color={colors.accentGreen} />
                            <Text style={[styles.rowLabel, { color: colors.text, fontSize: scaled(15) }]}>App Version</Text>
                        </View>
                        <Text style={[styles.rowValue, { color: colors.textSecondary, fontSize: scaled(14) }]}>{appVersion}</Text>
                    </View>
                </View>

                {/* ═══ Logout ═══ */}
                <TouchableOpacity
                    style={[styles.logoutButton, { borderColor: "#EF4444" }]}
                    onPress={handleLogout}
                >
                    <Ionicons name="log-out-outline" size={20} color="#EF4444" />
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>

                <View style={{ height: 40 }} />
            </ScrollView>

            {/* ═══════════════════════════════════════════
          MODAL: Edit Profile
         ═══════════════════════════════════════════ */}
            {editProfileVisible && (
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Profile Information</Text>

                        {/* Profile Photo */}
                        <TouchableOpacity style={styles.avatarContainer} onPress={pickImage}>
                            {profileImage ? (
                                <Image source={{ uri: profileImage }} style={styles.avatar} />
                            ) : (
                                <View style={[styles.avatarPlaceholder, { backgroundColor: colors.backgroundSecondary }]}>
                                    <Ionicons name="camera-outline" size={32} color={colors.textSecondary} />
                                </View>
                            )}
                            <View style={[styles.avatarBadge, { backgroundColor: colors.accentGreen }]}>
                                <Ionicons name="pencil" size={12} color="#FFF" />
                            </View>
                        </TouchableOpacity>

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Name</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.backgroundSecondary, color: colors.text, borderColor: colors.divider }]}
                            value={editName}
                            onChangeText={setEditName}
                            placeholder="Enter your name"
                            placeholderTextColor={colors.textSecondary}
                        />

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Email</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.backgroundSecondary, color: colors.textSecondary, borderColor: colors.divider }]}
                            value={editEmail}
                            editable={false}
                            placeholder="Email"
                            placeholderTextColor={colors.textSecondary}
                        />

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Student ID</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.backgroundSecondary, color: colors.text, borderColor: colors.divider }]}
                            value={editStudentNumber}
                            onChangeText={setEditStudentNumber}
                            placeholder="Enter student ID"
                            placeholderTextColor={colors.textSecondary}
                        />

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: colors.backgroundSecondary }]}
                                onPress={() => setEditProfileVisible(false)}
                            >
                                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: colors.accentGreen }]}
                                onPress={handleSaveProfile}
                                disabled={saving}
                            >
                                {saving ? (
                                    <ActivityIndicator size="small" color="#FFF" />
                                ) : (
                                    <Text style={[styles.modalBtnText, { color: colors.buttonText }]}>Save</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            )}

            {/* ═══════════════════════════════════════════
          MODAL: Change Password
         ═══════════════════════════════════════════ */}
            {changePasswordVisible && (
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Change Password</Text>

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Current Password</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.backgroundSecondary, color: colors.text, borderColor: colors.divider }]}
                            value={currentPassword}
                            onChangeText={setCurrentPassword}
                            placeholder="Enter current password"
                            placeholderTextColor={colors.textSecondary}
                            secureTextEntry
                        />

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>New Password</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.backgroundSecondary, color: colors.text, borderColor: colors.divider }]}
                            value={newPassword}
                            onChangeText={setNewPassword}
                            placeholder="Enter new password"
                            placeholderTextColor={colors.textSecondary}
                            secureTextEntry
                        />

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Confirm New Password</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.backgroundSecondary, color: colors.text, borderColor: colors.divider }]}
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder="Confirm new password"
                            placeholderTextColor={colors.textSecondary}
                            secureTextEntry
                        />

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: colors.backgroundSecondary }]}
                                onPress={() => {
                                    setChangePasswordVisible(false);
                                    setCurrentPassword("");
                                    setNewPassword("");
                                    setConfirmPassword("");
                                }}
                            >
                                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: colors.accentGreen }]}
                                onPress={handleChangePassword}
                                disabled={changingPassword}
                            >
                                {changingPassword ? (
                                    <ActivityIndicator size="small" color="#FFF" />
                                ) : (
                                    <Text style={[styles.modalBtnText, { color: colors.buttonText }]}>Change</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            )}

            {/* Alert Modal */}
            <AlertModal
                visible={alertModal.visible}
                title={alertModal.title}
                message={alertModal.message}
                type={alertModal.type}
                onDismiss={() => setAlertModal({ ...alertModal, visible: false })}
                colors={colors}
            />

        </View>
    );
}

const baseStyles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    // ─── Header ───
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: Platform.OS === "ios" ? 56 : 44,
        paddingBottom: 12,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: "center",
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
    },
    // ─── Scroll ───
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 20,
        paddingBottom: 30,
    },
    // ─── Section ───
    sectionTitle: {
        fontSize: 13,
        fontWeight: "600",
        textTransform: "uppercase",
        letterSpacing: 0.5,
        marginBottom: 8,
        marginTop: 20,
        marginLeft: 4,
    },
    card: {
        borderRadius: 12,
        overflow: "hidden",
    },
    // ─── Rows ───
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: "transparent",
    },
    rowColumn: {
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: "transparent",
    },
    rowLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    rowRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flex: 1,
        justifyContent: "flex-end",
    },
    rowLabel: {
        fontSize: 15,
        fontWeight: "500",
    },
    rowValue: {
        fontSize: 14,
        maxWidth: 150,
    },
    // ─── Canteen Chips ───
    canteenOptions: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 12,
    },
    canteenChip: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 20,
        borderWidth: 1,
    },
    canteenChipText: {
        fontSize: 13,
        fontWeight: "600",
    },
    // ─── Theme Chips ───
    themeOptions: {
        flexDirection: "row",
        gap: 8,
        marginTop: 12,
    },
    themeChip: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
    },
    themeChipText: {
        fontWeight: "600",
    },
    // ─── Font Size Chips ───
    fontSizeOptions: {
        flexDirection: "row",
        gap: 8,
        marginTop: 12,
    },
    fontSizeChip: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
    },
    fontSizeChipText: {
        fontWeight: "600",
    },
    // ─── Logout ───
    logoutButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginTop: 30,
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1.5,
    },
    logoutText: {
        color: "#EF4444",
        fontSize: 16,
        fontWeight: "600",
    },
    // ─── Modals ───
    modalOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.4)",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 100,
    },
    modalContainer: {
        width: "88%",
        borderRadius: 16,
        padding: 24,
        maxHeight: "90%",
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: "700",
        marginBottom: 20,
        textAlign: "center",
    },
    inputLabel: {
        fontSize: 13,
        fontWeight: "500",
        marginBottom: 6,
        marginTop: 12,
    },
    input: {
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 15,
    },
    modalButtons: {
        flexDirection: "row",
        gap: 12,
        marginTop: 24,
    },
    modalBtn: {
        flex: 1,
        paddingVertical: 13,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    modalBtnText: {
        fontSize: 15,
        fontWeight: "600",
    },
    // ─── Avatar ───
    avatarContainer: {
        alignSelf: "center",
        marginBottom: 8,
        position: "relative",
    },
    avatar: {
        width: 90,
        height: 90,
        borderRadius: 45,
    },
    avatarPlaceholder: {
        width: 90,
        height: 90,
        borderRadius: 45,
        justifyContent: "center",
        alignItems: "center",
    },
    avatarBadge: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 26,
        height: 26,
        borderRadius: 13,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 2,
        borderColor: "#FFF",
    },
});
