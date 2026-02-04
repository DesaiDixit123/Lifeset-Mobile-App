/**
 * Image URL utility functions
 * Handles normalization, validation, and construction of image URLs
 */

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://lifeset-production-alb-1834668951.ap-south-1.elb.amazonaws.com/api/v1';

/**
 * Normalizes an image URL to ensure it's a valid, absolute URL
 * Handles base64, absolute URLs, relative paths, and CDN URLs
 */
export function normalizeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  
  // Ensure it's a string
  if (typeof url !== 'string') {
    if (__DEV__) {
      console.warn('[imageUtils] URL is not a string:', typeof url, url);
    }
    return null;
  }
  
  const trimmed = url.trim();
  if (!trimmed) return null;
  
  // Base64 data URLs - return as-is
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  
  // Already absolute URL - return as-is
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  
  // CloudFront or S3 URLs missing protocol - add https://
  if (trimmed.includes('cloudfront.net') || trimmed.includes('amazonaws.com') || trimmed.includes('s3.')) {
    return `https://${trimmed}`;
  }
  
  // Relative path - construct absolute URL
  const baseUrlWithoutApi = API_BASE_URL.replace('/api/v1', '');
  const cleanPath = trimmed.startsWith('/') ? trimmed.substring(1) : trimmed;
  return `${baseUrlWithoutApi}/${cleanPath}`;
}

/**
 * Extracts image URL from various possible fields in an object
 * Checks multiple common field names and metadata structures
 */
export function extractImageUrl(obj: any, priorityFields: string[] = []): string | null {
  if (!obj) return null;
  
  const defaultFields = [
    'imageUrl',
    'image',
    'image_url',
    'thumbnail',
    'fullArticleImage',
    'articleImage',
    'questionImage',
  ];
  
  const allFields = [...priorityFields, ...defaultFields];
  
  // Check direct fields first
  for (const field of allFields) {
    const value = obj[field];
    if (value && typeof value === 'string' && value.trim()) {
      return normalizeImageUrl(value);
    }
  }
  
  // Check metadata object
  const metadata = obj.metadata || {};
  for (const field of allFields) {
    const value = metadata[field];
    if (value && typeof value === 'string' && value.trim()) {
      return normalizeImageUrl(value);
    }
  }
  
  // Check images array
  if (Array.isArray(obj.images)) {
    for (const img of obj.images) {
      if (img && typeof img === 'string' && img.trim()) {
        const normalized = normalizeImageUrl(img);
        if (normalized) return normalized;
      }
    }
  }
  
  return null;
}

/**
 * Validates if a URL is likely a valid image URL
 */
export function isValidImageUrl(url: string | null): boolean {
  if (!url) return false;
  
  // Base64 images are valid
  if (url.startsWith('data:image/')) return true;
  
  // Must be http or https
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  
  // Check for common image extensions or image indicators
  const imageIndicators = [
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
    '/image', '/images', '/img', '/photo', '/photos',
    'image/', 'thumbnail', 'cloudfront', 's3', 'amazonaws'
  ];
  
  const lowerUrl = url.toLowerCase();
  return imageIndicators.some(indicator => lowerUrl.includes(indicator));
}
