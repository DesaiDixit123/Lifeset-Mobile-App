/**
 * Demo Videos Service
 * Fetches demo video URLs configured in the admin portal
 */

import { globalApiClient } from './api/client';

export type DemoVideoFeature = 
  | 'my-card'
  | 'networking'
  | 'my-profile'
  | 'my-bookmark'
  | 'daily-digest'
  | 'current-affairs'
  | 'general-knowledge'
  | 'know-yourself'
  | 'mcq'
  | 'fresher-jobs'
  | 'internships'
  | 'govt-vacancies';

export interface DemoVideosResponse {
  [key: string]: string | null; // Feature name -> video URL
}

let cachedDemoVideos: DemoVideosResponse | null = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch all demo videos from the API
 */
export const fetchDemoVideos = async (): Promise<DemoVideosResponse> => {
  try {
    // Check cache first
    const now = Date.now();
    if (cachedDemoVideos && (now - cacheTimestamp) < CACHE_DURATION) {
      return cachedDemoVideos;
    }

    // Fetch from API
    const response = await globalApiClient.get('/cms/demo-videos');
    const data = response.data?.data || response.data || {};
    
    // Cache the result
    cachedDemoVideos = data;
    cacheTimestamp = now;
    
    return data;
  } catch (error: any) {
    // If endpoint doesn't exist or fails, return empty object
    if (__DEV__ && error?.response?.status !== 404) {
      console.warn('[Demo Videos] Error fetching demo videos:', error?.message);
    }
    return {};
  }
};

/**
 * Get demo video URL for a specific feature
 */
export const getDemoVideoUrl = async (feature: DemoVideoFeature): Promise<string | null> => {
  try {
    const videos = await fetchDemoVideos();
    // Map feature names to API keys (match admin portal field names)
    // The admin portal uses camelCase keys like: myCard, networking, myProfile, etc.
    const featureMap: Record<DemoVideoFeature, string> = {
      'my-card': 'myCard',
      'networking': 'networking',
      'my-profile': 'myProfile',
      'my-bookmark': 'myBookmark',
      'daily-digest': 'dailyDigest',
      'current-affairs': 'currentAffairs',
      'general-knowledge': 'generalKnowledge',
      'know-yourself': 'knowYourself',
      'mcq': 'mcq',
      'fresher-jobs': 'fresherJobs',
      'internships': 'internships',
      'govt-vacancies': 'govtVacancies',
    };
    
    // Try multiple possible key formats
    const apiKey = featureMap[feature];
    const url = videos[apiKey] || 
                videos[feature] || 
                videos[feature.replace(/-/g, '')] || // Remove hyphens
                videos[feature.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] || // kebab-case to camelCase
                null;
    
    // Return null if URL is empty string
    return url && url.trim() ? url.trim() : null;
  } catch (error) {
    if (__DEV__) {
      console.error('[Demo Videos] Error getting demo video URL:', error);
    }
    return null;
  }
};

/**
 * Clear the cache (useful after admin updates videos)
 */
export const clearDemoVideosCache = () => {
  cachedDemoVideos = null;
  cacheTimestamp = 0;
};
