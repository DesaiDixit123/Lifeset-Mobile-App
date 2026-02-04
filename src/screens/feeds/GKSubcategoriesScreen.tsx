import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueries } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function GKSubcategoriesScreen({ navigation, route }: any) {
  const { categoryId, categoryName } = route.params || {};

  // Fetch subcategories for the category
  const { data: subcategoriesData, isLoading, error: subcategoriesError } = useQuery({
    queryKey: ['gk-subcategories', categoryId],
    queryFn: async () => {
      if (__DEV__) {
        console.log('🔍 [GKSubcategories] Fetching subcategories for categoryId:', categoryId);
      }
      
      try {
        const response = await globalApiClient.get(
          `/cms/general-knowledge/categories/${categoryId}/subcategories`
        );
        
        if (__DEV__) {
          console.log('🔍 [GKSubcategories] Raw response.data:', JSON.stringify(response.data, null, 2));
        }
        
        // API response structure: response.data.data.data (based on API logs)
        let subcategories = [];
        
        // Primary structure: response.data.data.data
        if (response.data?.data?.data && Array.isArray(response.data.data.data)) {
          subcategories = response.data.data.data;
          if (__DEV__) {
            console.log('✅ [GKSubcategories] Found in response.data.data.data:', subcategories.length);
          }
        } 
        // Alternative: response.data.data is array
        else if (response.data?.data && Array.isArray(response.data.data)) {
          subcategories = response.data.data;
          if (__DEV__) {
            console.log('✅ [GKSubcategories] Found in response.data.data:', subcategories.length);
          }
        } 
        // Alternative: response.data is array
        else if (Array.isArray(response.data)) {
          subcategories = response.data;
          if (__DEV__) {
            console.log('✅ [GKSubcategories] Found in response.data:', subcategories.length);
          }
        } 
        // Alternative: response.data.subcategories
        else if (response.data?.subcategories && Array.isArray(response.data.subcategories)) {
          subcategories = response.data.subcategories;
          if (__DEV__) {
            console.log('✅ [GKSubcategories] Found in response.data.subcategories:', subcategories.length);
          }
        }
        
        if (__DEV__) {
          console.log('📊 [GKSubcategories] Returning subcategories:', subcategories.length);
          if (subcategories.length > 0) {
            console.log('📊 [GKSubcategories] First subcategory:', JSON.stringify(subcategories[0], null, 2));
          }
        }
        
        return subcategories;
      } catch (error: any) {
        if (__DEV__) {
          console.error('❌ [GKSubcategories] Error fetching subcategories:', error);
          console.error('❌ [GKSubcategories] Error response:', error.response?.data);
          console.error('❌ [GKSubcategories] Error status:', error.response?.status);
        }
        throw error;
      }
    },
    retry: 1,
    enabled: !!categoryId,
    staleTime: 10 * 60 * 1000,
  });

  // Handle case where subcategoriesData might be an object with {count, data: [...]}
  let subcategories = [];
  if (Array.isArray(subcategoriesData)) {
    subcategories = subcategoriesData;
  } else if (subcategoriesData?.data && Array.isArray(subcategoriesData.data)) {
    // Handle case where cached data is {count: 3, data: [...]}
    subcategories = subcategoriesData.data;
    if (__DEV__) {
      console.log('⚠️ [GKSubcategories] Fixed cached data structure - extracted array from object');
    }
  }
  
  // Fetch chapters count for each subcategory in parallel
  const chaptersQueries = useQueries({
    queries: subcategories.map((subcategory: any) => ({
      queryKey: ['gk-chapters-count', subcategory.id],
      queryFn: async () => {
        try {
          const response = await globalApiClient.get(
            `/cms/general-knowledge/subcategories/${subcategory.id}/sections`
          );
          const chapters = response.data.data?.data || response.data.data || [];
          return Array.isArray(chapters) ? chapters.length : 0;
        } catch (error) {
          if (__DEV__) {
            console.error(`Error fetching chapters count for subcategory ${subcategory.id}:`, error);
          }
          return 0;
        }
      },
      enabled: !!subcategory.id && subcategories.length > 0,
      staleTime: 10 * 60 * 1000,
    })),
  });

  // Create a map of subcategoryId -> chapters count
  const chaptersCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    subcategories.forEach((subcategory: any, index: number) => {
      const query = chaptersQueries[index];
      if (query?.data !== undefined) {
        map[subcategory.id] = query.data;
      }
    });
    return map;
  }, [subcategories, chaptersQueries]);
  
  if (__DEV__) {
    console.log('🎨 [GKSubcategories] Render - subcategoriesData:', subcategoriesData);
    console.log('🎨 [GKSubcategories] Render - subcategories:', subcategories);
    console.log('🎨 [GKSubcategories] Render - isLoading:', isLoading);
    console.log('🎨 [GKSubcategories] Render - error:', subcategoriesError);
    console.log('🎨 [GKSubcategories] Render - subcategories.length:', subcategories.length);
    console.log('🎨 [GKSubcategories] Render - chaptersCountMap:', chaptersCountMap);
  }

  const handleSubcategoryPress = (subcategory: any) => {
    navigation.navigate('GKChapters', {
      subCategoryId: subcategory.id,
      subCategoryName: subcategory.name,
      categoryName: categoryName,
    });
  };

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
            <Text style={styles.headerTitle}>{categoryName || 'Subcategories'}</Text>
            <Text style={styles.headerSubtitle}>Select a subcategory to explore</Text>
          </View>
          <View style={styles.headerRight} />
        </View>

        {/* Subcategories List */}
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : subcategoriesError ? (
          <View style={styles.centerContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>
              {subcategoriesError?.response?.status === 404 
                ? 'Subcategories endpoint not found' 
                : 'Error loading subcategories'}
            </Text>
            {__DEV__ && (
              <Text style={styles.errorText}>
                {JSON.stringify(subcategoriesError?.response?.data || subcategoriesError?.message)}
              </Text>
            )}
          </View>
        ) : subcategories.length > 0 ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {subcategories.map((subcategory: any) => (
              <TouchableOpacity
                key={subcategory.id}
                style={styles.subcategoryCard}
                onPress={() => handleSubcategoryPress(subcategory)}
                activeOpacity={0.7}
              >
                <View style={styles.subcategoryContent}>
                  <View style={styles.subcategoryIconContainer}>
                    <Ionicons name="book-outline" size={28} color={colors.primary} />
                  </View>
                  <View style={styles.subcategoryTextContainer}>
                    <Text style={styles.subcategoryName}>{subcategory.name}</Text>
                    {subcategory.description && (
                      <Text style={styles.subcategoryDescription} numberOfLines={2}>
                        {subcategory.description}
                      </Text>
                    )}
                    {(() => {
                      const chaptersCount = chaptersCountMap[subcategory.id];
                      if (chaptersCount !== undefined) {
                        return (
                          <Text style={styles.subcategoryCount}>
                            {chaptersCount} {chaptersCount === 1 ? 'chapter' : 'chapters'}
                          </Text>
                        );
                      }
                      return null;
                    })()}
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.centerContainer}>
            <Ionicons name="folder-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No subcategories available</Text>
            {__DEV__ && categoryId && (
              <Text style={styles.errorText}>
                Category ID: {categoryId}
              </Text>
            )}
          </View>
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
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  subcategoryCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  subcategoryContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  subcategoryIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  subcategoryTextContainer: {
    flex: 1,
  },
  subcategoryName: {
    ...typography.body,
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    marginBottom: spacing.xs / 2,
  },
  subcategoryDescription: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  subcategoryCount: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },
  centerContainer: {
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
  errorText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
});
