import * as Notifications from 'expo-notifications';
import { onSnapshot, query, where, collection } from 'firebase/firestore';
import { db } from './firestoreService';

let unsubscribeOrderListener = null;

// Set notification handler
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
    }),
});

// Request notification permissions
export const requestLocalNotificationPermission = async () => {
    try {
        const { status } = await Notifications.requestPermissionsAsync();
        console.log('✅ Notification permission status:', status);
        return status === 'granted';
    } catch (error) {
        console.error('❌ Error requesting notification permission:', error);
        return false;
    }
};

// Listen to user's orders and show notification when ready
export const setupOrderStatusListener = (userId) => {
    if (!userId) return;

    try {
        // Unsubscribe from previous listener if exists
        if (unsubscribeOrderListener) {
            unsubscribeOrderListener();
        }

        // Query: Get all orders for this user that are "Ready"
        const ordersQuery = query(
            collection(db, 'orders'),
            where('userId', '==', userId)
        );

        // Listen for changes
        unsubscribeOrderListener = onSnapshot(
            ordersQuery,
            (snapshot) => {
                snapshot.docChanges().forEach((change) => {
                    if (change.type === 'added' || change.type === 'modified') {
                        const order = change.doc.data();
                        const orderId = change.doc.id;

                        console.log('📦 Order change detected:', {
                            docId: orderId,
                            status: order.status,
                            dataId: order.id,
                            type: change.type,
                        });

                        // Show notification only when status changes to "Ready"
                        if (order.status === 'Ready' && orderId) {
                            showOrderReadyNotification(
                                orderId,
                                order.items?.[0]?.canteenId || 'Canteen'
                            );
                        }
                    }
                });
            },
            (error) => {
                console.error('❌ Error listening to orders:', error);
            }
        );

        console.log('✅ Order status listener started for user:', userId);
    } catch (error) {
        console.error('❌ Error setting up order listener:', error);
    }
};

// Show local notification
export const showOrderReadyNotification = async (orderId, canteenName) => {
    try {
        if (!orderId) {
            console.warn('⚠️ Cannot show notification: orderId is undefined');
            return;
        }

        const orderIdShort = String(orderId).slice(0, 8).toUpperCase();

        await Notifications.scheduleNotificationAsync({
            content: {
                title: '🎉 Order Ready!',
                body: `Your order #${orderIdShort} ready for pickup at ${canteenName} Auxiliary`,
                sound: 'default',
                vibrate: [0, 250, 250, 250],
                badge: 1,
                data: {
                    orderId: orderId,
                    type: 'ORDER_READY',
                },
            },
            trigger: null, // Show immediately
        });

        console.log('📬 Order ready notification shown for:', orderId);
    } catch (error) {
        console.error('❌ Error showing notification:', error);
    }
};

// Clean up listener
export const stopOrderStatusListener = () => {
    if (unsubscribeOrderListener) {
        unsubscribeOrderListener();
        unsubscribeOrderListener = null;
        console.log('✅ Order status listener stopped');
    }
};

// Listen for notification responses (when user taps notification)
export const setupNotificationResponseListener = () => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
        (response) => {
            const { orderId } = response.notification.request.content.data;
            console.log('📲 User tapped notification for order:', orderId);
            // You can navigate to order details or mark as picked up here
        }
    );

    return subscription;
};
