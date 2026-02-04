import { Dimensions } from 'react-native';

const { width } = Dimensions.get('window');

// Consistent spacing constants matching homepage
export const SCREEN_PADDING = 20;
export const CARD_GAP = 14;
export const CARD_WIDTH = (width - SCREEN_PADDING * 2 - CARD_GAP) / 2;

// Card styling constants
export const CARD_BORDER_RADIUS = 16;
export const BUTTON_BORDER_RADIUS = 12;
export const SMALL_BORDER_RADIUS = 8;

// Section spacing
export const SECTION_SPACING = 32; // spacing['2xl']

// Header heights
export const HEADER_PADDING_TOP = 24; // spacing.xl
export const HEADER_PADDING_BOTTOM = 32; // spacing['2xl']

export default {
  SCREEN_PADDING,
  CARD_GAP,
  CARD_WIDTH,
  CARD_BORDER_RADIUS,
  BUTTON_BORDER_RADIUS,
  SMALL_BORDER_RADIUS,
  SECTION_SPACING,
  HEADER_PADDING_TOP,
  HEADER_PADDING_BOTTOM,
};









