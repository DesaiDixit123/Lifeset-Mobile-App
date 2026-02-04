/**
 * React Hook for Firebase Analytics
 * 
 * Provides easy access to analytics functions in components
 */

import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import * as analytics from '../services/firebase/analytics';

/**
 * Hook to automatically track screen views
 */
export const useAnalytics = () => {
  const navigation = useNavigation();

  useEffect(() => {
    const unsubscribe = navigation.addListener('state', (e) => {
      // Get current route name
      const route = navigation.getState()?.routes[navigation.getState()?.index || 0];
      if (route?.name) {
        analytics.logScreenView(route.name);
      }
    });

    return unsubscribe;
  }, [navigation]);

  return {
    logEvent: analytics.logEvent,
    logScreenView: analytics.logScreenView,
    setUserProperty: analytics.setUserProperty,
    setUserId: analytics.setUserId,
    AnalyticsEvents: analytics.AnalyticsEvents,
  };
};

/**
 * Hook to track screen views manually
 */
export const useScreenTracking = (screenName: string) => {
  useEffect(() => {
    analytics.logScreenView(screenName);
  }, [screenName]);
};
