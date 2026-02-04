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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import RenderHTML from 'react-native-render-html';
import { useWindowDimensions } from 'react-native';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { getArticleHTMLConfig, prepareHTMLContent } from '../../utils/htmlUtils';

export default function CurrentAffairsFullArticleScreen({ navigation, route }: any) {
  const { width } = useWindowDimensions();
  const queryClient = useQueryClient();
  
  // Safety check for route and params
  if (!route || !route.params) {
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
          <Text style={styles.emptyText}>Invalid route parameters</Text>
        </View>
      </SafeAreaView>
    );
  }

  const feedId = route.params.feedId;

  if (!feedId) {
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

  const { data: feed, isLoading, error } = useQuery({
    queryKey: ['current-affairs-full-article', feedId],
    queryFn: async () => {
      try {
        // Backend now returns full content in 'content' field by default
        const response = await Promise.race([
          globalApiClient.get(`/cms/current-affairs/${feedId}`, {
            timeout: 5000, // 5 seconds timeout for faster loading
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000)),
        ]) as any;
        const feedData = response.data.data || response.data;
        
        // Debug: Log ALL fields in the response
        if (__DEV__) {
          console.log('=== Current Affairs Full Article API Response ===');
          console.log('Full response data:', JSON.stringify(feedData, null, 2));
          console.log('All keys:', Object.keys(feedData || {}));
          
          // Log each field that might contain content
          const contentFields = [
            'fullArticle', 'content', 'body', 'fullContent', 
            'articleContent', 'articleBody', 'text', 'details', 
            'description', 'article', 'articleText', 'fullText'
          ];
          contentFields.forEach(field => {
            const value = feedData?.[field];
            if (value) {
              console.log(`${field}:`, {
                type: typeof value,
                length: typeof value === 'string' ? value.length : 'N/A',
                preview: typeof value === 'string' ? value.substring(0, 200) : value,
              });
            }
          });
        }
        
        return feedData;
      } catch (error: any) {
        if (__DEV__) {
          console.error('Current Affairs Full Article fetch error:', error);
        }
        throw error;
      }
    },
    retry: 1,
    retryDelay: 1000,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Add timeout state to prevent infinite loading
  const [loadingTimeout, setLoadingTimeout] = React.useState(false);
  
  React.useEffect(() => {
    if (isLoading) {
      const timeout = setTimeout(() => {
        setLoadingTimeout(true);
      }, 25000); // 25 seconds timeout
      return () => clearTimeout(timeout);
    } else {
      setLoadingTimeout(false);
    }
  }, [isLoading]);
  
  if (isLoading && !loadingTimeout) {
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
          <Text style={styles.loadingText}>Loading article...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if ((error || loadingTimeout) && !feed) {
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
          <Text style={styles.emptyText}>
            {loadingTimeout ? 'Loading took too long. Please try again.' : 'Article not found'}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setLoadingTimeout(false);
              // Refetch the query
              queryClient.invalidateQueries({ queryKey: ['current-affairs-full-article', feedId] });
            }}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const getFullArticleContent = () => {
    if (!feed) return '';
    
    // Backend now returns full article content in the 'content' field (from metadata.content)
    // Priority order:
    // 1. metadata.content - Full article content from metadata - PRIMARY
    // 2. content - Direct content field
    // 3. fullArticle - Legacy field name
    // 4. Other content fields
    // 5. description - Only as last resort (short summary)
    
    if (__DEV__) {
      console.log('=== Article Content Field Analysis ===');
      console.log('metadata.content:', feed.metadata?.content ? `${feed.metadata.content.length} chars` : 'null');
      console.log('content:', feed.content ? `${feed.content.length} chars` : 'null');
      console.log('fullArticle:', feed.fullArticle ? `${feed.fullArticle.length} chars` : 'null');
      console.log('description:', feed.description ? `${feed.description.length} chars` : 'null');
    }
    
    // FIRST PRIORITY: metadata.content (backend stores full article here)
    if (feed.metadata?.content && typeof feed.metadata.content === 'string' && feed.metadata.content.trim().length > 0) {
      if (__DEV__) {
        console.log('✅ Using metadata.content field (full article)');
        console.log('Preview:', feed.metadata.content.substring(0, 300));
      }
      return feed.metadata.content;
    }
    
    // SECOND PRIORITY: content field (backend now returns full article here from metadata.content)
    if (feed.content && typeof feed.content === 'string' && feed.content.trim().length > 0) {
      if (__DEV__) {
        console.log('✅ Using content field (full article from metadata.content)');
        console.log('Preview:', feed.content.substring(0, 300));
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

  const fullContentText = getFullArticleContent();
  
  // Extract first image from article content HTML to use as header image
  const extractFirstImageFromContent = (html: string): string | null => {
    if (!html) return null;
    
    // Match the first <img> tag in the HTML
    const imgMatch = html.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/i);
    if (imgMatch && imgMatch[1]) {
      return imgMatch[1];
    }
    
    // Also try to match src without quotes
    const imgMatch2 = html.match(/<img[^>]*src=([^\s>]+)[^>]*>/i);
    if (imgMatch2 && imgMatch2[1]) {
      return imgMatch2[1].replace(/["']/g, '');
    }
    
    return null;
  };

  // Get header image from article content (first image in HTML)
  // Fallback to feed image fields if no image in content
  const imageFromContent = extractFirstImageFromContent(fullContentText);
  const headerImageUrl = imageFromContent || feed.fullArticleImage || feed.image || feed.images?.[0] || feed.thumbnail;
  
  // Always show header image if it exists (matches GK behavior)
  // Image on top, then card below
  const shouldShowHeaderImage = !!headerImageUrl;

  // Remove header image from article content HTML to avoid duplication
  const removeHeaderImageFromContent = (html: string, imageUrl: string | null | undefined): string => {
    if (!html || !imageUrl) return html;
    
    // Create a regex to match img tags containing the header image URL
    // This handles various formats: <img src="url">, <img src='url'>, <img src=url>, etc.
    const escapedUrl = imageUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const imgRegex = new RegExp(
      `<img[^>]*src=["']?${escapedUrl}["']?[^>]*>`,
      'gi'
    );
    
    // Also remove any img tags at the start of content that might be the header image
    // This helps if the URL format differs slightly
    let cleanedHtml = html.replace(imgRegex, '');
    
    // Clean up any empty paragraphs or divs left behind
    cleanedHtml = cleanedHtml.replace(/<p>\s*<\/p>/gi, '');
    cleanedHtml = cleanedHtml.replace(/<div>\s*<\/div>/gi, '');
    cleanedHtml = cleanedHtml.replace(/\n\s*\n/g, '\n');
    
    return cleanedHtml;
  };

  // Get content without header image (if it exists in content)
  // Only remove if the header image came from the content itself
  const contentWithoutHeaderImage = shouldShowHeaderImage && headerImageUrl && imageFromContent
    ? removeHeaderImageFromContent(fullContentText, headerImageUrl)
    : fullContentText;

  // HTML rendering configuration - Use shared config for consistent styling
  const htmlConfig = getArticleHTMLConfig(width, 'full');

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
            <Text style={styles.articleSource}>LifeSet News</Text>
          </View>

          {/* Article Content - Always render as HTML to preserve formatting (without header image) */}
          {contentWithoutHeaderImage && (
            <View style={styles.contentWrapper}>
              {(() => {
                const processedHTML = prepareHTMLContent(contentWithoutHeaderImage);
                if (__DEV__) {
                  console.log('[RenderHTML] Final HTML to render:', {
                    originalLength: fullContentText.length,
                    processedLength: processedHTML.length,
                    hasHTML: /<\/?[a-z][a-z0-9]*\b[^>]*>/i.test(processedHTML),
                    preview: processedHTML.substring(0, 500),
                  });
                }
                return (
                  <RenderHTML
                    contentWidth={htmlConfig.contentWidth}
                    source={{ html: processedHTML }}
                    baseStyle={htmlConfig.baseStyle}
                    tagsStyles={htmlConfig.tagsStyles}
                    defaultTextProps={htmlConfig.defaultTextProps}
                    systemFonts={htmlConfig.systemFonts}
                    enableExperimentalMarginCollapsing={htmlConfig.enableExperimentalMarginCollapsing}
                    ignoredStyles={htmlConfig.ignoredStyles}
                    renderersProps={htmlConfig.renderersProps}
                  />
                );
              })()}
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
  articleSource: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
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
  },
  emptyText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  loadingText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 8,
    alignItems: 'center',
  },
  retryButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
});