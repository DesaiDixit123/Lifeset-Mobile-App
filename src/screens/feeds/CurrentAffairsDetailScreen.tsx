import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import RenderHTML from 'react-native-render-html';
import { useWindowDimensions } from 'react-native';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { getArticleHTMLConfig, prepareHTMLContent } from '../../utils/htmlUtils';

export default function CurrentAffairsDetailScreen({ navigation, route }: any) {
  const { width } = useWindowDimensions();
  
  // Safety checks
  if (!route || !route.params || !route.params.feedId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation?.goBack?.()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Article</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.textTertiary} />
          <Text style={styles.emptyText}>Article ID not provided</Text>
        </View>
      </SafeAreaView>
    );
  }

  const { feedId } = route.params;

  const { data: feed, isLoading, error } = useQuery({
    queryKey: ['current-affairs-detail', feedId],
    queryFn: async () => {
      try {
        // Backend now returns full content in 'content' field by default
        const response = await globalApiClient.get(`/cms/current-affairs/${feedId}`);
        const feedData = response.data.data || response.data;
        
        // Debug: Log ALL fields in the response
        if (__DEV__) {
          console.log('=== Current Affairs Detail API Response ===');
          console.log('Full response data:', JSON.stringify(feedData, null, 2));
          console.log('All keys:', Object.keys(feedData || {}));
        }
        
        return feedData;
      } catch (error: any) {
        if (__DEV__) {
          console.error('Current Affairs Detail fetch error:', error);
        }
        throw error;
      }
    },
    retry: 1,
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation?.goBack?.()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Article</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !feed) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation?.goBack?.()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Article</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.centerContainer}>
          <Ionicons name="document-text-outline" size={64} color={colors.textTertiary} />
          <Text style={styles.emptyText}>Article not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Prioritize content field (from metadata.content) for full article display
  const getFullArticleContent = () => {
    if (!feed) return '';
    
    // Backend now returns full article content in the 'content' field (from metadata.content)
    // Priority order:
    // 1. content - Full article content (from metadata.content) - PRIMARY
    // 2. fullArticle - Legacy field name
    // 3. Other content fields
    // 4. description - Only as last resort (short summary)
    
    if (__DEV__) {
      console.log('=== Article Content Field Analysis ===');
      console.log('content:', feed.content ? `${feed.content.length} chars` : 'null');
      console.log('fullArticle:', feed.fullArticle ? `${feed.fullArticle.length} chars` : 'null');
      console.log('description:', feed.description ? `${feed.description.length} chars` : 'null');
    }
    
    // FIRST PRIORITY: content field (backend now returns full article here from metadata.content)
    if (feed.content && typeof feed.content === 'string' && feed.content.trim().length > 0) {
      if (__DEV__) {
        console.log('✅ Using content field (full article from metadata.content)');
      }
      return feed.content;
    }
    
    // SECOND PRIORITY: fullArticle (legacy field name)
    if (feed.fullArticle && typeof feed.fullArticle === 'string' && feed.fullArticle.trim().length > 0) {
      if (__DEV__) {
        console.log('✅ Using fullArticle field (legacy)');
      }
      return feed.fullArticle;
    }
    
    // THIRD PRIORITY: Check other content fields (excluding description)
    const contentFields = {
      body: feed.body,
      fullContent: feed.fullContent,
      articleContent: feed.articleContent,
      articleBody: feed.articleBody,
      text: feed.text,
      details: feed.details,
      article: feed.article,
      articleText: feed.articleText,
      fullText: feed.fullText,
    };
    
    const candidates = Object.entries(contentFields)
      .filter(([key, value]) => {
        return value && typeof value === 'string' && value.trim().length > 0;
      })
      .map(([key, value]) => ({ 
        key, 
        value: value as string, 
        length: (value as string).length 
      }))
      .sort((a, b) => b.length - a.length);
    
    // If we have other content fields, use the longest one (don't use description)
    if (candidates.length > 0) {
      if (__DEV__) {
        console.log(`✅ Using ${candidates[0].key} field (${candidates[0].length} chars)`);
      }
      return candidates[0].value;
    }
    
    // LAST RESORT: description (short summary - not ideal for full article view)
    if (feed.description && typeof feed.description === 'string' && feed.description.trim().length > 0) {
      if (__DEV__) {
        console.warn('⚠️ Falling back to description field (short summary - full content may not be available)');
      }
      return feed.description;
    }
    
    if (__DEV__) {
      console.error('❌ No content found in any field!');
    }
    return '';
  };

  const content = getFullArticleContent();
  
  // Get image URLs - prioritize fullArticleImage, then image, then images array
  const headerImageUrl = feed.fullArticleImage || feed.image || feed.images?.[0] || feed.thumbnail;
  
  // Check if image URL appears in the content text (to avoid duplicates)
  // Also check if content contains <img> tags
  const hasImageInContent = content && (
    (headerImageUrl && content.includes(headerImageUrl)) ||
    content.includes('<img') ||
    content.includes('<image')
  );
  
  // Only show header image if it's not already in the content
  const shouldShowHeaderImage = headerImageUrl && !hasImageInContent;

  // HTML rendering configuration - Use shared config for consistent styling
  const htmlConfig = getArticleHTMLConfig(width, 'detail');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation?.goBack?.()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Article</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView 
        style={styles.container} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header Image - only show if not in content */}
        {shouldShowHeaderImage && (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: headerImageUrl }}
              style={styles.articleImage}
              resizeMode="cover"
            />
          </View>
        )}

        <Card style={styles.contentCard} variant="default">
          {/* Article Title - Bold */}
          <Text style={styles.articleTitle} allowFontScaling={true}>
            {feed.title || 'Untitled'}
          </Text>

          {/* Meta Information */}
          <View style={styles.metaContainer}>
            <View style={styles.metaLeft}>
              {feed.createdAt && (
                <Text style={styles.articleDate}>
                  {new Date(feed.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </Text>
              )}
              {feed.eventDate && (
                <Text style={styles.eventDate}>
                  Event: {new Date(feed.eventDate).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </Text>
              )}
            </View>
            {feed.category && (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryText}>{feed.category.name}</Text>
              </View>
            )}
          </View>

          {/* Article Content - Render HTML properly */}
          {content && (
            <View style={styles.contentWrapper}>
              <RenderHTML
                contentWidth={htmlConfig.contentWidth}
                source={{ html: prepareHTMLContent(content) }}
                baseStyle={htmlConfig.baseStyle}
                tagsStyles={htmlConfig.tagsStyles}
                defaultTextProps={htmlConfig.defaultTextProps}
                systemFonts={htmlConfig.systemFonts}
                enableExperimentalMarginCollapsing={htmlConfig.enableExperimentalMarginCollapsing}
                ignoredStyles={htmlConfig.ignoredStyles}
                renderersProps={htmlConfig.renderersProps}
              />
            </View>
          )}
        </Card>
      </ScrollView>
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
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.base,
    paddingTop: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  placeholder: {
    width: 40,
  },
  imageContainer: {
    width: '100%',
    marginBottom: spacing.lg,
    paddingHorizontal: layout.screenPadding,
  },
  articleImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    backgroundColor: colors.gray100,
  },
  contentCard: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.base,
    padding: spacing.lg,
    borderRadius: 16,
  },
  articleTitle: {
    ...typography.h2,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 28,
  },
  metaContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  metaLeft: {
    flex: 1,
  },
  articleDate: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  eventDate: {
    ...typography.caption,
    fontSize: 12,
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
  categoryBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  categoryText: {
    ...typography.small,
    fontSize: 11,
    color: colors.textInverse,
    fontWeight: typography.fontWeight.semiBold,
  },
  contentWrapper: {
    marginTop: spacing.md,
  },
  articleContent: {
    ...typography.body,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 22,
    fontWeight: typography.fontWeight.normal,
    textAlign: 'justify', // Justify alignment
  },
  emptyText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});