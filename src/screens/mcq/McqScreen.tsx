import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  ImageBackground,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import McqCard from '../../components/feeds/McqCard';
import Input from '../../components/ui/Input';
import SolutionModal from '../../components/ui/SolutionModal';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';
import { queryOptions } from '../../config/queryOptions';
import { McqCardSkeleton } from '../../components/mcq/McqCardSkeleton';
import { getCategoryIcon } from '../../utils/categoryIcons';

// Helper function to shuffle array randomly
const shuffleArray = <T,>(array: T[]): T[] => {
  if (!array || !Array.isArray(array) || array.length === 0) {
    return [];
  }
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export default function McqScreen({ navigation, route }: any) {
  const [searchQuery, setSearchQuery] = useState('');
  const [userLanguage, setUserLanguage] = useState<string>('English');
  const [showRandomQuestions, setShowRandomQuestions] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadedQuestions, setLoadedQuestions] = useState<any[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const viewStartTimes = useRef<Record<string, number>>({});
  const scrollViewRef = useRef<ScrollView>(null);
  const isLoadingMoreRef = useRef(false);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  
  // Get callback from route params (for Daily Digest tracking)
  const onAnswerSubmitCallback = route?.params?.onAnswerSubmit;

  // Get user's language preference and convert to backend format
  const getLanguagePreference = async () => {
    try {
      const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
      if (storedLanguage) {
        const lang = storedLanguage === 'Hindi' ? 'Hindi' : 'English';
        setUserLanguage(lang);
        return lang;
      }
      // Fallback to user profile
      if (user?.studentProfile?.preferredLanguage) {
        const lang = user.studentProfile.preferredLanguage === 'Hindi' ? 'Hindi' : 'English';
        setUserLanguage(lang);
        return lang;
      }
      setUserLanguage('English');
      return 'English';
    } catch (error) {
      if (__DEV__) {
        console.error('Error getting language preference:', error);
      }
      setUserLanguage('English');
      return 'English';
    }
  };

  useEffect(() => {
    getLanguagePreference();
  }, []);

  // Refresh language preference when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      getLanguagePreference();
    }, [])
  );

  // Swipe gesture will be created after handleNextQuestion is defined

  // Fetch categories for category-wise icons
  const { data: categoriesData, isLoading: isLoadingCategories } = useQuery({
    queryKey: ['mcq-categories'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/mcq/categories');
        const categories = response.data.data || response.data || [];
        const categoriesArray = Array.isArray(categories) ? categories : [];
        
        // Debug: Log category structure to see what fields are available
        if (__DEV__ && categoriesArray.length > 0) {
          console.log('[MCQ] Category sample:', {
            id: categoriesArray[0].id,
            name: categoriesArray[0].name,
            keys: Object.keys(categoriesArray[0]),
            postCount: categoriesArray[0].postCount,
            questionCount: categoriesArray[0].questionCount,
            questionsCount: categoriesArray[0].questionsCount,
            _count: categoriesArray[0]._count,
          });
        }
        
        // Fetch question counts for each category if not provided
        // Use Promise.allSettled to handle errors gracefully and not block other categories
        const categoriesWithCounts = await Promise.allSettled(
          categoriesArray.map(async (category: any) => {
            // Check multiple possible field names for question count
            let questionCount = 
              category.postCount || 
              category.questionCount || 
              category.questionsCount || 
              category._count?.questions ||
              category.count ||
              null;
            
            // If count is not found, fetch it from API
            if (questionCount === null || questionCount === undefined) {
              try {
                const questionsResponse = await globalApiClient.get('/mcq/questions', {
                  params: {
                    categoryId: category.id,
                    limit: 1, // Just get pagination info, not all questions
                    page: 1,
                  },
                });
                
                // Try to get count from response - check multiple possible locations
                const responseData = questionsResponse.data;
                
                // Check pagination first (most efficient)
                if (responseData?.pagination?.total !== undefined && responseData.pagination.total !== null) {
                  questionCount = responseData.pagination.total;
                } else if (responseData?.data?.pagination?.total !== undefined && responseData.data.pagination.total !== null) {
                  questionCount = responseData.data.pagination.total;
                } else {
                  // Fallback: try to get from data array length (less efficient but works)
                  const questionsData = responseData?.data?.data || responseData?.data || responseData;
                  if (Array.isArray(questionsData)) {
                    // If we got an array, try fetching with a reasonable limit to get count
                    try {
                      const countResponse = await globalApiClient.get('/mcq/questions', {
                        params: {
                          categoryId: category.id,
                          limit: 100, // Reasonable limit to get count
                        },
                      });
                      const countData = countResponse.data.data?.data || countResponse.data.data || countResponse.data;
                      if (countResponse.data?.pagination?.total) {
                        questionCount = countResponse.data.pagination.total;
                      } else if (Array.isArray(countData)) {
                        questionCount = countData.length;
                      }
                    } catch {
                      questionCount = 0;
                    }
                  } else {
                    questionCount = 0;
                  }
                }
                
                if (__DEV__) {
                  console.log(`[MCQ] Fetched count for ${category.name}:`, questionCount);
                }
              } catch (err) {
                if (__DEV__) {
                  console.warn(`[MCQ] Could not fetch count for category ${category.name}:`, err);
                }
                questionCount = 0;
              }
            }
            
            return {
              ...category,
              questionCount: questionCount || 0, // Ensure it's always a number
              postCount: questionCount || 0, // Also set postCount for backward compatibility
            };
          })
        );
        
        // Extract successful results
        return categoriesWithCounts
          .map((result) => result.status === 'fulfilled' ? result.value : null)
          .filter(Boolean) as any[];
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching MCQ categories:', error);
        }
        return [];
      }
    },
    ...queryOptions.static, // Categories are static data
  });

  // Fetch random questions for the swipe view
  const { data: randomQuestionsData, isLoading: isLoadingRandom } = useQuery({
    queryKey: ['mcq-random-questions', userLanguage],
    queryFn: async () => {
      try {
        // Fetch all questions without randomUnanswered filter to get all available questions
        const response = await globalApiClient.get('/mcq/questions', {
          params: {
            includeAnsweredStatus: true,
            language: userLanguage === 'Hindi' ? 'Hindi' : 'English',
            limit: 200, // Get more questions
          },
        });
        
        // Handle different response structures
        let questions: any[] = [];
        if (response?.data?.data?.data && Array.isArray(response.data.data.data)) {
          questions = response.data.data.data;
        } else if (response?.data?.data && Array.isArray(response.data.data)) {
          questions = response.data.data;
        } else if (Array.isArray(response?.data)) {
          questions = response.data;
        } else if (response?.data?.data && typeof response.data.data === 'object') {
          // If it's an object with pagination, get the data array
          questions = response.data.data.data || [];
        }
        
        if (__DEV__) {
          console.log('[MCQ] Random questions fetched:', {
            total: questions.length,
            responseStructure: Object.keys(response?.data || {}),
            firstQuestion: questions[0]?.id || 'none',
          });
        }
        
        // Filter by language
        const filtered = questions.filter((q: any) => {
          if (!q || !q.id) return false;
          const qLanguage = q.language || 'ENGLISH';
          if (userLanguage === 'Hindi') {
            return qLanguage === 'HINDI' || qLanguage === 'Hindi';
          } else {
            return qLanguage === 'ENGLISH' || qLanguage === 'English' || !qLanguage;
          }
        });
        
        // Shuffle the questions for randomness
        const shuffled = [...filtered];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        
        return shuffled;
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching random MCQ questions:', {
            error: error.message,
            response: error.response?.data,
            status: error.response?.status,
          });
        }
        return [];
      }
    },
    retry: 2,
    ...queryOptions.list, // Random questions list
  });

  const randomQuestions = randomQuestionsData || [];

  const categories = categoriesData || [];

  // Track view count
  const handleViewStart = async (questionId: string) => {
    try {
      await globalApiClient.post(`/mcq/questions/${questionId}/view`);
      viewStartTimes.current[questionId] = Date.now();
      queryClient.invalidateQueries({ queryKey: ['mcq-questions-all'] });
    } catch (error) {
      if (__DEV__) {
        console.error('Error tracking view:', error);
      }
    }
  };

  const handleViewEnd = async (questionId: string, duration: number) => {
    try {
      await globalApiClient.post(`/mcq/questions/${questionId}/view-duration`, { duration });
      delete viewStartTimes.current[questionId];
    } catch (error: any) {
      // Suppress 404 errors for view-duration endpoint (may not be implemented yet)
      if (error?.response?.status === 404) {
        // Silently ignore 404 errors for view duration tracking
        delete viewStartTimes.current[questionId];
        return;
      }
      if (__DEV__) {
        console.error('Error tracking view duration:', error);
      }
    }
  };

  // Load more questions when scrolling
  const loadMoreQuestions = useCallback(async () => {
    if (!hasMore || isLoadingRandom || isLoadingMoreRef.current || !showRandomQuestions) return;
    
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      // Load more from random questions array
      const nextBatch = randomQuestions.slice(loadedQuestions.length, loadedQuestions.length + 20);
      if (nextBatch.length > 0) {
        setLoadedQuestions(prev => [...prev, ...nextBatch]);
        setHasMore(loadedQuestions.length + nextBatch.length < randomQuestions.length);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      if (__DEV__) {
        console.log('Error loading more questions:', error);
      }
      setHasMore(false);
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoadingRandom, showRandomQuestions, randomQuestions, loadedQuestions]);

  // Handle viewable items change for tracking
  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (!viewableItems || viewableItems.length === 0) return;
    
    const questions = showRandomQuestions && loadedQuestions.length > 0 ? loadedQuestions : randomQuestions;
    if (!Array.isArray(questions) || questions.length === 0) return;
    
    const visibleItem = viewableItems[0];
    if (!visibleItem || !visibleItem.item) return;
    
    const currentQuestion = visibleItem.item;
    const currentIndex = visibleItem.index || 0;
    
    // End tracking for all other items
    questions.forEach((question: any, index: number) => {
      if (index !== currentIndex && question?.id && viewStartTimes.current[question.id]) {
        const startTime = viewStartTimes.current[question.id];
        const duration = Math.floor((Date.now() - startTime) / 1000);
        handleViewEnd(question.id, duration);
      }
    });
    
    // Start tracking for current item
    if (currentQuestion?.id) {
      handleViewStart(currentQuestion.id);
    }
    
    // Load more when near end
    if (showRandomQuestions && currentIndex >= questions.length - 3 && hasMore && !isLoadingRandom && !isLoadingMoreRef.current) {
      loadMoreQuestions();
    }
  }, [showRandomQuestions, randomQuestions, loadedQuestions, handleViewStart, handleViewEnd, hasMore, isLoadingRandom, loadMoreQuestions]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setLoadedQuestions([]);
    setHasMore(true);
    await queryClient.refetchQueries({ queryKey: ['mcq-random-questions', userLanguage] });
    setRefreshing(false);
  }, [userLanguage, queryClient]);


  const handleCategoryPress = useCallback((category: any) => {
    // Check if this is Current Affairs category - skip subcategories/chapters
    const categoryName = category.name || '';
    const isCurrentAffairs = categoryName.toLowerCase().includes('current affairs') || 
                             categoryName.toLowerCase().includes('currentaffairs');
    
    if (isCurrentAffairs) {
      // Prefetch questions for Current Affairs
      queryClient.prefetchQuery({
        queryKey: ['mcq-questions', category.id],
        queryFn: async () => {
          const response = await globalApiClient.get('/mcq/questions', {
            params: { categoryId: category.id, limit: 20 },
          });
          return response.data.data?.data || response.data.data || response.data || [];
        },
        ...queryOptions.list,
      });
      
      // Navigate directly to questions for Current Affairs
      navigation.navigate('MCQChapterQuestions', {
        categoryId: category.id,
        categoryName: category.name,
      });
    } else {
      // Prefetch subcategories before navigation
      queryClient.prefetchQuery({
        queryKey: ['mcq-subcategories', category.id],
        queryFn: async () => {
          const response = await globalApiClient.get(`/mcq/categories/${category.id}/subcategories`);
          return response.data.data || response.data || [];
        },
        ...queryOptions.static,
      });
      
      // Other categories follow normal flow: Category -> Subcategories -> Chapters -> Questions
      navigation.navigate('MCQSubcategories', { 
        categoryId: category.id, 
        categoryName: category.name 
      });
    }
  }, [navigation, queryClient]);

  const handleRandomQuestionsPress = () => {
    setShowRandomQuestions(true);
  };

  const [solutionModalVisible, setSolutionModalVisible] = useState(false);
  const [selectedSolution, setSelectedSolution] = useState<{ solution: string; question?: string } | null>(null);

  const handleViewSolution = (question: any) => {
    const solution = question.solution || question.explanation || 'Solution not available';
    setSelectedSolution({
      solution,
      question: question.question || question.questionText,
    });
    setSolutionModalVisible(true);
  };

  const handleViewArticle = (articleId: string) => {
    // Navigate to article screen
    navigation.navigate('GeneralKnowledgeFullArticle', { feedId: articleId });
  };

  // Initialize loaded questions from random questions when showing random questions
  useEffect(() => {
    if (showRandomQuestions && randomQuestions.length > 0 && loadedQuestions.length === 0) {
      setLoadedQuestions(randomQuestions.slice(0, 20));
      setHasMore(randomQuestions.length > 20);
    }
  }, [showRandomQuestions, randomQuestions, loadedQuestions.length]);

  // If showing random questions, show ScrollView
  if (showRandomQuestions) {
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
                setShowRandomQuestions(false);
                setLoadedQuestions([]);
                setHasMore(true);
              }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Random Questions</Text>
            </View>
            <View style={styles.headerRight} />
          </View>

          {isLoadingRandom && loadedQuestions.length === 0 ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (loadedQuestions.length > 0 ? loadedQuestions : randomQuestions).length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="help-circle-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No questions available</Text>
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
              onScrollEndDrag={(e) => {
                const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
                const paddingToBottom = 20;
                if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
                  loadMoreQuestions();
                }
              }}
            >
              {(loadedQuestions.length > 0 ? loadedQuestions : randomQuestions).map((question: any) => {
                if (!question || !question.id) return null;
                return (
                  <View key={`mcq-${question.id}`} style={styles.listItemContainer}>
                    <McqCard
                      question={question}
                      onViewSolution={handleViewSolution}
                      onViewArticle={handleViewArticle}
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

          {/* Solution Modal */}
          <SolutionModal
            visible={solutionModalVisible}
            onClose={() => {
              setSolutionModalVisible(false);
              setSelectedSolution(null);
            }}
            solution={selectedSolution?.solution || ''}
            question={selectedSolution?.question}
          />
        </SafeAreaView>
      </ImageBackground>
    );
  }

  // Main view: Search bar, categories grid, and random questions section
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
              <Text style={styles.headerTitle}>MCQ Practice</Text>
              <Text style={styles.headerSubtitle}>Test your knowledge with practice questions</Text>
            </View>
            <View style={styles.headerRight}>
              <DemoVideoButton feature="mcq" featureName="MCQ" />
              <TouchableOpacity
                style={styles.reportButton}
                onPress={() => navigation.navigate('McqReport')}
              >
                <Ionicons name="bar-chart-outline" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Input
              placeholder="Search questions..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              leftIcon={<Ionicons name="search-outline" size={20} color={colors.textSecondary} />}
              style={styles.searchInput}
            />
          </View>

          {/* Random Questions Section */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.randomQuestionsHeader}
              onPress={handleRandomQuestionsPress}
              activeOpacity={0.7}
            >
              <Text style={styles.sectionTitle}>Random MCQ</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {isLoadingRandom ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : randomQuestions.length > 0 ? (
              <TouchableOpacity
                style={styles.randomQuestionsPreview}
                onPress={handleRandomQuestionsPress}
                activeOpacity={0.8}
              >
                <Text style={styles.randomQuestionsDescription}>
                  Practice with a diverse collection of questions from all MCQ categories. 
                  Challenge yourself with random questions to improve your knowledge and test-taking skills. 
                  Perfect for daily practice and exam preparation!
                </Text>
                <View style={styles.viewAllButtonContainer}>
                  <Text style={styles.viewAllButtonText}>Start Practicing</Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.textPrimary} />
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.emptyCategoriesContainer}>
                <Text style={styles.emptyText}>No questions available</Text>
              </View>
            )}
          </View>

          {/* Categories Grid */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Categories</Text>
            {isLoadingCategories ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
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
                        style={styles.categoryIconImage}
                        resizeMode="contain"
                      />
                    </View>
                    <Text style={styles.categoryName} numberOfLines={2}>
                      {category.name}
                    </Text>
                    <Text style={styles.categoryCount}>
                      {category.questionCount || category.postCount || category.questionsCount || category._count?.questions || 0} questions
                    </Text>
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

        {/* Solution Modal */}
        <SolutionModal
          visible={solutionModalVisible}
          onClose={() => {
            setSolutionModalVisible(false);
            setSelectedSolution(null);
          }}
          solution={selectedSolution?.solution || ''}
          question={selectedSolution?.question}
        />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  container: {
    flex: 1,
  },
  searchContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  searchInput: {
    marginBottom: 0,
  },
  categoriesSection: {
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontWeight: typography.fontWeight.bold,
  },
  categoriesContainer: {
    paddingRight: SCREEN_PADDING,
    gap: spacing.md,
  },
  categoryIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 80,
    padding: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    backgroundColor: colors.surface,
    marginRight: spacing.md,
  },
  categoryIconActive: {
    backgroundColor: colors.primary,
  },
  categoryLabel: {
    ...typography.small,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  categoryLabelActive: {
    color: colors.textInverse,
    fontWeight: typography.fontWeight.semiBold,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  activeTab: {
    backgroundColor: colors.primary,
  },
  tabText: {
    ...typography.bodyBold,
    color: colors.textSecondary,
  },
  activeTabText: {
    color: colors.textInverse,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  section: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  randomQuestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  randomQuestionsPreview: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  randomQuestionsDescription: {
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
  categoryIconImage: {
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
  emptyCategoriesContainer: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  loadingContainer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  listItemContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.md,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  randomUnansweredSection: {
    marginBottom: spacing.lg,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  placeholder: {
    width: 40,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  refreshButton: {
    padding: spacing.xs,
  },
  reportButton: {
    padding: spacing.xs,
    width: 40,
    alignItems: 'flex-end',
  },
  progressContainer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  progress: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  questionCard: {
    margin: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.white,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  questionText: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.xl,
    marginTop: spacing.sm,
    lineHeight: 28,
    fontWeight: typography.fontWeight.bold,
    fontSize: 18,
  },
  optionsContainer: {
    marginBottom: spacing.xl,
    marginTop: spacing.lg,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: 12,
    backgroundColor: colors.gray100,
    marginBottom: spacing.md,
    borderWidth: 0,
    minHeight: 60,
  },
  optionSelected: {
    backgroundColor: colors.gray100,
    borderWidth: 0,
  },
  optionCorrect: {
    backgroundColor: '#E8F5E9',
    borderWidth: 0,
  },
  optionIncorrect: {
    backgroundColor: '#FFEBEE',
    borderWidth: 0,
  },
  optionLetterCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#404040',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    flexShrink: 0,
  },
  optionLetter: {
    ...typography.small,
    fontWeight: typography.fontWeight.bold,
    color: colors.white,
    fontSize: 14,
  },
  optionLabelContainerSelected: {
    backgroundColor: colors.primary,
  },
  optionLabelSelected: {
    color: colors.white,
  },
  optionIcon: {
    marginLeft: 'auto',
  },
  optionLabelContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.gray200,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    flexShrink: 0,
  },
  optionLabel: {
    ...typography.small,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  emptyOptionsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  optionRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.gray400,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    marginRight: spacing.sm,
  },
  optionRadioSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  optionText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  questionCountContainer: {
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  questionCount: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
  },
  submitButtonContainer: {
    marginTop: spacing.xl,
    marginBottom: spacing.md,
    borderRadius: 12,
    overflow: 'hidden',
  },
  submitButtonGradient: {
    paddingVertical: spacing.base,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  submitButtonText: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    fontSize: 16,
  },
  submitButton: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  questionsContainer: {
    flex: 1,
    height: '100%',
    minHeight: 400,
  },
  slideViewStyle: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptySubtext: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  explanationContainer: {
    marginTop: spacing.lg,
    padding: spacing.base,
    backgroundColor: colors.gray50,
    borderRadius: spacing.md,
    marginBottom: spacing.sm,
  },
  explanationLabel: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  explanationText: {
    ...typography.body,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    padding: spacing.sm,
  },
  swipeHintText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  categoryBadgeContainer: {
    alignItems: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  categoryBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 12,
  },
  categoryBadgeText: {
    ...typography.small,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 11,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.primary + '20',
    borderRadius: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  retryButtonText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
    marginLeft: spacing.sm,
  },
});

