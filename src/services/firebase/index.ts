/**
 * Firebase Service - Main Entry Point
 * 
 * Initializes Firebase and provides access to all Firebase services
 */

import { Platform } from 'react-native';
import { isFirebaseConfigured } from './config';
import * as analytics from './analytics';
import * as notifications from './notifications';

/**
 * Initialize Firebase
 * Note: We're using React Native Firebase (native modules), not the JS SDK
 */
export const initializeFirebase = async (): Promise<boolean> => {
  try {
    if (!isFirebaseConfigured()) {
      if (__DEV__) {
        console.warn('[Firebase] Firebase not configured. Please update firebase config with your project credentials.');
        console.warn('[Firebase] Update src/services/firebase/config.ts with your Firebase project settings.');
      }
      return false;
    }

    // Initialize native Firebase services (only for native platforms)
    if (Platform.OS !== 'web') {
      // Initialize Analytics
      await analytics.initializeAnalytics();
      
      // Initialize Notifications
      await notifications.initializeNotifications();
    }

    if (__DEV__) {
      console.log('[Firebase] Firebase initialized successfully');
    }

    return true;
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase] Initialization error:', error);
    }
    return false;
  }
};

// Export services
export { analytics, notifications };
export * from './config';
