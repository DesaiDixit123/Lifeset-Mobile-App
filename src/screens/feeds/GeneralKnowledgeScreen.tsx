import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ImageBackground,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Input from '../../components/ui/Input';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import GeneralKnowledgeCard from '../../components/feeds/GeneralKnowledgeCard';
import CurrentAffairsCard from '../../components/feeds/CurrentAffairsCard';
import { ArticleCardSkeleton } from '../../components/feeds/ArticleCardSkeleton';
import { queryOptions } from '../../config/queryOptions';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';
import { getCategoryIcon } from '../../utils/categoryIcons';

const { height } = Dimensions.get('window');

export default function GeneralKnowledgeScreen({ navigation }: any) {
  const [searchQuery, setSearchQuery] = useState(''); // What user is typing
  const [activeSearchQuery, setActiveSearchQuery] = useState(''); // What we're actually searching for (only set when user triggers search)
  const [userLanguage, setUserLanguage] = useState<string | null>(null); // Start as null to prevent premature queries
  const [isLanguageLoading, setIsLanguageLoading] = useState(true); // Track if language is being loaded
  const [showRandomArticles, setShowRandomArticles] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadedArticles, setLoadedArticles] = useState<any[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const viewStartTimes = useRef<Record<string, number>>({});
  const scrollViewRef = useRef<ScrollView>(null);
  const isLoadingMoreRef = useRef(false);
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
    setShowRandomArticles(false);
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
      
      // Normalize to lowercase first, then convert to backend format: ENGLISH or HINDI
      const normalizedLanguage = rawLanguage?.toString().toLowerCase().trim();
      const backendLanguage = normalizedLanguage === 'hindi' ? 'HINDI' : 'ENGLISH';
      
      if (__DEV__) {
        console.log('[GeneralKnowledge] Language preference:', {
          storedLanguage,
          rawLanguage,
          normalizedLanguage,
          backendLanguage,
          currentUserLanguage: userLanguage,
        });
      }
      
      // Only update if language actually changed
      if (backendLanguage !== userLanguage) {
        // Clear loaded articles when language changes
        setLoadedArticles([]);
        setCurrentPage(1);
        setHasMore(true);
      setUserLanguage(backendLanguage);
        // Invalidate queries after setting language
        queryClient.invalidateQueries({ queryKey: ['general-knowledge-random'] });
        queryClient.invalidateQueries({ queryKey: ['general-knowledge-search'] });
        if (__DEV__) {
          console.log('[GeneralKnowledge] Language changed, invalidating queries for:', backendLanguage);
        }
      }
    } catch (error) {
      if (__DEV__) {
        console.error('Error getting language preference:', error);
      }
      // Fallback to English on error
      if (!userLanguage) {
        setUserLanguage('ENGLISH');
      }
    } finally {
      setIsLanguageLoading(false);
    }
  };

  useEffect(() => {
    getLanguagePreference();
  }, [user]);

  // Refresh language preference when screen comes into focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      getLanguagePreference();
    });
    return unsubscribe;
  }, [navigation, user]);

  // Hide the default navigation header
  useEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  // Fetch categories
  const { data: categoriesData, isLoading: isLoadingCategories } = useQuery({
    queryKey: ['general-knowledge-categories'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/cms/general-knowledge/categories');
        const categories = response.data.data?.data || response.data.data || [];
        const allCategories = Array.isArray(categories) ? categories : [];
        
        // Filter out Current Affairs category
        return allCategories.filter((category: any) => {
          const categoryName = (category.name || '').toLowerCase();
          return !categoryName.includes('current affairs') && 
                 !categoryName.includes('currentaffairs') &&
                 categoryName !== 'current affairs';
        });
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching categories:', error);
        }
        return [];
      }
    },
    retry: 1,
    ...queryOptions.static, // Categories are static data
  });

  const categories = categoriesData || [];

  // Fetch random articles for the swipe view - fetch all articles
  const { data: randomArticlesData, isLoading: isLoadingRandom } = useQuery({
    queryKey: ['general-knowledge-random', userLanguage],
    queryFn: async () => {
      try {
        let allArticles: any[] = [];
        let page = 1;
        let hasMore = true;
        const pageSize = 100; // Fetch 100 at a time
        let totalPages = 1;
        
        // First, get the total count by fetching page 1
        const firstResponse = await globalApiClient.get('/cms/general-knowledge', {
          params: {
            limit: pageSize,
            page: 1,
            language: userLanguage,
            sortBy: 'createdAt',
            sortOrder: 'desc',
          },
        });
        
        // Parse response structure - could be { data: {...}, pagination: {...} } or nested
        const responseData = firstResponse.data;
        let articles = [];
        let pagination = null;
        
        // Try different response structures
        if (responseData?.data?.data && Array.isArray(responseData.data.data)) {
          articles = responseData.data.data;
          pagination = responseData.data.pagination;
        } else if (responseData?.data && Array.isArray(responseData.data)) {
          articles = responseData.data;
          pagination = responseData.pagination;
        } else if (Array.isArray(responseData)) {
          articles = responseData;
        } else if (responseData?.data) {
          articles = Array.isArray(responseData.data) ? responseData.data : [];
          pagination = responseData.pagination;
        }
        
        if (articles.length > 0) {
          allArticles = [...articles];
          
          // Get total pages from pagination
          if (pagination?.totalPages) {
            totalPages = pagination.totalPages;
          } else if (pagination?.total) {
            totalPages = Math.ceil(pagination.total / pageSize);
          }
          
          // Fetch remaining pages
          for (let p = 2; p <= totalPages && p <= 10; p++) { // Max 10 pages (1000 articles)
            const response = await globalApiClient.get('/cms/general-knowledge', {
              params: {
                limit: pageSize,
                page: p,
                language: userLanguage,
                sortBy: 'createdAt',
                sortOrder: 'desc',
              },
            });
            
            const respData = response.data;
            let pageArticles = [];
            
            if (respData?.data?.data && Array.isArray(respData.data.data)) {
              pageArticles = respData.data.data;
            } else if (respData?.data && Array.isArray(respData.data)) {
              pageArticles = respData.data;
            } else if (Array.isArray(respData)) {
              pageArticles = respData;
            }
            
            if (pageArticles.length > 0) {
              allArticles = [...allArticles, ...pageArticles];
            } else {
              break; // No more articles
            }
          }
        }
        
        // Filter by language (backend might not filter correctly)
        const filtered = allArticles.filter((item: any) => {
          const itemLanguage = item.metadata?.language || item.language;
          if (userLanguage === 'HINDI') {
            return itemLanguage === 'HINDI' || itemLanguage === 'hindi';
          } else {
            return itemLanguage === 'ENGLISH' || itemLanguage === 'english' || !itemLanguage;
          }
        });
        
        // Shuffle the articles for randomness
        const shuffled = [...filtered];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        
        if (__DEV__) {
          console.log(`GK Random Articles: Fetched ${allArticles.length} total, ${filtered.length} after language filter, ${shuffled.length} after shuffle`);
        }
        
        return shuffled;
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching random articles:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: !!userLanguage && !isLanguageLoading, // Only run when language is loaded
    ...queryOptions.list, // Random articles list
  });

  const randomArticles = randomArticlesData || [];

  // Fetch articles for search - only when search is explicitly triggered
  const { data: allFeedsForSearch, isLoading: isLoadingSearch } = useQuery({
    queryKey: ['general-knowledge-search', userLanguage, activeSearchQuery],
    queryFn: async () => {
      try {
        if (__DEV__) {
          console.log('🔍 [GK] Fetching search results for:', activeSearchQuery);
        }
        const response = await globalApiClient.get('/cms/general-knowledge', {
          params: { 
            limit: 200, // Increased limit for better search results
            language: userLanguage,
            sortBy: 'createdAt',
            sortOrder: 'desc',
            search: activeSearchQuery.trim(),
          },
        });
        const feedData = response.data.data?.data || response.data.data || response.data;
        const articles = Array.isArray(feedData) ? feedData : (feedData?.data || []);
        
        if (__DEV__) {
          console.log('🔍 [GK] Search API response:', {
            query: activeSearchQuery,
            status: response.status,
            dataLength: articles.length,
          });
        }
        
        return articles;
      } catch (error) {
        if (__DEV__) {
          console.error('❌ [GK] Error fetching articles for search:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: activeSearchQuery.trim().length > 0 && !!userLanguage && !isLanguageLoading, // Only fetch when searching and language is loaded
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes
  });

  // Track view duration function
  const trackViewDuration = async (feedId: string, duration: number) => {
    try {
      await globalApiClient.post(`/cms/general-knowledge/${feedId}/view-duration`, { duration });
      delete viewStartTimes.current[feedId];
    } catch (error: any) {
      if (error?.response?.status === 404) {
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

  // Sort and filter feeds for search (using active search query)
  const sortedAndFilteredFeeds = useMemo(() => {
    if (!activeSearchQuery.trim()) return [];
    const feedsToUse = allFeedsForSearch || [];
    if (!feedsToUse || !Array.isArray(feedsToUse) || feedsToUse.length === 0) return [];

    // API already filters by search, but we do additional client-side filtering for better results
    let filtered = [...feedsToUse];
    
    // Sort by date (newest first)
    filtered.sort((a: any, b: any) => {
      const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bDate - aDate;
    });

    // Additional client-side filtering for better search results
    const query = activeSearchQuery.toLowerCase().trim();
    if (query) {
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
    }

    if (__DEV__) {
      console.log('🔍 [GK] Filtered search results:', {
        query: activeSearchQuery,
        total: feedsToUse.length,
        filtered: filtered.length,
      });
    }

    return filtered;
  }, [allFeedsForSearch, activeSearchQuery]);

  // Track view count and start duration tracking
  const handleViewStart = async (articleId: string) => {
    try {
      await globalApiClient.post(`/cms/general-knowledge/${articleId}/view`);
      viewStartTimes.current[articleId] = Date.now();
      queryClient.invalidateQueries({ queryKey: ['general-knowledge'] });
    } catch (error) {
      if (__DEV__) {
        console.error('Error tracking view:', error);
      }
    }
  };

  const handleViewEnd = async (articleId: string, duration: number) => {
    try {
      await globalApiClient.post(`/cms/general-knowledge/${articleId}/view-duration`, { duration });
      delete viewStartTimes.current[articleId];
      const today = new Date().toISOString().split('T')[0];
      queryClient.invalidateQueries({ queryKey: ['daily-digest-gk', today] });
      queryClient.invalidateQueries({ queryKey: ['daily-digest-content', today] });
    } catch (error: any) {
      if (error?.response?.status === 404) {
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
    navigation.navigate('GeneralKnowledgeFullArticle', { feedId: article.id });
  };

  // Load more articles when scrolling
  const loadMoreArticles = useCallback(async () => {
    if (!hasMore || isLoadingRandom || isLoadingMoreRef.current || !showRandomArticles) return;
    
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      // Load more from random articles array
      const nextBatch = randomArticles.slice(loadedArticles.length, loadedArticles.length + 20);
      if (nextBatch.length > 0) {
        setLoadedArticles(prev => [...prev, ...nextBatch]);
        setHasMore(loadedArticles.length + nextBatch.length < randomArticles.length);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      if (__DEV__) {
        console.log('Error loading more articles:', error);
      }
      setHasMore(false);
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoadingRandom, showRandomArticles, randomArticles, loadedArticles]);

  // Handle viewable items change for tracking
  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (!viewableItems || viewableItems.length === 0) return;
    
    const articles = activeSearchQuery.trim() ? sortedAndFilteredFeeds : (showRandomArticles && loadedArticles.length > 0 ? loadedArticles : randomArticles);
    if (!Array.isArray(articles) || articles.length === 0) return;
    
    const visibleItem = viewableItems[0];
    if (!visibleItem || !visibleItem.item) return;
    
    const currentArticle = visibleItem.item;
    const currentIndex = visibleItem.index || 0;
    
    // End tracking for all other items
    articles.forEach((article: any, index: number) => {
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
    
    // Load more when near end (only for random articles)
    if (showRandomArticles && currentIndex >= articles.length - 3 && hasMore && !isLoadingRandom && !isLoadingMoreRef.current) {
      loadMoreArticles();
    }
  }, [activeSearchQuery, sortedAndFilteredFeeds, randomArticles, loadedArticles, showRandomArticles, handleViewStart, handleViewEnd, hasMore, isLoadingRandom, loadMoreArticles]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setLoadedArticles([]);
    setCurrentPage(1);
    setHasMore(true);
    await queryClient.refetchQueries({ queryKey: ['general-knowledge-random', userLanguage] });
    await queryClient.refetchQueries({ queryKey: ['general-knowledge-search', userLanguage, activeSearchQuery] });
    setRefreshing(false);
  }, [userLanguage, activeSearchQuery, queryClient]);

  const handleCategoryPress = useCallback((category: any) => {
    if (!category || !category.id) {
      if (__DEV__) {
        console.error('Invalid category data:', category);
      }
      return;
    }

    if (!navigation || !navigation.navigate) {
      if (__DEV__) {
        console.error('Navigation not available');
      }
      return;
    }

    // Prefetch subcategories before navigation
    queryClient.prefetchQuery({
      queryKey: ['gk-subcategories', category.id],
      queryFn: async () => {
        try {
        const response = await globalApiClient.get(`/cms/general-knowledge/categories/${category.id}/subcategories`);
          // API returns: response.data.data.data (array of subcategories)
          // response.data.data is an object with {count, data: [...]}
          if (response.data?.data?.data && Array.isArray(response.data.data.data)) {
            return response.data.data.data;
          } else if (response.data?.data && Array.isArray(response.data.data)) {
            return response.data.data;
          } else if (Array.isArray(response.data)) {
            return response.data;
          }
          return [];
        } catch (error) {
          if (__DEV__) {
            console.error('Error prefetching subcategories:', error);
          }
          return [];
        }
      },
      ...queryOptions.static,
    });
    
    try {
      navigation.navigate('GKSubcategories', { 
        categoryId: category.id, 
        categoryName: category.name 
      });
    } catch (error) {
      if (__DEV__) {
        console.error('Error navigating to GKSubcategories:', error);
      }
    }
  }, [navigation, queryClient]);

  const handleRandomArticlesPress = () => {
    setShowRandomArticles(true);
  };

  // Initialize loaded articles from random articles when showing random articles
  useEffect(() => {
    if (showRandomArticles && randomArticles.length > 0 && loadedArticles.length === 0) {
      setLoadedArticles(randomArticles.slice(0, 20));
      setHasMore(randomArticles.length > 20);
    }
  }, [showRandomArticles, randomArticles, loadedArticles.length]);

  // If searching, show search results in swipe view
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
            >
              {sortedAndFilteredFeeds.map((article: any, index: number) => {
                if (!article || !article.id) return null;
                return (
                  <View key={`gk-${article.id || index}`} style={styles.listItemContainer}>
                    <CurrentAffairsCard
                      article={article}
                      onPress={handleCardPress}
                      onViewStart={handleViewStart}
                      onViewEnd={handleViewEnd}
                    />
                  </View>
                );
              })}
            </ScrollView>
          )}
        </SafeAreaView>
      </ImageBackground>
    );
  }

  // If showing random articles, show ScrollView
  if (showRandomArticles) {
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
              onPress={() => {
                setShowRandomArticles(false);
                setLoadedArticles([]);
                setCurrentPage(1);
                setHasMore(true);
              }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Random Articles</Text>
            </View>
            <View style={styles.headerRight} />
          </View>

          {(isLoadingRandom || isLanguageLoading || !userLanguage) && loadedArticles.length === 0 ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (loadedArticles.length > 0 ? loadedArticles : randomArticles).length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="newspaper-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No articles available</Text>
            </View>
          ) : (
            <ScrollView
              ref={scrollViewRef}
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
              onScrollEndDrag={(e) => {
                const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
                const paddingToBottom = 20;
                if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
                  loadMoreArticles();
                }
              }}
            >
              {(loadedArticles.length > 0 ? loadedArticles : randomArticles).map((article: any, index: number) => {
                if (!article || !article.id) return null;
                return (
                  <View key={`gk-random-${article.id || index}`} style={styles.listItemContainer}>
                    <GeneralKnowledgeCard
                      article={article}
                      onPress={handleCardPress}
                      onViewStart={handleViewStart}
                      onViewEnd={handleViewEnd}
                    />
                  </View>
                );
              })}
              {isLoadingMore && hasMore && (
                  <View style={styles.footerLoader}>
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
              )}
            </ScrollView>
          )}
        </SafeAreaView>
      </ImageBackground>
    );
  }

  // Main view: Search bar, categories grid, and random articles section
  return (
    <ImageBackground
      source={require('../../../assets/icons/ca background.png')}
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation?.goBack?.()}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>General Knowledge</Text>
              <Text style={styles.headerSubtitle}>Expand your knowledge with interesting facts</Text>
            </View>
            <View style={styles.headerRight}>
              <DemoVideoButton feature="general-knowledge" featureName="General Knowledge" />
            </View>
          </View>

          {/* Search Bar */}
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

          {/* Random Articles Section */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.randomArticlesHeader}
              onPress={handleRandomArticlesPress}
              activeOpacity={0.7}
            >
              <Text style={styles.sectionTitle}>Random Articles</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {isLoadingRandom ? (
              <View style={styles.skeletonContainer}>
                <ArticleCardSkeleton />
              </View>
            ) : randomArticles.length > 0 ? (
              <TouchableOpacity
                style={styles.randomArticlesPreview}
                onPress={handleRandomArticlesPress}
                activeOpacity={0.8}
              >
                <Text style={styles.randomArticlesDescription}>
                  Explore a curated collection of articles from all General Knowledge categories. 
                  Discover interesting facts, historical events, and educational content in an engaging swipe format. 
                  Perfect for learning something new every day!
                </Text>
                <View style={styles.viewAllButtonContainer}>
                  <Text style={styles.viewAllButtonText}>Start Reading</Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.textPrimary} />
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.emptyCategoriesContainer}>
                <Text style={styles.emptyText}>No articles available</Text>
              </View>
            )}
          </View>

          {/* Categories Grid */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Categories</Text>
            {isLoadingCategories ? (
              <View style={styles.categoriesSkeletonContainer}>
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <View key={i} style={styles.categorySkeleton}>
                    <View style={styles.categorySkeletonIcon} />
                    <View style={styles.categorySkeletonText} />
                  </View>
                ))}
              </View>
            ) : categories.length > 0 ? (
              <View style={styles.categoriesGrid}>
                {categories.map((category: any) => (
                  <TouchableOpacity
                    key={category.id}
                    style={styles.categoryCard}
                    onPress={() => handleCategoryPress(category)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.categoryIconContainer}>
                      <Image
                        source={getCategoryIcon(category.name)}
                        style={styles.categoryIcon}
                        resizeMode="contain"
                      />
                    </View>
                    <Text style={styles.categoryName} numberOfLines={2}>
                      {category.name}
                    </Text>
                    {category.postCount !== undefined && (
                      <Text style={styles.categoryCount}>
                        {category.postCount} articles
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.emptyCategoriesContainer}>
                <Text style={styles.emptyText}>No categories available</Text>
              </View>
            )}
          </View>
        </ScrollView>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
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
    width: 44,
  },
  searchContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  searchInput: {
    marginBottom: 0,
  },
  section: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h4,
    fontSize: 20,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.md,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -spacing.xs,
  },
  categoryCard: {
    width: '31%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.md,
    marginHorizontal: spacing.xs,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
    overflow: 'hidden',
  },
  categoryIcon: {
    width: 40,
    height: 40,
  },
  categoryName: {
    ...typography.body,
    fontSize: 12,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    textAlign: 'center',
    marginBottom: spacing.xs / 2,
  },
  categoryCount: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textSecondary,
  },
  randomArticlesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  randomArticlesPreview: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  randomArticlesDescription: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  viewAllButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    gap: spacing.xs,
  },
  viewAllButtonText: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  listItemContainer: {
    paddingVertical: spacing.md,
  },
  listContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: spacing.xl,
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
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
  emptyCategoriesContainer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  loadingContainer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  skeletonContainer: {
    padding: spacing.md,
  },
  categoriesSkeletonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  categorySkeleton: {
    width: '30%',
    aspectRatio: 1,
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: spacing.md,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  categorySkeletonIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.border,
    marginBottom: spacing.sm,
  },
  categorySkeletonText: {
    width: '80%',
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.border,
  },
});
