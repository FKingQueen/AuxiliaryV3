import * as Notifications from 'expo-notifications';
import { db, doc, updateDoc } from './firestoreService';

// Set the default notification handler
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
    }),
});

// Request permission for notifications
export const requestNotificationPermission = async () => {
    try {
        const { status: currentStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = currentStatus;

        console.log('📝 Current notification status:', currentStatus);

        if (currentStatus !== 'granted') {
            console.log('⏳ Requesting notification permissions...');
            const { status: newStatus } = await Notifications.requestPermissionsAsync({
                ios: {
                    allowAlert: true,
                    allowBadge: true,
                    allowSound: true,
                    allowProvisional: true,
                },
            });
            finalStatus = newStatus;
            console.log('📝 New notification status:', newStatus);
        }

        if (finalStatus === 'granted' || finalStatus === 'provisional') {
            console.log('✅ Notification permission granted (status: ' + finalStatus + ')');
            return true;
        } else {
            console.log('⚠️ Notification permission denied (status: ' + finalStatus + ')');
            return false;
        }
    } catch (error) {
        console.error('❌ Error requesting notification permission:', error);
        return false;
    }
};

// Get Expo push token (which can be used with FCM)
export const getExpoNotificationToken = async () => {
    try {
        const token = (
            await Notifications.getExpoPushTokenAsync({
                projectId: '172d05eb-f382-4ddd-93e7-0c88b42f95b8', // Expo/EAS Project ID from app.json
            })
        ).data;
        console.log('🔔 Expo Notification Token:', token);
        return token;
    } catch (error) {
        console.error('❌ Error getting notification token:', error);
        return null;
    }
};

// Save notification token to Firebase user document
export const saveNotificationTokenToFirebase = async (userId, token) => {
    try {
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, {
            expoNotificationToken: token,
            notificationTokenUpdatedAt: new Date(),
        });
        console.log('✅ Notification token saved to Firestore');
    } catch (error) {
        console.error('❌ Error saving notification token:', error);
    }
};

// Handle foreground notifications (when app is open)
export const setupForegroundNotificationHandler = () => {
    const subscription = Notifications.addNotificationReceivedListener(
        (notification) => {
            console.log('📬 Foreground notification received:', notification);
            console.log('📬 Notification title:', notification.request.content.title);
            console.log('📬 Notification body:', notification.request.content.body);
            console.log('📬 Notification data:', notification.request.content.data);
        }
    );

    return subscription;
};

// Handle background notifications (when app is closed or in background)
export const setupBackgroundNotificationHandler = () => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
        (response) => {
            console.log('📲 Notification response received:', response);
            const { orderId } = response.notification.request.content.data;
            if (orderId) {
                console.log('Opening order:', orderId);
                // You can navigate to order details here if needed
            }
        }
    );

    return subscription;
};

// Initialize all notification handlers
export const initializeNotifications = async (userId) => {
    try {
        console.log('🚀 Starting notification initialization for user:', userId);

        // Request permission
        const hasPermission = await requestNotificationPermission();
        console.log('📋 Permission granted:', hasPermission);

        if (hasPermission && userId) {
            // Get and save notification token
            console.log('🔄 Getting notification token...');
            const token = await getExpoNotificationToken();
            console.log('🎫 Token received:', token ? token.substring(0, 20) + '...' : 'null');

            if (token) {
                console.log('💾 Saving token to Firestore...');
                await saveNotificationTokenToFirebase(userId, token);
                console.log('✅ Token saved successfully');
            } else {
                console.warn('⚠️ Could not obtain notification token');
            }

            // Set up handlers
            console.log('🔗 Setting up notification handlers...');
            const foregroundSub = setupForegroundNotificationHandler();
            const backgroundSub = setupBackgroundNotificationHandler();

            console.log('✅ All notification handlers initialized');

            return {
                foregroundSubscription: foregroundSub,
                backgroundSubscription: backgroundSub,
            };
        } else {
            console.warn('⚠️ No permission or missing userId. Permission:', hasPermission, 'UserId:', userId);
            return null;
        }
    } catch (error) {
        console.error('❌ Error initializing notifications:', error);
        console.error('❌ Error stack:', error.stack);
        return null;
    }
};
