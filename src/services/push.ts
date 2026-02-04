/**
 * Expo Push Notification Service
 * 
 * Handles push notification registration using Expo's built-in push notification system.
 * This uses Expo's native Firebase integration - no Firebase SDK needed in JS.
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Register device for push notifications
 * Returns Expo Push Token that can be sent to backend
 */
export async function registerForPush(): Promise<string | null> {
  try {
    // Only register on physical devices
    if (!Device.isDevice) {
      if (__DEV__) {
        console.warn('[Push] Not a physical device, skipping push registration');
      }
      return null;
    }

    // Check existing permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    // Request permissions if not granted
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    // If permission denied, return null
    if (finalStatus !== 'granted') {
      if (__DEV__) {
        console.warn('[Push] Notification permission not granted');
      }
      return null;
    }

    // Get Expo project ID from app config
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    
    if (!projectId) {
      if (__DEV__) {
        console.error('[Push] Expo project ID not found in app config');
      }
      return null;
    }

    // Get Expo Push Token
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    const token = tokenData.data;

    // Log token format for verification (required for image handling)
    console.log('[Push] Push token format:', token);
    
    // Verify token is Expo format (not FCM)
    if (token && !token.startsWith('ExponentPushToken[')) {
      console.warn('[Push] ⚠️ WARNING: Token format is not ExponentPushToken - images may not work');
      console.warn('[Push] Expected: ExponentPushToken[...], Got:', token);
    } else {
      console.log('[Push] ✅ Token format correct: ExponentPushToken (images will work)');
    }

    if (__DEV__) {
      console.log('[Push] Successfully registered for push notifications');
      console.log('[Push] Expo Push Token:', token);
    }

    return token;
  } catch (error: any) {
    if (__DEV__) {
      console.error('[Push] Error registering for push notifications:', error);
    }
    return null;
  }
}

/**
 * Get current notification permissions status
 */
export async function getNotificationPermissions(): Promise<Notifications.NotificationPermissionsStatus> {
  return await Notifications.getPermissionsAsync();
}

/**
 * Request notification permissions
 */
export async function requestNotificationPermissions(): Promise<Notifications.NotificationPermissionsStatus> {
  return await Notifications.requestPermissionsAsync();
}

/**
 * Add notification received listener
 */
export function addNotificationReceivedListener(
  listener: (notification: Notifications.Notification) => void
): Notifications.Subscription {
  return Notifications.addNotificationReceivedListener(listener);
}

/**
 * Add notification response listener (when user taps notification)
 */
export function addNotificationResponseReceivedListener(
  listener: (response: Notifications.NotificationResponse) => void
): Notifications.Subscription {
  return Notifications.addNotificationResponseReceivedListener(listener);
}

/**
 * Remove notification listener
 */
export function removeNotificationSubscription(
  subscription: Notifications.Subscription
): void {
  Notifications.removeNotificationSubscription(subscription);
}

/**
 * Get all notification channels (Android)
 */
export async function getNotificationChannels(): Promise<Notifications.NotificationChannel[]> {
  if (Platform.OS === 'android') {
    return await Notifications.getNotificationChannelsAsync();
  }
  return [];
}

/**
 * Set notification channel (Android)
 */
export async function setNotificationChannel(
  channelId: string,
  channel: Notifications.NotificationChannelInput
): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, channel);
  }
}
