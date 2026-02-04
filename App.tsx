import React, { useEffect, useState } from 'react';
import { Platform, Text, TextInput, View, ActivityIndicator, StatusBar, AppState, Linking } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';
import AppNavigator from './src/navigation/AppNavigator';
import { colors } from './src/theme/colors';
import { navigationRef } from './src/navigation/navigationRef';
import { useAuthStore } from './src/store/authStore';
import Button from './src/components/ui/Button';
import { registerForPush, addNotificationReceivedListener, addNotificationResponseReceivedListener } from './src/services/push';
import { apiClient } from './src/services/api/client';
import * as Notifications from 'expo-notifications';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

// Note: defaultProps on Text/TextInput is deprecated in React Native
// Using custom Text component instead (src/components/ui/Text.tsx)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // Default: 5 minutes (increased from 2) - data is fresh for 5 minutes
      gcTime: 30 * 60 * 1000, // Keep unused data in cache for 30 minutes (increased from 10, formerly cacheTime)
    },
  },
});

// Expose QueryClient globally so notification handlers can invalidate queries
(global as any).queryClient = queryClient;

/**
 * Handle redirectUrl from notification - navigate to URL or deep link
 */
const handleRedirectUrl = async (redirectUrl: string | null | undefined) => {
  if (!redirectUrl || typeof redirectUrl !== 'string') {
    return;
  }

  try {
    console.log('[App] 🔗 Handling redirectUrl:', redirectUrl);

    // Wait for navigation to be ready
    const waitForNavigation = (retries = 10): Promise<boolean> => {
      return new Promise((resolve) => {
        if (navigationRef.current?.isReady()) {
          resolve(true);
          return;
        }
        if (retries <= 0) {
          resolve(false);
          return;
        }
        setTimeout(() => {
          waitForNavigation(retries - 1).then(resolve);
        }, 200);
      });
    };

    await waitForNavigation();

    // Check if it's an external URL (http/https)
    if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
      // Check if it's an internal deep link (lifeset.app domain)
      if (redirectUrl.includes('lifeset.app') || redirectUrl.includes('localhost')) {
        // Internal deep link - parse and navigate
        try {
          const urlObj = new URL(redirectUrl);
          const path = urlObj.pathname;
          const params = Object.fromEntries(urlObj.searchParams.entries());

          console.log('[App] 🔗 Navigating to internal deep link:', path, params);

          // Map URL paths to navigation routes
          if (path.includes('/articles/') || path.includes('/article/')) {
            const articleId = path.split('/').pop() || params.articleId;
            navigationRef.current?.navigate('CurrentAffairsDetail', { articleId });
          } else if (path.includes('/gk/') || path.includes('/general-knowledge/')) {
            const articleId = path.split('/').pop() || params.articleId;
            navigationRef.current?.navigate('GeneralKnowledgeDetail', { articleId });
          } else if (path.includes('/mcq')) {
            navigationRef.current?.navigate('MCQScreen');
          } else if (path.includes('/profile')) {
            navigationRef.current?.navigate('Profile');
          } else if (path.includes('/networking')) {
            navigationRef.current?.navigate('Networking');
          } else if (path.includes('/dashboard') || path === '/') {
            navigationRef.current?.navigate('Dashboard');
          } else if (path.includes('/jobs') || path.includes('/job/')) {
            const jobId = path.split('/').pop() || params.jobId;
            if (jobId) {
              navigationRef.current?.navigate('JobDetail', { jobId });
            } else {
              navigationRef.current?.navigate('Jobs');
            }
          } else if (path.includes('/events') || path.includes('/event/')) {
            const eventId = path.split('/').pop() || params.eventId;
            if (eventId) {
              navigationRef.current?.navigate('EventDetail', { eventId });
            } else {
              navigationRef.current?.navigate('CollegeEvents');
            }
          } else {
            // Default to dashboard
            navigationRef.current?.navigate('Dashboard');
          }
        } catch (parseError) {
          console.warn('[App] ⚠️ Failed to parse deep link, opening in browser:', parseError);
          // If parsing fails, open in browser as fallback
          Linking.openURL(redirectUrl).catch((err) => {
            console.error('[App] ❌ Failed to open URL:', err);
          });
        }
      } else {
        // External URL - open in browser
        console.log('[App] 🌐 Opening external URL:', redirectUrl);
        Linking.openURL(redirectUrl).catch((err) => {
          console.error('[App] ❌ Failed to open URL:', err);
        });
      }
    } else {
      // Internal deep link (without http/https, e.g., lifeset://)
      console.log('[App] 🔗 Handling internal deep link:', redirectUrl);
      if (redirectUrl.startsWith('lifeset://')) {
        // Parse lifeset:// URLs
        const path = redirectUrl.replace('lifeset://', '');
        if (path.includes('articles') || path.includes('article')) {
          const parts = path.split('/');
          const articleId = parts[parts.length - 1];
          if (articleId) {
            navigationRef.current?.navigate('CurrentAffairsDetail', { articleId });
          }
        } else if (path.includes('gk') || path.includes('general-knowledge')) {
          const parts = path.split('/');
          const articleId = parts[parts.length - 1];
          if (articleId) {
            navigationRef.current?.navigate('GeneralKnowledgeDetail', { articleId });
          }
        } else if (path.includes('mcq')) {
          navigationRef.current?.navigate('MCQScreen');
        } else if (path.includes('profile')) {
          navigationRef.current?.navigate('Profile');
        } else if (path.includes('networking')) {
          navigationRef.current?.navigate('Networking');
        } else if (path.includes('dashboard') || path === '') {
          navigationRef.current?.navigate('Dashboard');
        } else {
          navigationRef.current?.navigate('Dashboard');
        }
      } else {
        // Unknown format - default to dashboard
        console.warn('[App] ⚠️ Unknown redirectUrl format, navigating to dashboard');
        navigationRef.current?.navigate('Dashboard');
      }
    }
  } catch (error: any) {
    console.error('[App] ❌ Error handling redirectUrl:', error);
    // Fallback: try to open as URL, or navigate to dashboard
    try {
      if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://') || redirectUrl.startsWith('lifeset://')) {
        await Linking.openURL(redirectUrl);
      } else {
        navigationRef.current?.navigate('Dashboard');
      }
    } catch (fallbackError) {
      console.error('[App] ❌ Fallback navigation also failed:', fallbackError);
      navigationRef.current?.navigate('Dashboard');
    }
  }
};

export default function App() {
  // Load fonts in background - don't block rendering
  // Fonts will swap in when loaded, system fonts used as fallback
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [forceLoad, setForceLoad] = useState(true); // Start with true - don't block on fonts
  const [hasError, setHasError] = useState(false); // Error boundary state
  const [errorInfo, setErrorInfo] = useState<any>(null); // Error info
  const { checkAuth, user } = useAuthStore();

  // Restore session on app startup (CRITICAL for session persistence)
  // Use shorter timeout for faster app startup
  useEffect(() => {
    const restoreSession = async () => {
      // Add timeout to prevent app from hanging indefinitely
      const timeoutId = setTimeout(() => {
        console.warn('[App] Session restoration timeout - continuing anyway');
        setIsRestoringSession(false);
      }, 2000); // 2 second timeout - much faster for instant startup

      try {
        if (__DEV__) {
          console.log('[App] Starting session restoration...');
        }
        await Promise.race([
          checkAuth(),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Session restoration timeout')), 3000)
          )
        ]);
        if (__DEV__) {
          console.log('[App] Session restoration completed');
        }
      } catch (error: any) {
        // Don't block app startup on network errors or timeouts - user can retry later
        const isNetworkError = !error.response && error.request;
        const isTimeout = error.message?.includes('timeout') || error.message?.includes('Timeout');
        
        // Only log timeouts in dev mode (they're expected and handled gracefully)
        if (isTimeout) {
          if (__DEV__) {
            console.warn('[App] Session restoration timeout - continuing anyway');
          }
        } else if (isNetworkError) {
          if (__DEV__) {
            console.warn('[App] Session restoration network error - continuing anyway');
          }
        } else {
          console.error('[App] Session restoration error:', error?.message || error);
        }
      } finally {
        clearTimeout(timeoutId);
        setIsRestoringSession(false);
      }
    };

    restoreSession();
  }, [checkAuth]);

  // Register for push notifications after session is restored and user is logged in
  useEffect(() => {
    if (!isRestoringSession && user?.id) {
      registerForPush().then(async (token: string | null) => {
        if (token) {
          // Send token to backend
          try {
            await apiClient.post('/users/save-push-token', { token });
            if (__DEV__) {
              console.log('[App] Push token saved successfully');
            }
          } catch (error: any) {
            if (__DEV__) {
              console.warn('[App] Failed to save push token:', error);
            }
          }
        }
      }).catch((error: any) => {
        if (__DEV__) {
          console.warn('[App] Failed to register for push notifications:', error);
        }
      });
    }
  }, [isRestoringSession, user?.id]);

  // Set up Expo notification listeners to save notifications to backend
  useEffect(() => {
    if (!user?.id) return;

    // Listener for when notification is received (foreground)
    const receivedSubscription = addNotificationReceivedListener(async (notification) => {
      const notificationData = notification.request.content.data || {};
      const imageUrl = notificationData.image;
      const redirectUrl = notificationData.redirectUrl;

      console.log('[App] 📨 Expo notification received:', {
        title: notification.request.content.title,
        body: notification.request.content.body,
        data: notificationData,
        image: imageUrl,
        redirectUrl: redirectUrl,
      });

      // Save notification to backend
      try {
        const { isAuthenticated, token } = useAuthStore.getState();
        if (isAuthenticated && token) {
          try {
            const response = await apiClient.post('/notifications', {
              title: notification.request.content.title || 'New Notification',
              message: notification.request.content.body || '',
              type: notificationData.type || 'SYSTEM',
              data: notificationData,
              isRead: false,
              redirectUrl: redirectUrl, // Include redirectUrl in saved notification
            });
            console.log('[App] ✅ Expo notification saved to backend', {
              status: response?.status,
              notificationTitle: notification.request.content.title,
            });
          } catch (saveError: any) {
            const isDuplicate = saveError.response?.status === 409 || 
                               saveError.response?.status === 400 ||
                               saveError.response?.data?.message?.toLowerCase().includes('duplicate') ||
                               saveError.response?.data?.message?.toLowerCase().includes('already exists');
            
            if (isDuplicate) {
              console.log('[App] ℹ️ Expo notification already exists in backend (likely created when push was sent)');
            } else {
              console.warn('[App] ⚠️ Failed to save Expo notification to backend:', {
                message: saveError.message,
                status: saveError.response?.status,
                data: saveError.response?.data,
              });
            }
          }

          // Invalidate notifications query to refresh the list
          try {
            if (user?.id) {
              queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
              console.log('[App] ✅ Notifications query invalidated after Expo notification for user:', user.id);
            }
          } catch (invalidateError) {
            console.warn('[App] ⚠️ Could not invalidate query:', invalidateError);
          }
        } else {
          console.warn('[App] ⚠️ User not authenticated, skipping Expo notification save');
        }
      } catch (error: any) {
        console.warn('[App] ⚠️ Error handling Expo notification:', {
          message: error.message,
        });
      }
    });

    // Listener for when user taps notification (background/terminated)
    const responseSubscription = addNotificationResponseReceivedListener(async (notificationResponse) => {
      const notificationData = notificationResponse.notification.request.content.data || {};
      const imageUrl = notificationData.image;
      const redirectUrl = notificationData.redirectUrl;

      console.log('[App] 📱 Expo notification tapped:', {
        title: notificationResponse.notification.request.content.title,
        body: notificationResponse.notification.request.content.body,
        data: notificationData,
        image: imageUrl,
        redirectUrl: redirectUrl,
      });

      // Handle redirectUrl if present
      if (redirectUrl) {
        console.log('[App] 🔗 Handling redirectUrl from notification tap:', redirectUrl);
        handleRedirectUrl(redirectUrl);
      }

      // Save notification to backend if not already saved
      try {
        const { isAuthenticated, token } = useAuthStore.getState();
        if (isAuthenticated && token) {
          try {
            const apiResponse = await apiClient.post('/notifications', {
              title: notificationResponse.notification.request.content.title || 'New Notification',
              message: notificationResponse.notification.request.content.body || '',
              type: notificationData.type || 'SYSTEM',
              data: notificationData,
              isRead: false,
              redirectUrl: redirectUrl, // Include redirectUrl in saved notification
            });
            console.log('[App] ✅ Expo notification tap saved to backend', {
              status: apiResponse?.status,
            });
          } catch (saveError: any) {
            const isDuplicate = saveError.response?.status === 409 || 
                               saveError.response?.status === 400 ||
                               saveError.response?.data?.message?.toLowerCase().includes('duplicate') ||
                               saveError.response?.data?.message?.toLowerCase().includes('already exists');
            
            if (isDuplicate) {
              console.log('[App] ℹ️ Expo notification already exists in backend');
            } else {
              console.warn('[App] ⚠️ Failed to save Expo notification tap:', {
                message: saveError.message,
                status: saveError.response?.status,
              });
            }
          }

          // Invalidate notifications query
          try {
            if (user?.id) {
              queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
              console.log('[App] ✅ Notifications query invalidated after Expo notification tap for user:', user.id);
            }
          } catch (invalidateError) {
            console.warn('[App] ⚠️ Could not invalidate query:', invalidateError);
          }
        }
      } catch (error: any) {
        console.warn('[App] ⚠️ Error handling Expo notification tap:', {
          message: error.message,
        });
      }
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [user?.id]);

  // Refresh notifications when app comes to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && user?.id) {
        // App came to foreground - invalidate notifications query to fetch fresh data
        try {
          queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
          console.log('[App] ✅ Notifications query invalidated on app foreground for user:', user.id);
        } catch (error) {
          console.warn('[App] ⚠️ Failed to invalidate notifications query:', error);
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [user?.id]);

  useEffect(() => {
    // Hide native splash screen after session restoration (don't wait for fonts)
    // Fonts load in background and swap in when ready
    if (!isRestoringSession) {
      SplashScreen.hideAsync().catch(() => {
        // Ignore errors when hiding splash screen
      });
    }
  }, [isRestoringSession]);

  // Safety timeout - force hide splash screen after 3 seconds max (much faster)
  // Don't wait for fonts - they load in background
  useEffect(() => {
    const safetyTimeout = setTimeout(() => {
      console.warn('[App] Safety timeout - forcing app to load');
      setIsRestoringSession(false);
      setForceLoad(true);
      SplashScreen.hideAsync().catch(() => {
        // Ignore errors
      });
    }, 3000); // 3 second timeout - much faster for instant app startup

    return () => clearTimeout(safetyTimeout);
  }, []);

  // Global error handler
  useEffect(() => {
    const errorHandler = (error: Error, isFatal: boolean) => {
      console.error('[App] Global error:', error, isFatal);
      if (isFatal) {
        setHasError(true);
        setErrorInfo(error);
      }
    };

    // Set up global error handler (ErrorUtils is a global in React Native)
    // @ts-ignore - ErrorUtils is a global in React Native
    const ErrorUtils = global.ErrorUtils;
    if (ErrorUtils?.setGlobalHandler) {
      ErrorUtils.setGlobalHandler(errorHandler);
    }

    return () => {
      // Restore default handler on unmount
      if (ErrorUtils?.setGlobalHandler) {
        ErrorUtils.setGlobalHandler((error: Error, isFatal: boolean) => {
          console.error('Unhandled error:', error, isFatal);
        });
      }
    };
  }, []);

  // Show error screen if there's a fatal error
  if (hasError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: 20 }}>
        <Text style={{ fontSize: 18, marginBottom: 10, textAlign: 'center' }} color={colors.textPrimary}>
          Something went wrong
        </Text>
        <Text style={{ fontSize: 14, marginBottom: 20, textAlign: 'center' }} color={colors.textSecondary}>
          The app encountered an error. Please restart the app.
        </Text>
        <Button
          title="Restart App"
          onPress={() => {
            setHasError(false);
            setErrorInfo(null);
          }}
          variant="primary"
        />
      </View>
    );
  }

  return (
    <>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#ffffff"
        translucent={false}
      />
      <QueryClientProvider client={queryClient}>
        <NavigationContainer 
          ref={navigationRef}
          onReady={() => {
            if (__DEV__) {
              console.log('[App] Navigation container ready');
            }
          }}
          onStateChange={(state) => {
            if (__DEV__) {
              console.log('[App] Navigation state changed');
            }
          }}
        >
          <AppNavigator />
        </NavigationContainer>
      </QueryClientProvider>
    </>
  );
}
