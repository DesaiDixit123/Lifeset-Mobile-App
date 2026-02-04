import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';
import GeneralKnowledgeCard from '../../components/feeds/GeneralKnowledgeCard';
import CurrentAffairsCard from '../../components/feeds/CurrentAffairsCard';
import McqCard from '../../components/feeds/McqCard';

export default function MyBookmarksScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'ca' | 'gk' | 'mcq'>('all');

  // Fetch bookmarked Current Affairs
  // GET /cms/current-affairs/bookmarks
  const { data: caData, isLoading: isLoadingCA, refetch: refetchCA } = useQuery({
    queryKey: ['bookmarked-current-affairs'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/cms/current-affairs/bookmarks', {
          params: {
            limit: 1000,
          },
        });
        // Response format: { success: true, data: { data: [...], count: 15 }, timestamp: "..." }
        // Backend returns: { data: [...], count: total } (no pagination object)
        const data = response.data.data?.data || response.data.data || response.data || [];
        return Array.isArray(data) ? data : [];
      } catch (error: any) {
        // Endpoints should now be available, but handle errors gracefully
        if (__DEV__) {
          console.error('Error fetching bookmarked CA:', error);
        }
        return [];
      }
    },
  });

  // Fetch bookmarked General Knowledge
  // GET /cms/general-knowledge/bookmarks
  const { data: gkData, isLoading: isLoadingGK, refetch: refetchGK } = useQuery({
    queryKey: ['bookmarked-general-knowledge'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/cms/general-knowledge/bookmarks', {
          params: {
            limit: 1000,
          },
        });
        // Response format: { success: true, data: { data: [...], count: 15 }, timestamp: "..." }
        // Backend returns: { data: [...], count: total } (no pagination object)
        const data = response.data.data?.data || response.data.data || response.data || [];
        return Array.isArray(data) ? data : [];
      } catch (error: any) {
        // Endpoints should now be available, but handle errors gracefully
        if (__DEV__) {
          console.error('Error fetching bookmarked GK:', error);
        }
        return [];
      }
    },
  });

  // Fetch bookmarked MCQs
  // GET /mcq/bookmarks
  const { data: mcqData, isLoading: isLoadingMCQ, refetch: refetchMCQ } = useQuery({
    queryKey: ['bookmarked-mcqs'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/mcq/bookmarks', {
          params: {
            limit: 1000,
          },
        });
        // Response format: { success: true, data: { data: [...], count: 15 }, timestamp: "..." }
        // Backend returns: { data: [...], count: total } (no pagination object)
        const data = response.data.data?.data || response.data.data || response.data || [];
        return Array.isArray(data) ? data : [];
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching bookmarked MCQs:', error);
        }
        return [];
      }
    },
  });

  // All endpoints return only bookmarked items, so no need to filter
  const bookmarkedCA = caData || [];
  const bookmarkedGK = gkData || [];
  const bookmarkedMCQ = mcqData || [];

  const allBookmarks = useMemo(() => {
    const items: any[] = [];
    
    bookmarkedCA.forEach((item: any) => {
      items.push({ ...item, type: 'current-affairs' });
    });
    
    bookmarkedGK.forEach((item: any) => {
      items.push({ ...item, type: 'general-knowledge' });
    });
    
    bookmarkedMCQ.forEach((item: any) => {
      items.push({ ...item, type: 'mcq' });
    });
    
    // Sort by date (newest first)
    return items.sort((a, b) => {
      const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bDate - aDate;
    });
  }, [bookmarkedCA, bookmarkedGK, bookmarkedMCQ]);

  const filteredBookmarks = useMemo(() => {
    if (activeTab === 'all') return allBookmarks;
    if (activeTab === 'ca') return bookmarkedCA.map((item: any) => ({ ...item, type: 'current-affairs' }));
    if (activeTab === 'gk') return bookmarkedGK.map((item: any) => ({ ...item, type: 'general-knowledge' }));
    if (activeTab === 'mcq') return bookmarkedMCQ.map((item: any) => ({ ...item, type: 'mcq' }));
    return [];
  }, [activeTab, allBookmarks, bookmarkedCA, bookmarkedGK, bookmarkedMCQ]);

  const isLoading = isLoadingCA || isLoadingGK || isLoadingMCQ;

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchCA(), refetchGK(), refetchMCQ()]);
    setRefreshing(false);
  };

  const handleCardPress = (item: any) => {
    if (item.type === 'current-affairs') {
      navigation.navigate('CurrentAffairsFullArticle', { articleId: item.id });
    } else if (item.type === 'general-knowledge') {
      navigation.navigate('GeneralKnowledgeFullArticle', { articleId: item.id });
    } else if (item.type === 'mcq') {
      // MCQ cards handle their own navigation
    }
  };

  const handleViewStart = (itemId: string) => {
    // Track view start if needed
  };

  const handleViewEnd = (itemId: string) => {
    // Track view end if needed
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Bookmarks</Text>
          <View style={styles.headerRight}>
            <DemoVideoButton feature="my-bookmark" featureName="My Bookmark" />
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'all' && styles.tabActive]}
            onPress={() => setActiveTab('all')}
          >
            <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
              All ({allBookmarks.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'ca' && styles.tabActive]}
            onPress={() => setActiveTab('ca')}
          >
            <Text style={[styles.tabText, activeTab === 'ca' && styles.tabTextActive]}>
              CA ({bookmarkedCA.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'gk' && styles.tabActive]}
            onPress={() => setActiveTab('gk')}
          >
            <Text style={[styles.tabText, activeTab === 'gk' && styles.tabTextActive]}>
              GK ({bookmarkedGK.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'mcq' && styles.tabActive]}
            onPress={() => setActiveTab('mcq')}
          >
            <Text style={[styles.tabText, activeTab === 'mcq' && styles.tabTextActive]}>
              MCQ ({bookmarkedMCQ.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        {isLoading && !refreshing ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : filteredBookmarks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="bookmark-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No bookmarks yet</Text>
            <Text style={styles.emptySubtext}>
              Bookmark articles, MCQs, and current affairs to see them here
            </Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            showsVerticalScrollIndicator={false}
          >
            {filteredBookmarks.map((item: any, index: number) => {
              if (item.type === 'current-affairs') {
                return (
                  <CurrentAffairsCard
                    key={`ca-${item.id}`}
                    article={item}
                    onPress={() => handleCardPress(item)}
                    onViewStart={() => handleViewStart(item.id)}
                    onViewEnd={() => handleViewEnd(item.id)}
                  />
                );
              } else if (item.type === 'general-knowledge') {
                return (
                  <GeneralKnowledgeCard
                    key={`gk-${item.id}`}
                    article={item}
                    onPress={() => handleCardPress(item)}
                    onViewStart={() => handleViewStart(item.id)}
                    onViewEnd={() => handleViewEnd(item.id)}
                  />
                );
              } else if (item.type === 'mcq') {
                return (
                  <McqCard
                    key={`mcq-${item.id}`}
                    question={item}
                    onViewSolution={() => {}}
                    onViewArticle={() => {}}
                    onViewStart={() => handleViewStart(item.id)}
                    onViewEnd={() => handleViewEnd(item.id)}
                  />
                );
              }
              return null;
            })}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  placeholder: {
    width: 40,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: typography.fontWeight.bold,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    ...typography.h3,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SCREEN_PADDING,
    paddingBottom: spacing.xl,
  },
});

