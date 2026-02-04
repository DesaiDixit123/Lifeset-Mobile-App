import React, { useEffect } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/colors';
import Badge from '../components/ui/Badge';
import CustomDrawerContent from '../components/navigation/CustomDrawerContent';
import DemoVideoButton from '../components/ui/DemoVideoButton';

// Auth Screens
import LanguageSelectionScreen from '../screens/auth/LanguageSelectionScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import OnboardingScreenHindi from '../screens/auth/OnboardingScreenHindi';
import AuthChoiceScreen from '../screens/auth/AuthChoiceScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import LanguageAndStatusScreen from '../screens/auth/LanguageAndStatusScreen';
import OtpScreen from '../screens/auth/OtpScreen';

// Home Screens
import DashboardScreen from '../screens/home/DashboardScreen';
import FeedScreen from '../screens/home/FeedScreen';

// Profile Screens
import ProfileScreen from '../screens/profile/ProfileScreen';
import MyCardScreen from '../screens/profile/MyCardScreen';
import UserCardViewScreen from '../screens/networking/UserCardViewScreen';
import MyBookmarksScreen from '../screens/profile/MyBookmarksScreen';

// Networking
import NetworkingTabs from '../screens/networking/NetworkingTabs';
import NetworkingScreen from '../screens/networking/NetworkingScreen';
import InvitesScreen from '../screens/networking/InvitesScreen';

// Feeds
import CollegeFeedsScreen from '../screens/feeds/CollegeFeedsScreen';
import CurrentAffairsScreen from '../screens/feeds/CurrentAffairsScreen';
import CurrentAffairsDetailScreen from '../screens/feeds/CurrentAffairsDetailScreen';
import CurrentAffairsFullArticleScreen from '../screens/feeds/CurrentAffairsFullArticleScreen';
import GeneralKnowledgeScreen from '../screens/feeds/GeneralKnowledgeScreen';
import GeneralKnowledgeDetailScreen from '../screens/feeds/GeneralKnowledgeDetailScreen';
import GeneralKnowledgeFullArticleScreen from '../screens/feeds/GeneralKnowledgeFullArticleScreen';
import GKSubcategoriesScreen from '../screens/feeds/GKSubcategoriesScreen';
import GKChaptersScreen from '../screens/feeds/GKChaptersScreen';
import GKChapterArticlesScreen from '../screens/feeds/GKChapterArticlesScreen';
import DailyDigestScreen from '../screens/feeds/DailyDigestScreen';

// MCQ
import McqScreen from '../screens/mcq/McqScreen';
import McqReportScreen from '../screens/mcq/McqReportScreen';
import MCQSubcategoriesScreen from '../screens/mcq/MCQSubcategoriesScreen';
import MCQChaptersScreen from '../screens/mcq/MCQChaptersScreen';
import MCQChapterQuestionsScreen from '../screens/mcq/MCQChapterQuestionsScreen';
// Learn
import LearnScreen from '../screens/learn/LearnScreen';

// Personality
import KnowYourselfScreen from '../screens/personality/KnowYourselfScreen';
import PersonalityResultScreen from '../screens/personality/PersonalityResultScreen';

// Jobs
import JobsScreen from '../screens/jobs/JobsScreen';
import GovtVacanciesScreen from '../screens/jobs/GovtVacanciesScreen';
import InternshipsScreen from '../screens/jobs/InternshipsScreen';
import FreelancingScreen from '../screens/jobs/FreelancingScreen';
import AppliedJobsScreen from '../screens/jobs/AppliedJobsScreen';

// Events
import CollegeEventsTabs from '../screens/events/CollegeEventsTabs';

// Community
import StudentsCommunityScreen from '../screens/community/StudentsCommunityScreen';
import CommunityScreen from '../screens/community/CommunityScreen';

// Mentors
import MentorsScreen from '../screens/mentors/MentorsScreen';
import GurujiScreen from '../screens/mentors/GurujiScreen';

// Institutes
import ExploreInstituteScreen from '../screens/institutes/ExploreInstituteScreen';

// Referral
import ReferralScreen from '../screens/referral/ReferralScreen';
import ContactPickerScreen from '../screens/referral/ContactPickerScreen';

// Performance
import PerformanceScreen from '../screens/performance/PerformanceScreen';

// Profile Wizard
import ProfileWizardScreen from '../screens/profile/ProfileWizardScreen';
import ProfileSectionFormScreen from '../screens/profile/ProfileSectionFormScreen';

// Detail Screens
import FeedDetailScreen from '../screens/feeds/FeedDetailScreen';
import JobDetailScreen from '../screens/jobs/JobDetailScreen';
import MentorDetailScreen from '../screens/mentors/MentorDetailScreen';
import EventDetailScreen from '../screens/events/EventDetailScreen';

// Networking
import ChatScreen from '../screens/networking/ChatScreen';

// Settings & Support
import SettingsScreen from '../screens/settings/SettingsScreen';
import HelpSupportScreen from '../screens/support/HelpSupportScreen';

// Notifications
import NotificationsScreen from '../screens/notifications/NotificationsScreen';

// Common Screens
import ComingSoonScreen from '../screens/common/ComingSoonScreen';

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

function AuthNavigator() {
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        animation: 'none', // Instant navigation
        animationDuration: 0,
      }}
      initialRouteName="LanguageSelection"
    >
      <Stack.Screen name="LanguageSelection" component={LanguageSelectionScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="OnboardingHindi" component={OnboardingScreenHindi} />
      <Stack.Screen name="AuthChoice" component={AuthChoiceScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="LanguageAndStatus" component={LanguageAndStatusScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
    </Stack.Navigator>
  );
}

function MainNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="MainDrawer"
        component={MainDrawerNavigator}
        options={{ headerShown: false }}
      />
      {/* Profile Screens */}
      <Stack.Screen
        name="MyCard"
        component={MyCardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MyBookmarks"
        component={MyBookmarksScreen}
        options={{ headerShown: false }}
      />
      {/* Networking */}
      <Stack.Screen
        name="Networking"
        component={NetworkingTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="InvitesScreen"
        component={InvitesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Chat"
        component={ChatScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="UserCardView"
        component={UserCardViewScreen}
        options={{ headerShown: false }}
      />
      {/* Feeds */}
      <Stack.Screen
        name="CollegeFeeds"
        component={CollegeFeedsScreen}
        options={{ title: 'College Feeds' }}
      />
      <Stack.Screen
        name="CurrentAffairs"
        component={CurrentAffairsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CurrentAffairsDetail"
        component={CurrentAffairsDetailScreen}
        options={{ title: 'Article Detail', headerShown: false }}
      />
      <Stack.Screen
        name="CurrentAffairsFullArticle"
        component={CurrentAffairsFullArticleScreen}
        options={{ title: 'Full Article', headerShown: false }}
      />
      <Stack.Screen
        name="FeedDetail"
        component={FeedDetailScreen}
        options={{ title: 'Feed Details' }}
      />
      <Stack.Screen
        name="GeneralKnowledge"
        component={GeneralKnowledgeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="GeneralKnowledgeDetail"
        component={GeneralKnowledgeDetailScreen}
        options={{ title: 'Article Detail', headerShown: false }}
      />
      <Stack.Screen
        name="GeneralKnowledgeFullArticle"
        component={GeneralKnowledgeFullArticleScreen}
        options={{ title: 'Full Article', headerShown: false }}
      />
      <Stack.Screen
        name="GKSubcategories"
        component={GKSubcategoriesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="GKChapters"
        component={GKChaptersScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="GKChapterArticles"
        component={GKChapterArticlesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="DailyDigest"
        component={DailyDigestScreen}
        options={{ headerShown: false }}
      />
      {/* MCQ */}
      <Stack.Screen
        name="MCQ"
        component={McqScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MCQSubcategories"
        component={MCQSubcategoriesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MCQChapters"
        component={MCQChaptersScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MCQChapterQuestions"
        component={MCQChapterQuestionsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="McqReport"
        component={McqReportScreen}
        options={{ headerShown: false }}
      />
      {/* Personality */}
      <Stack.Screen
        name="KnowYourself"
        component={KnowYourselfScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="PersonalityResult"
        component={PersonalityResultScreen}
        options={{ title: 'Your Results' }}
      />
      {/* Jobs */}
      <Stack.Screen
        name="Jobs"
        component={JobsScreen}
        options={{ title: 'Jobs' }}
      />
      <Stack.Screen
        name="JobDetail"
        component={JobDetailScreen}
        options={{ title: 'Job Details' }}
      />
      <Stack.Screen
        name="GovtVacancies"
        component={GovtVacanciesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Internships"
        component={InternshipsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Freelancing"
        component={FreelancingScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="AppliedJobs"
        component={AppliedJobsScreen}
        options={{ title: 'Applied Jobs' }}
      />
      {/* Events */}
      <Stack.Screen
        name="CollegeEvents"
        component={CollegeEventsTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: 'Event Details' }}
      />
      {/* Community */}
      <Stack.Screen
        name="StudentsCommunity"
        component={StudentsCommunityScreen}
        options={{ title: 'Students Community' }}
      />
      {/* Mentors */}
      <Stack.Screen
        name="Mentors"
        component={MentorsScreen}
        options={{ title: 'Industry Mentors' }}
      />
      <Stack.Screen
        name="MentorDetail"
        component={MentorDetailScreen}
        options={{ title: 'Mentor Profile' }}
      />
      <Stack.Screen
        name="Guruji"
        component={GurujiScreen}
        options={{ title: 'Guruji' }}
      />
      {/* Institutes */}
      <Stack.Screen
        name="ExploreInstitute"
        component={ComingSoonScreen}
        options={{ headerShown: false }}
      />
      {/* Referral */}
      <Stack.Screen
        name="Referral"
        component={ReferralScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ContactPicker"
        component={ContactPickerScreen}
        options={{ headerShown: false }}
      />
      {/* Performance */}
      <Stack.Screen
        name="Performance"
        component={PerformanceScreen}
        options={{ headerShown: false }}
      />
      {/* Profile Wizard */}
      <Stack.Screen
        name="ProfileWizard"
        component={ProfileWizardScreen}
        options={{ title: 'Complete Your Profile', headerShown: false }}
      />
      <Stack.Screen
        name="ProfileSectionForm"
        component={ProfileSectionFormScreen}
        options={{ title: 'Edit Section', headerShown: false }}
      />
      {/* Settings & Support */}
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
      <Stack.Screen
        name="HelpSupport"
        component={HelpSupportScreen}
        options={{ headerShown: false }}
      />
      {/* Notifications */}
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications', headerShown: false }}
      />
      {/* Common Screens */}
      <Stack.Screen
        name="ComingSoon"
        component={ComingSoonScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function MainDrawerNavigator() {
  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: {
          width: 280,
        },
        overlayColor: 'rgba(0, 0, 0, 0.5)',
        drawerEnabled: true,
        gestureEnabled: true,
        swipeEnabled: true,
      }}
      initialRouteName="Home"
    >
      <Drawer.Screen
        name="Home"
        component={DashboardScreen}
        options={{
          drawerLabel: 'Home',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
          drawerEnabled: true,
          gestureEnabled: true,
          swipeEnabled: true,
        }}
      />
      <Drawer.Screen
        name="Jobs"
        component={JobsScreen}
        options={{
          drawerLabel: 'Jobs',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="briefcase" size={size} color={color} />
          ),
        }}
      />
      <Drawer.Screen
        name="Learn"
        component={LearnScreen}
        options={{
          drawerLabel: 'Learn',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="book" size={size} color={color} />
          ),
        }}
      />
      <Drawer.Screen
        name="Community"
        component={CommunityScreen}
        options={{
          drawerLabel: 'Community',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={color} />
          ),
        }}
      />
      <Drawer.Screen
        name="Profile"
        component={ProfileScreen}
        options={({ navigation }) => ({
          drawerLabel: 'Profile',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
          headerShown: true,
          headerTitle: 'Profile',
          headerRight: () => (
            <View style={{ marginRight: 16 }}>
              <DemoVideoButton feature="my-profile" featureName="My Profile" />
            </View>
          ),
        })}
      />
    </Drawer.Navigator>
  );
}

export default function AppNavigator() {
  const { isAuthenticated } = useAuthStore();
  
  // Note: checkAuth is called in App.tsx before AppNavigator renders
  // We don't need to call it again here to avoid duplicate calls and race conditions

  // Force re-render when auth state changes by using key
  // Use instant animation for seamless transitions
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        animation: 'none', // Instant navigation - no animations
        animationDuration: 0, // No animation delay
      }}
      key={isAuthenticated ? 'main' : 'auth'} // Force re-render when auth state changes
    >
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      ) : (
        <Stack.Screen name="Main" component={MainNavigator} />
      )}
    </Stack.Navigator>
  );
}
