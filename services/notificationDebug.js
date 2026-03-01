// DEBUG: Notification Setup Test
// Add this to your RootLayoutNav component temporarily to debug notification issues

import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

export const debugNotifications = async () => {
    console.log('🔍 === NOTIFICATION DEBUG START ===');

    try {
        // Check notification permissions
        const { status } = await Notifications.getPermissionsAsync();
        console.log('📋 Current notification permission status:', status);

        // Check if app is in development mode
        console.log('📱 App is:', __DEV__ ? 'DEVELOPMENT' : 'PRODUCTION');

        // Get notification token
        try {
            const token = (
                await Notifications.getExpoPushTokenAsync({
                    projectId: '172d05eb-f382-4ddd-93e7-0c88b42f95b8',
                })
            ).data;
            console.log('🎫 Expo Notification Token:', token);
            console.log('📌 Save this token for testing:', token);
        } catch (error) {
            console.error('❌ Error getting token:', error);
        }

        // Check notification handler
        console.log('📤 Testing notification handler setup...');
        const testNotification = {
            title: 'Test Notification',
            body: 'This is a test notification to verify setup',
        };
        console.log('🧪 Test notification object:', testNotification);

        console.log('🔍 === NOTIFICATION DEBUG END ===');
    } catch (error) {
        console.error('🔍 Debug error:', error);
    }
};

// Use in your component like:
// useEffect(() => {
//   debugNotifications();
// }, []);
