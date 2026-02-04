// React Query caching presets for consistent performance optimization

export const queryOptions = {
  // For static/semi-static data (categories, user profile)
  static: {
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour
  },
  // For list data (articles, MCQs, feeds)
  list: {
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  },
  // For detail data (single article, MCQ)
  detail: {
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  },
  // For real-time data (chat, notifications)
  realtime: {
    staleTime: 0, // Always fresh
    gcTime: 5 * 60 * 1000, // 5 minutes
  },
};
