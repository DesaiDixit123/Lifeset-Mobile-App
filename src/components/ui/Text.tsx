import React from 'react';
import { Text as RNText, TextProps, StyleSheet, TextStyle, Platform } from 'react-native';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

interface CustomTextProps extends TextProps {
  children: React.ReactNode;
  color?: string;
  variant?: 'h1' | 'h2' | 'h3' | 'h4' | 'body' | 'bodyBold' | 'caption' | 'captionBold' | 'small' | 'button';
}

/**
 * Custom Text component that ensures text is always visible
 * iOS-style text rendering with explicit colors and Montserrat fonts
 */
export default function Text({ style, color, variant, ...props }: CustomTextProps) {
  const flattenedStyle = StyleSheet.flatten(style) as TextStyle | null;
  const hasColor = (flattenedStyle && flattenedStyle.color !== undefined) || color !== undefined;
  
  // Get typography style based on variant
  const variantStyle = variant ? typography[variant] : typography.body;
  
  // Ensure text always has a color for visibility
  // Use direct color value to avoid potential initialization issues
  const defaultColor = color || (hasColor ? undefined : '#000000');
  
  // Apply Montserrat font - React Native will use system font as fallback if not loaded
  // This ensures text appears immediately with system fonts, then swaps to Montserrat when ready
  const fontFamily = variant
    ? variantStyle.fontFamily || typography.fontFamily.regular
    : typography.fontFamily.regular;
  
  // Use fontWeight for system font fallback when custom fonts aren't loaded
  // React Native will automatically fallback to system fonts if custom font not available
  const finalStyle = [
    variantStyle,
    { 
      fontFamily, // Will use system font if Montserrat not loaded yet
      // Keep fontWeight for proper system font rendering
      fontWeight: variantStyle.fontWeight || '400',
    },
    defaultColor && { color: defaultColor },
    style,
  ].filter(Boolean);
  
  return (
    <RNText
      style={finalStyle}
      allowFontScaling={true}
      {...props}
    />
  );
}

