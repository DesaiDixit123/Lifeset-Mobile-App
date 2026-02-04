import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  ImageBackground,
  Dimensions,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import CurrentAffairsCard from '../../components/feeds/CurrentAffairsCard';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';
import { queryOptions } from '../../config/queryOptions';

const { height } = Dimensions.get('window');

export default function CurrentAffairsScreen({ navigation }: any) {
  const [searchQuery, setSearchQuery] = useState(''); // What user is typing
  const [activeSearchQuery, setActiveSearchQuery] = useState(''); // What we're actually searching for (only set when user triggers search)
  const [userLanguage, setUserLanguage] = useState<string | null>(null); // Start as null to prevent premature queries
  const [isLanguageLoading, setIsLanguageLoading] = useState(true); // Track if language is being loaded
  const [refreshing, setRefreshing] = useState(false);
  // Lazy loading state - must be declared before useEffects that use it
  const [loadedArticles, setLoadedArticles] = useState<any[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50; // Increased page size for better infinite scroll
  const viewStartTimes = useRef<Record<string, number>>({});
  const isLoadingMoreRef = useRef(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const lastLoadMoreIndexRef = useRef(-1);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Handle search trigger - only called when user explicitly searches
  const handleSearch = useCallback(() => {
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      setActiveSearchQuery(trimmedQuery);
    } else {
      setActiveSearchQuery('');
    }
  }, [searchQuery]);

  // Handle clear search
  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setActiveSearchQuery('');
  }, []);

  // Get user's language preference and convert to backend format
  const getLanguagePreference = async () => {
    try {
      setIsLanguageLoading(true);
      const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
      const rawLanguage = storedLanguage || 
                         user?.studentProfile?.preferredLanguage || 
                         user?.preferredLanguage || 
                         'english';
      // Convert to backend format: ENGLISH or HINDI
      // Handle various formats: 'hindi', 'Hindi', 'HINDI', etc.
      const normalizedLanguage = rawLanguage?.toString().toLowerCase().trim();
      const backendLanguage = normalizedLanguage === 'hindi' ? 'HINDI' : 'ENGLISH';
      
      if (__DEV__) {
        console.log('[CurrentAffairs] Language preference:', {
          storedLanguage,
          rawLanguage,
          normalizedLanguage,
          backendLanguage,
          currentUserLanguage: userLanguage,
        });
      }
      
      // Always set userLanguage if it's null (initial load)
      if (userLanguage === null) {
        if (__DEV__) {
          console.log('[CurrentAffairs] Setting initial language:', backendLanguage);
        }
        setUserLanguage(backendLanguage);
        setLoadedArticles([]);
        setCurrentPage(1);
        setHasMore(true);
      }
      // Only update if language actually changed (and not null)
      else if (backendLanguage !== userLanguage) {
        if (__DEV__) {
          console.log('[CurrentAffairs] Language changed from', userLanguage, 'to', backendLanguage);
        }
        // Clear loaded articles when language changes
        setLoadedArticles([]);
        setCurrentPage(1);
        setHasMore(true);
        setUserLanguage(backendLanguage);
        // Invalidate queries after setting language
        queryClient.invalidateQueries({ queryKey: ['current-affairs-initial'] });
        queryClient.invalidateQueries({ queryKey: ['current-affairs-search'] });
        queryClient.invalidateQueries({ queryKey: ['current-affairs'] });
        if (__DEV__) {
          console.log('[CurrentAffairs] Language changed, invalidating queries for:', backendLanguage);
        }
      } else if (__DEV__ && userLanguage) {
        // Language hasn't changed, don't clear articles
        console.log('[CurrentAffairs] Language unchanged:', backendLanguage, '- preserving articles');
      }
    } catch (error) {
      if (__DEV__) {
        console.error('Error getting language preference:', error);
      }
      // Fallback to English on error - always set if null
      if (userLanguage === null) {
        if (__DEV__) {
          console.log('[CurrentAffairs] Error occurred, defaulting to ENGLISH');
        }
        setUserLanguage('ENGLISH');
        setLoadedArticles([]);
        setCurrentPage(1);
        setHasMore(true);
      }
    } finally {
      setIsLanguageLoading(false);
    }
  };

  // Load language preference on mount
  useEffect(() => {
    getLanguagePreference();
  }, [user]);

  // Safety fallback: If language is still null after 3 seconds, default to ENGLISH
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (userLanguage === null && !isLanguageLoading) {
        if (__DEV__) {
          console.log('[CurrentAffairs] Language still null after timeout, defaulting to ENGLISH');
        }
        setUserLanguage('ENGLISH');
        setIsLanguageLoading(false);
      }
    }, 3000);
    
    return () => clearTimeout(timeout);
  }, [userLanguage, isLanguageLoading]);

  // Refresh language preference when screen comes into focus
  // But only check silently to avoid clearing articles unnecessarily
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Only check language if we have articles loaded - do a silent check
      // to avoid clearing articles when just navigating back
      if (loadedArticles.length > 0) {
        // Silent check - only update if language actually changed
        const checkLanguageSilently = async () => {
          try {
            const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
            const rawLanguage = storedLanguage || 
                               user?.studentProfile?.preferredLanguage || 
                               user?.preferredLanguage || 
                               'english';
            const normalizedLanguage = rawLanguage?.toString().toLowerCase().trim();
            const backendLanguage = normalizedLanguage === 'hindi' ? 'HINDI' : 'ENGLISH';
            
            // Only call getLanguagePreference if language actually changed
            if (backendLanguage !== userLanguage && userLanguage !== null) {
              if (__DEV__) {
                console.log('[CurrentAffairs] Language changed on focus, updating:', backendLanguage);
              }
              getLanguagePreference();
            }
          } catch (error) {
            // Silent fail - don't disrupt user experience
          }
        };
        checkLanguageSilently();
      } else {
        // No articles loaded yet, safe to check language normally
        getLanguagePreference();
      }
    });
    return unsubscribe;
  }, [navigation, user, loadedArticles.length, userLanguage]);

  // Hide the default navigation header
  useEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  // Track view duration function
  const trackViewDuration = async (feedId: string, duration: number) => {
    try {
      await globalApiClient.post(`/cms/current-affairs/${feedId}/view-duration`, { duration });
      delete viewStartTimes.current[feedId];
    } catch (error: any) {
      // Suppress 404 errors for view-duration endpoint (may not be implemented yet)
      if (error?.response?.status === 404) {
        // Silently ignore 404 errors for view duration tracking
        delete viewStartTimes.current[feedId];
        return;
      }
      if (__DEV__) {
        console.error('Error tracking view duration:', error);
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      Object.keys(viewStartTimes.current).forEach((feedId) => {
        const startTime = viewStartTimes.current[feedId];
        if (startTime) {
          const duration = Math.floor((Date.now() - startTime) / 1000);
          if (duration > 0) {
            trackViewDuration(feedId, duration);
          }
        }
      });
    };
  }, []);

  // Fetch articles for search - only when search is explicitly triggered
  const { data: allFeedsForSearch, isLoading: isLoadingSearch } = useQuery({
    queryKey: ['current-affairs-search', userLanguage, activeSearchQuery],
    queryFn: async () => {
      try {
        if (__DEV__) {
          console.log('🔍 [CA] Fetching search results for:', activeSearchQuery);
        }
        const response = await globalApiClient.get('/cms/current-affairs', {
          params: { 
            limit: 200, // Increased limit for better search results
            includeReadStatus: true,
            language: userLanguage,
            search: activeSearchQuery.trim(),
          },
        });
        
        const feedData = response.data.data?.data || response.data.data || response.data;
        const articles = Array.isArray(feedData) ? feedData : (feedData?.data || []);
        
        if (__DEV__) {
          console.log('🔍 [CA] Search API response:', {
            query: activeSearchQuery,
            status: response.status,
            dataLength: articles.length,
          });
        }
        
        return articles;
      } catch (error) {
        if (__DEV__) {
          console.error('❌ [CA] Error fetching articles for search:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: activeSearchQuery.trim().length > 0, // Only fetch when searching
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes
  });

  // Fetch initial batch of articles
  const {
    data: feedsData,
    isLoading,
    error: feedError,
  } = useQuery({
    queryKey: ['current-affairs-initial', userLanguage],
    queryFn: async () => {
      try {
        if (__DEV__) {
          console.log('[CurrentAffairs] Fetching articles with language:', userLanguage);
        }
        
        const response = await Promise.race([
          globalApiClient.get('/cms/current-affairs', {
            params: {
              includeReadStatus: true,
              sortBy: 'createdAt',
              sortOrder: 'desc',
              limit: pageSize,
              page: 1,
              language: userLanguage,
            },
            timeout: 5000, // 5 second timeout for initial load
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000)),
        ]) as any;
        
        const feedData = response.data.data?.data || response.data.data || response.data;
        const articles = Array.isArray(feedData) ? feedData : (feedData?.data || []);
        const pagination = response.data.data?.pagination || response.data.pagination;
        
        if (__DEV__) {
          console.log('[CurrentAffairs] Fetched articles:', {
            total: articles.length,
            language: userLanguage,
            firstArticle: articles[0]?.title?.substring(0, 30) || 'none',
            articleLanguages: articles.map((a: any) => a.metadata?.language || a.language || 'none').slice(0, 5),
          });
        }
        
        // Always update loadedArticles when we get articles from the API
        // This ensures refresh works properly
        if (articles.length > 0) {
          setLoadedArticles(articles);
        } else if (loadedArticles.length === 0) {
          // Only set empty array if we don't have any articles yet (initial load)
          setLoadedArticles([]);
        }
        // If we have existing articles but new fetch returned empty, preserve them
        // This prevents "no articles" flash during network issues
        // Continue loading as long as we get articles (infinite scroll)
        setHasMore(articles.length >= pageSize);
        setCurrentPage(1);
        
        return { articles, pagination };
      } catch (error: any) {
        if (__DEV__) {
          console.log('Current Affairs initial fetch error:', error.message, {
            language: userLanguage,
            error: error.response?.data || error.message,
          });
        }
        // Don't clear loadedArticles on error - preserve existing articles
        if (__DEV__) {
          console.log('[CurrentAffairs] Query error, preserving existing articles');
        }
        return { articles: loadedArticles.length > 0 ? loadedArticles : [], pagination: null };
      }
    },
    retry: 1,
    enabled: !!userLanguage && !isLanguageLoading, // Only run when language is loaded
    refetchOnWindowFocus: false, // Don't refetch when screen comes into focus
    refetchOnMount: false, // Don't refetch on mount if data exists
    ...queryOptions.list, // Current Affairs list
  });

  // Filter feeds by language client-side as backup if backend doesn't filter properly
  const feeds = useMemo(() => {
    const allFeeds = loadedArticles.length > 0 ? loadedArticles : (feedsData?.articles || []);
    
    if (__DEV__) {
      console.log('[CurrentAffairs] Computing feeds:', {
        loadedArticlesCount: loadedArticles.length,
        feedsDataArticlesCount: feedsData?.articles?.length || 0,
        allFeedsCount: allFeeds.length,
        userLanguage,
        isLanguageLoading,
        hasFeedsData: !!feedsData,
      });
    }
    
    if (__DEV__ && allFeeds.length > 0) {
      console.log('[CurrentAffairs] Filtering feeds:', {
        totalFeeds: allFeeds.length,
        userLanguage,
        sampleLanguages: allFeeds.slice(0, 5).map((f: any) => ({
          id: f.id,
          language: f.metadata?.language || f.language || 'none',
          title: f.title?.substring(0, 30),
        })),
      });
    }
    
    if (userLanguage === 'HINDI') {
      // Only show Hindi content - check multiple possible language field formats
      const filtered = allFeeds.filter((item: any) => {
        const itemLanguage = (item.metadata?.language || item.language || '').toString().toUpperCase().trim();
        const matches = itemLanguage === 'HINDI';
        
        if (__DEV__ && !matches && allFeeds.length > 0 && allFeeds.indexOf(item) < 3) {
          console.log('[CurrentAffairs] Filtered out (not Hindi):', {
            id: item.id,
            language: itemLanguage,
            metadata: item.metadata?.language,
            direct: item.language,
          });
        }
        
        return matches;
      });
      
      if (__DEV__) {
        console.log('[CurrentAffairs] Hindi filter result:', {
          before: allFeeds.length,
          after: filtered.length,
        });
      }
      
      return filtered;
    } else {
      // Only show English content (or items without language)
      const filtered = allFeeds.filter((item: any) => {
        const itemLanguage = (item.metadata?.language || item.language || '').toString().toUpperCase().trim();
        return itemLanguage === 'ENGLISH' || !itemLanguage;
      });
      
      if (__DEV__) {
        console.log('[CurrentAffairs] English filter result:', {
          before: allFeeds.length,
          after: filtered.length,
        });
      }
      
      return filtered;
    }
  }, [loadedArticles, feedsData, userLanguage]);

  // Load more articles when near end
  const loadMoreArticles = useCallback(async () => {
    if (!hasMore || isLoading || isLoadingMoreRef.current) return;
    
    isLoadingMoreRef.current = true;
    try {
      const nextPage = currentPage + 1;
      const response = await Promise.race([
        globalApiClient.get('/cms/current-affairs', {
          params: {
            includeReadStatus: true,
            sortBy: 'createdAt',
            sortOrder: 'desc',
            limit: pageSize,
            page: nextPage,
            language: userLanguage,
          },
          timeout: 5000,
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000)),
      ]) as any;
      
      const feedData = response.data.data?.data || response.data.data || response.data;
      const newArticles = Array.isArray(feedData) ? feedData : (feedData?.data || []);
      const pagination = response.data.data?.pagination || response.data.pagination;
      
      if (newArticles.length > 0) {
        setLoadedArticles(prev => [...prev, ...newArticles]);
        // Continue loading if we got a full page of articles (infinite scroll)
        setHasMore(newArticles.length >= pageSize);
        setCurrentPage(nextPage);
        lastLoadMoreIndexRef.current = -1; // Reset to allow loading more
      } else {
        // No more articles available
        setHasMore(false);
      }
    } catch (error: any) {
      if (__DEV__) {
        console.log('Error loading more articles:', error.message);
      }
      setHasMore(false);
      lastLoadMoreIndexRef.current = -1; // Reset on error
    } finally {
      isLoadingMoreRef.current = false;
    }
  }, [hasMore, isLoading, currentPage, userLanguage, pageSize]);


  // Sort and filter feeds - latest unread first from last 24 hours
  const sortedAndFilteredFeeds = useMemo(() => {
    const feedsToUse = activeSearchQuery.trim() ? (allFeedsForSearch || []) : (feeds || []);
    if (!feedsToUse || !Array.isArray(feedsToUse) || feedsToUse.length === 0) return [];

    let filtered = [...feedsToUse];

    // No time filter - show all articles

    // Sort: unread first, then by date (newest first) - latest unread first
    filtered.sort((a: any, b: any) => {
      const aIsUnread = !a.isRead && !a.readAt;
      const bIsUnread = !b.isRead && !b.readAt;
      
      // Unread articles come first
      if (aIsUnread && !bIsUnread) return -1;
      if (!aIsUnread && bIsUnread) return 1;
      
      // Within same read status, sort by date (newest first)
      const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bDate - aDate;
    });

    // Apply search filter (includes searchText field) - using active search query
    if (activeSearchQuery.trim()) {
      const query = activeSearchQuery.toLowerCase().trim();
      filtered = filtered.filter((feed: any) => {
        const title = (feed.title || '').toLowerCase();
        const description = (feed.description || feed.content || feed.fullArticle || '').toLowerCase();
        const searchText = (feed.searchText || '').toLowerCase();
        const categoryName = (feed.category?.name || feed.metadata?.categoryName || '').toLowerCase();
        
        // Search in title, description, searchText, and category
        return title.includes(query) || 
               description.includes(query) || 
               searchText.includes(query) ||
               categoryName.includes(query);
      });
      
      if (__DEV__) {
        console.log('🔍 [CA] Filtered search results:', {
          query: activeSearchQuery,
          total: feedsToUse.length,
          filtered: filtered.length,
        });
      }
    }

    return filtered;
  }, [feeds, allFeedsForSearch, activeSearchQuery]);

  // Track view count and start duration tracking
  const handleViewStart = async (articleId: string) => {
    try {
      await globalApiClient.post(`/cms/current-affairs/${articleId}/view`);
      viewStartTimes.current[articleId] = Date.now();
      queryClient.invalidateQueries({ queryKey: ['current-affairs'] });
    } catch (error) {
      if (__DEV__) {
        console.error('Error tracking view:', error);
      }
    }
  };

  const handleViewEnd = async (articleId: string, duration: number) => {
    try {
      await globalApiClient.post(`/cms/current-affairs/${articleId}/view-duration`, { duration });
      delete viewStartTimes.current[articleId];
      // Invalidate daily digest queries to update read status
      const today = new Date().toISOString().split('T')[0];
      queryClient.invalidateQueries({ queryKey: ['daily-digest-current-affairs', today] });
      queryClient.invalidateQueries({ queryKey: ['daily-digest-content', today] });
    } catch (error: any) {
      // Suppress 404 errors for view-duration endpoint (may not be implemented yet)
      if (error?.response?.status === 404) {
        // Silently ignore 404 errors for view duration tracking
        delete viewStartTimes.current[articleId];
        return;
      }
      if (__DEV__) {
        console.error('Error tracking view duration:', error);
      }
    }
  };

  const handleCardPress = (article: any) => {
    if (!article || !article.id || !navigation?.navigate) return;
    navigation.navigate('CurrentAffairsFullArticle', { feedId: article.id });
  };

  // Handle viewable items change for tracking
  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (!viewableItems || viewableItems.length === 0) return;
    
    const feedsToUse = sortedAndFilteredFeeds || feeds || [];
    const visibleItem = viewableItems[0];
    if (!visibleItem || !visibleItem.item) return;
    
    const currentArticle = visibleItem.item;
    const currentIndex = visibleItem.index || 0;
    
    // End tracking for all other items
    feedsToUse.forEach((article: any, index: number) => {
      if (index !== currentIndex && article?.id && viewStartTimes.current[article.id]) {
        const startTime = viewStartTimes.current[article.id];
        const duration = Math.floor((Date.now() - startTime) / 1000);
        handleViewEnd(article.id, duration);
      }
    });
    
    // Start tracking for current item
    if (currentArticle?.id) {
      handleViewStart(currentArticle.id);
    }
    
    // Load more when near end
    if (currentIndex >= feedsToUse.length - 3 && hasMore && !isLoading && !isLoadingMoreRef.current) {
      loadMoreArticles();
    }
  }, [sortedAndFilteredFeeds, feeds, handleViewStart, handleViewEnd, hasMore, isLoading, loadMoreArticles]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    // Reset pagination state
    setCurrentPage(1);
    setHasMore(true);
    
    try {
      if (activeSearchQuery.trim()) {
        // For search, invalidate and refetch
        await queryClient.invalidateQueries({ queryKey: ['current-affairs-search', userLanguage, activeSearchQuery] });
        await queryClient.refetchQueries({ queryKey: ['current-affairs-search', userLanguage, activeSearchQuery] });
      } else {
        // For initial load, reset the query to force a completely fresh fetch
        // This ensures we get the latest data from the server
        queryClient.resetQueries({ queryKey: ['current-affairs-initial', userLanguage] });
        await queryClient.refetchQueries({ queryKey: ['current-affairs-initial', userLanguage] });
        // The query function will automatically update loadedArticles when it receives new data
      }
    } catch (error) {
      if (__DEV__) {
        console.error('[CurrentAffairs] Refresh error:', error);
      }
      // On error, the query function will preserve existing articles
    } finally {
      setRefreshing(false);
    }
  }, [userLanguage, activeSearchQuery, queryClient]);

  // Show loading while language is being determined or initial data is loading
  if (isLanguageLoading || (isLoading && !userLanguage)) {
    return (
      <ImageBackground
        source={require('../../../assets/icons/ca background.png')}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>
            {isLanguageLoading ? 'Loading...' : 'Loading articles...'}
          </Text>
        </View>
      </ImageBackground>
    );
  }

  // If searching, show search results in separate view
  if (activeSearchQuery.trim()) {
    return (
      <ImageBackground
        source={require('../../../assets/icons/ca background.png')}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleClearSearch}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Search Results</Text>
              <Text style={styles.headerSubtitle}>Results for "{activeSearchQuery}"</Text>
            </View>
            <View style={styles.headerRight} />
          </View>

          {/* Search Bar in Results Page */}
          <View style={styles.searchContainer}>
            <Input
              placeholder="Search articles..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              returnKeyType="search"
              leftIcon={<Ionicons name="search-outline" size={20} color={colors.textSecondary} />}
              rightIcon={
                <TouchableOpacity onPress={handleSearch} style={{ padding: spacing.xs }}>
                  <Ionicons name="search" size={20} color={colors.primary} />
                </TouchableOpacity>
              }
              style={styles.searchInput}
            />
          </View>

          {isLoadingSearch ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.emptyText}>Searching...</Text>
            </View>
          ) : !sortedAndFilteredFeeds || sortedAndFilteredFeeds.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="search-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No articles found matching "{activeSearchQuery}"</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.scrollView}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor={colors.primary}
                />
              }
              showsVerticalScrollIndicator={true}
              onScroll={(e) => {
                const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
                const paddingToBottom = 200; // Increased threshold for earlier loading
                if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
                  if (hasMore && !isLoading && !isLoadingMoreRef.current) {
                    loadMoreArticles();
                  }
                }
              }}
              scrollEventThrottle={400}
            >
              {sortedAndFilteredFeeds.map((feed: any, index: number) => (
                <CurrentAffairsCard
                  key={feed.id || `feed-${index}`}
                  article={feed}
                  onPress={() => handleCardPress(feed)}
                  onViewStart={() => handleViewStart(feed.id)}
                  onViewEnd={(duration) => handleViewEnd(feed.id, duration)}
                />
              ))}
              {isLoadingMoreRef.current && hasMore && (
                <View style={styles.footerLoader}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.loadingMoreText}>Loading more articles...</Text>
                </View>
              )}
            </ScrollView>
          )}
        </SafeAreaView>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground
      source={require('../../../assets/icons/ca background.png')}
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Custom Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation?.goBack?.()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Current Affairs</Text>
            <Text style={styles.headerSubtitle}>Stay updated with latest news and events</Text>
          </View>
          <View style={styles.headerRight}>
            <DemoVideoButton feature="current-affairs" featureName="Current Affairs" />
          </View>
        </View>

        {/* ScrollView with search bar inside */}
        {isLoading && (!sortedAndFilteredFeeds || sortedAndFilteredFeeds.length === 0) ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading articles...</Text>
          </View>
        ) : feedError ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>
              {(() => {
                const error = feedError as any;
                if (error.userMessage) return error.userMessage;
                if (error.message) return error.message;
                return 'Failed to load articles';
              })()}
            </Text>
          </View>
        ) : !sortedAndFilteredFeeds || sortedAndFilteredFeeds.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="newspaper-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No articles available</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
              />
            }
            showsVerticalScrollIndicator={true}
            onScroll={(e) => {
              const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
              const paddingToBottom = 200; // Increased threshold for earlier loading
              if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
                if (hasMore && !isLoading && !isLoadingMoreRef.current) {
                  loadMoreArticles();
                }
              }
            }}
            scrollEventThrottle={400}
          >
            {/* Search Bar - Now inside ScrollView so it scrolls with content */}
            <View style={styles.searchContainer}>
              <Input
                placeholder="Search articles..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                leftIcon={<Ionicons name="search-outline" size={20} color={colors.textSecondary} />}
                rightIcon={
                  searchQuery.trim() ? (
                    <TouchableOpacity onPress={handleSearch} style={{ padding: spacing.xs }}>
                      <Ionicons name="search" size={20} color={colors.primary} />
                    </TouchableOpacity>
                  ) : undefined
                }
                style={styles.searchInput}
              />
            </View>

            {sortedAndFilteredFeeds.map((article: any, index: number) => {
              if (!article || !article.id) return null;
              return (
                <View key={`ca-${article.id || index}`} style={styles.listItemContainer}>
                  <CurrentAffairsCard
                    article={article}
                    onPress={handleCardPress}
                    onViewStart={handleViewStart}
                    onViewEnd={handleViewEnd}
                  />
                </View>
              );
            })}
            {isLoadingMoreRef.current && hasMore && (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingMoreText}>Loading more articles...</Text>
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: 'transparent',
  },
  backButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
    marginTop: spacing.xs,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 24,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    fontWeight: typography.fontWeight.bold,
    flexWrap: 'wrap',
    flexShrink: 1,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  headerRight: {
    width: 44, // Match header button width for balance
  },
  refreshButton: {
    padding: spacing.xs,
    marginTop: spacing.xs,
  },
  searchContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    marginBottom: spacing.sm,
  },
  listItemContainer: {
    paddingVertical: spacing.md,
    paddingHorizontal: SCREEN_PADDING,
  },
  listContent: {
    paddingBottom: spacing.xl,
    paddingTop: 0,
  },
  scrollView: {
    flex: 1,
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingMoreText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  searchInput: {
    marginBottom: 0,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
  },
  emptyText: {
    ...typography.body,
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.base,
    textAlign: 'center',
  },
  loadingText: {
    ...typography.body,
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
});
