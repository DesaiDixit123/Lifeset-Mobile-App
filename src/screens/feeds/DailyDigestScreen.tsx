import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import AdBanner from '../../components/ads/AdBanner';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import CurrentAffairsCard from '../../components/feeds/CurrentAffairsCard';
import GeneralKnowledgeCard from '../../components/feeds/GeneralKnowledgeCard';
import McqCard from '../../components/feeds/McqCard';
import KnowYourselfCard from '../../components/feeds/KnowYourselfCard';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';
import { queryOptions } from '../../config/queryOptions';

export default function DailyDigestScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [activeTab, setActiveTab] = useState<'all' | 'ca' | 'gk' | 'mcq' | 'knowyourself'>('all');
  const [userLanguage, setUserLanguage] = useState<string>('ENGLISH');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [readArticleIds, setReadArticleIds] = useState<Set<string>>(new Set()); // Track locally read articles
  const [answeredMcqIds, setAnsweredMcqIds] = useState<Set<string>>(new Set()); // Track locally answered MCQs
  const [answeredPersonalityIds, setAnsweredPersonalityIds] = useState<Set<string>>(new Set()); // Track locally answered personality questions
  const scrollViewRef = useRef<ScrollView>(null);
  const previousItemsRef = useRef<any[]>([]);
  const previousDepsRef = useRef<string>('');

  // Reset to first page when tab changes
  const handleTabChange = (tab: 'all' | 'ca' | 'gk' | 'mcq' | 'knowyourself') => {
    setActiveTab(tab);
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  };
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split('T')[0];

  // Get user's language preference and convert to backend format (ENGLISH or HINDI)
  const getLanguagePreference = async () => {
    try {
      const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
      const rawLanguage = storedLanguage || 
                         user?.studentProfile?.preferredLanguage || 
                         user?.preferredLanguage || 
                         'english';
      // Convert to backend format: ENGLISH or HINDI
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

  // Refresh language preference when screen comes into focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      getLanguagePreference();
    });
    return unsubscribe;
  }, [navigation, user]);
  
  // Track engagement time for each card
  const cardViewTimes = useRef<Record<string, number>>({});
  const cardViewStartTimes = useRef<Record<string, number>>({});
  
  // Track when component mounts/unmounts for engagement tracking
  useEffect(() => {
    return () => {
      // On unmount, track all remaining view times
      Object.keys(cardViewStartTimes.current).forEach((cardId) => {
        const startTime = cardViewStartTimes.current[cardId];
        if (startTime) {
          const duration = Math.floor((Date.now() - startTime) / 1000);
          if (duration >= 20) {
            trackCardEngagement(cardId, duration);
          }
        }
      });
    };
  }, []);

  // Track card engagement (20 seconds minimum)
  const trackCardEngagement = async (cardId: string, duration: number) => {
    try {
      await globalApiClient.post('/performance/daily-digest/engagement', {
        cardId,
        duration,
        date: today,
        type: 'CARD_VIEW',
      });
      delete cardViewStartTimes.current[cardId];
      queryClient.invalidateQueries({ queryKey: ['weekly-performance-meter'] });
    } catch (error) {
      if (__DEV__) {
        console.error('Error tracking card engagement:', error);
      }
    }
  };

  // Track MCQ attempt and accuracy
  const trackMCQEngagement = useMutation({
    mutationFn: async ({ questionId, isCorrect }: { questionId: string; isCorrect: boolean }) => {
      return globalApiClient.post('/performance/daily-digest/engagement', {
        cardId: questionId,
        type: 'MCQ_ATTEMPT',
        isCorrect,
        date: today,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weekly-performance-meter'] });
    },
  });

  // Fetch Daily Digest content (same for everyone, can include Sunday contests)
  const { data: digestContent, isLoading: isLoadingDigest } = useQuery({
    queryKey: ['daily-digest-content', today, userLanguage],
    queryFn: async () => {
      try {
        const response = await Promise.race([
          globalApiClient.get('/daily-digest/content', {
            params: { 
              date: today,
              language: userLanguage,
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        return response.data.data || response.data || null;
      } catch (error) {
        if (__DEV__) {
          console.log('Daily digest content endpoint not available or timed out');
        }
        return null;
      }
    },
    ...queryOptions.list, // Daily digest content list
    retry: 1,
    retryDelay: 1000,
  });

  // Fetch Current Affairs from daily-digest endpoint (includes isRead status)
  const { data: currentAffairs, isLoading: isLoadingCA } = useQuery({
    queryKey: ['daily-digest-current-affairs', today, userLanguage],
    queryFn: async () => {
      try {
        // Try daily-digest endpoint first (includes isRead status and language filtering)
        try {
          const response = await Promise.race([
            globalApiClient.get('/cms/current-affairs/daily-digest', {
              params: {
                date: today,
                language: userLanguage, // ENGLISH or HINDI
              },
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
          ]) as any;
          const feedData = response.data.data?.data || response.data.data || response.data;
          const result = Array.isArray(feedData) ? feedData : (feedData?.data || []);
          if (result.length > 0) return result;
        } catch (dailyDigestError) {
          if (__DEV__) {
            console.log('Daily digest CA endpoint not available, falling back to regular endpoint');
          }
        }
        
        // Fallback: Get recent Current Affairs (limit 20 for faster load)
        const response = await Promise.race([
          globalApiClient.get('/cms/current-affairs', {
            params: {
              limit: 20, // Get recent 20 articles
              sortBy: 'createdAt',
              sortOrder: 'desc',
              language: userLanguage, // ENGLISH or HINDI
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        const feedData = response.data.data?.data || response.data.data || response.data;
        return Array.isArray(feedData) ? feedData : (feedData?.data || []);
      } catch (error) {
        if (__DEV__) {
          console.log('Error fetching current affairs for digest:', error);
        }
        return [];
      }
    },
    ...queryOptions.list, // Current Affairs list
    retry: 1,
    retryDelay: 1000,
    enabled: activeTab === 'all' || activeTab === 'ca', // Only fetch when needed
  });

  // Fetch 2 unanswered Personality Type questions (with tracking)
  const { data: personalityQuestions, isLoading: isLoadingPersonality } = useQuery({
    queryKey: ['daily-digest-personality', user?.id, today],
    enabled: (activeTab === 'all' || activeTab === 'knowyourself') && !!user?.id, // Only fetch when needed
    queryFn: async () => {
      try {
        // Try daily-digest endpoint first
        try {
          const response = await Promise.race([
            globalApiClient.get('/personality/daily-digest-questions', {
              params: {
                userId: user?.id,
                date: today,
                limit: 2,
                excludeAnswered: true,
              },
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
          ]) as any;
          const result = response.data.data || response.data || [];
          if (result.length > 0) return result;
        } catch (dailyDigestError) {
          if (__DEV__) {
            console.log('Daily digest personality endpoint not available, falling back to regular endpoint');
          }
        }
        
        // Fallback to regular personality quiz endpoint
        const response = await Promise.race([
          globalApiClient.get('/personality/quiz'),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        const quizData = response.data.data || response.data;
        const questions = quizData?.questions || [];
        // Return first 2 questions
        return questions.slice(0, 2);
      } catch (error) {
        if (__DEV__) {
          console.log('Error fetching personality questions for digest:', error);
        }
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
    retryDelay: 1000,
  });

  // Fetch 20 random General Knowledge articles (tracking published ones)
  const { data: generalKnowledge, isLoading: isLoadingGK } = useQuery({
    queryKey: ['daily-digest-gk', today, userLanguage],
    queryFn: async () => {
      try {
        // Try daily-digest endpoint first
        try {
          const response = await Promise.race([
            globalApiClient.get('/cms/general-knowledge/daily-digest', {
              params: {
                date: today,
                limit: 20,
                excludePublished: true,
                language: userLanguage,
              },
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
          ]) as any;
          const feedData = response.data.data?.data || response.data.data || response.data;
          const result = Array.isArray(feedData) ? feedData : (feedData?.data || []);
          if (result.length > 0) return result;
        } catch (dailyDigestError) {
          if (__DEV__) {
            console.log('Daily digest GK endpoint not available, falling back to regular endpoint');
          }
        }
        
        // Fallback to regular GK endpoint - get random unread articles
        const response = await Promise.race([
          globalApiClient.get('/cms/general-knowledge', {
            params: { 
              limit: 20,
              random: true,
              language: userLanguage,
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        const feedData = response.data.data?.data || response.data.data || response.data;
        return Array.isArray(feedData) ? feedData : (feedData?.data || []);
      } catch (error) {
        if (__DEV__) {
          console.log('Error fetching GK for digest:', error);
        }
        return [];
      }
    },
    ...queryOptions.list, // General Knowledge list
    retry: 1,
    retryDelay: 1000,
    enabled: activeTab === 'all' || activeTab === 'gk', // Only fetch when needed
  });

  // Fetch 2 skill training cards based on user profile
  const { data: skillTraining, isLoading: isLoadingSkills } = useQuery({
    queryKey: ['daily-digest-skills', user?.id, today],
    enabled: activeTab === 'all' && !!user?.id, // Only fetch when needed
    queryFn: async () => {
      try {
        // Try recommended endpoint first
        try {
          const response = await Promise.race([
            globalApiClient.get('/skill-training/recommended', {
              params: {
                userId: user?.id,
                limit: 2,
                basedOnProfile: true,
              },
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
          ]) as any;
          const result = response.data.data || response.data || [];
          if (result.length > 0) return result;
        } catch (recommendedError) {
          if (__DEV__) {
            console.log('Recommended skill training endpoint not available, falling back to regular endpoint');
          }
        }
        
        // Fallback to regular skill training endpoint
        const response = await Promise.race([
          globalApiClient.get('/skill-training', {
            params: {
              limit: 2,
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        return response.data.data || response.data || [];
      } catch (error) {
        if (__DEV__) {
          console.log('Error fetching skill training for digest:', error);
        }
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
    retryDelay: 1000,
  });

  // Fetch linked MCQs
  const { data: mcqs, isLoading: isLoadingMCQs } = useQuery({
    queryKey: ['daily-digest-mcqs', today, currentAffairs?.length, generalKnowledge?.length],
    enabled: (activeTab === 'all' || activeTab === 'mcq') && !!currentAffairs && !!generalKnowledge, // Only fetch when needed
    queryFn: async () => {
      try {
        // Get IDs from Current Affairs and GK articles
        const caIds = (currentAffairs || []).map((item: any) => item.id).filter(Boolean);
        const gkIds = (generalKnowledge || []).map((item: any) => item.id).filter(Boolean);

        // Try daily-digest-linked endpoint first
        try {
          const response = await Promise.race([
            globalApiClient.get('/mcq/daily-digest-linked', {
              params: {
                currentAffairsIds: caIds.join(','),
                generalKnowledgeIds: gkIds.join(','),
                randomAptitudeCount: 10,
                date: today,
              },
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
          ]) as any;
          const feedData = response.data.data || response.data || [];
          const result = Array.isArray(feedData) ? feedData : (feedData?.data || []);
          if (Array.isArray(result) && result.length > 0) return result;
        } catch (dailyDigestError) {
          if (__DEV__) {
            console.log('Daily digest MCQ endpoint not available, falling back to regular endpoint');
          }
        }
        
        // Fallback to regular MCQ endpoint - get random questions
        const response = await Promise.race([
          globalApiClient.get('/mcq/questions', {
            params: {
              limit: 10,
              random: true,
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        const feedData = response.data.data || response.data || [];
        const result = Array.isArray(feedData) ? feedData : (feedData?.data || []);
        return Array.isArray(result) ? result : [];
      } catch (error) {
        if (__DEV__) {
          console.log('Error fetching MCQs for digest:', error);
        }
        return [];
      }
    },
    enabled: true, // Always enabled, will use fallback if needed
    retry: 1,
    retryDelay: 1000,
    initialData: [],
    placeholderData: [],
  });

  // Fetch active ad campaigns from CMS
  const { data: adCampaigns, isLoading: isLoadingAds } = useQuery({
    queryKey: ['daily-digest-ads', today],
    queryFn: async () => {
      try {
        const response = await Promise.race([
          globalApiClient.get('/ads/campaigns/active'),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000)),
        ]) as any;
        const campaigns = response.data.data || response.data || [];
        return Array.isArray(campaigns) ? campaigns : [];
      } catch (error) {
        if (__DEV__) {
          console.log('Error fetching ad campaigns:', error);
        }
        return [];
      }
    },
    ...queryOptions.list, // Skill training list
    retry: 1,
    retryDelay: 1000,
    initialData: [],
    placeholderData: [],
  });

  // Calculate completion status from isRead fields in API responses
  // No separate completion endpoint needed - isRead is included in daily-digest responses

  // Combine all digest items in the specified order with ads after every 5th post
  // Use stable references to prevent unnecessary re-renders
  const digestItemsWithAds = useMemo(() => {
    // Create a dependency string to check if data actually changed
    const depsString = JSON.stringify({
      ca: currentAffairs?.map((a: any) => a.id).join(',') || '',
      gk: generalKnowledge?.map((a: any) => a.id).join(',') || '',
      personality: personalityQuestions?.map((a: any) => a.id).join(',') || '',
      skills: skillTraining?.map((a: any) => a.id).join(',') || '',
      mcqs: mcqs?.map((a: any) => a.id).join(',') || '',
      digest: digestContent?.id || '',
      ads: adCampaigns?.map((a: any) => a.id).join(',') || '',
      lang: userLanguage,
    });

    // If dependencies haven't changed, return previous items
    if (depsString === previousDepsRef.current && previousItemsRef.current.length > 0) {
      return previousItemsRef.current;
    }

    const items: any[] = [];

    // 1. Daily Digest Content (contests, etc.) - Same for everyone, optional
    if (digestContent) {
      items.push({
        ...digestContent,
        type: 'DIGEST_CONTENT',
        section: 'Daily Digest',
      });
    }

    // 2. Current Affairs (all from last 24 hours) - Required
    // Filter by language client-side as backup if backend doesn't filter properly
    // Use stable array reference - only recalculate if data actually changes
    const caArray = Array.isArray(currentAffairs) ? currentAffairs : [];
    if (caArray.length > 0) {
      const filteredCA = caArray.filter((item: any) => {
        if (!item || !item.id) return false; // Skip invalid items
        if (userLanguage === 'HINDI') {
          // If user selected Hindi, only show Hindi content
          const itemLanguage = item.metadata?.language || item.language;
          return itemLanguage === 'HINDI' || itemLanguage === 'hindi';
        } else {
          // If user selected English, only show English content
          const itemLanguage = item.metadata?.language || item.language;
          return itemLanguage === 'ENGLISH' || itemLanguage === 'english' || !itemLanguage;
        }
      });
      filteredCA.forEach((item: any) => {
        items.push({
          ...item,
          type: 'CURRENT_AFFAIRS',
          section: 'Current Affairs',
          // Ensure stable ID for SlideView
          id: item.id || `ca-${item._id || Math.random()}`,
        });
      });
    }

    // 3. Personality Type (2 unanswered questions) - User-specific
    if (personalityQuestions && personalityQuestions.length > 0) {
      personalityQuestions.forEach((item: any) => {
        items.push({
          ...item,
          type: 'PERSONALITY',
          section: 'Know Yourself',
        });
      });
    }

    // 4. General Knowledge (20 random articles) - Required, tracked to avoid repetition
    // Filter by language client-side as backup if backend doesn't filter properly
    // Use stable array reference
    const gkArray = Array.isArray(generalKnowledge) ? generalKnowledge : [];
    if (gkArray.length > 0) {
      const filteredGK = gkArray.filter((item: any) => {
        if (!item || !item.id) return false; // Skip invalid items
        if (userLanguage === 'HINDI') {
          // If user selected Hindi, only show Hindi content
          const itemLanguage = item.metadata?.language || item.language;
          return itemLanguage === 'HINDI' || itemLanguage === 'hindi';
        } else {
          // If user selected English, only show English content
          const itemLanguage = item.metadata?.language || item.language;
          return itemLanguage === 'ENGLISH' || itemLanguage === 'english' || !itemLanguage;
        }
      });
      filteredGK.forEach((item: any) => {
        items.push({
          ...item,
          type: 'GENERAL_KNOWLEDGE',
          section: 'General Knowledge',
          // Ensure stable ID for SlideView
          id: item.id || `gk-${item._id || Math.random()}`,
        });
      });
    }

    // 5. Skill Training (2 cards based on user profile) - User-specific
    if (skillTraining && skillTraining.length > 0) {
      skillTraining.forEach((item: any) => {
        items.push({
          ...item,
          type: 'SKILL_TRAINING',
          section: 'Skill Training',
        });
      });
    }

    // 6. MCQs (linked to CA, GK, and 10 random aptitude questions) - Optional
    const mcqsArray = Array.isArray(mcqs) ? mcqs : [];
    if (mcqsArray.length > 0) {
      mcqsArray.forEach((item: any) => {
        items.push({
          ...item,
          type: 'MCQ',
          section: 'MCQ Practice',
        });
      });
    }

    // Insert ads after every 5th post
    const itemsWithAds: any[] = [];
    const adsArray = Array.isArray(adCampaigns) ? adCampaigns : [];
    let adIndex = 0;
    
    items.forEach((item, index) => {
      itemsWithAds.push(item);
      // Insert ad after every 5th post (index 4, 9, 14, 19, etc.)
      if ((index + 1) % 5 === 0 && adsArray.length > 0) {
        // Rotate through available ad campaigns
        const selectedAd = adsArray[adIndex % adsArray.length];
        itemsWithAds.push({
          type: 'AD',
          id: selectedAd.id || `ad-${Math.floor((index + 1) / 5)}`,
          adCampaign: selectedAd,
          adCampaignId: selectedAd.id,
        });
        adIndex++;
      }
    });

    // Store current items and deps for next comparison
    previousItemsRef.current = itemsWithAds;
    previousDepsRef.current = depsString;

    return itemsWithAds;
  }, [
    digestContent, 
    currentAffairs, 
    personalityQuestions, 
    generalKnowledge, 
    skillTraining, 
    mcqs, 
    adCampaigns,
    userLanguage, // Include userLanguage to recalculate when language changes
  ]);

  // Filter items based on active tab
  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return digestItemsWithAds;
    
    return digestItemsWithAds.filter((item) => {
      if (item.type === 'AD') return true; // Keep ads in all tabs
      
      switch (activeTab) {
        case 'ca':
          return item.type === 'CURRENT_AFFAIRS';
        case 'gk':
          return item.type === 'GENERAL_KNOWLEDGE';
        case 'mcq':
          return item.type === 'MCQ';
        case 'knowyourself':
          return item.type === 'PERSONALITY';
        default:
          return true;
      }
    });
  }, [digestItemsWithAds, activeTab]);

  // Calculate counts for each tab (use filtered items from digestItemsWithAds)
  const tabCounts = useMemo(() => {
    const allItems = digestItemsWithAds.filter((item) => item.type !== 'AD');
    const counts = {
      all: allItems.length,
      ca: allItems.filter((item) => item.type === 'CURRENT_AFFAIRS').length,
      gk: allItems.filter((item) => item.type === 'GENERAL_KNOWLEDGE').length,
      mcq: allItems.filter((item) => item.type === 'MCQ').length,
      knowyourself: allItems.filter((item) => item.type === 'PERSONALITY').length,
    };
    return counts;
  }, [digestItemsWithAds]);

  // Calculate completion status from isRead fields in API responses + local tracking
  const completionStatus = useMemo(() => {
    const status: Record<string, { completed: number; total: number; isComplete: boolean }> = {};
    
    // CA completion - count items with isRead === true OR locally read
    const caArray = currentAffairs || [];
    // Combine API read and locally read (avoid double counting)
    const caUniqueRead = new Set([
      ...caArray.filter((item: any) => item.isRead === true).map((item: any) => item.id),
      ...Array.from(readArticleIds).filter(id => caArray.some((item: any) => item.id === id))
    ]).size;
    status.ca = {
      completed: caUniqueRead,
      total: caArray.length || 0,
      isComplete: caUniqueRead >= (caArray.length || 0) && (caArray.length || 0) > 0,
    };
    
    // GK completion - count items with isRead === true OR locally read
    const gkArray = generalKnowledge || [];
    // Combine API read and locally read (avoid double counting)
    const gkUniqueRead = new Set([
      ...gkArray.filter((item: any) => item.isRead === true).map((item: any) => item.id),
      ...Array.from(readArticleIds).filter(id => gkArray.some((item: any) => item.id === id))
    ]).size;
    status.gk = {
      completed: gkUniqueRead,
      total: gkArray.length || 0,
      isComplete: gkUniqueRead >= (gkArray.length || 0) && (gkArray.length || 0) > 0,
    };
    
    // MCQ completion - MCQs don't have isRead, use answered status OR locally answered
    const mcqsArray = Array.isArray(mcqs) ? mcqs : [];
    // Combine API answered and locally answered (avoid double counting)
    const mcqUniqueAnswered = new Set([
      ...mcqsArray.filter((item: any) => item.isAnswered !== false && item.answeredAt).map((item: any) => item.id),
      ...Array.from(answeredMcqIds).filter(id => mcqsArray.some((item: any) => item.id === id))
    ]).size;
    status.mcq = {
      completed: mcqUniqueAnswered,
      total: mcqsArray.length || 0,
      isComplete: mcqUniqueAnswered >= mcqsArray.length && mcqsArray.length > 0,
    };
    
    // Know Yourself completion - personality questions don't have isRead, use answered status OR locally answered
    const personalityArray = personalityQuestions || [];
    // Combine API answered and locally answered (avoid double counting)
    const personalityUniqueAnswered = new Set([
      ...personalityArray.filter((item: any) => item.isAnswered !== false && item.answeredAt).map((item: any) => item.id),
      ...Array.from(answeredPersonalityIds).filter(id => personalityArray.some((item: any) => item.id === id))
    ]).size;
    status.knowyourself = {
      completed: personalityUniqueAnswered,
      total: personalityArray.length || 0,
      isComplete: personalityUniqueAnswered >= (personalityArray.length || 0) && (personalityArray.length || 0) > 0,
    };
    
    return status;
  }, [currentAffairs, generalKnowledge, mcqs, personalityQuestions, readArticleIds, answeredMcqIds, answeredPersonalityIds]);

  // Check if we have any content at all (excluding ads)
  // Use stable references to prevent flickering
  const mcqsArray = Array.isArray(mcqs) ? mcqs : [];
  const caArray = Array.isArray(currentAffairs) ? currentAffairs : [];
  const gkArray = Array.isArray(generalKnowledge) ? generalKnowledge : [];
  const personalityArray = Array.isArray(personalityQuestions) ? personalityQuestions : [];
  const skillArray = Array.isArray(skillTraining) ? skillTraining : [];
  
  const hasAnyContent = useMemo(() => {
    return (
      caArray.length > 0 ||
      gkArray.length > 0 ||
      personalityArray.length > 0 ||
      skillArray.length > 0 ||
      mcqsArray.length > 0 ||
      !!digestContent
    );
  }, [caArray.length, gkArray.length, personalityArray.length, skillArray.length, mcqsArray.length, digestContent]);

  // Only show loading if critical queries are still loading AND we don't have any content yet
  // Once we have content, keep showing it even if queries are refetching
  const isLoading = useMemo(() => {
    const isInitialLoading = isLoadingCA || isLoadingGK;
    // If we already have content, don't show loading state (prevents flickering)
    return isInitialLoading && !hasAnyContent;
  }, [isLoadingCA, isLoadingGK, hasAnyContent]);

  const onRefresh = async () => {
    setRefreshing(true);
    // Refetch all queries
    await Promise.all([
      queryClient.refetchQueries({ queryKey: ['daily-digest-content', today, userLanguage] }),
      queryClient.refetchQueries({ queryKey: ['daily-digest-current-affairs', today, userLanguage] }),
      queryClient.refetchQueries({ queryKey: ['daily-digest-personality', user?.id, today] }),
      queryClient.refetchQueries({ queryKey: ['daily-digest-gk', today, userLanguage] }),
      queryClient.refetchQueries({ queryKey: ['daily-digest-skills', user?.id, today] }),
      queryClient.refetchQueries({ queryKey: ['daily-digest-mcqs', today] }),
      queryClient.refetchQueries({ queryKey: ['daily-digest-ads', today] }),
    ]);
    setRefreshing(false);
  };

  const getSectionColor = (section: string) => {
    switch (section) {
      case 'Current Affairs':
        return colors.primary;
      case 'Know Yourself':
        return colors.warning;
      case 'General Knowledge':
        return colors.info;
      case 'Skill Training':
        return colors.success;
      case 'MCQ Practice':
        return colors.error;
      default:
        return colors.primary;
    }
  };

  // Handle view start/end for tracking
  const handleViewStart = (articleId: string) => {
    if (!cardViewStartTimes.current[articleId]) {
      cardViewStartTimes.current[articleId] = Date.now();
    }
  };

  const handleViewEnd = async (articleId: string, duration: number) => {
    if (cardViewStartTimes.current[articleId]) {
      const viewDuration = duration || Math.floor((Date.now() - cardViewStartTimes.current[articleId]) / 1000);
      
      // Track engagement for performance
      if (viewDuration >= 20) {
        trackCardEngagement(articleId, viewDuration);
      }
      
      // Call view-duration API to mark article as read (for CA and GK)
      // Find the item to determine its type
      const item = digestItemsWithAds.find((i: any) => i.id === articleId);
      if (item) {
        try {
          if (item.type === 'CURRENT_AFFAIRS') {
            await globalApiClient.post(`/cms/current-affairs/${articleId}/view-duration`, { duration: viewDuration });
            // Update local read status instead of invalidating (prevents flickering)
            setReadArticleIds(prev => new Set([...prev, articleId]));
            // Only invalidate if we need to refetch (use setQueryData to update without refetch)
            queryClient.setQueryData(['daily-digest-current-affairs', today, userLanguage], (oldData: any) => {
              if (!oldData || !Array.isArray(oldData)) return oldData;
              return oldData.map((article: any) => 
                article.id === articleId ? { ...article, isRead: true } : article
              );
            });
          } else if (item.type === 'GENERAL_KNOWLEDGE') {
            await globalApiClient.post(`/cms/general-knowledge/${articleId}/view-duration`, { duration: viewDuration });
            // Update local read status instead of invalidating (prevents flickering)
            setReadArticleIds(prev => new Set([...prev, articleId]));
            // Only invalidate if we need to refetch (use setQueryData to update without refetch)
            queryClient.setQueryData(['daily-digest-gk', today, userLanguage], (oldData: any) => {
              if (!oldData || !Array.isArray(oldData)) return oldData;
              return oldData.map((article: any) => 
                article.id === articleId ? { ...article, isRead: true } : article
              );
            });
          }
          // Don't invalidate main content query to prevent flickering
        } catch (error: any) {
          // Suppress 404 errors for view-duration endpoint
          if (error?.response?.status !== 404 && __DEV__) {
            console.error('Error tracking view duration in daily digest:', error);
          }
        }
      }
      
      delete cardViewStartTimes.current[articleId];
    }
  };

  // Handle viewable items change for tracking
  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (!viewableItems || viewableItems.length === 0) return;
    
    const visibleItem = viewableItems[0];
    if (!visibleItem || !visibleItem.item) return;
    
    const currentItem = visibleItem.item;
    const currentIndex = visibleItem.index || 0;
    
    // End tracking for all other items
    filteredItems.forEach((item: any, index: number) => {
      if (index !== currentIndex && item?.id && cardViewStartTimes.current[item.id]) {
        handleViewEnd(item.id, 0);
      }
    });
    
    // Start tracking for current item
    if (currentItem?.id && currentItem.type !== 'AD') {
      handleViewStart(currentItem.id);
    }
    
    setIsMenuOpen(false); // Close menu when scrolling
  }, [filteredItems]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  // Render individual feed item using proper card components
  const renderFeedItem = (item: any, index: number) => {
    switch (item.type) {
      case 'DIGEST_CONTENT':
        return (
          <TouchableOpacity
            key={item.id || index}
            onPress={() => handleItemPress(item)}
            activeOpacity={0.7}
          >
            <Card style={styles.featuredCard} variant="default">
              <LinearGradient
                colors={[colors.primary + '15', colors.primary + '05']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.featuredGradient}
              >
                <View style={styles.digestHeader}>
                  <View style={[styles.categoryBadge, { backgroundColor: colors.primary }]}>
                    <Text style={styles.digestCategory}>
                      {item.title || 'FEATURED'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.featuredTitle} numberOfLines={2}>
                  {item.title || 'Daily Digest Content'}
                </Text>
                <Text style={styles.digestDescription} numberOfLines={3}>
                  {item.description || item.content || 'Check out today\'s special content!'}
                </Text>
              </LinearGradient>
            </Card>
          </TouchableOpacity>
        );

      case 'CURRENT_AFFAIRS':
        return (
          <CurrentAffairsCard
            key={item.id || `ca-${index}`}
            article={item}
            onPress={() => handleItemPress(item)}
            onViewStart={() => handleViewStart(item.id)}
            onViewEnd={(articleId, duration) => handleViewEnd(articleId, duration)}
            onReadMore={(articleId) => {
              // Track article as read when Read More is clicked (only if not already tracked)
              setReadArticleIds(prev => {
                if (prev.has(articleId)) return prev;
                return new Set([...prev, articleId]);
              });
            }}
          />
        );

      case 'GENERAL_KNOWLEDGE':
        return (
          <GeneralKnowledgeCard
            key={item.id || `gk-${index}`}
            article={item}
            onPress={() => handleItemPress(item)}
            onViewStart={() => handleViewStart(item.id)}
            onViewEnd={(articleId, duration) => handleViewEnd(articleId, duration)}
            onReadMore={(articleId) => {
              // Track article as read when Read More is clicked (only if not already tracked)
              setReadArticleIds(prev => {
                if (prev.has(articleId)) return prev;
                return new Set([...prev, articleId]);
              });
            }}
          />
        );

      case 'MCQ':
        return (
          <McqCard
            key={item.id || `mcq-${index}`}
            question={item}
            onViewSolution={(question) => {
              // Navigate to MCQ screen with solution view
              navigation.navigate('MCQ', { questionId: question.id, showSolution: true });
            }}
            onViewArticle={(articleId) => {
              // Navigate to article if linked
              if (articleId) {
                navigation.navigate('GeneralKnowledgeFullArticle', { feedId: articleId });
              }
            }}
            onViewStart={() => handleViewStart(item.id)}
            onViewEnd={(questionId, duration) => handleViewEnd(questionId, duration)}
            onAnswerSubmitted={(questionId) => {
              // Track MCQ as answered when answer is submitted (only if not already tracked)
              setAnsweredMcqIds(prev => {
                if (prev.has(questionId)) return prev;
                return new Set([...prev, questionId]);
              });
            }}
          />
        );

      case 'PERSONALITY':
        return (
          <KnowYourselfCard
            key={item.id || `personality-${index}`}
            question={item}
            onPress={() => handleItemPress(item)}
            onViewStart={() => handleViewStart(item.id)}
            onViewEnd={(questionId, duration) => handleViewEnd(questionId, duration)}
            onAnswerSubmitted={(questionId) => {
              // Track personality question as answered when answer is submitted (only if not already tracked)
              setAnsweredPersonalityIds(prev => {
                if (prev.has(questionId)) return prev;
                return new Set([...prev, questionId]);
              });
            }}
          />
        );

      case 'SKILL_TRAINING':
        const skillColor = getSectionColor(item.section || '');
        return (
          <TouchableOpacity
            key={item.id || `skill-${index}`}
            onPress={() => handleItemPress(item)}
            activeOpacity={0.7}
          >
            <Card style={styles.digestCard} variant="default">
              <View style={styles.digestHeader}>
                <View style={[styles.categoryBadge, { backgroundColor: skillColor }]}>
                  <Text style={styles.digestCategory}>SKILLS</Text>
                </View>
              </View>
              <Text style={styles.digestTitle} numberOfLines={2}>{item.title || item.name || 'Skill Course'}</Text>
              <Text style={styles.digestDescription} numberOfLines={2}>
                {item.description || 'Enhance your skills with this recommended course.'}
              </Text>
            </Card>
          </TouchableOpacity>
        );

      default:
        return null;
    }
  };

  const handleItemPress = (item: any) => {
    if (!item || !item.id) return;
    if (!navigation || !navigation.navigate) return;
    // Start tracking view time for this card
    if (item.id && !cardViewStartTimes.current[item.id]) {
      cardViewStartTimes.current[item.id] = Date.now();
      
      // Set timeout to track engagement after 20 seconds
      setTimeout(() => {
        const startTime = cardViewStartTimes.current[item.id];
        if (startTime) {
          const duration = Math.floor((Date.now() - startTime) / 1000);
          if (duration >= 20) {
            trackCardEngagement(item.id, duration);
          }
        }
      }, 20000); // 20 seconds
    }

    // Determine type from item properties if not explicitly set
    let itemType = item.type;
    if (!itemType) {
      if (item.question || item.options) {
        // Has question/options - likely personality or MCQ
        if (item.category?.name?.toLowerCase().includes('personality') || 
            item.category?.name?.toLowerCase().includes('know yourself')) {
          itemType = 'PERSONALITY';
        } else {
          itemType = 'MCQ';
        }
      } else if (item.feedType) {
        itemType = item.feedType;
      }
    }

    switch (itemType) {
      case 'CURRENT_AFFAIRS':
      case 'CA':
        navigation.navigate('CurrentAffairsFullArticle', { feedId: item.id });
        break;
      case 'GENERAL_KNOWLEDGE':
      case 'GK':
        navigation.navigate('GeneralKnowledgeFullArticle', { feedId: item.id });
        break;
      case 'PERSONALITY':
      case 'PERSONALITY_TYPE':
      case 'KNOW_YOURSELF':
        // Navigate to Know Yourself screen - it will load the quiz
        navigation.navigate('KnowYourself');
        break;
      case 'MCQ':
      case 'MCQ_QUESTION':
        navigation.navigate('MCQ', { 
          questionId: item.id,
          onAnswerSubmit: (isCorrect: boolean) => {
            // Track MCQ attempt with accuracy
            trackMCQEngagement.mutate({ questionId: item.id, isCorrect });
          },
        });
        break;
      case 'SKILL_TRAINING':
      case 'SKILL':
        navigation.navigate('SkillTrainingDetail', { courseId: item.id });
        break;
      default:
        // Only navigate to FeedDetail if we're sure it's a feed item
        // Don't navigate personality questions to FeedDetail
        if (item.id && !item.question && !item.options) {
          navigation.navigate('FeedDetail', { feedId: item.id });
        } else if (item.question || item.options) {
          // If it has question/options but no type, assume it's personality
          navigation.navigate('KnowYourself');
        }
    }
  };

  if (isLoading && !refreshing) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.container}>
          <View style={styles.topNavBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.topNavTitle}>Daily Digest</Text>
            <View style={styles.topNavRight}>
              <DemoVideoButton feature="daily-digest" featureName="Daily Digest" />
            </View>
          </View>
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading daily digest...</Text>
          </View>
      </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Top Navigation Bar */}
        <View style={styles.topNavBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topNavTitle}>Daily Digest</Text>
          <View style={styles.topNavRight}>
            <DemoVideoButton feature="daily-digest" featureName="Daily Digest" />
            <TouchableOpacity
              onPress={onRefresh} 
              style={styles.refreshButton}
              disabled={refreshing}
            >
              <Ionicons 
                name="refresh" 
                size={24} 
                color={refreshing ? colors.textTertiary : colors.textPrimary} 
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Header Section - Date, day, and filter button */}
        <View style={styles.header}>
          <Text style={styles.headerDate}>
            {selectedDate.toLocaleDateString('en-US', { 
              weekday: 'long', 
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            })}
          </Text>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={() => setIsMenuOpen(!isMenuOpen)}
            activeOpacity={0.7}
          >
            <Ionicons 
              name={isMenuOpen ? "chevron-up" : "chevron-down"} 
              size={20} 
              color={colors.textPrimary} 
            />
          </TouchableOpacity>
        </View>

        {/* Collapsible Filter Menu - Horizontal with counters */}
        {isMenuOpen && (
          <View style={styles.filterMenu}>
            <View style={styles.filterMenuRow}>
              <TouchableOpacity
                style={[styles.filterMenuItemHorizontal, activeTab === 'all' && styles.filterMenuItemActive]}
                onPress={() => {
                  handleTabChange('all');
                  setIsMenuOpen(false);
                }}
              >
                <Text style={[styles.filterMenuText, activeTab === 'all' && styles.filterMenuTextActive]}>
                  All ({tabCounts.all})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterMenuItemHorizontal, activeTab === 'ca' && styles.filterMenuItemActive]}
                onPress={() => {
                  handleTabChange('ca');
                  setIsMenuOpen(false);
                }}
              >
                <View style={styles.filterMenuItemContent}>
                  <Text style={[styles.filterMenuText, activeTab === 'ca' && styles.filterMenuTextActive]}>
                    CA ({completionStatus.ca.completed}/{completionStatus.ca.total})
                  </Text>
                  {completionStatus.ca.isComplete && completionStatus.ca.total > 0 && (
                    <Ionicons name="checkmark-circle" size={14} color={colors.success} style={styles.filterMenuCheckmark} />
                  )}
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterMenuItemHorizontal, activeTab === 'gk' && styles.filterMenuItemActive]}
                onPress={() => {
                  handleTabChange('gk');
                  setIsMenuOpen(false);
                }}
              >
                <View style={styles.filterMenuItemContent}>
                  <Text style={[styles.filterMenuText, activeTab === 'gk' && styles.filterMenuTextActive]}>
                    GK ({completionStatus.gk.completed}/{completionStatus.gk.total})
                  </Text>
                  {completionStatus.gk.isComplete && completionStatus.gk.total > 0 && (
                    <Ionicons name="checkmark-circle" size={14} color={colors.success} style={styles.filterMenuCheckmark} />
                  )}
                </View>
              </TouchableOpacity>
            </View>
            <View style={styles.filterMenuRow}>
              <TouchableOpacity
                style={[styles.filterMenuItemHorizontal, activeTab === 'mcq' && styles.filterMenuItemActive]}
                onPress={() => {
                  handleTabChange('mcq');
                  setIsMenuOpen(false);
                }}
              >
                <View style={styles.filterMenuItemContent}>
                  <Text style={[styles.filterMenuText, activeTab === 'mcq' && styles.filterMenuTextActive]}>
                    MCQ ({completionStatus.mcq.completed}/{completionStatus.mcq.total})
                  </Text>
                  {completionStatus.mcq.isComplete && completionStatus.mcq.total > 0 && (
                    <Ionicons name="checkmark-circle" size={14} color={colors.success} style={styles.filterMenuCheckmark} />
                  )}
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterMenuItemHorizontal, activeTab === 'knowyourself' && styles.filterMenuItemActive]}
                onPress={() => {
                  handleTabChange('knowyourself');
                  setIsMenuOpen(false);
                }}
              >
                <View style={styles.filterMenuItemContent}>
                  <Text style={[styles.filterMenuText, activeTab === 'knowyourself' && styles.filterMenuTextActive]}>
                    Know Yourself ({completionStatus.knowyourself.completed}/{completionStatus.knowyourself.total})
                  </Text>
                  {completionStatus.knowyourself.isComplete && completionStatus.knowyourself.total > 0 && (
                    <Ionicons name="checkmark-circle" size={14} color={colors.success} style={styles.filterMenuCheckmark} />
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}


        {!hasAnyContent || !filteredItems || filteredItems.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="book-outline" size={80} color={colors.textTertiary} />
            </View>
            <Text style={styles.emptyText}>
              {isLoading ? 'Loading daily digest...' : 'No digest available for today'}
            </Text>
            {!isLoading && (
              <Text style={styles.emptySubtext}>
                Content will appear here once it's available.{'\n'}Check back later!
              </Text>
            )}
          </View>
        ) : (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
              />
            }
            showsVerticalScrollIndicator={true}
          >
            {filteredItems.map((item: any, index: number) => {
              // Render ad
              if (item.type === 'AD') {
                return (
                  <View key={`digest-ad-${index}`} style={styles.listItemContainer}>
                    <AdBanner 
                      adCampaignId={item.adCampaignId} 
                      adCampaign={item.adCampaign}
                    />
                  </View>
                );
              }

              // Render content items
              return (
                <View key={`digest-${item.id || index}`} style={styles.listItemContainer}>
                  {renderFeedItem(item, index)}
                </View>
              );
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
  },
  topNavTitle: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    flex: 1,
  },
  placeholder: {
    width: 40,
  },
  topNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  refreshButton: {
    padding: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  headerDate: {
    ...typography.body,
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
    flex: 1,
  },
  filterButton: {
    padding: spacing.xs,
    marginLeft: spacing.sm,
  },
  filterMenu: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.sm,
  },
  filterMenuRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.xs,
  },
  filterMenuItemHorizontal: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: BUTTON_BORDER_RADIUS,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
    minWidth: 80,
  },
  filterMenuItemActive: {
    backgroundColor: colors.primary + '20',
  },
  filterMenuItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterMenuText: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  filterMenuTextActive: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
  filterMenuCheckmark: {
    marginLeft: spacing.xs,
  },
  content: {
    flex: 1,
  },
  feedContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  feedItemContainer: {
    marginBottom: spacing.md,
  },
  listItemContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.md,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  adContainer: {
    marginVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  sectionContainer: {
    marginTop: spacing.xl,
    paddingHorizontal: SCREEN_PADDING,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  sectionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionTitle: {
    ...typography.h3,
    fontSize: 20,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs / 2,
  },
  sectionSubtitle: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },
  sectionCountBadge: {
    backgroundColor: colors.gray100,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 16,
    minWidth: 40,
    alignItems: 'center',
  },
  sectionCount: {
    ...typography.small,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    fontSize: 12,
  },
  digestCard: {
    marginBottom: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    padding: spacing.lg,
  },
  digestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  categoryBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
  },
  digestCategory: {
    ...typography.small,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  digestTime: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  digestTitle: {
    ...typography.h4,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.semiBold,
    lineHeight: 22,
  },
  digestDescription: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  difficultyBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  difficultyBadgeText: {
    ...typography.small,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    fontSize: 10,
  },
  viewMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  viewMoreText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
    marginRight: spacing.xs,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing['5xl'],
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  emptyText: {
    ...typography.h3,
    fontSize: 20,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    textAlign: 'center',
    fontWeight: typography.fontWeight.semiBold,
  },
  emptySubtext: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  featuredCard: {
    marginBottom: spacing.md,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  featuredGradient: {
    padding: spacing.xl,
  },
  featuredTitle: {
    ...typography.h3,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 26,
  },
  scrollView: {
    flex: 1,
  },
});

