import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import GeneralKnowledgeCard from '../../components/feeds/GeneralKnowledgeCard';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function GKChapterArticlesScreen({ navigation, route }: any) {
  const { chapterId, chapterName, subCategoryName, categoryName } = route.params || {};
  const [userLanguage, setUserLanguage] = useState<string>('ENGLISH');
  const [refreshing, setRefreshing] = useState(false);
  const viewStartTimes = useRef<Record<string, number>>({});
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Get user's language preference
  const getLanguagePreference = async () => {
    try {
      const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
      const rawLanguage = storedLanguage || 
                         user?.studentProfile?.preferredLanguage || 
                         user?.preferredLanguage || 
                         'english';
      const backendLanguage = rawLanguage.toUpperCase() === 'HINDI' ? 'HINDI' : 'ENGLISH';
      setUserLanguage(backendLanguage);
    } catch (error) {
      if (__DEV__) {
        console.error('Error getting language preference:', error);
      }
    }
  };

  useEffect(() => {
    getLanguagePreference();
  }, [user]);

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

  // Fetch articles for this chapter
  // Note: We need to fetch all articles and filter by chapterId in metadata
  const { data: articlesData, isLoading } = useQuery({
    queryKey: ['gk-chapter-articles', chapterId, userLanguage],
    queryFn: async () => {
      try {
        // Fetch articles from the subcategory (parent of chapter)
        // We'll filter by chapterId in metadata client-side
        const response = await globalApiClient.get('/cms/general-knowledge', {
          params: {
            limit: 200, // Get more to ensure we find all chapter articles
            language: userLanguage,
          },
        });
        const feedData = response.data.data?.data || response.data.data || response.data;
        const allArticles = Array.isArray(feedData) ? feedData : (feedData?.data || []);
        
        // Filter articles by chapterId in metadata
        const chapterArticles = allArticles.filter((article: any) => {
          const metadata = article.metadata || {};
          return metadata.chapterId === chapterId;
        });

        // Filter by language
        return chapterArticles.filter((item: any) => {
          const itemLanguage = item.metadata?.language || item.language;
          if (userLanguage === 'HINDI') {
            return itemLanguage === 'HINDI' || itemLanguage === 'hindi';
          } else {
            return itemLanguage === 'ENGLISH' || itemLanguage === 'english' || !itemLanguage;
          }
        });
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching chapter articles:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: !!chapterId,
    staleTime: 3 * 60 * 1000,
  });

  const articles = articlesData || [];

  // Sort articles by date (newest first)
  const sortedArticles = useMemo(() => {
    return [...articles].sort((a: any, b: any) => {
      const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bDate - aDate;
    });
  }, [articles]);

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

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ queryKey: ['gk-chapter-articles', chapterId, userLanguage] });
    setRefreshing(false);
  }, [chapterId, userLanguage, queryClient]);

  return (
    <ImageBackground
      source={require('../../../assets/icons/ca background.png')}
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation?.goBack?.()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>{chapterName || 'Articles'}</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {categoryName && subCategoryName 
                ? `${categoryName} • ${subCategoryName}` 
                : subCategoryName || categoryName || ''}
            </Text>
          </View>
          <View style={styles.headerRight} />
        </View>

        {/* ScrollView for Articles */}
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : sortedArticles.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>
              No articles available in this chapter
            </Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
              />
            }
            showsVerticalScrollIndicator={true}
          >
            {sortedArticles.map((article: any, index: number) => {
              if (!article || !article.id) return null;
              return (
                <View key={`gk-chapter-${article.id || index}`} style={styles.articleContainer}>
                  <GeneralKnowledgeCard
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
    width: 44,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  articleContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.md,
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
});
