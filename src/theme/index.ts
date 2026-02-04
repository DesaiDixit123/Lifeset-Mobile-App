// Export colors first to avoid circular dependency issues
export { colors, gradients } from './colors';
export { typography } from './typography';
export { spacing, layout } from './spacing';
export * from './layout';

// Import for theme object (used internally)
import { colors, gradients } from './colors';
import { typography } from './typography';
import { spacing, layout } from './spacing';
import layoutConstants from './layout';

export const theme = {
  colors,
  gradients,
  typography,
  spacing,
  layout,
  layoutConstants,
};

export default theme;








