import { registerRootComponent } from 'expo';
import App from './App';

// Import API_BASE_URL from client.ts for consistency
// Note: This is a TypeScript file, but it should work in the JS context
let API_BASE_URL;
try {
  // Try to import from the client module
  const clientModule = require('./src/services/api/client');
  API_BASE_URL = clientModule.API_BASE_URL;
} catch (importError) {
  // Fallback to same logic as client.ts if import fails
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  API_BASE_URL = envUrl || 'https://prodapi.lifeset.co.in/api/v1';
  console.warn('[Firebase] Could not import API_BASE_URL, using fallback:', API_BASE_URL);
}

// Register background message handler for Firebase Cloud Messaging
// This MUST be registered at the top level (before registerRootComponent)
// to handle notifications when app is in background or terminated
try {
  const messaging = require('@react-native-firebase/messaging').default;
  messaging().setBackgroundMessageHandler(async remoteMessage => {
    console.log('[Firebase] 📨 Message handled in the background!', {
      title: remoteMessage.notification?.title,
      body: remoteMessage.notification?.body,
      data: remoteMessage.data,
    });

    // Save notification to backend so it appears in notifications list
    // Note: We can't use React Query here as it's a background handler
    // The notification will be fetched when the app opens
    try {
      // Try to save if we have access to AsyncStorage and can get auth token
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      // FIX: Use correct key 'token' instead of 'authToken'
      const token = await AsyncStorage.getItem('token');
      const userString = await AsyncStorage.getItem('user');
      const userId = userString ? JSON.parse(userString).id : null;

      if (token) {
        const fetch = require('react-native').fetch || global.fetch;

        console.log('[Firebase] 📤 Saving background notification to:', API_BASE_URL);

        const response = await fetch(`${API_BASE_URL}/notifications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: remoteMessage.notification?.title || 'New Notification',
            message: remoteMessage.notification?.body || '',
            type: remoteMessage.data?.type || 'SYSTEM',
            data: remoteMessage.data || {},
            isRead: false,
          }),
        });

        if (response.ok) {
          const responseData = await response.json().catch(() => ({}));
          console.log('[Firebase] ✅ Background notification saved to backend', {
            status: response.status,
            notificationId: responseData?.data?.id || responseData?.id,
          });
        } else {
          const errorText = await response.text().catch(() => 'Unknown error');
          const isDuplicate = response.status === 409 ||
            response.status === 400 ||
            errorText.toLowerCase().includes('duplicate') ||
            errorText.toLowerCase().includes('already exists');

          if (isDuplicate) {
            console.log('[Firebase] ℹ️ Notification already exists in backend (likely created when push was sent)');
          } else {
            console.warn('[Firebase] ⚠️ Failed to save background notification', {
              status: response.status,
              statusText: response.statusText,
              error: errorText,
            });
          }
        }

        // Always invalidate notifications query to refresh the list when app opens
        // This ensures we fetch the notification even if save failed (backend might have created it)
        if (global.queryClient && userId) {
          try {
            global.queryClient.invalidateQueries({ queryKey: ['notifications', userId] });
            console.log('[Firebase] ✅ Invalidated notifications query for user:', userId);
          } catch (invalidateError) {
            console.warn('[Firebase] ⚠️ Could not invalidate query:', invalidateError);
          }
        } else {
          // Fallback: try pattern matching if user ID not available
          if (global.queryClient) {
            try {
              global.queryClient.invalidateQueries({ queryKey: ['notifications'], exact: false });
              console.log('[Firebase] ✅ Invalidated notifications query (pattern match)');
            } catch (invalidateError) {
              console.warn('[Firebase] ⚠️ Could not invalidate query:', invalidateError);
            }
          } else {
            console.warn('[Firebase] ⚠️ global.queryClient not available in background handler');
          }
        }
      } else {
        console.warn('[Firebase] ⚠️ No auth token found in AsyncStorage, skipping notification save');
      }
    } catch (error) {
      // Log but don't fail - notification will still be shown
      console.warn('[Firebase] ⚠️ Failed to save background notification to backend:', error.message);
      if (error.stack) {
        console.warn('[Firebase] Error stack:', error.stack);
      }
    }
  });
} catch (error) {
  // Firebase messaging not available (e.g., in development without proper setup)
  if (__DEV__) {
    console.warn('[Firebase] Background message handler not registered:', error);
  }
}

registerRootComponent(App);

