/**
 * JWT Token Utilities
 * Handles JWT token decoding and expiration checking
 */

interface JWTPayload {
  exp?: number; // Expiration timestamp (Unix time)
  iat?: number; // Issued at timestamp
  [key: string]: any; // Other JWT claims
}

/**
 * Base64 URL decode helper for React Native
 * Uses multiple fallback methods for compatibility
 */
const base64UrlDecode = (str: string): string => {
  // Replace URL-safe characters
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  
  // Add padding if needed
  const padding = base64.length % 4;
  if (padding) {
    base64 += '='.repeat(4 - padding);
  }

  // Try different base64 decoding methods
  try {
    // Method 1: Try Buffer (available in React Native with polyfills)
    // @ts-ignore - Buffer may be available via polyfill
    if (typeof Buffer !== 'undefined' && Buffer.from) {
      // @ts-ignore
      return Buffer.from(base64, 'base64').toString('utf-8');
    }
    
    // Method 2: Try atob (available in some React Native environments)
    if (typeof atob !== 'undefined') {
      return atob(base64);
    }
    
    // Method 3: Try global.atob (alternative global reference)
    // @ts-ignore
    if (typeof global !== 'undefined' && global.atob) {
      // @ts-ignore
      return global.atob(base64);
    }
    
    // Method 4: Manual base64 decoding (basic implementation)
    // Base64 character set
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
    let output = '';
    
    base64 = base64.replace(/[^A-Za-z0-9\+\/\=]/g, '');
    
    for (let i = 0; i < base64.length; i += 4) {
      const enc1 = chars.indexOf(base64.charAt(i));
      const enc2 = chars.indexOf(base64.charAt(i + 1));
      const enc3 = chars.indexOf(base64.charAt(i + 2));
      const enc4 = chars.indexOf(base64.charAt(i + 3));
      
      const chr1 = (enc1 << 2) | (enc2 >> 4);
      const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
      const chr3 = ((enc3 & 3) << 6) | enc4;
      
      output += String.fromCharCode(chr1);
      
      if (enc3 !== 64) {
        output += String.fromCharCode(chr2);
      }
      if (enc4 !== 64) {
        output += String.fromCharCode(chr3);
      }
    }
    
    // Decode UTF-8
    return decodeURIComponent(escape(output));
  } catch (error) {
    if (__DEV__) {
      console.error('Base64 decode error:', error);
    }
    throw new Error('Failed to decode base64: ' + (error instanceof Error ? error.message : String(error)));
  }
};

/**
 * Decode a JWT token without verification
 * Note: This only decodes the token, it does NOT verify the signature
 * For production, token verification should be done server-side
 */
export const decodeJWT = (token: string): JWTPayload | null => {
  try {
    // JWT format: header.payload.signature
    const parts = token.split('.');
    if (parts.length !== 3) {
      if (__DEV__) {
        console.warn('Invalid JWT format - expected 3 parts');
      }
      return null;
    }

    // Decode the payload (second part)
    const payload = parts[1];
    
    // Decode base64 URL
    const decoded = base64UrlDecode(payload);
    
    // Parse JSON
    return JSON.parse(decoded);
  } catch (error) {
    if (__DEV__) {
      console.error('Error decoding JWT:', error);
    }
    return null;
  }
};

/**
 * Check if a JWT token is expired
 * @param token - The JWT token to check
 * @param bufferSeconds - Number of seconds before expiration to consider token as "expiring soon" (default: 300 = 5 minutes)
 * @returns Object with isExpired, isExpiringSoon, expiresAt, and timeUntilExpiry
 */
export const checkTokenExpiration = (
  token: string | null | undefined,
  bufferSeconds: number = 300 // 5 minutes default buffer
): {
  isExpired: boolean;
  isExpiringSoon: boolean;
  expiresAt: number | null;
  timeUntilExpiry: number | null; // seconds until expiry
} => {
  if (!token) {
    return {
      isExpired: true,
      isExpiringSoon: true,
      expiresAt: null,
      timeUntilExpiry: null,
    };
  }

  const payload = decodeJWT(token);
  
  if (!payload || !payload.exp) {
    // If we can't decode or there's no expiration, assume it's valid
    // (some tokens might not have exp claim)
    if (__DEV__) {
      console.warn('Token has no expiration claim, assuming valid');
    }
    return {
      isExpired: false,
      isExpiringSoon: false,
      expiresAt: null,
      timeUntilExpiry: null,
    };
  }

  const expiresAt = payload.exp; // Unix timestamp in seconds
  const now = Math.floor(Date.now() / 1000); // Current time in seconds
  const timeUntilExpiry = expiresAt - now;
  const isExpired = timeUntilExpiry <= 0;
  const isExpiringSoon = timeUntilExpiry > 0 && timeUntilExpiry <= bufferSeconds;

  // Reduced logging - only log when token is expiring or expired to avoid excessive logs
  if (__DEV__ && (isExpired || isExpiringSoon)) {
    console.log('Token expiration check:', {
      expiresAt: new Date(expiresAt * 1000).toISOString(),
      now: new Date(now * 1000).toISOString(),
      timeUntilExpiry,
      isExpired,
      isExpiringSoon,
      bufferSeconds,
    });
  }

  return {
    isExpired,
    isExpiringSoon,
    expiresAt,
    timeUntilExpiry,
  };
};

/**
 * Get token expiration date as a Date object
 */
export const getTokenExpirationDate = (token: string | null | undefined): Date | null => {
  if (!token) return null;
  
  const payload = decodeJWT(token);
  if (!payload || !payload.exp) return null;
  
  return new Date(payload.exp * 1000);
};

