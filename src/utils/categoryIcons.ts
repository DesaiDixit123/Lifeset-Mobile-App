/**
 * Maps category names to their corresponding icon files
 * Returns the icon path or null if no match is found
 */
export const getCategoryIcon = (categoryName: string): any => {
  if (!categoryName) return null;

  // Normalize category name for matching (lowercase, remove special chars)
  const normalized = categoryName.toLowerCase().trim().replace(/[&]/g, 'and');

  // Map category names to icon files
  const iconMap: Record<string, string> = {
    // Geography
    'indian geography': require('../../assets/icons/Indian Geography.png'),
    'world geography': require('../../assets/icons/World Geography.png'),
    'geography': require('../../assets/icons/Indian Geography.png'), // Default to Indian Geography
    
    // History
    'indian history': require('../../assets/icons/Indian History.png'),
    'history': require('../../assets/icons/Indian History.png'),
    
    // Economy
    'indian economy': require('../../assets/icons/Indian Economy.png'),
    'economy': require('../../assets/icons/Indian Economy.png'),
    
    // Polity & Governance
    'polity': require('../../assets/icons/Polity & Governance.png'),
    'governance': require('../../assets/icons/Polity & Governance.png'),
    'polity and governance': require('../../assets/icons/Polity & Governance.png'),
    'polity & governance': require('../../assets/icons/Polity & Governance.png'),
    
    // Science & Technology
    'science': require('../../assets/icons/Science & Technology.png'),
    'technology': require('../../assets/icons/Science & Technology.png'),
    'science and technology': require('../../assets/icons/Science & Technology.png'),
    'science & technology': require('../../assets/icons/Science & Technology.png'),
    'general science': require('../../assets/icons/General Science.png'),
    
    // Arts & Culture
    'arts': require('../../assets/icons/indian arts and culture.png'),
    'culture': require('../../assets/icons/indian arts and culture.png'),
    'indian arts and culture': require('../../assets/icons/indian arts and culture.png'),
    'arts and culture': require('../../assets/icons/indian arts and culture.png'),
    
    // Environment & Ecology
    'environment': require('../../assets/icons/Environment & Ecology.png'),
    'ecology': require('../../assets/icons/Environment & Ecology.png'),
    'environment and ecology': require('../../assets/icons/Environment & Ecology.png'),
    'environment & ecology': require('../../assets/icons/Environment & Ecology.png'),
    
    // International Relations
    'international relations': require('../../assets/icons/International Relations.png'),
    'international': require('../../assets/icons/International Relations.png'),
    
    // General Knowledge (default fallback)
    'general knowledge': require('../../assets/icons/General Knowledge.png'),
    'gk': require('../../assets/icons/General Knowledge.png'),
  };

  // Try exact match first
  if (iconMap[normalized]) {
    return iconMap[normalized];
  }

  // Try partial matches
  for (const [key, icon] of Object.entries(iconMap)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return icon;
    }
  }

  // Default fallback icon
  return require('../../assets/icons/General Knowledge.png');
};
