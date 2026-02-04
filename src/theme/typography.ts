// Define text color constants to avoid circular dependency issues
// Using direct values instead of importing colors to prevent module initialization problems
const TEXT_PRIMARY = '#000000';
const TEXT_INVERSE = '#ffffff';

// System font fallbacks for instant rendering
const getSystemFont = () => {
  const { Platform } = require('react-native');
  return Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'System',
  });
};

export const typography = {
  // Font families with system font fallback
  // Custom fonts will swap in when loaded, system fonts used immediately
  fontFamily: {
    regular: 'Montserrat_400Regular',
    medium: 'Montserrat_500Medium',
    bold: 'Montserrat_700Bold',
    semiBold: 'Montserrat_600SemiBold',
    // System font fallback for instant rendering
    system: getSystemFont(),
  },
  
  // Font sizes
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
    '5xl': 48,
  },
  
  // Font weights
  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semiBold: '600' as const,
    bold: '700' as const,
  },
  
  // Line heights
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
  
  // Text styles - Helper function to create styles with guaranteed colors
  createStyle: (baseStyle: any, defaultColor: string = TEXT_PRIMARY) => ({
    ...baseStyle,
    color: defaultColor,
  }),
  
  // Text styles (iOS-style with explicit colors for readability)
  // Reduced font sizes globally by ~15-20%
  h1: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 30,
    color: TEXT_PRIMARY,
  },
  h2: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 20,
    fontWeight: '700' as const,
    lineHeight: 26,
    color: TEXT_PRIMARY,
  },
  h3: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    fontWeight: '700' as const,
    lineHeight: 24,
    color: TEXT_PRIMARY,
  },
  h4: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 16,
    fontWeight: '700' as const,
    lineHeight: 22,
    color: TEXT_PRIMARY,
  },
  body: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
    color: TEXT_PRIMARY,
  },
  bodyBold: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 20,
    color: TEXT_PRIMARY,
  },
  caption: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
    color: TEXT_PRIMARY,
  },
  captionBold: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 12,
    fontWeight: '600' as const,
    lineHeight: 16,
    color: TEXT_PRIMARY,
  },
  small: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 11,
    fontWeight: '400' as const,
    lineHeight: 15,
    color: TEXT_PRIMARY,
  },
  button: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 15,
    fontWeight: '600' as const,
    lineHeight: 20,
    color: TEXT_INVERSE,
  },
  heading: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 22,
    color: TEXT_PRIMARY,
  },
};

