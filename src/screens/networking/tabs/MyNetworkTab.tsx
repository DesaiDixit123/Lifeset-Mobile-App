import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { globalApiClient } from '../../../services/api/client';
import { useAuthStore } from '../../../store/authStore';
import Card from '../../../components/ui/Card';
import UserProfileCard from '../../../components/ui/UserProfileCard';
import { colors } from '../../../theme/colors';
import { typography } from '../../../theme/typography';
import { spacing } from '../../../theme/spacing';

type FilterType = 'skills' | 'interests' | 'education' | 'address' | 'job' | null;

export default function MyNetworkTab({ navigation }: any) {
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>(null);

  // Fetch my profile
  const { data: myProfile } = useQuery({
    queryKey: ['my-profile', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/profiles/me');
        return response.data?.data || response.data;
      } catch (err) {
        console.error('Error fetching my profile:', err);
        return null;
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Fetch my network (accepted connections)
  const { data: myNetwork, isLoading, refetch, error } = useQuery({
    queryKey: ['my-network', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/network/connections');
        const data = response.data?.data || response.data;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        console.error('Error fetching my network:', err);
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
    initialData: [], // Ensure initial data is always an array
    placeholderData: [], // Ensure placeholder data is always an array
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const getUserDisplayName = (userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName} ${userData.studentProfile.lastName}`;
    }
    return userData?.email?.split('@')[0] || 'User';
  };

  const getUserInitials = (userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName.charAt(0)}${userData.studentProfile.lastName.charAt(0)}`.toUpperCase();
    }
    return (userData?.email?.charAt(0) || 'U').toUpperCase();
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const baseFilteredNetwork = Array.isArray(myNetwork)
    ? myNetwork.filter((item: any) => {
        const partner = item?.partner || (item?.requesterId === user?.id ? item?.receiver : item?.requester);
        return partner && partner.id;
      })
    : [];

  // Search and filter logic
  const filteredNetwork = useMemo(() => {
    if (!searchQuery.trim() && !activeFilter) {
      return baseFilteredNetwork;
    }

    return baseFilteredNetwork.filter((item: any) => {
      const partner = item?.partner || (item?.requesterId === user?.id ? item?.receiver : item?.requester);
      if (!partner) return false;

      const query = searchQuery.toLowerCase().trim();
      const studentProfile = partner?.studentProfile || {};
      
      // Extract user data - ensure they're strings before calling toLowerCase
      const firstName = String(studentProfile?.firstName || '').toLowerCase();
      const lastName = String(studentProfile?.lastName || '').toLowerCase();
      const fullName = `${firstName} ${lastName}`.trim();
      const email = String(partner?.email || '').toLowerCase();
      
      // Education data - ensure they're strings before calling toLowerCase
      const educationArray = studentProfile?.education || [];
      const educationText = educationArray.map((edu: any) => {
        const college = String(edu?.college || edu?.schoolInstituteCollege || '').toLowerCase();
        const course = String(edu?.course || edu?.courseSubjects || '').toLowerCase();
        return `${college} ${course}`;
      }).join(' ').toLowerCase();
      
      // Address data - ensure they're strings before calling toLowerCase
      const nativeAddress = String(studentProfile?.nativeAddress || '').toLowerCase();
      const currentAddress = String(studentProfile?.currentAddress || '').toLowerCase();
      const addressText = `${nativeAddress} ${currentAddress}`.toLowerCase();
      
      // Job data - ensure they're strings before calling toLowerCase
      const role = String(studentProfile?.role || '').toLowerCase();
      const company = String(studentProfile?.company || '').toLowerCase();
      const jobText = `${role} ${company}`.toLowerCase();
      
      // Skills data - ensure each skill is a string before calling toLowerCase
      const technicalSkills = (Array.isArray(studentProfile?.technicalSkills) ? studentProfile.technicalSkills : [])
        .map((s: any) => String(s || '').toLowerCase())
        .filter((s: string) => s.length > 0)
        .join(' ');
      const softSkills = (Array.isArray(studentProfile?.softSkills) ? studentProfile.softSkills : [])
        .map((s: any) => String(s || '').toLowerCase())
        .filter((s: string) => s.length > 0)
        .join(' ');
      const generalSkills = (Array.isArray(studentProfile?.professionalSkills) ? studentProfile.professionalSkills : [])
        .map((s: any) => String(s || '').toLowerCase())
        .filter((s: string) => s.length > 0)
        .join(' ');
      const skillsText = `${technicalSkills} ${softSkills} ${generalSkills}`.toLowerCase();
      
      // Interests data - check both 'interests' and 'interestHobbies' fields
      // ensure each interest is a string before calling toLowerCase
      const interestsArray = studentProfile?.interests || 
                             studentProfile?.interestHobbies || 
                             partner?.interests || 
                             partner?.interestHobbies || 
                             [];
      const interests = (Array.isArray(interestsArray) ? interestsArray : [])
        .map((i: any) => String(i || '').toLowerCase())
        .filter((i: string) => i.length > 0)
        .join(' ');
      
      // If there's a search query, check if it matches any field
      if (query) {
        const matchesSearch = 
          fullName.includes(query) ||
          email.includes(query) ||
          educationText.includes(query) ||
          addressText.includes(query) ||
          jobText.includes(query) ||
          skillsText.includes(query) ||
          interests.includes(query);
        
        if (!matchesSearch) return false;
      }
      
      // If there's an active filter, check if the query matches that specific field
      if (activeFilter && query) {
        switch (activeFilter) {
          case 'skills':
            return skillsText.includes(query);
          case 'interests':
            return interests.includes(query);
          case 'education':
            return educationText.includes(query);
          case 'address':
            return addressText.includes(query);
          case 'job':
            return jobText.includes(query);
          default:
            return true;
        }
      }
      
      return true;
    });
  }, [baseFilteredNetwork, searchQuery, activeFilter, user?.id]);

  const renderSearchBar = () => {
    if (!myProfile) return null;

    const profileImage = myProfile?.profileImage || myProfile?.studentProfile?.profileImage;
    const firstName = myProfile?.studentProfile?.firstName || '';
    const lastName = myProfile?.studentProfile?.lastName || '';
    const fullName = `${firstName} ${lastName}`.trim() || myProfile?.email?.split('@')[0] || 'User';
    const role = myProfile?.studentProfile?.role;
    const company = myProfile?.studentProfile?.company;
    
    // Get education details from education array
    const educationArray = myProfile?.studentProfile?.education || [];
    // Get the most recent education entry (or the one currently being studied)
    const currentEducation = educationArray.find((edu: any) => edu.currentlyStudying) || 
                            educationArray[educationArray.length - 1] || 
                            {};
    
    // Extract college and course from education entry
    const college = currentEducation?.college || 
                   currentEducation?.schoolInstituteCollege || 
                   '';
    const course = currentEducation?.course || 
                  currentEducation?.courseSubjects || 
                  '';
    const technicalSkills = myProfile?.studentProfile?.technicalSkills || [];
    const softSkills = myProfile?.studentProfile?.softSkills || [];
    const interests = myProfile?.studentProfile?.interests || [];
    const connectionsCount = filteredNetwork.length;

    const getInitials = () => {
      if (firstName && lastName) {
        return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
      }
      return (myProfile?.email?.charAt(0) || 'U').toUpperCase();
    };

    return (
      <View style={styles.searchContainer}>
        {/* Search Input */}
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={colors.textSecondary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search users..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setActiveFilter(null);
              }}
              style={styles.clearButton}
            >
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterContainer}
          contentContainerStyle={styles.filterContent}
        >
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'skills' && styles.filterChipActive]}
            onPress={() => setActiveFilter(activeFilter === 'skills' ? null : 'skills')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'skills' && styles.filterChipTextActive]}>
              Skills
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'interests' && styles.filterChipActive]}
            onPress={() => setActiveFilter(activeFilter === 'interests' ? null : 'interests')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'interests' && styles.filterChipTextActive]}>
              Interests
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'education' && styles.filterChipActive]}
            onPress={() => setActiveFilter(activeFilter === 'education' ? null : 'education')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'education' && styles.filterChipTextActive]}>
              Education
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'address' && styles.filterChipActive]}
            onPress={() => setActiveFilter(activeFilter === 'address' ? null : 'address')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'address' && styles.filterChipTextActive]}>
              Address
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'job' && styles.filterChipActive]}
            onPress={() => setActiveFilter(activeFilter === 'job' ? null : 'job')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'job' && styles.filterChipTextActive]}>
              Job
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  };

  return (
    <ScrollView
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        {renderSearchBar()}
      </View>

      {/* Connections List */}
      {filteredNetwork.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={64} color={colors.textTertiary} />
          <Text style={styles.emptyText}>
            {searchQuery || activeFilter 
              ? 'No users found matching your search' 
              : 'No connections yet'}
          </Text>
          <Text style={styles.emptySubtext}>
            {searchQuery || activeFilter
              ? 'Try adjusting your search or filters'
              : 'Start connecting with users in the Explore tab'}
          </Text>
        </View>
      ) : (
        <View style={styles.connectionsList}>
          {filteredNetwork.slice(0, 50).map((item: any, index: number) => { // Limit to 50 items for performance
            const partner = item?.partner || (item?.requesterId === user?.id ? item?.receiver : item?.requester);
            
            if (!partner || !partner.id) {
              return null;
            }
            
            return (
              <View key={item?.connection?.id || item?.id || partner?.id || `connection-${index}`} style={styles.userCardWrapper}>
                <UserProfileCard
                  userData={partner}
                  connectionStatus="connected"
                  onChat={() => {
                    const parentNav = navigation.getParent();
                    if (parentNav) {
                      parentNav.navigate('Chat', { userId: partner.id });
                    }
                  }}
                />
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: spacing.md,
  },
  searchWrapper: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  searchContainer: {
    marginHorizontal: spacing.md,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gray100,
    borderRadius: 25,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    padding: 0,
  },
  clearButton: {
    marginLeft: spacing.xs,
    padding: spacing.xs / 2,
  },
  filterContainer: {
    marginTop: spacing.xs,
  },
  filterContent: {
    paddingRight: spacing.md,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: colors.gray100,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  filterChipTextActive: {
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
  },
  myCardWrapper: {
    paddingTop: spacing.md,
  },
  userCardWrapper: {
    paddingHorizontal: spacing.md,
  },
  header: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerText: {
    ...typography.heading,
    fontSize: 18,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing.xl * 3,
  },
  emptyText: {
    ...typography.heading,
    fontSize: 18,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  // WhatsApp-style connection list
  connectionsList: {
    flex: 1,
  },
  connectionItem: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  connectionItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  connectionAvatarContainer: {
    marginRight: spacing.md,
  },
  connectionAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  connectionAvatarPlaceholder: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectionAvatarText: {
    ...typography.bodyBold,
    fontSize: 18,
    color: colors.textInverse,
  },
  connectionItemInfo: {
    flex: 1,
  },
  connectionItemName: {
    ...typography.bodyBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
  connectionItemAction: {
    marginLeft: spacing.sm,
    padding: spacing.xs,
  },
  // Legacy styles (keeping for compatibility)
  connectionCard: {
    margin: spacing.md,
    marginBottom: spacing.sm,
  },
  connectionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    marginRight: spacing.md,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarPlaceholder: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.heading,
    color: colors.white,
    fontSize: 20,
  },
  connectionInfo: {
    flex: 1,
  },
  userName: {
    ...typography.heading,
    fontSize: 16,
    marginBottom: spacing.xs / 2,
  },
  userDetails: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.xs,
    gap: spacing.xs / 2,
  },
  skillTag: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: 12,
  },
  skillText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textSecondary,
  },
  connectedText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  actions: {
    marginLeft: spacing.sm,
  },
  actionButton: {
    padding: spacing.xs,
  },
  myCard: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderRadius: 20,
    padding: spacing.lg,
    backgroundColor: '#FFF8E1', // Light cream/beige background
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  myCardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  myCardAvatarContainer: {
    marginRight: spacing.md,
  },
  myCardAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: colors.primary,
  },
  myCardAvatarPlaceholder: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.primary,
  },
  myCardAvatarText: {
    ...typography.heading,
    color: colors.white,
    fontSize: 22,
    fontWeight: typography.fontWeight.bold,
  },
  myCardInfo: {
    flex: 1,
    paddingTop: spacing.xs,
  },
  myCardName: {
    ...typography.heading,
    fontSize: 20,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  myCardInstitute: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 4,
  },
  myCardCourse: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 4,
  },
  myCardRole: {
    ...typography.body,
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 4,
  },
  myCardCompany: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textTertiary,
    marginBottom: spacing.sm,
  },
  myCardStat: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
    gap: spacing.xs / 2,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  myCardStatText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  myCardSectionTitle: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textTertiary,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontWeight: typography.fontWeight.semiBold,
  },
  myCardSkillsSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  myCardSkills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  myCardSkillTag: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  myCardSkillText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.black,
    fontWeight: typography.fontWeight.medium,
  },
  myCardInterestsSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  myCardInterests: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  myCardInterestTag: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  myCardInterestText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
});
