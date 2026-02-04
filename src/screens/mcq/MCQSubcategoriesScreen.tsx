import React from 'react';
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
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function MCQSubcategoriesScreen({ navigation, route }: any) {
  const { categoryId, categoryName } = route.params || {};

  // Fetch subcategories for the category
  const { data: subcategoriesData, isLoading } = useQuery({
    queryKey: ['mcq-subcategories', categoryId],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get(
          `/cms/general-knowledge/categories/${categoryId}/subcategories`
        );
        const subcategories = response.data.data?.data || response.data.data || [];
        return Array.isArray(subcategories) ? subcategories : [];
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching MCQ subcategories:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: !!categoryId,
    staleTime: 10 * 60 * 1000,
  });

  const subcategories = subcategoriesData || [];

  const handleSubcategoryPress = (subcategory: any) => {
    navigation.navigate('MCQChapters', {
      subCategoryId: subcategory.id,
      subCategoryName: subcategory.name,
      categoryName: categoryName,
      categoryId: categoryId, // Pass categoryId for filtering questions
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
});
