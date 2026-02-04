import { resetToLogin } from '../../navigation/navigationRef';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '../../store/authStore';
import { checkTokenExpiration } from '../../utils/jwt';

// Safety check for storage modules
if (!AsyncStorage) {
  console.error('AsyncStorage is not available');
}
if (!SecureStore) {
  console.error('SecureStore is not available');
}

// Helper functions for safe storage access
const safeSecureStoreGet = async (key: string): Promise<string | null> => {
  try {
    if (SecureStore && SecureStore.getItemAsync) {
      return await SecureStore.getItemAsync(key);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('Error getting from SecureStore:', error);
    }
  }
  return null;
};

const safeSecureStoreSet = async (key: string, value: string): Promise<void> => {
  try {
    if (SecureStore && SecureStore.setItemAsync) {
      await SecureStore.setItemAsync(key, value);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('Error setting SecureStore:', error);
    }
  }
};

const safeSecureStoreDelete = async (key: string): Promise<void> => {
  try {
    if (SecureStore && SecureStore.deleteItemAsync) {
      await SecureStore.deleteItemAsync(key);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('Error deleting from SecureStore:', error);
    }
  }
};

const safeAsyncStorageRemove = async (key: string): Promise<void> => {
  try {
    if (AsyncStorage && AsyncStorage.removeItem) {
      await AsyncStorage.removeItem(key);
    }
  } catch (error) {
    if (__DEV__) {
      console.error('Error removing from AsyncStorage:', error);
    }
  }
};

// API Base URL configuration
// TODO: Backend needs HTTPS configured. Currently using HTTP as backend doesn't support HTTPS yet.
// Once backend has SSL certificate configured, switch to: https://${baseDomain}/api/v1
const getApiBaseUrl = () => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) {
    return envUrl;
  }

  // Fallback to local IP if environment variable is not set
  // Some mobile networks may block HTTP - backend team needs to configure SSL certificate
  // For production, this should be an HTTPS URL
  const baseDomain = 'prodapi.lifeset.co.in';
  return `https://${baseDomain}/api/v1`;
};

export const API_BASE_URL = getApiBaseUrl();
const REFRESH_TOKEN_KEY = 'refreshToken';
const OTP_API_KEY = 'f225edc7-b376-4b23-9ab2-0aa927637f01';

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
  'LYFSET': OTP_API_KEY,
  'x-api-key': OTP_API_KEY,
};

// Always log API base URL (works in production)
console.log('[API Client] API Base URL:', API_BASE_URL);
console.log('[API Client] OTP API Key configured:', OTP_API_KEY ? 'SET' : 'NOT SET');

// Test API connectivity on app start (non-blocking)
if (typeof fetch !== 'undefined') {
  fetch(`${API_BASE_URL.replace('/api/v1', '')}/health`, {
    method: 'GET',
    timeout: 5000
  })
    .then(() => {
      console.log('[API Client] ✅ Backend server is reachable');
    })
    .catch((err) => {
      console.warn('[API Client] ⚠️ Backend server connectivity test failed:', err.message);
      console.warn('[API Client] This might indicate network issues or the server is down');
    });


}

export const globalApiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: DEFAULT_HEADERS,
  withCredentials: true,
  timeout: 60000, // 60 seconds timeout (increased for file uploads)
  maxContentLength: Infinity,
  maxBodyLength: Infinity,
});

// Alias for backward compatibility during transition
export const apiClient = globalApiClient;

// Dedicated upload client with longer timeout and better error handling
export const uploadClient = axios.create({
  baseURL: API_BASE_URL,
  headers: DEFAULT_HEADERS,
  withCredentials: true,
  timeout: 300000, // 300 seconds (5 minutes) to match backend and ALB timeouts
  maxContentLength: Infinity,
  maxBodyLength: Infinity,
});

if (__DEV__) {
  console.log('📡 Upload client configured:', {
    baseURL: API_BASE_URL,
    timeout: '180s',
  });
}

// Helper function for OTP API calls with API key
// Backend expects API key in LYFSET header (primary) or x-api-key header (fallback)
export const otpApiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: DEFAULT_HEADERS,
  withCredentials: true,
  timeout: 60000, // 60 seconds timeout (increased for consistency)
  maxContentLength: Infinity,
  maxBodyLength: Infinity,
});

// Flag to prevent multiple simultaneous refresh attempts
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: any) => void;
  reject: (error?: any) => void;
}> = [];

/**
 * Resets the API client's internal state (locks and queues).
 * Useful when performing a fresh login to clear any pending requests or locks.
 */
export const resetApiClient = () => {
  isRefreshing = false;
  failedQueue = [];
  if (__DEV__) {
    console.log('[API Client] 🔄 Global state reset (isRefreshing = false, failedQueue = [])');
  }
};

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Proactively refresh the access token if it's expired or expiring soon
 * This prevents 401 errors by refreshing tokens before they expire
 * @param bufferSeconds - Number of seconds before expiration to refresh (default: 300 = 5 minutes)
 * @returns Promise<string | null> - New access token or null if refresh failed
 */
const refreshTokenProactively = async (bufferSeconds: number = 300): Promise<string | null> => {
  // Don't refresh if already refreshing
  if (isRefreshing) {
    if (__DEV__) {
      console.log('Token refresh already in progress, waiting...');
    }
    // Wait for the current refresh to complete
    return new Promise((resolve) => {
      failedQueue.push({
        resolve: (token) => resolve(token || null),
        reject: () => resolve(null),
      });
    });
  }

  // Get token from state (memory) instead of storage
  const token = useAuthStore.getState().token;
  const refreshToken = await safeSecureStoreGet(REFRESH_TOKEN_KEY);

  if (!token || !refreshToken) {
    if (__DEV__) {
      console.log('No token or refresh token available for proactive refresh');
    }
    return null;
  }

  // Check if token is expired or expiring soon
  const expirationCheck = checkTokenExpiration(token, bufferSeconds);

  if (!expirationCheck.isExpired && !expirationCheck.isExpiringSoon) {
    // Token is still valid, no need to refresh
    // Reduced logging to avoid excessive logs on every API call
    return token;
  }

  // Token is expired or expiring soon, refresh it
  if (__DEV__) {
    console.log('Token expired or expiring soon, refreshing proactively...', {
      isExpired: expirationCheck.isExpired,
      isExpiringSoon: expirationCheck.isExpiringSoon,
      timeUntilExpiry: expirationCheck.timeUntilExpiry,
    });
  }

  isRefreshing = true;

  try {
    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
      refreshToken,
    }, {
      timeout: 10000, // 10 second timeout
    });

    const { accessToken, refreshToken: newRefreshToken } = response.data.data || response.data;

    if (accessToken) {
      // Store refresh token securely, access token stays in memory
      if (newRefreshToken) {
        await safeSecureStoreSet(REFRESH_TOKEN_KEY, newRefreshToken);
      }

      // Update auth store (access token stored in memory only)
      try {
        useAuthStore.getState().setTokens(accessToken, newRefreshToken);
      } catch (storeError) {
        if (__DEV__) {
          console.warn('Could not update auth store:', storeError);
        }
      }

      // Process queued requests
      isRefreshing = false;
      processQueue(null, accessToken);

      if (__DEV__) {
        console.log('✅ Token refreshed proactively');
      }

      return accessToken;
    } else {
      throw new Error('No access token in refresh response');
    }
  } catch (refreshError: any) {
    isRefreshing = false;

    // Check if it's a network error or a real auth failure
    const isNetworkError = !refreshError.response && refreshError.request;
    const isTimeoutError = refreshError.code === 'ECONNABORTED' || refreshError.message?.includes('timeout');
    const isAuthError = refreshError.response?.status === 401 || refreshError.response?.status === 403;

    if (__DEV__) {
      console.error('Proactive token refresh failed:', {
        isNetworkError,
        isTimeoutError,
        isAuthError,
        status: refreshError.response?.status,
        message: refreshError.message,
      });
    }

    if (isNetworkError || isTimeoutError) {
      // Network/timeout error - return original token, let the request proceed
      // If it fails with 401, the response interceptor will handle it
      processQueue(null, token);
      return token;
    } else if (isAuthError) {
      // Refresh token is invalid - clear tokens and log out
      processQueue(refreshError, null);
      await safeSecureStoreDelete(REFRESH_TOKEN_KEY);
      await safeAsyncStorageRemove('user');
      // Access token is in memory only, cleared by logout

      try {
        useAuthStore.getState().logout();
      } catch (storeError) {
        if (__DEV__) {
          console.warn('Could not update auth store:', storeError);
        }
      }

      // Reset navigation to Login screen
      resetToLogin();

      if (__DEV__) {
        console.log('❌ Refresh token invalid - cleared tokens');
      }
      return null;
    } else {
      // Other error - return original token, let the request proceed
      processQueue(null, token);
      return token;
    }
  }
};

// Request interceptor to add token and proactively refresh if needed
apiClient.interceptors.request.use(
  async (config) => {
    // Skip token refresh for auth endpoints (login, register, refresh)
    const isAuthEndpoint = config.url?.includes('/auth/login') ||
      config.url?.includes('/auth/register') ||
      config.url?.includes('/auth/refresh') ||
      config.url?.includes('/auth/otp');

    if (!isAuthEndpoint) {
      // Proactively refresh token if it's expired or expiring soon (within 5 minutes)
      const refreshedToken = await refreshTokenProactively(300); // 5 minutes buffer

      let finalToken = refreshedToken;

      if (!finalToken) {
        // If refresh failed or not needed, try to use existing token from state (memory)
        finalToken = useAuthStore.getState().token;
      }

      if (!finalToken) {
        // Fallback: Check AsyncStorage if token is not in state (app restart or slow state sync)
        finalToken = await AsyncStorage.getItem('token');
        if (__DEV__ && finalToken) {
          console.log('[API Client] Token recovered from AsyncStorage in interceptor');
        }
      }

      if (finalToken) {
        config.headers.Authorization = `Bearer ${finalToken}`;
      }
    } else {
      // For auth endpoints, just add token if available (no proactive refresh)
      let token = useAuthStore.getState().token;
      if (!token) {
        token = await AsyncStorage.getItem('token');
      }
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // Always add OTP API Key headers for backend validation
    config.headers['LYFSET'] = OTP_API_KEY;
    config.headers['x-api-key'] = OTP_API_KEY;

    // For FormData, remove Content-Type header completely
    // React Native FormData will set it automatically with the correct boundary
    const isFormData = config.data instanceof FormData ||
      (config.data && typeof config.data.append === 'function') ||
      (config.data && config.data._parts);

    if (isFormData) {
      // Remove Content-Type to let React Native FormData set it with boundary
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
      // Also remove from default headers if present
      if (config.headers && config.headers['Content-Type']) {
        delete config.headers['Content-Type'];
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Request interceptor for OTP API client to add token and log requests
otpApiClient.interceptors.request.use(
  async (config) => {
    // Get token from state (memory) instead of storage
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Ensure API key headers are set (in case they were removed or modified)
    if (!config.headers['LYFSET'] && !config.headers['lyfset']) {
      config.headers['LYFSET'] = OTP_API_KEY;
    }
    if (!config.headers['x-api-key'] && !config.headers['X-Api-Key']) {
      config.headers['x-api-key'] = OTP_API_KEY;
    }

    // Log OTP requests for debugging
    if (__DEV__) {
      console.log('OTP API Request Details:', {
        url: `${config.baseURL}${config.url}`,
        method: config.method?.toUpperCase(),
        headers: {
          'Content-Type': config.headers['Content-Type'] || config.headers['content-type'],
          'LYFSET': config.headers['LYFSET'] || config.headers['lyfset'] || 'NOT SET',
          'x-api-key': config.headers['x-api-key'] || config.headers['X-Api-Key'] || 'NOT SET',
          'Authorization': config.headers['Authorization'] || config.headers['authorization'] ? 'SET' : 'NOT SET',
        },
        data: config.data,
        allHeaders: Object.keys(config.headers),
      });
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling and token refresh
apiClient.interceptors.response.use(
  (response) => {
    // Log successful responses for debugging
    if (__DEV__) {
      console.log('API Response:', {
        url: response.config.url,
        status: response.status,
        data: response.data,
      });
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Log errors for debugging (skip 404s for certain endpoints to reduce noise)
    const is404 = error.response?.status === 404;
    const isCategoriesEndpoint = error.config?.url?.includes('/categories');
    const isViewDurationEndpoint = error.config?.url?.includes('/view-duration');
    const isMcqReportEndpoint = error.config?.url?.includes('/mcq/report');
    // Suppress 404s for /network/users/{userId} endpoint which doesn't exist
    const isNetworkUsersEndpoint = error.config?.url?.match(/\/network\/users\/[^/]+$/);

    // Don't log expected 404s for endpoints that may not exist yet
    if (__DEV__ && !(is404 && (isCategoriesEndpoint || isViewDurationEndpoint || isMcqReportEndpoint || isNetworkUsersEndpoint))) {
      console.error('API Error:', {
        url: error.config?.url,
        method: error.config?.method?.toUpperCase(),
        baseURL: error.config?.baseURL,
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        code: error.code,
        request: error.request ? 'Request made but no response' : 'No request made',
      });
    }

    // Enhance error message for network errors with better diagnostics
    if (!error.response && error.request) {
      // Network error - request was made but no response received
      error.networkError = true;
      const apiUrl = error.config?.baseURL || API_BASE_URL;

      // Check if it's a specific Axios error
      let reason = 'Unable to connect to server';
      if (error.code === 'ECONNABORTED') reason = 'Request timed out';
      if (error.code === 'ERR_NETWORK') reason = 'Network connection reset or blocked';
      if (error.message?.includes('Network Error')) reason = 'Network unreachable';

      error.userMessage = `Network error: ${reason}.\n\nServer: ${apiUrl}\n\nPlease check if your device is on the same Wi-Fi as the server and try again.`;

      // Log detailed network error info
      console.error('[API Client] Network Error Detailed:', {
        url: error.config?.url,
        baseURL: apiUrl,
        method: error.config?.method,
        code: error.code,
        message: error.message,
        timeout: error.code === 'ECONNABORTED',
      });
    } else if (!error.request) {
      // Request was never made (setup error)
      error.setupError = true;
      const apiUrl = error.config?.baseURL || API_BASE_URL;
      if (error.message?.includes('Cannot')) {
        error.userMessage = `Network error: Unable to reach server.\n\nServer: ${apiUrl}\n\nPlease check your internet connection and try again.`;
      }

      console.error('[API Client] Request Setup Error:', {
        url: error.config?.url,
        baseURL: apiUrl,
        message: error.message,
      });
    }

    // Handle 401 Unauthorized - try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (originalRequest.url?.includes('/auth/refresh') || originalRequest.url?.includes('/auth/login')) {
        // Don't retry refresh or login endpoints
        // Only clear tokens if it's a real auth error (401/403), not a network error
        const isNetworkError = !error.response && error.request;
        if (!isNetworkError) {
          await safeSecureStoreDelete(REFRESH_TOKEN_KEY);
          await safeAsyncStorageRemove('user');
          // Access token is in memory only, cleared by logout

          // Update auth store to reflect logout
          try {
            useAuthStore.getState().logout();
          } catch (storeError) {
            if (__DEV__) {
              console.warn('Could not update auth store:', storeError);
            }
          }

          // Reset navigation to Login screen
          resetToLogin();
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return globalApiClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = await safeSecureStoreGet(REFRESH_TOKEN_KEY);

      if (!refreshToken) {
        // No refresh token available - this is a real auth issue
        isRefreshing = false;
        processQueue(error, null);
        // Only clear if it's not a network error
        const isNetworkError = !error.response && error.request;
        if (!isNetworkError) {
          await safeSecureStoreDelete(REFRESH_TOKEN_KEY);
          await safeAsyncStorageRemove('user');
          // Access token is in memory only, cleared by logout

          // Update auth store to reflect logout
          try {
            useAuthStore.getState().logout();
          } catch (storeError) {
            if (__DEV__) {
              console.warn('Could not update auth store:', storeError);
            }
          }

          // Reset navigation to Login screen
          resetToLogin();
        }
        return Promise.reject(error);
      }

      try {
        // Attempt to refresh the token
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        }, {
          timeout: 10000, // 10 second timeout for refresh to fail fast
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data.data || response.data;

        if (accessToken) {
          // Store refresh token securely, access token stays in memory
          if (newRefreshToken) {
            await safeSecureStoreSet(REFRESH_TOKEN_KEY, newRefreshToken);
          }

          // Update auth store (access token stored in memory only)
          useAuthStore.getState().setTokens(accessToken, newRefreshToken);

          // Update the original request with new token
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;

          // Process queued requests
          isRefreshing = false;
          processQueue(null, accessToken);

          if (__DEV__) {
            console.log('✅ Token refreshed successfully, retrying original request');
          }

          // Retry the original request
          return globalApiClient(originalRequest);
        } else {
          throw new Error('No access token in refresh response');
        }
      } catch (refreshError: any) {
        // Refresh failed - be conservative about clearing tokens
        isRefreshing = false;

        // Check if it's a network error or a real auth failure
        const isNetworkError = !refreshError.response && refreshError.request;
        const isTimeoutError = refreshError.code === 'ECONNABORTED' || refreshError.message?.includes('timeout');
        const isAuthError = refreshError.response?.status === 401 || refreshError.response?.status === 403;

        if (__DEV__) {
          console.error('Token refresh failed:', {
            isNetworkError,
            isTimeoutError,
            isAuthError,
            status: refreshError.response?.status,
            message: refreshError.message,
          });
        }

        if (isNetworkError || isTimeoutError) {
          // Network/timeout error during refresh - don't clear tokens, just reject
          // User should stay logged in and retry later
          processQueue(refreshError, null);
          if (__DEV__) {
            console.log('⚠️ Network/timeout error during refresh - keeping tokens, user stays logged in');
          }
        } else if (isAuthError) {
          // Real auth failure - refresh token is invalid or expired
          // A 401/403 on the refresh endpoint itself means the refresh token is invalid
          // We should clear tokens in this case
          const errorMessage = refreshError.response?.data?.message || refreshError.message || '';
          const errorData = refreshError.response?.data?.error || refreshError.response?.data || {};

          // Check if error explicitly says it's NOT a token issue (server-side validation, etc)
          // Otherwise, assume 401/403 on refresh endpoint = invalid refresh token
          const isExplicitNonTokenError = errorMessage.toLowerCase().includes('validation') &&
            !errorMessage.toLowerCase().includes('token') &&
            !errorMessage.toLowerCase().includes('refresh');

          if (!isExplicitNonTokenError) {
            // Refresh token is invalid - clear tokens and log out
            processQueue(refreshError, null);
            await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
            await AsyncStorage.removeItem('user');
            // Access token is in memory only, cleared by logout

            // Update auth store to reflect logout
            try {
              useAuthStore.getState().logout();
            } catch (storeError) {
              // If store update fails, that's okay - tokens are already cleared
              if (__DEV__) {
                console.warn('Could not update auth store:', storeError);
              }
            }

            // Reset navigation to Login screen
            resetToLogin();

            if (__DEV__) {
              console.log('❌ Refresh token invalid (401/403 on refresh endpoint) - clearing tokens and logging out');
              console.log('Error details:', {
                status: refreshError.response?.status,
                message: errorMessage,
                errorData,
              });
            }
          }
          else {
            // Explicit non-token error - might be server-side validation, keep tokens
            processQueue(refreshError, null);
            if (__DEV__) {
              console.log('⚠️ Non-token validation error during refresh - keeping tokens');
            }
          }
        } else {
          // Other error (e.g., 500, 502, etc.) - don't clear tokens
          // Server might be having issues
          processQueue(refreshError, null);
          if (__DEV__) {
            console.log('⚠️ Server error during refresh - keeping tokens');
          }
        }

        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

// Response interceptor for OTP API client
otpApiClient.interceptors.response.use(
  (response) => {
    if (__DEV__) {
      console.log('OTP API Response Success:', {
        url: response.config.url,
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        success: response.data?.success || response.data?.data?.success,
        message: response.data?.message || response.data?.data?.message,
        fullResponse: JSON.stringify(response.data, null, 2),
      });
    }
    return response;
  },
  async (error) => {
    if (__DEV__) {
      console.error('OTP API Error Details:', {
        url: error.config?.url,
        method: error.config?.method?.toUpperCase(),
        baseURL: error.config?.baseURL,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
        code: error.code,
        requestHeaders: {
          'Content-Type': error.config?.headers?.['Content-Type'],
          'LYFSET': error.config?.headers?.['LYFSET'] ? 'SET' : 'NOT SET',
          'Authorization': error.config?.headers?.['Authorization'] ? 'SET' : 'NOT SET',
        },
        requestData: error.config?.data,
        fullError: JSON.stringify({
          message: error.message,
          response: error.response?.data,
          request: {
            url: error.config?.url,
            method: error.config?.method,
            data: error.config?.data,
          },
        }, null, 2),
      });
    }

    // Enhance error message for network errors
    if (!error.response && error.request) {
      error.networkError = true;
      const apiUrl = error.config?.baseURL || API_BASE_URL;

      let reason = 'Unable to connect to server';
      if (error.code === 'ECONNABORTED') reason = 'Request timed out';
      if (error.code === 'ERR_NETWORK') reason = 'Network connection reset or blocked';
      if (error.message?.includes('Network Error')) reason = 'Network unreachable';

      error.userMessage = `Network error: ${reason}.\n\nServer: ${apiUrl}\n\nPlease check if your device is on the same Wi-Fi as the server and try again.`;
    } else if (!error.request) {
      error.setupError = true;
      const apiUrl = error.config?.baseURL || API_BASE_URL;
      if (error.message?.includes('Cannot')) {
        error.userMessage = `Network error: Unable to reach server.\n\nServer: ${apiUrl}\n\nPlease check your internet connection and try again.`;
      }
    }

    return Promise.reject(error);
  }
);

// Request interceptor for upload client - CLEAN IMPLEMENTATION
uploadClient.interceptors.request.use(
  async (config) => {
    // Step 1: Add Authorization token
    const isAuthEndpoint = config.url?.includes('/auth/login') ||
      config.url?.includes('/auth/register') ||
      config.url?.includes('/auth/refresh') ||
      config.url?.includes('/auth/otp');

    if (!isAuthEndpoint) {
      // Get token from auth store
      let token = useAuthStore.getState().token;

      if (!token) {
        // Fallback to storage
        token = await AsyncStorage.getItem('token');
      }

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Try to refresh token proactively if needed
      try {
        const refreshedToken = await refreshTokenProactively(300);
        if (refreshedToken) {
          config.headers.Authorization = `Bearer ${refreshedToken}`;
        }
      } catch (refreshError) {
        // If refresh fails, use existing token (response interceptor will handle 401)
        if (__DEV__) {
          console.warn('Token refresh failed, using existing token:', refreshError);
        }
      }
    }

    // Always add OTP API Key headers for backend validation
    config.headers['LYFSET'] = OTP_API_KEY;
    config.headers['x-api-key'] = OTP_API_KEY;

    // Step 2: Handle FormData - remove Content-Type to let React Native set it
    const isFormData = config.data instanceof FormData ||
      (config.data && typeof config.data.append === 'function') ||
      (config.data && config.data._parts);

    if (isFormData) {
      // Remove Content-Type - React Native FormData will set it with boundary
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    if (__DEV__ && isFormData) {
      console.log('📤 Upload request config:', {
        url: config.url,
        baseURL: config.baseURL,
        hasAuth: !!config.headers.Authorization,
        contentType: config.headers['Content-Type'] || 'auto-set-by-formdata',
      });
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for upload client - handle errors and token refresh
uploadClient.interceptors.response.use(
  (response) => {
    // Log successful responses for debugging
    if (__DEV__) {
      console.log('Upload Response:', {
        url: response.config.url,
        status: response.status,
        data: response.data,
      });
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Log errors for debugging
    if (__DEV__) {
      console.error('Upload Error:', {
        url: error.config?.url,
        method: error.config?.method?.toUpperCase(),
        baseURL: error.config?.baseURL,
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        code: error.code,
        request: error.request ? 'Request made but no response' : 'No request made',
      });
    }

    // Enhance error message for network errors with better diagnostics
    if (!error.response && error.request) {
      // Network error - request was made but no response received
      error.networkError = true;
      const apiUrl = error.config?.baseURL || API_BASE_URL;

      // Check if it's a specific Axios error
      let reason = 'Unable to connect to server';
      if (error.code === 'ECONNABORTED') reason = 'Request timed out';
      if (error.code === 'ERR_NETWORK') reason = 'Network connection reset or blocked';
      if (error.message?.includes('Network Error')) reason = 'Network unreachable';

      error.userMessage = `Network error: ${reason}.\n\nServer: ${apiUrl}\n\nPlease check if your device is on the same Wi-Fi as the server and try again.`;

      // Log detailed network error info
      console.error('[API Client] Network Error Detailed:', {
        url: error.config?.url,
        baseURL: apiUrl,
        method: error.config?.method,
        code: error.code,
        message: error.message,
        timeout: error.code === 'ECONNABORTED',
      });
    } else if (!error.request) {
      // Request was never made (setup error)
      error.setupError = true;
      const apiUrl = error.config?.baseURL || API_BASE_URL;
      if (error.message?.includes('Cannot')) {
        error.userMessage = `Network error: Unable to reach server.\n\nServer: ${apiUrl}\n\nPlease check your internet connection and try again.`;
      }

      console.error('[API Client] Request Setup Error:', {
        url: error.config?.url,
        baseURL: apiUrl,
        message: error.message,
      });
    }

    // Handle 401 Unauthorized - try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (originalRequest.url?.includes('/auth/refresh') || originalRequest.url?.includes('/auth/login')) {
        // Don't retry refresh or login endpoints
        // Only clear tokens if it's a real auth error (401/403), not a network error
        const isNetworkError = !error.response && error.request;
        if (!isNetworkError) {
          await safeSecureStoreDelete(REFRESH_TOKEN_KEY);
          await safeAsyncStorageRemove('user');
          // Access token is in memory only, cleared by logout

          // Update auth store to reflect logout
          try {
            useAuthStore.getState().logout();
          } catch (storeError) {
            if (__DEV__) {
              console.warn('Could not update auth store:', storeError);
            }
          }

          // Reset navigation to Login screen
          resetToLogin();
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return uploadClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = await safeSecureStoreGet(REFRESH_TOKEN_KEY);

      if (!refreshToken) {
        // No refresh token available - this is a real auth issue
        isRefreshing = false;
        processQueue(error, null);
        // Only clear if it's not a network error
        const isNetworkError = !error.response && error.request;
        if (!isNetworkError) {
          await safeSecureStoreDelete(REFRESH_TOKEN_KEY);
          await safeAsyncStorageRemove('user');
          // Access token is in memory only, cleared by logout

          // Update auth store to reflect logout
          try {
            useAuthStore.getState().logout();
          } catch (storeError) {
            if (__DEV__) {
              console.warn('Could not update auth store:', storeError);
            }
          }

          // Reset navigation to Login screen
          resetToLogin();
        }
        return Promise.reject(error);
      }

      try {
        // Attempt to refresh the token
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        }, {
          timeout: 10000, // 10 second timeout for refresh to fail fast
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data.data || response.data;

        if (accessToken) {
          // Store refresh token securely, access token stays in memory
          if (newRefreshToken) {
            await safeSecureStoreSet(REFRESH_TOKEN_KEY, newRefreshToken);
          }

          // Update auth store (access token stored in memory only)
          useAuthStore.getState().setTokens(accessToken, newRefreshToken);

          // Update the original request with new token
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;

          // Process queued requests
          isRefreshing = false;
          processQueue(null, accessToken);

          if (__DEV__) {
            console.log('✅ Token refreshed successfully, retrying upload request');
          }

          // Retry the original request
          return uploadClient(originalRequest);
        } else {
          throw new Error('No access token in refresh response');
        }
      } catch (refreshError: any) {
        // Refresh failed - be conservative about clearing tokens
        isRefreshing = false;

        // Check if it's a network error or a real auth failure
        const isNetworkError = !refreshError.response && refreshError.request;
        const isTimeoutError = refreshError.code === 'ECONNABORTED' || refreshError.message?.includes('timeout');
        const isAuthError = refreshError.response?.status === 401 || refreshError.response?.status === 403;

        if (__DEV__) {
          console.error('Token refresh failed during upload:', {
            isNetworkError,
            isTimeoutError,
            isAuthError,
            status: refreshError.response?.status,
            message: refreshError.message,
          });
        }

        if (isNetworkError || isTimeoutError) {
          // Network/timeout error during refresh - don't clear tokens, just reject
          // User should stay logged in and retry later
          processQueue(refreshError, null);
          if (__DEV__) {
            console.log('⚠️ Network/timeout error during refresh - keeping tokens, user stays logged in');
          }
        } else if (isAuthError) {
          // Real auth failure - refresh token is invalid or expired
          processQueue(refreshError, null);
          await safeSecureStoreDelete(REFRESH_TOKEN_KEY);
          await safeAsyncStorageRemove('user');
          // Access token is in memory only, cleared by logout

          // Update auth store to reflect logout
          try {
            useAuthStore.getState().logout();
          } catch (storeError) {
            if (__DEV__) {
              console.warn('Could not update auth store:', storeError);
            }
          }

          // Reset navigation to Login screen
          resetToLogin();

          if (__DEV__) {
            console.log('❌ Refresh token invalid during upload - clearing tokens and logging out');
          }
        } else {
          // Other error (e.g., 500, 502, etc.) - don't clear tokens
          // Server might be having issues
          processQueue(refreshError, null);
          if (__DEV__) {
            console.log('⚠️ Server error during refresh - keeping tokens');
          }
        }

        return Promise.reject(error);
      }
    } return Promise.reject(error);
  }
);