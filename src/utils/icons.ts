import React from 'react';
import { Ionicons, MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';

export type IconLibrary = 'Ionicons' | 'MaterialIcons' | 'FontAwesome5' | 'MaterialCommunityIcons';

export interface IconConfig {
  name: string;
  library: IconLibrary;
}

// Screen/Feature icon mappings
export const screenIcons: Record<string, IconConfig> = {
  // Main tabs
  Home: { name: 'home', library: 'Ionicons' },
  Feed: { name: 'newspaper', library: 'Ionicons' },
  Jobs: { name: 'briefcase', library: 'Ionicons', image: require('../../assets/icons/job_icon.png') },
  Profile: { name: 'person', library: 'Ionicons' },
  
  // Dashboard actions
  MyCard: { name: 'id-card', library: 'FontAwesome5' },
  Networking: { name: 'people', library: 'Ionicons' },
  CollegeFeeds: { name: 'school', library: 'Ionicons' },
  CurrentAffairs: { name: 'newspaper-outline', library: 'Ionicons' },
  GeneralKnowledge: { name: 'brain', library: 'MaterialCommunityIcons' },
  MCQ: { name: 'create', library: 'Ionicons' },
  KnowYourself: { name: 'sparkles', library: 'Ionicons' },
  DailyDigest: { name: 'book', library: 'Ionicons' },
  GovtVacancies: { name: 'business', library: 'Ionicons' },
  Jobs: { name: 'briefcase', library: 'Ionicons', image: require('../../assets/icons/job_icon.png') },
  Internships: { name: 'school', library: 'Ionicons' },
  Freelancing: { name: 'laptop', library: 'Ionicons' },
  CollegeEvents: { name: 'calendar', library: 'Ionicons' },
  StudentsCommunity: { name: 'people-circle', library: 'Ionicons' },
  Mentors: { name: 'person-circle', library: 'Ionicons' },
  Guruji: { name: 'leaf', library: 'Ionicons' },
  ExploreInstitute: { name: 'business', library: 'Ionicons' },
  Referral: { name: 'gift', library: 'Ionicons' },
  Performance: { name: 'stats-chart', library: 'Ionicons' },
  
  // Profile menu
  ProfileWizard: { name: 'create', library: 'Ionicons' },
  Settings: { name: 'settings', library: 'Ionicons' },
  HelpSupport: { name: 'help-circle', library: 'Ionicons' },
};

// Action icons
export const actionIcons = {
  like: { name: 'heart', library: 'Ionicons' as IconLibrary },
  liked: { name: 'heart', library: 'Ionicons' as IconLibrary },
  bookmark: { name: 'bookmark', library: 'Ionicons' as IconLibrary },
  bookmarked: { name: 'bookmark', library: 'Ionicons' as IconLibrary },
  share: { name: 'share', library: 'Ionicons' as IconLibrary },
  comment: { name: 'chatbubble', library: 'Ionicons' as IconLibrary },
  edit: { name: 'create', library: 'Ionicons' as IconLibrary },
  delete: { name: 'trash', library: 'Ionicons' as IconLibrary },
  search: { name: 'search', library: 'Ionicons' as IconLibrary },
  filter: { name: 'filter', library: 'Ionicons' as IconLibrary },
  close: { name: 'close', library: 'Ionicons' as IconLibrary },
  check: { name: 'checkmark', library: 'Ionicons' as IconLibrary },
  arrowBack: { name: 'arrow-back', library: 'Ionicons' as IconLibrary },
  arrowForward: { name: 'arrow-forward', library: 'Ionicons' as IconLibrary },
  send: { name: 'send', library: 'Ionicons' as IconLibrary },
  copy: { name: 'copy', library: 'Ionicons' as IconLibrary },
  location: { name: 'location', library: 'Ionicons' as IconLibrary },
  time: { name: 'time', library: 'Ionicons' as IconLibrary },
  calendar: { name: 'calendar', library: 'Ionicons' as IconLibrary },
};

// Helper function to get icon component
export const getIcon = (config: IconConfig, size: number = 24, color: string = '#000'): React.ReactElement => {
  const { name, library } = config;
  
  switch (library) {
    case 'Ionicons':
      return React.createElement(Ionicons, { name: name as any, size, color });
    case 'MaterialIcons':
      return React.createElement(MaterialIcons, { name: name as any, size, color });
    case 'FontAwesome5':
      return React.createElement(FontAwesome5, { name: name as any, size, color });
    case 'MaterialCommunityIcons':
      return React.createElement(MaterialCommunityIcons, { name: name as any, size, color });
    default:
      return React.createElement(Ionicons, { name: 'help-circle', size, color });
  }
};

