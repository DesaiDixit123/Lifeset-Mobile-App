import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { globalApiClient } from '../services/api/client';
import { checkTokenExpiration } from '../utils/jwt';
import { resetToLogin } from '../navigation/navigationRef';

// Secure storage keys
const REFRESH_TOKEN_KEY = 'refreshToken';

interface AuthState {
  isAuthenticated: boolean;
  user: any | null;
  token: string | null;
  refreshToken: string | null;
  setAuth: (user: any, accessToken: string, refreshToken?: string) => Promise<void>;
  setTokens: (accessToken: string, refreshToken?: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  restoreSession: () => Promise<boolean>;
  validateSession: () => Promise<{ valid: boolean; expiresAt?: Date }>;
  refreshTokenIfNeeded: () => Promise<boolean>;
  refreshTokenProactively: (bufferSeconds?: number) => Promise<boolean>;
  isTokenExpired: () => Promise<boolean>;
  isTokenExpiringSoon: (bufferSeconds?: number) => Promise<boolean>;
}

// Guard to prevent concurrent checkAuth calls
let isCheckingAuth = false;

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  user: null,
  token: null,
  refreshToken: null,

  setAuth: async (user, accessToken, refreshToken) => {
    // Store tokens persistently for session restoration
    await AsyncStorage.setItem('user', JSON.stringify(user));
    await AsyncStorage.setItem('token', accessToken);
    // Always log (works in production too via console.log)
    console.log('[AUTH] setAuth called - Token saved to AsyncStorage');
    if (__DEV__) {
      console.log('🔐 setAuth called:', {
        hasUser: !!user,
        hasAccessToken: !!accessToken,
        accessTokenLength: accessToken?.length,
        hasRefreshToken: !!refreshToken,
        userId: user?.id || user?._id,
      });
      // Verify token was saved
      const savedToken = await AsyncStorage.getItem('token');
      console.log('✅ Token saved to AsyncStorage:', !!savedToken, 'Length:', savedToken?.length);
    }
    if (refreshToken) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      set({ isAuthenticated: true, user, token: accessToken, refreshToken });
      if (__DEV__) {
        console.log('✅ Auth state set with refresh token');
      }
    } else {
      // Clear refresh token if not provided
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      set({ isAuthenticated: true, user, token: accessToken, refreshToken: null });
      if (__DEV__) {
        console.log('✅ Auth state set without refresh token');
      }
    }

    // Push notification registration is handled in App.tsx after session restore
    // No need to register here as App.tsx handles it using Expo push notifications
  },

  setTokens: async (accessToken, refreshToken) => {
    // Store tokens persistently for session restoration
    await AsyncStorage.setItem('token', accessToken);
    if (refreshToken) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      set({ token: accessToken, refreshToken });
    } else {
      set({ token: accessToken });
    }
  },

  logout: async () => {
    // Get refresh token from secure storage before clearing
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

    // Call backend logout endpoint if refresh token exists
    if (refreshToken) {
      try {
        await globalApiClient.post('/auth/logout', {
          refreshToken,
        }, { timeout: 5000 }); // Short timeout for logout
      } catch (error: any) {
        // Log error but continue with local logout even if backend fails
        // Backend handles Redis failures gracefully, so we should too
        if (__DEV__) {
          console.warn('Backend logout failed, continuing with local logout:', error.message);
        }
      }
    }

    // Always clear local storage regardless of backend response
    // Clear refresh token from secure storage
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await AsyncStorage.removeItem('user');
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('languageStatusCompleted');
    // Clear all auth state
    set({ isAuthenticated: false, user: null, token: null, refreshToken: null });

    // Reset navigation to Login screen
    resetToLogin();
  },

  refreshTokenIfNeeded: async () => {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    // Get token from state (memory) instead of storage
    const token = useAuthStore.getState().token;

    if (!refreshToken) {
      if (__DEV__) {
        console.log('No refresh token available for refresh');
      }
      return false;
    }

    // Check if token actually needs refreshing
    // Only refresh if token is expired or expiring soon (within 5 minutes)
    // If no token exists, we need to refresh to get one
    if (token) {
      const expirationCheck = checkTokenExpiration(token, 300); // 5 minutes buffer
      if (!expirationCheck.isExpired && !expirationCheck.isExpiringSoon) {
        // Token is still valid, no need to refresh
        if (__DEV__) {
          console.log('Token is still valid, no refresh needed on app startup');
        }
        return true; // Return true to indicate we have a valid token
      }
      // Token exists but is expired or expiring soon - will refresh below
    } else {
      // No token but have refreshToken - need to refresh to get a new token
      if (__DEV__) {
        console.log('No access token found, refreshing to get new token');
      }
    }

    try {
      if (__DEV__) {
        console.log('Token expired or expiring soon, attempting to refresh on app startup...');
      }

      const response = await globalApiClient.post('/auth/refresh', {
        refreshToken,
      }, { timeout: 10000 }); // Add timeout for refresh requests

      const { accessToken, refreshToken: newRefreshToken } = response.data.data || response.data;

      if (accessToken) {
        // Store tokens persistently
        await AsyncStorage.setItem('token', accessToken);
        if (newRefreshToken) {
          await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, newRefreshToken);
        }

        // Update store with new token
        set((state) => ({
          token: accessToken,
          refreshToken: newRefreshToken || refreshToken,
        }));

        if (__DEV__) {
          console.log('Token refreshed successfully on app startup');
        }
        return true;
      } else {
        if (__DEV__) {
          console.warn('Token refresh response missing accessToken');
        }
        return false;
      }
    } catch (error: any) {
      // Token refresh failed - handle different error types appropriately
      const isNetworkError = !error.response && error.request;
      const isTimeoutError = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const isAuthError = error.response?.status === 401 || error.response?.status === 403;

      if (__DEV__) {
        console.error('Token refresh failed:', {
          isNetworkError,
          isTimeoutError,
          isAuthError,
          status: error.response?.status,
          message: error.message,
        });
      }

      // A 401/403 on the refresh endpoint means the refresh token is invalid
      // We should clear tokens in this case (unless it's a network/timeout error)
      if (isNetworkError || isTimeoutError) {
        // Network/timeout error - keep tokens, user can retry later
        if (__DEV__) {
          console.log('⚠️ Network/timeout error during refresh - keeping tokens, user stays logged in');
        }
        return false;
      } else if (isAuthError) {
        // Auth error on refresh endpoint = refresh token is invalid
        // Clear tokens and log out the user
        if (__DEV__) {
          console.log('❌ Refresh token invalid (401/403 on refresh endpoint) - clearing tokens and logging out');
        }
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
        set({
          isAuthenticated: false,
          token: null,
          refreshToken: null,
          user: null,
        });
        return false;
      } else {
        // Other error - be conservative, don't clear tokens
        if (__DEV__) {
          console.warn('Token refresh failed with unexpected error - keeping tokens');
        }
        return false;
      }
    }
  },

  /**
   * Proactively refresh token if it's expired or expiring soon
   * Similar to Instagram/LinkedIn behavior - refresh before expiration
   * @param bufferSeconds - Number of seconds before expiration to refresh (default: 300 = 5 minutes)
   */
  refreshTokenProactively: async (bufferSeconds: number = 300) => {
    // Get token from state (memory) instead of storage
    const token = useAuthStore.getState().token;
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

    if (!token || !refreshToken) {
      if (__DEV__) {
        console.log('No token or refresh token available for proactive refresh');
      }
      return false;
    }

    // Check if token is expired or expiring soon
    const expirationCheck = checkTokenExpiration(token, bufferSeconds);

    if (!expirationCheck.isExpired && !expirationCheck.isExpiringSoon) {
      // Token is still valid, no need to refresh
      if (__DEV__) {
        console.log('Token is still valid, no proactive refresh needed', {
          timeUntilExpiry: expirationCheck.timeUntilExpiry,
        });
      }
      return true;
    }

    // Token is expired or expiring soon, refresh it
    if (__DEV__) {
      console.log('Token expired or expiring soon, refreshing proactively...', {
        isExpired: expirationCheck.isExpired,
        isExpiringSoon: expirationCheck.isExpiringSoon,
        timeUntilExpiry: expirationCheck.timeUntilExpiry,
      });
    }

    try {
      const response = await globalApiClient.post('/auth/refresh', {
        refreshToken,
      }, { timeout: 10000 });

      const { accessToken, refreshToken: newRefreshToken } = response.data.data || response.data;

      if (accessToken) {
        // Store tokens persistently
        await AsyncStorage.setItem('token', accessToken);
        if (newRefreshToken) {
          await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, newRefreshToken);
        }

        // Update store with new tokens
        set((state) => ({
          token: accessToken,
          refreshToken: newRefreshToken || state.refreshToken || refreshToken,
        }));

        if (__DEV__) {
          console.log('✅ Token refreshed proactively');
        }
        return true;
      } else {
        if (__DEV__) {
          console.warn('Proactive token refresh response missing accessToken');
        }
        return false;
      }
    } catch (error: any) {
      const isNetworkError = !error.response && error.request;
      const isTimeoutError = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const isAuthError = error.response?.status === 401 || error.response?.status === 403;

      if (__DEV__) {
        console.error('Proactive token refresh failed:', {
          isNetworkError,
          isTimeoutError,
          isAuthError,
          status: error.response?.status,
          message: error.message,
        });
      }

      if (isAuthError) {
        // Refresh token is invalid - clear tokens and log out
        await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
        await AsyncStorage.removeItem('user');
        await AsyncStorage.removeItem('token');
        set({
          isAuthenticated: false,
          token: null,
          refreshToken: null,
          user: null,
        });
        if (__DEV__) {
          console.log('❌ Refresh token invalid - cleared tokens');
        }
      }

      return false;
    }
  },

  /**
   * Check if the current access token is expired
   */
  isTokenExpired: async () => {
    // Get token from state (memory) instead of storage
    const token = useAuthStore.getState().token;
    if (!token) return true;

    const expirationCheck = checkTokenExpiration(token);
    return expirationCheck.isExpired;
  },

  /**
   * Check if the current access token is expiring soon
   * @param bufferSeconds - Number of seconds before expiration to consider "soon" (default: 300 = 5 minutes)
   */
  isTokenExpiringSoon: async (bufferSeconds: number = 300) => {
    // Get token from state (memory) instead of storage
    const token = useAuthStore.getState().token;
    if (!token) return true;

    const expirationCheck = checkTokenExpiration(token, bufferSeconds);
    return expirationCheck.isExpiringSoon || expirationCheck.isExpired;
  },

  /**
   * Restore user session using the refresh token
   * Calls POST /auth/restore-session to validate refresh token and get new tokens + user info
   * @returns true if session was restored successfully, false otherwise
   */
  restoreSession: async () => {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

    if (!refreshToken) {
      if (__DEV__) {
        console.log('No refresh token available for session restoration');
      }
      return false;
    }

    try {
      if (__DEV__) {
        console.log('=== Attempting to restore session ===');
        console.log('Endpoint:', '/auth/restore-session');
        console.log('Has refreshToken:', !!refreshToken);
      }

      const response = await globalApiClient.post('/auth/restore-session', {
        refreshToken,
      }, { timeout: 10000 });

      if (__DEV__) {
        console.log('=== Restore Session Response ===');
        console.log('Status:', response.status);
        console.log('Response data:', JSON.stringify(response.data, null, 2));
      }

      const responseData = response.data.data || response.data;
      const user = responseData.user;
      const accessToken = responseData.accessToken || responseData.token;
      const newRefreshToken = responseData.refreshToken || refreshToken;

      if (__DEV__) {
        console.log('Parsed response:', {
          hasUser: !!user,
          hasAccessToken: !!accessToken,
          hasNewRefreshToken: !!newRefreshToken,
          userKeys: user ? Object.keys(user) : null,
        });
      }

      if (!user || !accessToken) {
        if (__DEV__) {
          console.warn('Session restoration response missing user or accessToken');
          console.warn('Response structure:', {
            responseData,
            user: responseData?.user,
            accessToken: responseData?.accessToken || responseData?.token,
          });
        }
        return false;
      }

      // Store tokens and user data persistently
      await AsyncStorage.setItem('user', JSON.stringify(user));
      await AsyncStorage.setItem('token', accessToken);
      if (newRefreshToken) {
        await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, newRefreshToken);
      }

      // Update store with restored session
      set({
        isAuthenticated: true,
        user,
        token: accessToken,
        refreshToken: newRefreshToken,
      });

      if (__DEV__) {
        console.log('✅ Session restored successfully');
        console.log('User authenticated:', true);
        console.log('User ID:', user?.id || user?._id);
      }
      return true;
    } catch (error: any) {
      const isNetworkError = !error.response && error.request;
      const isTimeoutError = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const isAuthError = error.response?.status === 401 || error.response?.status === 403;
      const isNotFound = error.response?.status === 404;

      if (__DEV__) {
        console.error('=== Session restoration failed ===');
        console.error('Error type:', {
          isNetworkError,
          isTimeoutError,
          isAuthError,
          isNotFound,
          status: error.response?.status,
          statusText: error.response?.statusText,
          message: error.message,
          responseData: error.response?.data,
        });
      }

      // If endpoint doesn't exist (404), fall back to token refresh
      if (isNotFound) {
        console.log('[AUTH] restoreSession: 404 - endpoint not found, keeping tokens');
        if (__DEV__) {
          console.warn('⚠️ restore-session endpoint not found (404), falling back to token refresh');
        }
        // Don't clear tokens, let the fallback mechanism handle it
        return false;
      }

      // CRITICAL: NEVER clear tokens in restoreSession
      // Let checkAuth handle token clearing decisions based on multiple factors
      // Network errors, timeouts, and even 401/403 could be temporary issues
      // The user should stay logged in if they have tokens in storage
      if (isAuthError && error.response && error.response.status) {
        console.log('[AUTH] restoreSession: 401/403 - Auth error, but KEEPING tokens (let checkAuth decide)');
        if (__DEV__) {
          console.warn('⚠️ Auth error during session restoration - keeping tokens, checkAuth will handle');
        }
      } else if (isNetworkError || isTimeoutError) {
        // Network/timeout error - keep existing tokens, user can retry later
        console.log('[AUTH] restoreSession: Network/timeout error - KEEPING tokens');
        if (__DEV__) {
          console.warn('⚠️ Network/timeout error during session restoration - keeping existing tokens');
        }
      } else {
        // Other errors - be conservative, keep tokens
        console.log('[AUTH] restoreSession: Other error - KEEPING tokens, status:', error.response?.status);
      }

      // Return false to indicate restoration failed, but DON'T clear tokens
      // checkAuth will handle the decision based on what tokens exist in storage
      return false;
    }
  },

  /**
   * Validate if the refresh token session is still valid
   * Uses the new /auth/validate-session endpoint
   * @returns Object with valid flag and optional expiresAt date
   */
  validateSession: async () => {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

    if (!refreshToken) {
      if (__DEV__) {
        console.log('No refresh token available for session validation');
      }
      return { valid: false };
    }

    try {
      const response = await globalApiClient.post('/auth/validate-session', {
        refreshToken,
      }, { timeout: 10000 });

      const { valid, expiresAt } = response.data.data || response.data;

      if (__DEV__) {
        console.log('Session validation result:', {
          valid,
          expiresAt,
        });
      }

      return {
        valid: valid === true,
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      };
    } catch (error: any) {
      const isNetworkError = !error.response && error.request;
      const isTimeoutError = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const status = error.response?.status;
      const isNotFound = status === 404; // Endpoint might not be implemented yet
      const isAuthError = status === 401 || status === 403; // Explicit auth errors

      if (isNetworkError || isTimeoutError || isNotFound) {
        // Network/timeout/not found error - assume session is valid (conservative approach)
        // This prevents logout if endpoint doesn't exist or network is unavailable
        if (__DEV__) {
          console.warn('Session validation failed (network/timeout/not found), assuming valid:', {
            isNetworkError,
            isTimeoutError,
            isNotFound,
            status,
          });
        }
        return { valid: true }; // Assume valid to prevent unnecessary logout
      }

      if (isAuthError) {
        // Explicit auth errors (401/403) mean session is invalid
        if (__DEV__) {
          console.log('Session validation returned auth error, session invalid:', status);
        }
        return { valid: false };
      }

      // Other errors - be conservative and assume valid
      // This prevents logout due to unexpected server errors
      if (__DEV__) {
        console.warn('Session validation failed with unexpected error, assuming valid:', {
          status,
          message: error.message,
        });
      }
      return { valid: true };
    }
  },

  checkAuth: async () => {
    // Prevent concurrent calls
    if (isCheckingAuth) {
      console.log('[AUTH] checkAuth already in progress, skipping duplicate call');
      return;
    }

    isCheckingAuth = true;

    try {
      // Wrap entire checkAuth logic in timeout to prevent hanging
      await Promise.race([
        (async () => {
          // CRITICAL: Always load token from AsyncStorage first on app start
          // This ensures we have the token even if state was cleared
          const storedToken = await AsyncStorage.getItem('token');
          const storedUser = await AsyncStorage.getItem('user');
          const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

          // Always log (works in production)
          console.log('[AUTH] checkAuth START - Token in storage:', !!storedToken, 'User in storage:', !!storedUser, 'RefreshToken:', !!refreshToken);

          // Try to get token from state (memory) first, then fallback to AsyncStorage
          let token = useAuthStore.getState().token;

          if (__DEV__) {
            console.log('=== checkAuth START ===');
            console.log('Token in memory:', !!token);
            console.log('Token in AsyncStorage:', !!storedToken);
            console.log('User in AsyncStorage:', !!storedUser);
            console.log('RefreshToken in SecureStore:', !!refreshToken);
          }

          if (!token && storedToken) {
            // Token not in memory (app restarted), load from AsyncStorage
            token = storedToken;
            // Immediately restore token to state so it's available even if restoreSession fails
            set({ token });
            console.log('[AUTH] Loaded token from AsyncStorage on app restart, length:', token.length);
            if (__DEV__) {
              console.log('✅ Loaded token from AsyncStorage on app restart and restored to state');
              console.log('Token length:', token.length);
            }
          }

          let userStr = storedUser;
          const languageStatusCompleted = await AsyncStorage.getItem('languageStatusCompleted');

          if (__DEV__) {
            console.log('checkAuth state after initial load:', {
              hasToken: !!token,
              hasRefreshToken: !!refreshToken,
              hasUser: !!userStr,
              languageStatusCompleted,
              tokenSource: useAuthStore.getState().token ? 'memory' : 'storage',
            });
          }

          // Step 1: If we have a refresh token, try to restore the session
          // This is the primary method for session restoration on app startup
          let sessionRestored = false;
          if (refreshToken) {
            if (__DEV__) {
              console.log('=== Step 1: Attempting session restoration ===');
              console.log('Refresh token found, attempting to restore session...');
            }

            try {
              sessionRestored = await useAuthStore.getState().restoreSession();
            } catch (networkError: any) {
              // If it's a network error on first launch, don't fail - just continue without session
              const isNetworkError = !networkError.response && networkError.request;
              if (isNetworkError && !token && !userStr) {
                // First launch with network error - silently continue, user can login later
                if (__DEV__) {
                  console.log('⚠️ Network error on first launch, continuing without session');
                }
                sessionRestored = false;
              } else {
                // Re-throw if it's not a first-launch network error
                throw networkError;
              }
            }

            if (sessionRestored) {
              // Session was successfully restored - get the updated tokens and user
              token = useAuthStore.getState().token || await AsyncStorage.getItem('token'); // Get from state (memory) or storage
              userStr = await AsyncStorage.getItem('user');
              const newRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

              if (__DEV__) {
                console.log('✅ Session restored successfully via restore-session endpoint');
                console.log('Updated token:', !!token);
                console.log('Updated user:', !!userStr);
              }

              // Continue to language/status check below with restored data
            } else {
              // Session restoration failed - but restoreSession never clears tokens anymore
              // So we should still have tokens in storage - restore them to memory
              const stillHasToken = useAuthStore.getState().token || await AsyncStorage.getItem('token'); // Check both memory and storage
              const stillHasUser = useAuthStore.getState().user || await AsyncStorage.getItem('user');

              // If we have tokens in storage, restore them to memory
              if (stillHasToken && !useAuthStore.getState().token) {
                token = stillHasToken; // Update local variable too
                if (__DEV__) {
                  console.log('✅ Restoring token from AsyncStorage to memory after restoreSession failure');
                }
                set({ token: stillHasToken });
              }

              if (stillHasUser && !useAuthStore.getState().user) {
                try {
                  const user = JSON.parse(stillHasUser);
                  if (__DEV__) {
                    console.log('✅ Restoring user from AsyncStorage to memory after restoreSession failure');
                  }
                  set({ user });
                  userStr = stillHasUser; // Update local variable
                } catch (e) {
                  if (__DEV__) {
                    console.error('Error parsing user from storage:', e);
                  }
                }
              }

              // Continue with token refresh fallback - we still have tokens, so user should stay logged in
              if (__DEV__) {
                console.log('⚠️ Session restoration failed, but tokens exist - falling back to token refresh');
              }
            }
          }

          // Step 2: If we have refreshToken but restoreSession wasn't called or failed with network/404 error,
          // refresh token if needed (only if session wasn't already restored, which gives fresh tokens)
          // Note: token might be null on app restart (memory cleared), but refreshToken persists in SecureStore
          if (refreshToken && !sessionRestored) {
            if (__DEV__) {
              console.log('=== Step 2: Fallback to token refresh ===');
              console.log('Session not restored, checking if token needs refreshing...');
              console.log('Has token:', !!token, 'Has refreshToken:', !!refreshToken);
            }
            // Session wasn't restored, try to refresh token (this will work even if token is null)
            const refreshed = await useAuthStore.getState().refreshTokenIfNeeded();
            if (refreshed) {
              // Token was refreshed, get the new token from state (memory) or storage
              token = useAuthStore.getState().token || await AsyncStorage.getItem('token');
              const newRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
              if (__DEV__) {
                console.log('✅ Token refreshed successfully');
                console.log('New token:', !!token);
              }
            } else {
              // If refresh failed but we still have a token in storage, use it
              if (!token) {
                token = await AsyncStorage.getItem('token');
                if (token) {
                  // Restore token to state
                  set({ token });
                  if (__DEV__) {
                    console.log('✅ Using existing token from storage after refresh attempt and restored to state');
                  }
                }
              } else {
                // Make sure token is in state even if refresh wasn't needed
                const currentToken = useAuthStore.getState().token;
                if (!currentToken && token) {
                  set({ token });
                  if (__DEV__) {
                    console.log('✅ Restoring token to state after refresh check');
                  }
                }
              }
              if (__DEV__) {
                console.log('Token refresh not needed or failed, hasToken:', !!token);
              }
            }
          }

          // Step 3: Ensure token is in state before checking auth
          // Get the latest token from state or storage
          token = useAuthStore.getState().token || await AsyncStorage.getItem('token');
          if (token && !useAuthStore.getState().token) {
            // Token exists in storage but not in state, restore it
            set({ token });
            if (__DEV__) {
              console.log('✅ Final check: Restoring token from storage to state');
            }
          }

          // Step 4: Final check - if we still don't have token/user, check storage one more time
          // This is critical for app restarts where memory was cleared but storage persists
          if (!token) {
            token = await AsyncStorage.getItem('token');
            if (token && !useAuthStore.getState().token) {
              set({ token });
              if (__DEV__) {
                console.log('✅ Final check: Restored token from storage (app restart scenario)');
              }
            }
          }

          if (!userStr) {
            userStr = await AsyncStorage.getItem('user');
            if (userStr && !useAuthStore.getState().user) {
              try {
                const user = JSON.parse(userStr);
                set({ user });
                if (__DEV__) {
                  console.log('✅ Final check: Restored user from storage (app restart scenario)');
                }
              } catch (e) {
                if (__DEV__) {
                  console.error('Error parsing user from storage in final check:', e);
                }
              }
            }
          }

          // Step 5: Set authentication state based on available tokens and user data
          if (__DEV__) {
            console.log('=== Step 5: Setting authentication state ===');
            console.log('Has token:', !!token);
            console.log('Has userStr:', !!userStr);
            console.log('Token length:', token?.length || 0);
          }

          if (token && userStr) {
            try {
              const user = JSON.parse(userStr);

              // Check if user has completed language/status selection
              // Primary check: flag in AsyncStorage (most reliable)
              // Secondary check: user profile fields (for existing users who already completed it)
              const hasCompletedLanguageStatus =
                languageStatusCompleted === 'true' ||
                (user?.studentProfile?.preferredLanguage && user?.studentProfile?.userStatus) ||
                (user?.preferredLanguage && user?.userStatus);

              if (__DEV__) {
                console.log('Language/Status check:', {
                  hasCompletedLanguageStatus,
                  languageStatusCompleted,
                  hasStudentProfile: !!user?.studentProfile,
                  preferredLanguage: user?.studentProfile?.preferredLanguage || user?.preferredLanguage,
                  userStatus: user?.studentProfile?.userStatus || user?.userStatus,
                });
              }

              // IMPORTANT: If user has a valid token, they should stay authenticated
              // Only require language/status completion for NEW users (those who just registered)
              // For existing users who have tokens, keep them authenticated
              // The languageStatusCompleted flag is only checked for NEW registrations
              // If the flag doesn't exist but user has token, assume they're an existing user
              if (hasCompletedLanguageStatus || languageStatusCompleted === null) {
                // User has completed language/status OR flag doesn't exist (existing user)
                // Keep them authenticated as long as they have a valid token
                const currentRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
                if (__DEV__) {
                  console.log('✅ Setting user as authenticated (has completed language/status or is existing user)');
                }
                const finalState = {
                  isAuthenticated: true,
                  token,
                  refreshToken: currentRefreshToken || refreshToken || null,
                  user,
                };
                // Always log (works in production)
                console.log('[AUTH] FINAL STATE - Setting authenticated: true, hasToken:', !!finalState.token, 'hasUser:', !!finalState.user);
                if (__DEV__) {
                  console.log('✅ FINAL STATE - Setting authenticated:', {
                    isAuthenticated: finalState.isAuthenticated,
                    hasToken: !!finalState.token,
                    tokenLength: finalState.token?.length,
                    hasRefreshToken: !!finalState.refreshToken,
                    hasUser: !!finalState.user,
                    userId: finalState.user?.id || finalState.user?._id,
                  });
                }
                set(finalState);

                // Push notification registration is handled in App.tsx after session restore
                // No need to register here as App.tsx handles it using Expo push notifications
              } else {
                // User has token but hasn't completed language/status (new registration)
                // Keep them in Auth navigator so they can complete it
                // But don't clear their token - they're in the middle of onboarding
                const currentRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
                if (__DEV__) {
                  console.log('⚠️ User has token but hasn\'t completed language/status - keeping in auth flow');
                }
                set({
                  isAuthenticated: false,
                  token,
                  refreshToken: currentRefreshToken || refreshToken || null,
                  user,
                });
              }
            } catch (error) {
              // Invalid user data in storage, clear it
              if (__DEV__) {
                console.error('❌ Error parsing user data:', error);
              }
              await AsyncStorage.removeItem('user');
              set({
                isAuthenticated: false,
                token: null,
                refreshToken: null,
                user: null,
              });
            }
          } else {
            // No token or user in current variables - check storage one more time
            // This handles cases where network errors prevented proper restoration
            const finalTokenCheck = await AsyncStorage.getItem('token');
            const finalUserCheck = await AsyncStorage.getItem('user');
            const finalRefreshTokenCheck = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

            console.log('[AUTH] Final check - Token:', !!finalTokenCheck, 'User:', !!finalUserCheck, 'RefreshToken:', !!finalRefreshTokenCheck);

            if (finalTokenCheck && finalUserCheck) {
              // Tokens exist in storage - restore them even if network calls failed
              try {
                const restoredUser = JSON.parse(finalUserCheck);
                console.log('[AUTH] Restoring session from storage (network calls may have failed)');
                if (__DEV__) {
                  console.log('✅ Restoring authentication state from storage');
                  console.log('Token exists:', !!finalTokenCheck);
                  console.log('User exists:', !!restoredUser);
                }
                set({
                  isAuthenticated: true,
                  token: finalTokenCheck,
                  refreshToken: finalRefreshTokenCheck,
                  user: restoredUser,
                });

                // Push notification registration is handled in App.tsx after session restore
                // No need to register here as App.tsx handles it using Expo push notifications
              } catch (parseError) {
                // Invalid user data - clear it
                console.log('[AUTH] Invalid user data in storage, clearing');
                await AsyncStorage.removeItem('user');
                await AsyncStorage.removeItem('token');
                await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
                set({
                  isAuthenticated: false,
                  token: null,
                  refreshToken: null,
                  user: null,
                });
              }
            } else {
              // No token or user - explicitly set as not authenticated
              console.log('[AUTH] No token or user found - setting as not authenticated. Token:', !!finalTokenCheck, 'User:', !!finalUserCheck);
              if (__DEV__) {
                console.log('❌ No token or user found - setting as not authenticated');
                console.log('Token exists:', !!finalTokenCheck);
                console.log('UserStr exists:', !!finalUserCheck);
              }
              set({
                isAuthenticated: false,
                token: null,
                refreshToken: null,
                user: null,
              });
            }
          }

          if (__DEV__) {
            const finalState = useAuthStore.getState();
            console.log('=== Final Auth State After checkAuth ===');
            console.log('isAuthenticated:', finalState.isAuthenticated);
            console.log('Has token:', !!finalState.token);
            console.log('Token length:', finalState.token?.length || 0);
            console.log('Has user:', !!finalState.user);
            console.log('Has refreshToken:', !!finalState.refreshToken);
            // Verify AsyncStorage one more time
            const verifyToken = await AsyncStorage.getItem('token');
            const verifyUser = await AsyncStorage.getItem('user');
            console.log('AsyncStorage verification - Token:', !!verifyToken, 'User:', !!verifyUser);
          }
        })(), // End of async function in Promise.race
        new Promise((_, reject) => {
          setTimeout(() => {
            reject(new Error('checkAuth timeout after 12 seconds'));
          }, 12000); // Increased from 8 to 12 seconds
        })
      ]);
    } catch (error: any) {
      const isTimeout = error.message?.includes('timeout') || error.message?.includes('Timeout');
      if (isTimeout) {
        // Only log timeout warnings in dev mode (they're expected and handled gracefully)
        if (__DEV__) {
          console.warn('[AUTH] checkAuth timed out - continuing anyway');
        }
        // Don't throw - allow app to continue
      } else {
        // Re-throw other errors
        throw error;
      }
    } finally {
      isCheckingAuth = false;
    }
  },
}));

