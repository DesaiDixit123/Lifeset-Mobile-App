import React from 'react';
import { Image, View, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, layout } from '../theme/spacing';

/**
 * Strips HTML tags from a string and returns plain text
 */
export const stripHtml = (html: string | null | undefined): string => {
  if (!html || typeof html !== 'string') {
    return '';
  }
  
  // Remove HTML tags
  let text = html.replace(/<[^>]*>/g, '');
  
  // Decode HTML entities
  text = text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
  
  // Remove extra whitespace
  text = text.replace(/\s+/g, ' ').trim();
  
  return text;
};

/**
 * Truncates text to a specified length
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (!text || text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength).trim() + '...';
};

/**
 * HTML Renderer Configuration Types
 */
export type ArticleViewType = 'full' | 'detail' | 'card';

/**
 * Shared HTML renderer configuration for consistent article formatting
 * 
 * @param screenWidth - Width of the screen (from useWindowDimensions)
 * @param viewType - Type of view: 'full' (full article), 'detail' (detail screen), 'card' (card preview)
 * @returns HTML renderer configuration object
 */
export const getArticleHTMLConfig = (
  screenWidth: number,
  viewType: ArticleViewType = 'full'
) => {
  // Calculate content width (accounting for screen padding and card padding)
  const contentWidth = screenWidth - (layout.screenPadding * 2) - (spacing.lg * 2);

  // Base styles based on view type
  const baseStyles = {
    full: {
      fontSize: 16,
      fontFamily: typography.fontFamily.regular,
      color: colors.textPrimary,
      lineHeight: 24,
      fontWeight: '400' as const,
      textAlign: 'justify' as const, // Justify text by default
    },
    detail: {
      fontSize: 14,
      fontFamily: typography.fontFamily.regular,
      color: colors.textPrimary,
      lineHeight: 22,
      fontWeight: '400' as const,
      textAlign: 'justify' as const, // Justify text by default
    },
    card: {
      fontSize: 14,
      fontFamily: typography.fontFamily.regular,
      color: colors.textSecondary,
      lineHeight: 20,
      fontWeight: '400' as const,
      textAlign: 'justify' as const, // Justify text by default
    },
  };

  const baseStyle = baseStyles[viewType];

  // Paragraph spacing based on view type
  const paragraphSpacing = viewType === 'full' ? spacing.md : spacing.xs;
  const headingTopMargin = viewType === 'full' ? spacing.lg : spacing.md;
  const headingBottomMargin = viewType === 'full' ? spacing.md : spacing.sm;

  // Shared tag styles with consistent CSS styling
  const tagsStyles = {
    // Paragraphs - Support inline styles for alignment, colors, etc.
    // Default to justify alignment for better readability
    p: {
      margin: 0,
      padding: 0,
      marginBottom: paragraphSpacing,
      fontSize: baseStyle.fontSize,
      color: viewType === 'card' ? colors.textSecondary : colors.textPrimary,
      lineHeight: baseStyle.lineHeight,
      textAlign: 'justify' as const, // Justify text by default
      // Allow inline styles to override (text-align, color, background-color, etc.)
    },
    // Headings - Hierarchical sizing
    h1: {
      fontSize: viewType === 'full' ? 24 : 20,
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
      marginTop: headingTopMargin,
      marginBottom: headingBottomMargin,
      lineHeight: viewType === 'full' ? 32 : 26,
    },
    h2: {
      fontSize: viewType === 'full' ? 22 : 18,
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
      marginTop: headingTopMargin,
      marginBottom: headingBottomMargin,
      lineHeight: viewType === 'full' ? 30 : 24,
    },
    h3: {
      fontSize: viewType === 'full' ? 20 : 16,
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
      marginTop: viewType === 'full' ? spacing.md : spacing.sm,
      marginBottom: viewType === 'full' ? spacing.sm : spacing.xs,
      lineHeight: viewType === 'full' ? 28 : 22,
    },
    h4: {
      fontSize: viewType === 'full' ? 18 : 16,
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
      marginTop: viewType === 'full' ? spacing.md : spacing.sm,
      marginBottom: viewType === 'full' ? spacing.sm : spacing.xs,
      lineHeight: viewType === 'full' ? 26 : 22,
    },
    h5: {
      fontSize: viewType === 'full' ? 16 : 14,
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
      marginTop: viewType === 'full' ? spacing.sm : spacing.xs,
      marginBottom: spacing.xs,
      lineHeight: viewType === 'full' ? 24 : 20,
    },
    h6: {
      fontSize: viewType === 'full' ? 14 : 14,
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
      marginTop: viewType === 'full' ? spacing.sm : spacing.xs,
      marginBottom: spacing.xs,
      lineHeight: viewType === 'full' ? 22 : 20,
    },
    // Text formatting
    strong: {
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
    },
    b: {
      fontWeight: 'bold' as const,
      color: colors.textPrimary,
    },
    em: {
      fontStyle: 'italic' as const,
    },
    i: {
      fontStyle: 'italic' as const,
    },
    u: {
      textDecorationLine: 'underline' as const,
    },
    // Strikethrough
    s: {
      textDecorationLine: 'line-through' as const,
    },
    strike: {
      textDecorationLine: 'line-through' as const,
    },
    del: {
      textDecorationLine: 'line-through' as const,
    },
    // Subscript and Superscript
    sub: {
      fontSize: baseStyle.fontSize * 0.75,
      lineHeight: baseStyle.lineHeight * 0.75,
    },
    sup: {
      fontSize: baseStyle.fontSize * 0.75,
      lineHeight: baseStyle.lineHeight * 0.75,
    },
    // Span - Allow inline styles from CMS to override
    span: {
      // Don't set fixed styles - allow CMS inline styles to work
    },
    // Lists
    ul: {
      margin: 0,
      paddingLeft: viewType === 'full' ? spacing.lg : spacing.md,
      marginBottom: viewType === 'full' ? spacing.md : spacing.xs,
      marginTop: viewType === 'full' ? spacing.sm : 0,
    },
    ol: {
      margin: 0,
      paddingLeft: viewType === 'full' ? spacing.lg : spacing.md,
      marginBottom: viewType === 'full' ? spacing.md : spacing.xs,
      marginTop: viewType === 'full' ? spacing.sm : 0,
    },
    li: {
      marginBottom: viewType === 'full' ? spacing.sm : spacing.xs,
      fontSize: baseStyle.fontSize,
      color: viewType === 'card' ? colors.textSecondary : colors.textPrimary,
      lineHeight: baseStyle.lineHeight,
    },
    // Blockquote
    blockquote: {
      margin: spacing.md,
      paddingLeft: spacing.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
      fontStyle: 'italic' as const,
      color: colors.textSecondary,
    },
    // Code
    code: {
      fontFamily: 'monospace',
      backgroundColor: colors.gray100,
      padding: spacing.xs,
      borderRadius: 4,
      fontSize: baseStyle.fontSize - 2,
    },
    pre: {
      backgroundColor: colors.gray100,
      padding: spacing.md,
      borderRadius: 8,
      marginBottom: spacing.md,
      overflow: 'hidden' as const,
    },
    // Links
    a: {
      color: colors.primary,
      textDecorationLine: 'underline' as const,
    },
    // Images - Responsive and styled (maintain aspect ratio, no stretching)
    // Use width: 100% without height to let images maintain natural aspect ratio
    img: {
      width: '100%',
      marginVertical: spacing.md,
      borderRadius: 8,
      maxWidth: '100%',
      // Don't set height - let image maintain its natural aspect ratio
      // This prevents stretching
      // Use aspectRatio: 1 to prevent stretching if width/height not provided
      // But prefer natural aspect ratio if available
    },
    // Tables
    table: {
      width: '100%',
      borderCollapse: 'collapse' as const,
      marginBottom: spacing.md,
    },
    th: {
      fontWeight: 'bold' as const,
      padding: spacing.sm,
      backgroundColor: colors.gray100,
      borderWidth: 1,
      borderColor: colors.border,
      textAlign: 'left' as const,
    },
    td: {
      padding: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tr: {
      borderWidth: 1,
      borderColor: colors.border,
    },
    // Line breaks
    br: {
      height: viewType === 'full' ? spacing.sm : spacing.xs,
    },
    // Div - Allow CMS div styling
    div: {
      marginBottom: spacing.sm,
    },
    // Horizontal Rule
    hr: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      marginVertical: spacing.md,
      width: '100%',
    },
    // Video embeds (iframe)
    iframe: {
      width: '100%',
      minHeight: 200,
      marginVertical: spacing.md,
      borderRadius: 8,
    },
    video: {
      width: '100%',
      marginVertical: spacing.md,
      borderRadius: 8,
    },
    // Page break indicator (custom)
    'page-break': {
      borderTopWidth: 2,
      borderTopColor: colors.primary,
      borderStyle: 'dashed' as const,
      marginVertical: spacing.lg,
      paddingTop: spacing.md,
    },
  };

  return {
    contentWidth,
    baseStyle,
    tagsStyles,
    defaultTextProps: {
      style: baseStyle,
    },
    systemFonts: [
      typography.fontFamily.regular,
      typography.fontFamily.bold,
      typography.fontFamily.semiBold,
      typography.fontFamily.medium,
    ],
    // Enable all inline styles from CMS
    // This allows: color, background-color, font-size, text-align, font-family, etc.
    ignoredStyles: [],
    // Enable experimental features for better HTML support
    enableExperimentalMarginCollapsing: true,
    // Support for custom renderers if needed
    renderersProps: {
      // Enable RTL text direction support
      text: {
        // Allow text direction to be set via dir attribute
      },
      // Custom image renderer props - use contain resizeMode to prevent stretching
      img: {
        // Use contain resizeMode to maintain aspect ratio and prevent stretching
        enableExperimentalPercentWidth: true,
        // Use default rendering with proper styles instead of custom renderer
        // The tagsStyles.img with width: '100%' and no height will maintain aspect ratio
      },
    },
    // No custom renderers - use RenderHTML's default image rendering (same as GK)
    // This ensures images display correctly without custom renderer issues
  };
};

/**
 * Prepares HTML content for rendering
 * Converts plain text to HTML if needed and ensures proper HTML formatting
 * 
 * @param content - Article content (HTML or plain text)
 * @returns HTML string ready for rendering
 */
export const prepareHTMLContent = (content: string | null | undefined): string => {
  if (!content || typeof content !== 'string') {
    return '';
  }

  // Debug logging in development
  if (__DEV__) {
    const hasHTMLBefore = /<\/?[a-z][a-z0-9]*\b[^>]*>/i.test(content);
    const hasEncodedBefore = /&lt;|&gt;|&amp;|&quot;|&#39;|&apos;/.test(content);
    console.log('[HTML Utils] Content analysis:', {
      length: content.length,
      hasHTMLTags: hasHTMLBefore,
      hasEncodedEntities: hasEncodedBefore,
      preview: content.substring(0, 300),
    });
  }

  // Always try to detect HTML - be more aggressive in detection
  // Check for HTML tags first (even if encoded)
  const htmlTagPattern = /<\/?[a-z][a-z0-9]*\b[^>]*>/i;
  const encodedHtmlPattern = /&lt;\/?[a-z][a-z0-9]*\b[^&]*&gt;/i;
  const hasHTMLTags = htmlTagPattern.test(content);
  const hasEncodedHTML = encodedHtmlPattern.test(content);
  
  // If we have HTML (encoded or not), decode and return
  if (hasHTMLTags || hasEncodedHTML) {
    let decodedContent = content;
    
    // Decode HTML entities if we see encoded HTML
    if (hasEncodedHTML && !hasHTMLTags) {
      decodedContent = content
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'");
    }
    
    if (__DEV__) {
      console.log('[HTML Utils] ✅ Detected HTML content, using as-is');
      // Log a sample of HTML tags found
      const tags = decodedContent.match(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi) || [];
      console.log('[HTML Utils] HTML tags found:', tags.slice(0, 15));
      console.log('[HTML Utils] Sample content:', decodedContent.substring(0, 500));
    }
    return decodedContent;
  }
  
  // If no HTML detected, check if we should still treat as HTML
  // Sometimes content might have formatting but no tags (plain text with formatting intent)
  // For now, convert to HTML paragraphs
  const decodedContent = content;

  // Convert plain text to HTML by wrapping paragraphs
  // Preserve line breaks and create proper paragraph structure
  const paragraphs = decodedContent
    .split(/\n\s*\n/) // Split on double newlines (paragraph breaks)
    .filter(p => p.trim().length > 0) // Remove empty paragraphs
    .map(p => `<p>${p.trim().replace(/\n/g, '<br/>')}</p>`); // Convert single newlines to <br/>

  const result = paragraphs.length > 0 ? paragraphs.join('') : `<p>${decodedContent.trim()}</p>`;
  
  if (__DEV__) {
    console.log('[HTML Utils] ⚠️ No HTML tags detected, converted to HTML paragraphs');
  }
  
  return result;
};
