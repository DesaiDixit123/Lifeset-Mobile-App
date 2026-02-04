/**
 * Firebase Cloud Messaging (Push Notifications) Service
 * 
 * Integrates Firebase Cloud Messaging with Expo Notifications
 */

import { Platform, Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isFirebaseConfigured } from './config';
import { navigationRef } from '../../navigation/navigationRef';

// Dynamically import Firebase Messaging and App modules
// Using RNFirebase v21+ modular API - NO manual initializeApp() needed
// Firebase is auto-initialized from google-services.json
let messaging: any = null;
let getApp: any = null;
let messagingLoadError: any = null;
try {
  messaging = require('@react-native-firebase/messaging').default;
  // Import getApp to verify Firebase app exists (modular API)
  const appModule = require('@react-native-firebase/app');
  getApp = appModule.getApp;
  // Always log (works in production too)
  console.log('[Firebase Notifications] ✅ Firebase Messaging module loaded successfully');
} catch (error) {
  messagingLoadError = error;
  // Always log (works in production too)
  console.error('[Firebase Notifications] ❌ @react-native-firebase/messaging not available');
  console.error('[Firebase Notifications] This usually means:');
  console.error('[Firebase Notifications] 1. Running in Expo development build (use standalone APK for Firebase)');
  console.error('[Firebase Notifications] 2. Firebase native modules not properly linked');
  console.error('[Firebase Notifications] 3. App needs to be rebuilt with Firebase dependencies');
  console.error('[Firebase Notifications] Error details:', error);
}

let notificationsInitialized = false;

/**
 * NOTE: Notification handler is configured in src/services/push.ts
 * Do NOT set handler here - it will override Expo's default image handling
 * Allow OS default to display images automatically
 */

/**
 * Verify Firebase app is ready (RNFirebase v21+)
 * Firebase auto-initializes from google-services.json
 * We just need to verify it exists using getApp()
 */
const verifyFirebaseApp = (): boolean => {
  try {
    if (!getApp) {
      console.warn('[Firebase Notifications] ⚠️ getApp not available');
      return false;
    }
    const app = getApp();
    console.log('[Firebase Notifications] 🔥 Firebase app verified:', app.name);
    return true;
  } catch (error: any) {
    console.error('[Firebase Notifications] ❌ Firebase app not initialized:', error?.message);
    console.error('[Firebase Notifications] This means google-services.json is not properly configured or app needs rebuild');
    return false;
  }
};

/**
 * Initialize Firebase Cloud Messaging
 */
export const initializeNotifications = async () => {
  try {
    if (!messaging) {
      // Always log (works in production too)
      console.warn('[Firebase Notifications] ⚠️ Cannot initialize notifications: Messaging module not available');
      console.warn('[Firebase Notifications] FCM requires standalone APK build (not Expo development build)');
      return false;
    }

    if (!isFirebaseConfigured()) {
      if (__DEV__) {
        console.warn('[Firebase Notifications] Firebase not configured. Please update firebase config.');
      }
      return false;
    }

    // Verify Firebase app is ready (RNFirebase auto-initializes from google-services.json)
    if (!verifyFirebaseApp()) {
      console.error('[Firebase Notifications] ❌ Cannot initialize: Firebase app not ready');
      return false;
    }

    // Request notification permissions
    // On Android 13+, we need to use Expo Notifications to show the system dialog
    // On iOS, Firebase messaging handles it
    let enabled = false;
    
    if (Platform.OS === 'android') {
      // Use Expo Notifications for Android (shows system permission dialog)
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        // Request permission - this will show the system dialog
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
        
        // Always log (works in production)
        console.log('[Firebase Notifications] Permission request result:', status);
      }
      
      enabled = finalStatus === 'granted';
      
      if (!enabled) {
        console.warn('[Firebase Notifications] Notification permission not granted on Android');
        return false;
      }
      
      // Also request Firebase messaging permission (for FCM token)
      try {
        const authStatus = await messaging().requestPermission();
        enabled = authStatus === 1 || authStatus === 2;
      } catch (permError: any) {
        // Handle API key errors gracefully
        if (permError?.message?.includes('API key') || permError?.code === 'messaging/unknown') {
          console.error('[Firebase Notifications] ❌ Invalid Firebase API key. Please update google-services.json with valid credentials.');
          return false;
        }
        throw permError; // Re-throw if it's a different error
      }
    } else {
      // iOS - use Firebase messaging permission request
      try {
        const authStatus = await messaging().requestPermission();
        // AuthorizationStatus constants: 1 = AUTHORIZED, 2 = PROVISIONAL
        enabled = authStatus === 1 || authStatus === 2;
      } catch (permError: any) {
        // Handle API key errors gracefully
        if (permError?.message?.includes('API key') || permError?.code === 'messaging/unknown') {
          console.error('[Firebase Notifications] ❌ Invalid Firebase API key. Please update google-services.json with valid credentials.');
          return false;
        }
        throw permError; // Re-throw if it's a different error
      }
    }

    if (!enabled) {
      // Always log (works in production)
      console.warn('[Firebase Notifications] User has not granted notification permissions');
      if (__DEV__) {
        console.warn('[Firebase Notifications] Permission status:', enabled);
      }
      return false;
    }
    
    // Always log (works in production)
    console.log('[Firebase Notifications] ✅ Notification permissions granted');

    // Verify messaging module is ready
    if (!messaging) {
      console.error('[Firebase Notifications] ❌ Messaging module not available');
      return false;
    }
    
    // Verify Firebase app is ready (already checked above, but double-check before token generation)
    if (!verifyFirebaseApp()) {
      console.error('[Firebase Notifications] ❌ Cannot get token: Firebase app not ready');
      return false;
    }
    
    // Wait a bit to ensure Firebase native module is fully ready
    // Firebase auto-initializes from google-services.json - no manual init needed
    console.log('[Firebase Notifications] ⏳ Waiting for Firebase native module to be ready...');
    await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second delay
    
    // Get FCM token with retry logic and timeout
    let token: string | null = null;
    const maxRetries = 2;
    const timeoutMs = 15000; // Increased to 15 seconds
    
    try {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          if (attempt > 1) {
            console.log(`[Firebase Notifications] 🔄 Retry attempt ${attempt}/${maxRetries}...`);
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
          }
          
          console.log('[Firebase Notifications] 🔄 Calling messaging().getToken()...');
          console.log('[Firebase Notifications] Messaging module check:', {
            messagingAvailable: !!messaging,
            messagingType: typeof messaging,
            isFunction: typeof messaging === 'function',
          });
          
          // Add timeout to prevent hanging
          const tokenPromise = messaging().getToken();
          const timeoutPromise = new Promise<null>((_, reject) => 
            setTimeout(() => reject(new Error(`getToken() timed out after ${timeoutMs/1000} seconds`)), timeoutMs)
          );
          
          token = await Promise.race([tokenPromise, timeoutPromise]);
          console.log('[Firebase Notifications] ✅ getToken() completed');
          break; // Success, exit retry loop
        } catch (tokenError: any) {
          const isTimeout = tokenError?.message?.includes('timed out');
          const isLastAttempt = attempt === maxRetries;
          
          if (isTimeout && !isLastAttempt) {
            console.warn(`[Firebase Notifications] ⚠️ getToken() timed out on attempt ${attempt}, will retry...`);
            continue; // Retry
          } else {
            // Last attempt failed or non-timeout error
            console.error(`[Firebase Notifications] ❌ getToken() failed on attempt ${attempt}:`, tokenError?.message);
            throw tokenError; // Re-throw to outer catch
          }
        }
      }
      
      // Always log token info (works in production too)
      if (token) {
        console.log('[Firebase Notifications] ✅ FCM Token obtained, length:', token.length);
        console.log('[Firebase Notifications] Token preview:', token.substring(0, 30) + '...');
      } else {
        console.error('[Firebase Notifications] ❌ FCM Token is null!');
        console.error('[Firebase Notifications] This usually means Firebase is not properly configured');
        return false;
      }

      // Save token to backend
      console.log('[Firebase Notifications] 🔄 Saving token to backend...');
      await saveFCMTokenToBackend(token);
    } catch (tokenError: any) {
      console.error('[Firebase Notifications] ❌ Error in getToken() or save:', tokenError);
      console.error('[Firebase Notifications] Error message:', tokenError?.message);
      
      // Check if it's a timeout
      if (tokenError?.message?.includes('timed out')) {
        console.error('[Firebase Notifications] ⚠️ getToken() is hanging - Firebase may not be properly configured');
        console.error('[Firebase Notifications] Check: 1) google-services.json is correct 2) Firebase project is set up 3) App was rebuilt');
        return false; // Don't fail initialization, just skip token registration
      }
      
      // Handle API key errors gracefully
      if (tokenError?.message?.includes('API key') || tokenError?.code === 'messaging/unknown') {
        console.error('[Firebase Notifications] ❌ Invalid Firebase API key. Please update google-services.json with valid credentials.');
        console.error('[Firebase Notifications] Error details:', tokenError?.message || tokenError);
        return false; // Don't fail initialization, just skip token registration
      }
      throw tokenError; // Re-throw if it's a different error
    }

    // Listen for token refresh
    messaging().onTokenRefresh(async (newToken) => {
      if (__DEV__) {
        console.log('[Firebase Notifications] FCM Token refreshed:', newToken);
      }
      await saveFCMTokenToBackend(newToken);
    });

    // Handle foreground messages
    messaging().onMessage(async (remoteMessage) => {
      // Always log (works in production too)
      console.log('[Firebase Notifications] 📨 Foreground message received:', {
        title: remoteMessage.notification?.title,
        body: remoteMessage.notification?.body,
        data: remoteMessage.data,
      });

      // Save notification to backend so it appears in notifications list
      // Note: Backend might have already created it when sending push, so we handle both cases
      try {
        const { globalApiClient } = await import('../api/client');
        const { useAuthStore } = await import('../../store/authStore');
        const { QueryClient } = await import('@tanstack/react-query');
        const { isAuthenticated, token, user } = useAuthStore.getState();
        
        if (isAuthenticated && token) {
          // Try to save notification to backend (backend might have already created it)
          try {
            const response = await globalApiClient.post('/notifications', {
              title: remoteMessage.notification?.title || 'New Notification',
              message: remoteMessage.notification?.body || '',
              type: remoteMessage.data?.type || 'SYSTEM',
              data: remoteMessage.data || {},
              isRead: false,
            });
            console.log('[Firebase Notifications] ✅ Notification saved to backend', {
              status: response?.status,
              notificationTitle: remoteMessage.notification?.title,
            });
          } catch (saveError: any) {
            // If save fails (e.g., duplicate, already exists), that's okay
            // Backend likely already created it when sending the push notification
            const isDuplicate = saveError.response?.status === 409 || 
                               saveError.response?.status === 400 ||
                               saveError.response?.data?.message?.toLowerCase().includes('duplicate') ||
                               saveError.response?.data?.message?.toLowerCase().includes('already exists');
            
            if (isDuplicate) {
              console.log('[Firebase Notifications] ℹ️ Notification already exists in backend (likely created when push was sent)');
            } else {
              console.warn('[Firebase Notifications] ⚠️ Failed to save notification to backend:', {
                message: saveError.message,
                status: saveError.response?.status,
                data: saveError.response?.data,
              });
            }
          }
          
          // Always invalidate notifications query to refresh the list
          // This ensures we fetch the notification even if save failed (backend might have created it)
          try {
            const queryClient = (global as any).queryClient;
            if (queryClient) {
              if (user?.id) {
                queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
                console.log('[Firebase Notifications] ✅ Notifications query invalidated for user:', user.id);
              } else {
                // Fallback: invalidate all notification queries using pattern matching
                queryClient.invalidateQueries({ queryKey: ['notifications'], exact: false });
                console.log('[Firebase Notifications] ✅ Notifications query invalidated (pattern match)');
              }
            } else {
              console.warn('[Firebase Notifications] ⚠️ queryClient not available, will refresh on screen focus');
            }
          } catch (invalidateError) {
            // If we can't invalidate, that's okay - the screen will refresh on focus
            console.log('[Firebase Notifications] ⚠️ Could not invalidate query (will refresh on screen focus)');
          }
        } else {
          console.warn('[Firebase Notifications] ⚠️ User not authenticated or no token, skipping notification save', {
            isAuthenticated,
            hasToken: !!token,
          });
        }
      } catch (error: any) {
        // Log but don't fail - notification will still be shown
        console.warn('[Firebase Notifications] ⚠️ Error in notification handling:', {
          message: error.message,
          status: error.response?.status,
          data: error.response?.data,
        });
      }

      // CRITICAL: Do NOT create local notifications from remote pushes
      // Local notifications prevent images from displaying
      // Let Expo/OS handle notification display automatically (including images)
      // ❌ REMOVED: scheduleNotificationAsync - this was blocking images
    });

    // Handle notification tap when app is in background (opened from notification)
    messaging().onNotificationOpenedApp(async (remoteMessage) => {
      console.log('[Firebase Notifications] 📱 Notification opened app from background:', {
        title: remoteMessage.notification?.title,
        data: remoteMessage.data,
      });
      
      // Ensure notification is saved to backend (in case background handler missed it)
      // Note: Backend might have already created it when sending push, so we handle both cases
      try {
        const { globalApiClient } = await import('../api/client');
        const { useAuthStore } = await import('../../store/authStore');
        const { isAuthenticated, token, user } = useAuthStore.getState();
        
        if (isAuthenticated && token) {
          // Try to save notification to backend (backend might have already created it)
          try {
            const response = await globalApiClient.post('/notifications', {
              title: remoteMessage.notification?.title || 'New Notification',
              message: remoteMessage.notification?.body || '',
              type: remoteMessage.data?.type || 'SYSTEM',
              data: remoteMessage.data || {},
              isRead: false,
            });
            console.log('[Firebase Notifications] ✅ Background tap notification saved to backend', {
              status: response?.status,
            });
          } catch (saveError: any) {
            // If save fails (e.g., duplicate, already exists), that's okay
            const isDuplicate = saveError.response?.status === 409 || 
                               saveError.response?.status === 400 ||
                               saveError.response?.data?.message?.toLowerCase().includes('duplicate') ||
                               saveError.response?.data?.message?.toLowerCase().includes('already exists');
            
            if (isDuplicate) {
              console.log('[Firebase Notifications] ℹ️ Notification already exists in backend (likely created when push was sent)');
            } else {
              console.warn('[Firebase Notifications] ⚠️ Failed to save background tap notification:', {
                message: saveError.message,
                status: saveError.response?.status,
                data: saveError.response?.data,
              });
            }
          }
          
          // Always invalidate notifications query to refresh the list
          try {
            const queryClient = (global as any).queryClient;
            if (queryClient) {
              if (user?.id) {
                queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
                console.log('[Firebase Notifications] ✅ Notifications query invalidated after background tap for user:', user.id);
              } else {
                // Fallback: invalidate all notification queries using pattern matching
                queryClient.invalidateQueries({ queryKey: ['notifications'], exact: false });
                console.log('[Firebase Notifications] ✅ Notifications query invalidated after background tap (pattern match)');
              }
            } else {
              console.warn('[Firebase Notifications] ⚠️ queryClient not available, will refresh on screen focus');
            }
          } catch (invalidateError) {
            console.log('[Firebase Notifications] ⚠️ Could not invalidate query (will refresh on screen focus)');
          }
        } else {
          console.warn('[Firebase Notifications] ⚠️ User not authenticated on background tap, skipping save');
        }
      } catch (error: any) {
        // Log error but don't fail - notification will still be handled
        console.warn('[Firebase Notifications] ⚠️ Error in background tap notification handling:', {
          message: error.message,
          status: error.response?.status,
        });
      }
      
      handleNotificationTap(remoteMessage);
    });

    // Handle notification tap when app is opened from terminated state
    messaging()
      .getInitialNotification()
      .then(async (remoteMessage) => {
        if (remoteMessage) {
          console.log('[Firebase Notifications] 📱 Notification opened app from terminated state:', {
            title: remoteMessage.notification?.title,
            data: remoteMessage.data,
          });
          
          // Ensure notification is saved to backend
          try {
            const { globalApiClient } = await import('../api/client');
            const { useAuthStore } = await import('../../store/authStore');
            const { isAuthenticated, token } = useAuthStore.getState();
            
            if (isAuthenticated && token) {
              const response = await globalApiClient.post('/notifications', {
                title: remoteMessage.notification?.title || 'New Notification',
                message: remoteMessage.notification?.body || '',
                type: remoteMessage.data?.type || 'SYSTEM',
                data: remoteMessage.data || {},
                isRead: false,
              });
              console.log('[Firebase Notifications] ✅ Terminated state notification saved to backend', {
                status: response?.status,
              });
              // Note: Notifications list will refresh when user opens the notifications screen
            } else {
              console.warn('[Firebase Notifications] ⚠️ User not authenticated on terminated tap, skipping save');
            }
          } catch (error: any) {
            // Log error but don't fail
            console.warn('[Firebase Notifications] ⚠️ Failed to save terminated state notification:', {
              message: error.message,
              status: error.response?.status,
            });
          }
          
          // Wait a bit for navigation to be ready
          setTimeout(() => {
            handleNotificationTap(remoteMessage);
          }, 1000);
        }
      });

    // Note: Background message handler is registered in index.js
    // It must be registered at the top level before registerRootComponent

    notificationsInitialized = true;
    
    if (__DEV__) {
      console.log('[Firebase Notifications] Initialized successfully');
    }
    
    return true;
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Initialization error:', error);
    }
    return false;
  }
};

/**
 * Save FCM token to backend
 * Only saves if user is authenticated
 */
const saveFCMTokenToBackend = async (token: string) => {
  try {
    // Check if user is authenticated before saving
    const { useAuthStore } = await import('../../store/authStore');
    const { isAuthenticated, token: authToken } = useAuthStore.getState();
    
    if (!isAuthenticated || !authToken) {
      // Always log (works in production too)
      console.warn('[Firebase Notifications] ⚠️ User not authenticated, skipping FCM token save');
      console.warn('[Firebase Notifications] Token will be saved after login');
      
      // Store token locally to save later when user logs in
      try {
        await AsyncStorage.setItem('pending_fcm_token', token);
        console.log('[Firebase Notifications] FCM token stored locally, will save after login');
      } catch (storageError) {
        console.error('[Firebase Notifications] Failed to store pending FCM token:', storageError);
      }
      
      return;
    }
    
    // Dynamically import to avoid circular dependencies
    const { globalApiClient } = await import('../api/client');
    
    // Save FCM token to backend
    // Endpoint: POST /notifications/token
    console.log('[Firebase Notifications] 📤 Attempting to save FCM token to backend...');
    console.log('[Firebase Notifications] Endpoint: POST /notifications/token');
    console.log('[Firebase Notifications] Payload:', { 
      tokenLength: token.length, 
      platform: Platform.OS,
      tokenPreview: token.substring(0, 20) + '...'
    });
    
    let response;
    try {
      response = await globalApiClient.post('/notifications/token', { 
        token,
        platform: Platform.OS, // 'ios' or 'android'
      });
    } catch (apiError: any) {
      console.error('[Firebase Notifications] ❌ API call failed');
      console.error('[Firebase Notifications] Error status:', apiError?.response?.status);
      console.error('[Firebase Notifications] Error data:', JSON.stringify(apiError?.response?.data));
      console.error('[Firebase Notifications] Error message:', apiError?.message);
      throw apiError; // Re-throw to be caught by outer catch
    }
    
    // Always log (works in production too)
    console.log('[Firebase Notifications] ✅ FCM Token saved to backend successfully');
    console.log('[Firebase Notifications] ✅ Backend confirmed token storage');
    console.log('[Firebase Notifications] Token length:', token.length);
    console.log('[Firebase Notifications] Platform:', Platform.OS);
    console.log('[Firebase Notifications] Response status:', response?.status);
    console.log('[Firebase Notifications] Response data:', JSON.stringify(response?.data));
    
    // Verify the response indicates success
    if (response?.status === 200 || response?.status === 201) {
      console.log('[Firebase Notifications] ✅ HTTP status indicates success - token is stored in backend');
    } else {
      console.warn('[Firebase Notifications] ⚠️ Unexpected HTTP status:', response?.status);
    }
    
    // Also log to Android logcat for debugging
    if (Platform.OS === 'android') {
      console.log('[Firebase Notifications] Token registration SUCCESS - check backend database');
    }
    
    // Clear any pending token since we successfully saved
    try {
      await AsyncStorage.removeItem('pending_fcm_token');
    } catch (storageError) {
      // Ignore storage errors
    }
    
    if (__DEV__) {
      console.log('[Firebase Notifications] Full token:', token);
      console.log('[Firebase Notifications] Full response:', response);
    }
  } catch (error: any) {
    // Always log errors (works in production too)
    console.error('[Firebase Notifications] ❌ Error saving FCM token to backend');
    console.error('[Firebase Notifications] Error status:', error?.response?.status);
    console.error('[Firebase Notifications] Error message:', error?.response?.data || error?.message);
    console.error('[Firebase Notifications] Error details:', JSON.stringify(error?.response?.data || error?.message));
    console.error('[Firebase Notifications] Token that failed:', token?.substring(0, 20) + '...');
    console.error('[Firebase Notifications] Full error:', error);
    
    if (__DEV__) {
      if (error?.response?.status === 404) {
        console.warn('[Firebase Notifications] FCM token endpoint not found (404). Check backend implementation.');
      } else if (error?.response?.status === 401) {
        console.warn('[Firebase Notifications] Authentication failed. User may not be logged in.');
        console.warn('[Firebase Notifications] Storing token locally to save after login');
        // Store token locally to save later when user logs in
        try {
          await AsyncStorage.setItem('pending_fcm_token', token);
        } catch (storageError) {
          console.error('[Firebase Notifications] Failed to store pending FCM token:', storageError);
        }
      } else if (error?.response?.status === 400) {
        console.warn('[Firebase Notifications] Bad request. Check payload format.');
        console.warn('[Firebase Notifications] Request payload:', { token: token?.substring(0, 20) + '...', platform: Platform.OS });
        console.warn('[Firebase Notifications] Response data:', error?.response?.data);
      } else {
        console.error('[Firebase Notifications] Full error:', error);
        console.error('[Firebase Notifications] Error response:', error?.response?.data);
      }
    }
  }
};

/**
 * Get FCM token
 */
export const getFCMToken = async (): Promise<string | null> => {
  try {
    if (!messaging) return null;
    
    if (!notificationsInitialized) {
      await initializeNotifications();
    }
    
    try {
      // messaging() will throw if Firebase app is not initialized
      // This is the correct way to check - let messaging() handle the error
      const token = await messaging().getToken();
      return token;
    } catch (tokenError: any) {
      // Handle "no app" error - Firebase not initialized
      if (tokenError?.message?.includes('No Firebase App') || tokenError?.message?.includes('has been created')) {
        console.error('[Firebase Notifications] ❌ Firebase app not initialized. Check google-services.json configuration.');
        console.error('[Firebase Notifications] Error:', tokenError?.message);
        return null;
      }
      // Handle API key errors gracefully
      if (tokenError?.message?.includes('API key') || tokenError?.code === 'messaging/unknown') {
        console.error('[Firebase Notifications] ❌ Invalid Firebase API key. Please update google-services.json with valid credentials.');
        return null;
      }
      throw tokenError; // Re-throw if it's a different error
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Error getting FCM token:', error);
    }
    return null;
  }
};

/**
 * Delete FCM token (for logout)
 */
export const deleteFCMToken = async () => {
  try {
    if (!messaging) return;
    
    await messaging().deleteToken();
    if (__DEV__) {
      console.log('[Firebase Notifications] FCM token deleted');
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Error deleting FCM token:', error);
    }
  }
};

/**
 * Check if notifications are enabled
 */
export const areNotificationsEnabled = async (): Promise<boolean> => {
  try {
    if (!messaging) return false;
    
    const authStatus = await messaging().hasPermission();
    // AuthorizationStatus constants: 1 = AUTHORIZED, 2 = PROVISIONAL
    return authStatus === 1 || authStatus === 2;
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Error checking notification status:', error);
    }
    return false;
  }
};

/**
 * Request notification permissions
 * This will show the system permission dialog
 */
export const requestNotificationPermissions = async (): Promise<boolean> => {
  try {
    if (!messaging) {
      console.warn('[Firebase Notifications] Messaging module not available');
      return false;
    }

    if (Platform.OS === 'android') {
      // Use Expo Notifications for Android (shows system permission dialog)
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        // Request permission - this will show the system dialog
        console.log('[Firebase Notifications] Requesting notification permission...');
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
        
        // Always log (works in production)
        console.log('[Firebase Notifications] Permission request result:', status);
      }
      
      const enabled = finalStatus === 'granted';
      
      if (enabled) {
        // Also request Firebase messaging permission and initialize
        const authStatus = await messaging().requestPermission();
        const fcmEnabled = authStatus === 1 || authStatus === 2;
        
        if (fcmEnabled) {
          try {
            await initializeNotifications();
          } catch (initError: any) {
            // Handle API key errors gracefully
            if (initError?.message?.includes('API key') || initError?.code === 'messaging/unknown') {
              console.error('[Firebase Notifications] ❌ Invalid Firebase API key. Please update google-services.json with valid credentials.');
              return false;
            }
            throw initError; // Re-throw if it's a different error
          }
        }
        
        return fcmEnabled;
      }
      
      return false;
    } else {
      // iOS - use Firebase messaging permission request
      const authStatus = await messaging().requestPermission();
      // AuthorizationStatus constants: 1 = AUTHORIZED, 2 = PROVISIONAL
      const enabled = authStatus === 1 || authStatus === 2;
      
      if (enabled) {
        await initializeNotifications();
      }
      
      return enabled;
    }
  } catch (error) {
    // Always log errors (works in production)
    console.error('[Firebase Notifications] Error requesting permissions:', error);
    if (__DEV__) {
      console.error('[Firebase Notifications] Full error:', error);
    }
    return false;
  }
};

/**
 * Handle notification tap - navigate to appropriate screen based on data/redirectUrl
 */
const handleNotificationTap = (remoteMessage: any) => {
  try {
    const data = remoteMessage.data || {};
    const redirectUrl = data.redirectUrl;

    if (__DEV__) {
      console.log('[Firebase Notifications] Handling notification tap:', { data, redirectUrl });
    }

    // If redirectUrl is provided, handle it
    if (redirectUrl) {
      // Check if it's a deep link or external URL
      if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
        // External URL - open in browser or handle as deep link
        if (redirectUrl.includes('lifeset.app') || redirectUrl.includes('localhost')) {
          // Internal deep link - parse and navigate
          handleDeepLink(redirectUrl);
        } else {
          // External URL - open in browser
          Linking.openURL(redirectUrl).catch(err => {
            if (__DEV__) {
              console.error('[Firebase Notifications] Failed to open URL:', err);
            }
          });
        }
      } else {
        // Internal deep link
        handleDeepLink(redirectUrl);
      }
    } else {
      // Handle based on notification data type
      if (data.type) {
        handleNotificationByType(data);
      }
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Error handling notification tap:', error);
    }
  }
};

/**
 * Handle deep link navigation
 */
const handleDeepLink = (url: string) => {
  try {
    if (!navigationRef.current?.isReady()) {
      if (__DEV__) {
        console.warn('[Firebase Notifications] Navigation not ready, retrying...');
      }
      setTimeout(() => handleDeepLink(url), 500);
      return;
    }

    // Parse URL and navigate
    const urlObj = new URL(url);
    const path = urlObj.pathname;
    const params = Object.fromEntries(urlObj.searchParams.entries());

    if (__DEV__) {
      console.log('[Firebase Notifications] Navigating to:', path, params);
    }

    // Map URL paths to navigation routes
    if (path.includes('/articles/') || path.includes('/article/')) {
      const articleId = path.split('/').pop() || params.articleId;
      navigationRef.current.navigate('CurrentAffairsDetail', { articleId });
    } else if (path.includes('/gk/') || path.includes('/general-knowledge/')) {
      const articleId = path.split('/').pop() || params.articleId;
      navigationRef.current.navigate('GeneralKnowledgeDetail', { articleId });
    } else if (path.includes('/mcq')) {
      navigationRef.current.navigate('MCQScreen');
    } else if (path.includes('/profile')) {
      navigationRef.current.navigate('Profile');
    } else if (path.includes('/networking')) {
      navigationRef.current.navigate('Networking');
    } else if (path.includes('/dashboard') || path === '/') {
      navigationRef.current.navigate('Dashboard');
    } else {
      // Default to dashboard
      navigationRef.current.navigate('Dashboard');
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Error handling deep link:', error);
    }
  }
};

/**
 * Handle notification by type
 */
const handleNotificationByType = (data: any) => {
  try {
    if (!navigationRef.current?.isReady()) {
      setTimeout(() => handleNotificationByType(data), 500);
      return;
    }

    switch (data.type) {
      case 'article':
        if (data.articleId) {
          navigationRef.current.navigate('CurrentAffairsDetail', { articleId: data.articleId });
        }
        break;
      case 'gk':
      case 'general_knowledge':
        if (data.articleId) {
          navigationRef.current.navigate('GeneralKnowledgeDetail', { articleId: data.articleId });
        }
        break;
      case 'event':
      case 'college-event':
      case 'college_event':
        if (data.eventId) {
          navigationRef.current.navigate('EventDetail', { eventId: data.eventId });
        } else {
          // Fallback: navigate to events list
          navigationRef.current.navigate('CollegeEvents');
        }
        break;
      case 'chat':
      case 'CHAT':
      case 'chat_message':
        if (data.userId || data.senderId) {
          navigationRef.current.navigate('Chat', { userId: data.userId || data.senderId });
        } else {
          navigationRef.current.navigate('Networking');
        }
        break;
      case 'connection_request':
      case 'CONNECTION_REQUEST':
        // Navigate to networking invites tab
        navigationRef.current.navigate('Networking');
        break;
      case 'connection_accepted':
      case 'CONNECTION_ACCEPTED':
        // Navigate to networking or chat if userId provided
        if (data.userId) {
          navigationRef.current.navigate('Chat', { userId: data.userId });
        } else {
          navigationRef.current.navigate('Networking');
        }
        break;
      case 'invitation':
      case 'INVITATION':
        // Navigate to networking invites
        navigationRef.current.navigate('Networking');
        break;
      case 'mcq':
        navigationRef.current.navigate('MCQScreen');
        break;
      case 'profile':
        navigationRef.current.navigate('Profile');
        break;
      case 'networking':
        navigationRef.current.navigate('Networking');
        break;
      default:
        navigationRef.current.navigate('Dashboard');
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Notifications] Error handling notification by type:', error);
    }
  }
};

/**
 * Refresh FCM token (call this on login)
 * Also saves any pending token that was stored before login
 */
export const refreshFCMToken = async (): Promise<string | null> => {
  try {
    console.log('[Firebase Notifications] 🔄 refreshFCMToken called');
    console.log('[Firebase Notifications] Messaging module status:', messaging ? 'AVAILABLE' : 'NOT AVAILABLE');
    
    if (!messaging) {
      // Always log (works in production too)
      console.error('[Firebase Notifications] ❌ Cannot refresh FCM token: Messaging module not available');
      console.error('[Firebase Notifications] This means Firebase Messaging native module is not linked');
      console.error('[Firebase Notifications] Check: 1) Firebase is properly installed 2) App was rebuilt after Firebase installation');
      if (messagingLoadError) {
        console.error('[Firebase Notifications] Load error:', messagingLoadError);
      }
      return null;
    }
    
    // Verify Firebase app is ready (RNFirebase auto-initializes from google-services.json)
    if (!verifyFirebaseApp()) {
      console.error('[Firebase Notifications] ❌ Cannot refresh token: Firebase app not ready');
      return null;
    }
    
    console.log('[Firebase Notifications] ✅ Messaging module is available');
    
    // Check for pending token stored before login
    let pendingToken: string | null = null;
    try {
      pendingToken = await AsyncStorage.getItem('pending_fcm_token');
      if (pendingToken) {
        console.log('[Firebase Notifications] Found pending FCM token, will save after getting new token');
      }
    } catch (storageError) {
      // Ignore storage errors
    }
    
    // Get new token with retry logic and timeout
    console.log('[Firebase Notifications] 🔄 Attempting to get FCM token...');
    let token: string | null = null;
    const maxRetries = 2;
    const timeoutMs = 15000; // Increased to 15 seconds
    
    try {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          if (attempt > 1) {
            console.log(`[Firebase Notifications] 🔄 Retry attempt ${attempt}/${maxRetries}...`);
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
          }
          
          console.log('[Firebase Notifications] Calling messaging().getToken()...');
          
          // Add timeout to prevent hanging
          const tokenPromise = messaging().getToken();
          const timeoutPromise = new Promise<null>((_, reject) => 
            setTimeout(() => reject(new Error(`getToken() timed out after ${timeoutMs/1000} seconds`)), timeoutMs)
          );
          
          token = await Promise.race([tokenPromise, timeoutPromise]);
          console.log('[Firebase Notifications] ✅ getToken() completed');
          console.log('[Firebase Notifications] getToken() returned:', token ? `token (length: ${token.length})` : 'null');
          break; // Success, exit retry loop
        } catch (retryError: any) {
          const isTimeout = retryError?.message?.includes('timed out');
          const isLastAttempt = attempt === maxRetries;
          
          if (isTimeout && !isLastAttempt) {
            console.warn(`[Firebase Notifications] ⚠️ getToken() timed out on attempt ${attempt}, will retry...`);
            continue; // Retry
          } else {
            // Last attempt failed or non-timeout error - throw to outer catch
            throw retryError;
          }
        }
      }
    } catch (tokenError: any) {
      // Always log errors (works in production too)
      console.error('[Firebase Notifications] ❌ Error calling getToken():', tokenError);
      console.error('[Firebase Notifications] Error code:', tokenError?.code);
      console.error('[Firebase Notifications] Error message:', tokenError?.message);
      console.error('[Firebase Notifications] Error stack:', tokenError?.stack);
      
      // Check if it's a timeout
      if (tokenError?.message?.includes('timed out')) {
        console.error('[Firebase Notifications] ⚠️ getToken() is hanging - Firebase may not be properly configured');
      }
      
      // Handle API key errors gracefully
      if (tokenError?.message?.includes('API key') || tokenError?.code === 'messaging/unknown') {
        console.error('[Firebase Notifications] ❌ Invalid Firebase API key. Please update google-services.json with valid credentials.');
        console.error('[Firebase Notifications] Error details:', tokenError?.message || tokenError);
        return null;
      }
      throw tokenError; // Re-throw if it's a different error
    }
    
    if (token) {
      console.log('[Firebase Notifications] ✅ Token is not null, proceeding to save...');
      console.log('[Firebase Notifications] ✅ FCM token obtained, length:', token.length);
      console.log('[Firebase Notifications] Token preview:', token.substring(0, 30) + '...');
      
      // Save to backend (now that user is authenticated)
      console.log('[Firebase Notifications] 🔄 Saving FCM token to backend...');
      await saveFCMTokenToBackend(token);
      
      // Also try to save pending token if it's different
      if (pendingToken && pendingToken !== token) {
        console.log('[Firebase Notifications] Saving pending FCM token as well');
        await saveFCMTokenToBackend(pendingToken);
      }
      
      // Always log (works in production too)
      console.log('[Firebase Notifications] ✅ FCM Token refreshed on login');
      console.log('[Firebase Notifications] Token length:', token.length);
      
      if (__DEV__) {
        console.log('[Firebase Notifications] Full token:', token);
      }
    }
    
    return token;
  } catch (error) {
    // Always log errors (works in production too)
    console.error('[Firebase Notifications] ❌ Error refreshing FCM token');
    console.error('[Firebase Notifications] Error:', error?.message || error);
    
    if (__DEV__) {
      console.error('[Firebase Notifications] Full error:', error);
    }
    return null;
  }
};

/**
 * Diagnostic function to check FCM token registration status
 * Returns detailed diagnostic information
 */
export const diagnoseFCMTokenRegistration = async (): Promise<{
  success: boolean;
  message: string;
  diagnostics: {
    messagingAvailable: boolean;
    firebaseConfigured: boolean;
    permissionsGranted: boolean;
    userAuthenticated: boolean;
    tokenObtained: boolean;
    tokenSaved: boolean;
    error?: string;
  };
  token?: string;
}> => {
  const diagnostics = {
    messagingAvailable: false,
    firebaseConfigured: false,
    permissionsGranted: false,
    userAuthenticated: false,
    tokenObtained: false,
    tokenSaved: false,
    error: undefined as string | undefined,
  };

  try {
    // Check 1: Messaging module available
    diagnostics.messagingAvailable = !!messaging;
    if (!messaging) {
      return {
        success: false,
        message: 'Firebase Messaging module not available. Rebuild app with Firebase dependencies.',
        diagnostics,
      };
    }
    
    // Check 1.5: Verify Firebase app exists (RNFirebase auto-initializes from google-services.json)
    if (!verifyFirebaseApp()) {
      diagnostics.error = 'Firebase app not initialized. Check google-services.json configuration.';
      return {
        success: false,
        message: 'Firebase app not initialized. Check google-services.json configuration.',
        diagnostics,
      };
    }

    // Check 2: Firebase configured
    diagnostics.firebaseConfigured = isFirebaseConfigured();
    if (!diagnostics.firebaseConfigured) {
      return {
        success: false,
        message: 'Firebase not configured. Check firebase config.',
        diagnostics,
      };
    }

    // Check 3: Permissions
    if (Platform.OS === 'android') {
      const { status } = await Notifications.getPermissionsAsync();
      diagnostics.permissionsGranted = status === 'granted';
    } else {
      try {
        const authStatus = await messaging().requestPermission();
        diagnostics.permissionsGranted = authStatus === 1 || authStatus === 2;
      } catch (permError: any) {
        diagnostics.error = `Permission error: ${permError?.message || permError}`;
        diagnostics.permissionsGranted = false;
      }
    }

    if (!diagnostics.permissionsGranted) {
      return {
        success: false,
        message: 'Notification permissions not granted. User needs to grant permissions.',
        diagnostics,
      };
    }

    // Check 4: User authenticated
    const { useAuthStore } = await import('../../store/authStore');
    const { isAuthenticated, token: authToken } = useAuthStore.getState();
    diagnostics.userAuthenticated = !!(isAuthenticated && authToken);

    // Check 5: Get token
    let token: string | null = null;
    try {
      token = await messaging().getToken();
      diagnostics.tokenObtained = !!token;
    } catch (tokenError: any) {
      diagnostics.error = `Token error: ${tokenError?.message || tokenError}`;
      diagnostics.tokenObtained = false;
      return {
        success: false,
        message: `Failed to get FCM token: ${diagnostics.error}`,
        diagnostics,
      };
    }

    if (!token) {
      return {
        success: false,
        message: 'FCM token is null. Check Firebase configuration.',
        diagnostics,
      };
    }

    // Check 6: Save token
    if (diagnostics.userAuthenticated) {
      try {
        await saveFCMTokenToBackend(token);
        diagnostics.tokenSaved = true;
        return {
          success: true,
          message: 'FCM token registered successfully!',
          diagnostics,
          token: token.substring(0, 30) + '...',
        };
      } catch (saveError: any) {
        diagnostics.error = `Save error: ${saveError?.message || saveError}`;
        diagnostics.tokenSaved = false;
        return {
          success: false,
          message: `Token obtained but failed to save: ${diagnostics.error}`,
          diagnostics,
          token: token.substring(0, 30) + '...',
        };
      }
    } else {
      // Token obtained but user not authenticated
      try {
        await AsyncStorage.setItem('pending_fcm_token', token);
        return {
          success: true,
          message: 'FCM token obtained but user not authenticated. Token stored locally and will be saved after login.',
          diagnostics,
          token: token.substring(0, 30) + '...',
        };
      } catch (storageError) {
        diagnostics.error = `Storage error: ${storageError}`;
        return {
          success: false,
          message: `Token obtained but failed to store locally: ${diagnostics.error}`,
          diagnostics,
          token: token.substring(0, 30) + '...',
        };
      }
    }
  } catch (error: any) {
    diagnostics.error = error?.message || String(error);
    return {
      success: false,
      message: `Diagnostic error: ${diagnostics.error}`,
      diagnostics,
    };
  }
};

/**
 * Manual test function to check FCM token registration
 * Call this from dev menu or settings to test token registration
 */
export const testFCMTokenRegistration = async (): Promise<{ success: boolean; message: string; token?: string }> => {
  try {
    console.log('[Firebase Notifications] 🧪 Testing FCM token registration...');
    console.log('[Firebase Notifications] Step 1: Checking messaging module...');
    
    // Check if messaging is available
    if (!messaging) {
      console.error('[Firebase Notifications] ❌ Messaging module not available');
      return {
        success: false,
        message: 'Firebase Messaging module not available. Check Firebase installation and rebuild app.',
      };
    }
    
    // Verify Firebase app is ready (RNFirebase auto-initializes from google-services.json)
    if (!verifyFirebaseApp()) {
      return {
        success: false,
        message: 'Firebase app not initialized. Check google-services.json configuration.',
      };
    }
    
    console.log('[Firebase Notifications] ✅ Messaging module is available');
    console.log('[Firebase Notifications] Step 2: Checking authentication...');
    
    // Check authentication
    const { useAuthStore } = await import('../../store/authStore');
    const { isAuthenticated, token: authToken, user } = useAuthStore.getState();
    
    console.log('[Firebase Notifications] Auth state:', {
      isAuthenticated,
      hasAuthToken: !!authToken,
      userId: user?.id || user?._id,
    });
    
    if (!isAuthenticated || !authToken) {
      console.error('[Firebase Notifications] ❌ User not authenticated');
      return {
        success: false,
        message: 'User not authenticated. Please log in first.',
      };
    }
    
    console.log('[Firebase Notifications] ✅ User is authenticated:', user?.id || user?._id);
    console.log('[Firebase Notifications] Step 3: Getting FCM token...');
    
    // Ensure notifications are initialized first
    console.log('[Firebase Notifications] Checking if notifications are initialized...');
    if (!notificationsInitialized) {
      console.log('[Firebase Notifications] Notifications not initialized, initializing now...');
      try {
        await initializeNotifications();
        console.log('[Firebase Notifications] ✅ Notifications initialized');
        // Wait a bit for Firebase to be fully ready
        await new Promise(resolve => setTimeout(resolve, 1000));
        console.log('[Firebase Notifications] ✅ Waited for Firebase to be ready');
      } catch (initError: any) {
        console.error('[Firebase Notifications] ❌ Failed to initialize notifications:', initError);
        return {
          success: false,
          message: `Failed to initialize notifications: ${initError?.message || 'Unknown error'}`,
        };
      }
    } else {
      console.log('[Firebase Notifications] ✅ Notifications already initialized');
    }
    
    // Verify Firebase is configured
    console.log('[Firebase Notifications] Verifying Firebase configuration...');
    if (!isFirebaseConfigured()) {
      console.error('[Firebase Notifications] ❌ Firebase is not properly configured');
      return {
        success: false,
        message: 'Firebase is not properly configured. Check firebase config.',
      };
    }
    console.log('[Firebase Notifications] ✅ Firebase configuration verified');
    
    // Get FCM token with retry logic and timeout
    console.log('[Firebase Notifications] 🔄 Attempting to get FCM token...');
    let fcmToken: string | null = null;
    const maxRetries = 2;
    const timeoutMs = 15000; // Increased to 15 seconds
    
    try {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          if (attempt > 1) {
            console.log(`[Firebase Notifications] 🔄 Retry attempt ${attempt}/${maxRetries}...`);
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
          }
          
          console.log('[Firebase Notifications] Calling messaging().getToken()...');
          
          // Add timeout to prevent hanging
          const tokenPromise = messaging().getToken();
          const timeoutPromise = new Promise<null>((_, reject) => 
            setTimeout(() => reject(new Error(`getToken() timed out after ${timeoutMs/1000} seconds`)), timeoutMs)
          );
          
          fcmToken = await Promise.race([tokenPromise, timeoutPromise]);
          console.log('[Firebase Notifications] ✅ getToken() completed');
          console.log('[Firebase Notifications] getToken() returned:', fcmToken ? `token (length: ${fcmToken.length})` : 'null');
          break; // Success, exit retry loop
        } catch (retryError: any) {
          const isTimeout = retryError?.message?.includes('timed out');
          const isLastAttempt = attempt === maxRetries;
          
          if (isTimeout && !isLastAttempt) {
            console.warn(`[Firebase Notifications] ⚠️ getToken() timed out on attempt ${attempt}, will retry...`);
            continue; // Retry
          } else {
            // Last attempt failed or non-timeout error - throw to outer catch
            throw retryError;
          }
        }
      }
    } catch (tokenError: any) {
      console.error('[Firebase Notifications] ❌ Error getting FCM token:', tokenError);
      console.error('[Firebase Notifications] Error code:', tokenError?.code);
      console.error('[Firebase Notifications] Error message:', tokenError?.message);
      console.error('[Firebase Notifications] Error stack:', tokenError?.stack);
      console.error('[Firebase Notifications] Full error:', JSON.stringify(tokenError, Object.getOwnPropertyNames(tokenError)));
      
      // Check if it's a timeout
      if (tokenError?.message?.includes('timed out')) {
        console.error('[Firebase Notifications] ⚠️ getToken() is hanging - this usually means:');
        console.error('[Firebase Notifications] 1. Firebase is not properly configured');
        console.error('[Firebase Notifications] 2. google-services.json is missing or incorrect');
        console.error('[Firebase Notifications] 3. Firebase project is not set up correctly');
        console.error('[Firebase Notifications] 4. Network connectivity issue');
      }
      
      return {
        success: false,
        message: `Failed to get FCM token: ${tokenError?.message || 'Unknown error'}`,
      };
    }
    
    if (!fcmToken) {
      console.error('[Firebase Notifications] ❌ FCM token is null');
      console.error('[Firebase Notifications] This usually means Firebase is not properly configured');
      console.error('[Firebase Notifications] Check: 1) google-services.json is correct 2) Firebase project is set up 3) App was rebuilt after Firebase installation');
      return {
        success: false,
        message: 'Failed to get FCM token from Firebase (token is null).',
      };
    }
    
    console.log('[Firebase Notifications] ✅ FCM token obtained, length:', fcmToken.length);
    console.log('[Firebase Notifications] Token preview:', fcmToken.substring(0, 30) + '...');
    console.log('[Firebase Notifications] ✅ Token is not null, proceeding to save...');
    
    // Try to save
    console.log('[Firebase Notifications] 🔄 Attempting to save FCM token to backend...');
    try {
      await saveFCMTokenToBackend(fcmToken);
      console.log('[Firebase Notifications] ✅ Token save function completed successfully');
      console.log('[Firebase Notifications] ✅ FCM token registration test PASSED - token should be in backend database');
    } catch (saveError: any) {
      console.error('[Firebase Notifications] ❌ Error in saveFCMTokenToBackend:', saveError);
      console.error('[Firebase Notifications] Error response status:', saveError?.response?.status);
      console.error('[Firebase Notifications] Error response data:', JSON.stringify(saveError?.response?.data));
      console.error('[Firebase Notifications] Error message:', saveError?.message);
      return {
        success: false,
        message: `Token obtained but failed to save: ${saveError?.message || 'Unknown error'}`,
        token: fcmToken.substring(0, 30) + '...',
      };
    }
    
    return {
      success: true,
      message: 'FCM token registration test completed. Check logs for details.',
      token: fcmToken.substring(0, 30) + '...',
    };
  } catch (error: any) {
    console.error('[Firebase Notifications] ❌ Test failed:', error);
    return {
      success: false,
      message: `Test failed: ${error?.message || 'Unknown error'}`,
    };
  }
};
