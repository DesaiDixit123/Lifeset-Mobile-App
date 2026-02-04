/**
 * Firebase Analytics Service
 * 
 * Provides analytics tracking functionality using Firebase Analytics
 */

import { Platform } from 'react-native';
import { firebaseConfig, isFirebaseConfigured } from './config';

// Dynamically import Firebase Analytics to handle cases where it's not available
let analytics: any = null;
try {
  analytics = require('@react-native-firebase/analytics').default;
} catch (error) {
  if (__DEV__) {
    console.warn('[Firebase Analytics] @react-native-firebase/analytics not available');
  }
}

let analyticsInitialized = false;

/**
 * Initialize Firebase Analytics
 */
export const initializeAnalytics = async () => {
  try {
    if (!analytics) {
      if (__DEV__) {
        console.warn('[Firebase Analytics] Analytics module not available');
      }
      return false;
    }

    if (!isFirebaseConfigured()) {
      if (__DEV__) {
        console.warn('[Firebase Analytics] Firebase not configured. Please update firebase config.');
      }
      return false;
    }

    // Analytics is automatically initialized with Firebase
    analyticsInitialized = true;
    
    if (__DEV__) {
      console.log('[Firebase Analytics] Initialized successfully');
    }
    
    return true;
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Analytics] Initialization error:', error);
    }
    return false;
  }
};

/**
 * Log a screen view
 */
export const logScreenView = async (screenName: string, screenClass?: string) => {
  try {
    if (!analytics) return;
    
    if (!analyticsInitialized) {
      await initializeAnalytics();
    }
    
    await analytics().logScreenView({
      screen_name: screenName,
      screen_class: screenClass || screenName,
    });
    
    if (__DEV__) {
      console.log(`[Firebase Analytics] Screen view: ${screenName}`);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Analytics] Error logging screen view:', error);
    }
  }
};

/**
 * Log an event
 */
export const logEvent = async (eventName: string, parameters?: { [key: string]: any }) => {
  try {
    if (!analytics) return;
    
    if (!analyticsInitialized) {
      await initializeAnalytics();
    }
    
    await analytics().logEvent(eventName, parameters);
    
    if (__DEV__) {
      console.log(`[Firebase Analytics] Event: ${eventName}`, parameters);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Analytics] Error logging event:', error);
    }
  }
};

/**
 * Set user property
 */
export const setUserProperty = async (name: string, value: string) => {
  try {
    if (!analytics) return;
    
    if (!analyticsInitialized) {
      await initializeAnalytics();
    }
    
    await analytics().setUserProperty(name, value);
    
    if (__DEV__) {
      console.log(`[Firebase Analytics] User property set: ${name} = ${value}`);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Analytics] Error setting user property:', error);
    }
  }
};

/**
 * Set user ID
 */
export const setUserId = async (userId: string | null) => {
  try {
    if (!analytics) return;
    
    if (!analyticsInitialized) {
      await initializeAnalytics();
    }
    
    await analytics().setUserId(userId);
    
    if (__DEV__) {
      console.log(`[Firebase Analytics] User ID set: ${userId}`);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Analytics] Error setting user ID:', error);
    }
  }
};

/**
 * Reset analytics data (for testing)
 */
export const resetAnalyticsData = async () => {
  try {
    if (!analytics) return;
    
    await analytics().resetAnalyticsData();
    if (__DEV__) {
      console.log('[Firebase Analytics] Analytics data reset');
    }
  } catch (error) {
    if (__DEV__) {
      console.error('[Firebase Analytics] Error resetting analytics data:', error);
    }
  }
};

// Predefined event helpers
export const AnalyticsEvents = {
  // User actions
  LOGIN: 'login',
  SIGNUP: 'sign_up',
  LOGOUT: 'logout',
  
  // Content engagement
  VIEW_ARTICLE: 'view_article',
  VIEW_MCQ: 'view_mcq',
  VIEW_PERSONALITY_QUIZ: 'view_personality_quiz',
  BOOKMARK_ARTICLE: 'bookmark_article',
  SHARE_ARTICLE: 'share_article',
  
  // Profile
  UPDATE_PROFILE: 'update_profile',
  COMPLETE_PROFILE: 'complete_profile',
  
  // Search
  SEARCH: 'search',
  
  // Navigation
  NAVIGATE: 'navigate',
};
