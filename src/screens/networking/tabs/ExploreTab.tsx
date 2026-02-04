import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { globalApiClient } from '../../../services/api/client';
import { useAuthStore } from '../../../store/authStore';
import Input from '../../../components/ui/Input';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import UserProfileCard from '../../../components/ui/UserProfileCard';
import { colors } from '../../../theme/colors';
import { typography } from '../../../theme/typography';
import { spacing } from '../../../theme/spacing';

// Note: The search API may not return full studentProfile data
// The UserProfileCard component will handle missing data gracefully

type FilterType = 'skills' | 'interests' | 'education' | 'address' | 'job' | null;

export default function ExploreTab({ navigation }: any) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch current user's profile to determine their type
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

  // Debounce search query to avoid too many API calls
  useEffect(() => {
    try {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = null;
      }
      
      searchTimeoutRef.current = setTimeout(() => {
        try {
          setDebouncedSearchQuery(searchQuery);
        } catch (err) {
          console.error('Error setting debounced search query:', err);
        }
      }, 300); // Reduced to 300ms for faster response
      
      return () => {
        try {
          if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
          }
        } catch (err) {
          console.error('Error clearing search timeout:', err);
        }
      };
    } catch (err) {
      console.error('Error in search debounce effect:', err);
    }
  }, [searchQuery]);

  // Manual pagination state (workaround for React Query v5 React Native bug)
  const [currentPage, setCurrentPage] = useState(1);
  const [allLoadedUsers, setAllLoadedUsers] = useState<any[]>([]);
  const [hasMorePages, setHasMorePages] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  
  // Pagination for displayed results (show 100 at a time, load more when scrolling)
  const [displayedUsersCount, setDisplayedUsersCount] = useState(100);
  const DISPLAY_BATCH_SIZE = 100; // Show 100 users at a time

  // Fetch users with pagination (using regular useQuery as workaround for useInfiniteQuery bug)
  // When search query exists, fetch ALL users from database (all pages)
  // When no search query, fetch paginated list
  const { data: currentPageData, isLoading, refetch, error } = useQuery({
    queryKey: ['all-users-page', user?.id, currentPage, debouncedSearchQuery],
    queryFn: async () => {
      if (!user?.id) {
        console.log('[ExploreTab] ⚠️ No user ID, returning empty');
        return { users: [], hasMore: false };
      }
      try {
        const isSearching = debouncedSearchQuery.trim().length > 0;
        
        // When searching, use backend search endpoint to search ALL users in database
        if (isSearching) {
          console.log('[ExploreTab] 🔍 Using backend search to find ALL users, query:', debouncedSearchQuery.trim());
          
          try {
            // Use backend search endpoint - searches ALL users in database
            // Pass limit: 0 or a very high number to ensure we get ALL results
            // Also pass page: 1 to ensure we start from the beginning
            const searchResponse = await globalApiClient.get('/users/network/search', {
              params: { 
                q: debouncedSearchQuery.trim(),
                limit: 0, // 0 typically means "no limit" or "all results"
                page: 1,
                // Explicitly request all results
                getAll: true,
              },
              timeout: 15000, // Increased timeout for large searches
            });
            
            const searchData = searchResponse.data?.data || searchResponse.data || [];
            const searchUsers = Array.isArray(searchData) ? searchData : [];
            
            console.log('[ExploreTab] ✅ Backend search returned', searchUsers.length, 'users (searched entire database)');
            
            // If backend search returns results, use them (searches entire database)
            // Mark as backend search so we skip client-side search filtering
            if (searchUsers.length > 0) {
              return { users: searchUsers, hasMore: false, fromBackendSearch: true };
            }
            
            // If backend search returns empty, return empty (no matches found)
            console.log('[ExploreTab] ⚠️ Backend search returned no results (searched entire database)');
            return { users: [], hasMore: false, fromBackendSearch: true };
          } catch (searchError: any) {
            console.warn('[ExploreTab] ⚠️ Backend search endpoint failed, falling back to client-side search:', searchError.message);
            
            // Fallback: Fetch ALL users from database for comprehensive search
            // Try to fetch all pages to search entire database
            console.log('[ExploreTab] 📄 Fallback: Fetching ALL users from database for search');
            const params: any = { limit: 200, page: 1 };
            const response = await globalApiClient.get('/network/users', { params });
            const responseData = response.data?.data || response.data;
            let users = responseData?.data || responseData || [];
            const pagination = response.data?.data?.pagination || response.data?.pagination || {};
            
            // Fetch ALL remaining pages in parallel to search entire database
            if (users.length > 0) {
              const totalPages = pagination?.totalPages || Math.ceil((pagination?.total || users.length) / params.limit);
              const allUsers = [...users];
              
              // Fetch ALL pages, not just 10 - search entire database
              if (totalPages > 1) {
                console.log('[ExploreTab] 📄 Fetching ALL', totalPages - 1, 'additional pages to search entire database');
                const pagePromises = [];
                for (let page = 2; page <= totalPages; page++) {
                  pagePromises.push(
                    globalApiClient.get('/network/users', { params: { ...params, page, limit: 200 } })
                      .then((nextResponse) => {
                        const nextResponseData = nextResponse.data?.data || nextResponse.data;
                        return nextResponseData?.data || nextResponseData || [];
                      })
                      .catch((err) => {
                        console.warn('[ExploreTab] ⚠️ Error fetching page', page, ':', err);
                        return [];
                      })
                  );
                }
                
                const pageResults = await Promise.all(pagePromises);
                pageResults.forEach((nextUsers) => {
                  if (Array.isArray(nextUsers) && nextUsers.length > 0) {
                    allUsers.push(...nextUsers);
                  }
                });
                
                console.log('[ExploreTab] ✅ Fallback: Fetched ALL', totalPages, 'pages, total users:', allUsers.length, '(entire database)');
                users = allUsers;
              } else {
                console.log('[ExploreTab] ✅ Fallback: All users fetched in single page, total:', users.length);
              }
            }
            
            return { users, hasMore: false };
          }
        }
        
        // When not searching, use normal pagination
        console.log('[ExploreTab] 📄 Fetching users, page:', currentPage);
        const params: any = { 
          limit: 50,
          page: currentPage,
        };
        
        const response = await globalApiClient.get('/network/users', { params });
        const responseData = response.data?.data || response.data;
        let users = responseData?.data || responseData || [];
        const pagination = response.data?.data?.pagination || response.data?.pagination || {};
        
        // Determine if there's a next page (only when not searching)
        const hasMore = isSearching ? false : (
          pagination?.hasNextPage !== false && 
          pagination?.totalPages ? currentPage < pagination.totalPages :
          users.length === params.limit
        );
        
        console.log('[ExploreTab] ✅ Received users:', {
          count: Array.isArray(users) ? users.length : 0,
          page: currentPage,
          isSearching,
          hasMore,
          hasPagination: !!pagination,
        });
        
        // Log data structure for debugging - especially check for interests
        if (users.length > 0 && __DEV__ && currentPage === 1) {
          const sampleUser = users[0];
          const sampleStudentProfile = sampleUser?.studentProfile;
          const sampleInterests = sampleStudentProfile?.interestHobbies || 
                                 sampleStudentProfile?.interests || 
                                 sampleUser?.interestHobbies ||
                                 sampleUser?.interests ||
                                 [];
          console.log('[ExploreTab] 📊 Sample user data structure from API:', {
            hasStudentProfile: !!sampleStudentProfile,
            studentProfileIsEmpty: sampleStudentProfile && Object.keys(sampleStudentProfile).length === 0,
            hasEducation: !!(sampleStudentProfile?.education?.length),
            hasExperience: !!(sampleStudentProfile?.experience?.length),
            hasInterests: Array.isArray(sampleInterests) && sampleInterests.length > 0,
            interestsValue: sampleInterests,
            interestsLocation: sampleStudentProfile?.interestHobbies ? 'interestHobbies' : 
                              sampleStudentProfile?.interests ? 'interests' :
                              sampleUser?.interestHobbies ? 'userData.interestHobbies' :
                              sampleUser?.interests ? 'userData.interests' : 'NOT FOUND',
            hasSkills: !!(sampleStudentProfile?.technicalSkills?.length || sampleStudentProfile?.softSkills?.length),
            educationArrayLength: sampleStudentProfile?.education?.length || 0,
            userKeys: Object.keys(sampleUser || {}),
            studentProfileKeys: sampleStudentProfile ? Object.keys(sampleStudentProfile) : [],
            pagination: pagination,
          });
        }
        
        return {
          users: Array.isArray(users) ? users : [],
          hasMore: hasMore,
        };
      } catch (err: any) {
        console.error('[ExploreTab] ❌ Error fetching users:', err);
        console.error('[ExploreTab] Error details:', {
          message: err?.message,
          response: err?.response?.data,
          status: err?.response?.status,
        });
        return { users: [], hasMore: false };
      }
    },
    enabled: !!user?.id,
    retry: 1,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    staleTime: 0, // Always fetch fresh data
  });

  // Log errors
  useEffect(() => {
    if (error) {
      console.error('[ExploreTab] ❌ Query error:', error);
    }
  }, [error]);

  // Don't reset pagination when search/filter changes - we do client-side filtering
  // Only reset when explicitly needed (like on refresh)

  // Reset pagination when search query changes
  useEffect(() => {
    if (debouncedSearchQuery !== undefined) {
      setCurrentPage(1);
      setAllLoadedUsers([]);
      setHasMorePages(true);
      setIsLoadingMore(false);
      setDisplayedUsersCount(100); // Reset displayed count when search changes
    }
  }, [debouncedSearchQuery]);

  // Accumulate users from all pages
  useEffect(() => {
    const isSearching = debouncedSearchQuery.trim().length > 0;
    
    console.log('[ExploreTab] 📦 Processing page data:', {
      hasData: !!currentPageData,
      usersCount: currentPageData?.users?.length || 0,
      currentPage: currentPage,
      hasMore: currentPageData?.hasMore,
      searchQuery: debouncedSearchQuery,
      isSearching,
    });
    
    if (currentPageData?.users && Array.isArray(currentPageData.users)) {
      if (isSearching || currentPage === 1) {
        // When searching, we fetch all users at once, so always reset
        // When not searching, reset on first page
        console.log('[ExploreTab] 🔄 Resetting users list with', currentPageData.users.length, 'users', isSearching ? '(all users for search)' : '(page 1)');
        setAllLoadedUsers(currentPageData.users);
        // When searching, we've fetched all users, so no more pages
        setHasMorePages(isSearching ? false : (currentPageData.hasMore ?? true));
      } else {
        // Append new users (avoid duplicates) - only when not searching
        setAllLoadedUsers((prev) => {
          const existingIds = new Set(prev.map((u: any) => u?.id).filter(Boolean));
          const newUsers = currentPageData.users.filter((u: any) => u?.id && !existingIds.has(u.id));
          console.log('[ExploreTab] ➕ Appending', newUsers.length, 'new users (prev:', prev.length, ')');
          return [...prev, ...newUsers];
        });
        setHasMorePages(currentPageData.hasMore ?? true);
      }
      setIsLoadingMore(false);
    } else if (currentPageData && (isSearching || currentPage === 1)) {
      // If we got empty data on page 1 or when searching, clear the list
      console.log('[ExploreTab] ⚠️ Empty data, clearing list', isSearching ? '(search)' : '(page 1)');
      setAllLoadedUsers([]);
      setHasMorePages(false);
      setIsLoadingMore(false);
    }
  }, [currentPageData, currentPage, debouncedSearchQuery]);

  const allUsersData = allLoadedUsers;
  
  // Track if current data came from backend search (to skip redundant client-side search filtering)
  const isFromBackendSearch = useMemo(() => {
    return currentPageData?.fromBackendSearch || false;
  }, [currentPageData?.fromBackendSearch]);

  // Create a map of user IDs from connections (which have full profile data)
  // Note: The /network/users/{userId} endpoint doesn't exist, so we only use connection data
  const connectionsProfileMap = useMemo(() => {
    const map = new Map();
    if (myConnections && Array.isArray(myConnections)) {
      myConnections.forEach((conn: any) => {
        const partner = conn.partner || (conn.requesterId === user?.id ? conn.receiver : conn.requester);
        if (partner?.id) {
          // Store the full partner object which includes complete studentProfile
          // Even if studentProfile is empty, we still store it to override search results
          map.set(partner.id, partner);
        }
      });
      if (__DEV__ && map.size > 0) {
        const samplePartner = Array.from(map.values())[0] as any;
        console.log('[ExploreTab] 📚 Connections profile map:', {
          totalConnections: myConnections.length,
          mapSize: map.size,
          samplePartner: {
            id: samplePartner?.id,
            hasStudentProfile: !!samplePartner?.studentProfile,
            studentProfileKeys: samplePartner?.studentProfile ? Object.keys(samplePartner.studentProfile) : [],
            hasInterests: !!(samplePartner?.studentProfile?.interestHobbies?.length || samplePartner?.studentProfile?.interests?.length),
            interests: samplePartner?.studentProfile?.interestHobbies || samplePartner?.studentProfile?.interests || [],
          },
        });
      }
    }
    return map;
  }, [myConnections, user?.id]);

  // Use only connection profiles (the /network/users/{userId} endpoint doesn't exist)
  const fullProfilesMap = connectionsProfileMap;

  // Refetch when component mounts or when user becomes available
  useEffect(() => {
    if (user?.id && (!allUsersData || allUsersData.length === 0) && !isLoading) {
      // Only refetch if we don't have data and we're not already loading
      refetch();
    }
  }, [user?.id]);

  // Load more users when scrolling near the end
  // When searching: load next batch of displayed users (100 more)
  // When not searching: load next page from API
  const handleLoadMore = useCallback(() => {
    const isSearching = debouncedSearchQuery.trim().length > 0;
    
    if (isSearching) {
      // When searching, we already have all users loaded, just show more
      // Get total count from sortedUsers (which has the filtered count after client-side filtering)
      // sortedUsers is memoized and contains { users: [...], totalCount: number }
      const sortedUsersData = Array.isArray(sortedUsers) ? { users: sortedUsers, totalCount: sortedUsers.length } : (sortedUsers || {});
      const totalFiltered = sortedUsersData?.totalCount || allLoadedUsers.length;
      
      if (displayedUsersCount < totalFiltered && !isLoadingMore) {
        setIsLoadingMore(true);
        // Load next batch after a short delay to prevent UI blocking
        setTimeout(() => {
          setDisplayedUsersCount((prev) => Math.min(prev + DISPLAY_BATCH_SIZE, totalFiltered));
          setIsLoadingMore(false);
        }, 100);
      }
    } else {
      // When not searching, load next page from API
      if (hasMorePages && !isLoadingMore && !isLoading) {
        setIsLoadingMore(true);
        setCurrentPage((prev) => prev + 1);
      }
    }
  }, [hasMorePages, isLoadingMore, isLoading, debouncedSearchQuery, displayedUsersCount, sortedUsers, allLoadedUsers.length, DISPLAY_BATCH_SIZE]);
  
  // Ensure allUsersData is always an array
  const safeAllUsersData = Array.isArray(allUsersData) ? allUsersData : [];

  // Fetch my connections to determine connection status
  const { data: myConnections } = useQuery({
    queryKey: ['my-network', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/network/connections');
        const data = response.data?.data || response.data;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        console.error('Error fetching connections:', err);
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Fetch sent connection requests to check pending status
  const { data: connectionRequests } = useQuery({
    queryKey: ['connection-requests', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/network/requests');
        const data = response.data?.data || response.data;
        return {
          received: Array.isArray(data?.received) ? data.received : [],
          sent: Array.isArray(data?.sent) ? data.sent : [],
        };
      } catch (err) {
        console.error('Error fetching connection requests:', err);
        return { received: [], sent: [] };
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Create a set of connected user IDs
  const connectedUserIds = new Set(
    (myConnections || []).map((conn: any) => {
      const partner = conn.partner || (conn.requesterId === user?.id ? conn.receiver : conn.requester);
      return partner?.id;
    }).filter(Boolean)
  );

  // Create a set of user IDs with pending sent requests
  const pendingSentUserIds = new Set(
    (connectionRequests?.sent || []).map((request: any) => {
      return request?.receiver?.id || request?.receiverId;
    }).filter(Boolean)
  );

  // Send connection request mutation
  const sendRequestMutation = useMutation({
    mutationFn: async (receiverId: string) => {
      const response = await globalApiClient.post('/network/request', { receiverId });
      return response.data.data || response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-network'] });
    },
  });

  // Accept connection request mutation
  const acceptRequestMutation = useMutation({
    mutationFn: (connectionId: string) =>
      globalApiClient.post(`/network/connections/${connectionId}/accept`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-network'] });
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
    },
  });

  // Decline connection request mutation
  const declineRequestMutation = useMutation({
    mutationFn: (connectionId: string) =>
      globalApiClient.post(`/network/connections/${connectionId}/decline`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    setCurrentPage(1);
    setAllLoadedUsers([]);
    setHasMorePages(true);
    setIsLoadingMore(false);
    setDisplayedUsersCount(100); // Reset displayed count on refresh
    // Reset query to page 1
    await refetch();
    setRefreshing(false);
  };

  // Memoize getUserDisplayName to avoid recreating on every render
  const getUserDisplayName = useCallback((userData: any) => {
    try {
      if (!userData) return 'User';
      if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
        return `${userData.studentProfile.firstName} ${userData.studentProfile.lastName}`;
      }
      if (userData?.email && typeof userData.email === 'string') {
        return userData.email.split('@')[0] || 'User';
      }
      return 'User';
    } catch (err) {
      console.error('Error getting user display name:', err);
      return 'User';
    }
  }, []);

  // Memoize getUserInitials to avoid recreating on every render
  const getUserInitials = useCallback((userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName.charAt(0)}${userData.studentProfile.lastName.charAt(0)}`.toUpperCase();
    }
    return (userData?.email?.charAt(0) || 'U').toUpperCase();
  }, []);

  // Memoize getConnectionStatus to avoid recreating on every render
  const getConnectionStatus = useCallback((userData: any) => {
    if (!userData || !userData.id) {
      return 'none';
    }
    if (connectedUserIds.has(userData.id)) {
      return 'connected';
    }
    // Check if we've sent a request to this user
    if (pendingSentUserIds.has(userData.id)) {
      return 'pending_sent';
    }
    const connection = userData.connection;
    if (connection) {
      if (connection.status === 'PENDING') {
        return connection.requesterId === user?.id ? 'pending_sent' : 'pending_received';
      }
    }
    return 'none';
  }, [myConnections, connectionRequests, user?.id]);

  const handleConnect = useCallback((userData: any) => {
    const status = getConnectionStatus(userData);
    const isConnectingThisUser = connectingUserId === userData.id;
    
    // Prevent multiple simultaneous requests
    if (isConnectingThisUser || sendRequestMutation.isPending) {
      return;
    }

    if (status === 'none') {
      setConnectingUserId(userData.id);
      sendRequestMutation.mutate(userData.id, {
        onSuccess: () => {
          // Invalidate queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['all-users'] });
          queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
          queryClient.invalidateQueries({ queryKey: ['my-network'] });
        },
        onError: (error) => {
          console.error('Error sending connection request:', error);
        },
        onSettled: () => {
          setConnectingUserId(null);
        },
      });
    } else if (status === 'connected') {
      const parentNav = navigation.getParent();
      if (parentNav) {
        parentNav.navigate('Chat', { userId: userData.id });
      }
    }
  }, [navigation, sendRequestMutation, connectingUserId, queryClient, getConnectionStatus]);

  // Get current user profile for sorting
  const { data: currentUserProfile } = useQuery({
    queryKey: ['my-profile', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/profiles/me');
        return response.data.data || response.data;
      } catch (error) {
        return null;
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Memoize sorted users to avoid re-sorting on every render
  const sortedUsers = useMemo(() => {
    // If data came from backend search, backend already filtered by search query
    // We only need to apply activeFilter if set, not search query again
    const shouldSkipClientSearch = isFromBackendSearch && debouncedSearchQuery.trim().length > 0;
    try {
      const safeAllUsersData = allUsersData || [];
      if (!Array.isArray(safeAllUsersData) || safeAllUsersData.length === 0) {
        if (__DEV__) {
          console.log('[ExploreTab] ⚠️ No users data available');
        }
        return [];
      }

      // Filter with better error handling
      let safeData = safeAllUsersData.filter((userData: any) => {
        try {
          return userData && userData.id && userData.id !== user?.id;
        } catch (err) {
          console.error('Error filtering user data:', err);
          return false;
        }
      });
      
      if (__DEV__) {
        console.log('[ExploreTab] 📊 Initial filtering:', {
          totalUsers: safeAllUsersData.length,
          afterFiltering: safeData.length,
          searchQuery: searchQuery.trim(),
          activeFilter,
        });
      }

    // Apply client-side filtering for search query and activeFilter
    // Backend search may only search names/emails, so we also filter client-side
    // to search through interests, skills, education, address, etc.
    if (searchQuery.trim() || activeFilter) {
      const query = searchQuery.toLowerCase().trim();
      if (__DEV__) {
        // Reset debug counter for new search
        if (window._exploreTabDebugCount !== undefined) {
          window._exploreTabDebugCount = 0;
        }
        console.log('[ExploreTab] 🔍 Applying client-side filter:', { 
          searchQuery, 
          activeFilter, 
          totalUsers: safeData.length,
          queryLength: query.length,
        });
      }
      safeData = safeData.filter((userData: any) => {
        try {
          if (!userData) return false;
          
          // Merge full profile data from connections if available (has complete studentProfile)
          const fullProfile = fullProfilesMap.get(userData.id);
          const enrichedUserData = fullProfile ? {
            ...userData,
            ...fullProfile,
            // Keep connection status from search results
            connection: userData.connection,
          } : userData;
          
          // Extract studentProfile - check multiple locations (same as UserProfileCard)
          const studentProfile = enrichedUserData?.studentProfile || 
                                enrichedUserData?.profile?.studentProfile || 
                                userData?.studentProfile ||
                                userData?.profile?.studentProfile ||
                                {};
          
          // Education data - ensure they're strings before calling toLowerCase
          const educationArray = studentProfile?.education || enrichedUserData?.studentProfile?.education || [];
          const educationText = educationArray.map((edu: any) => {
            const college = String(edu?.college || edu?.schoolInstituteCollege || '').toLowerCase();
            const course = String(edu?.course || edu?.courseSubjects || '').toLowerCase();
            const board = String(edu?.boardUniversity || '').toLowerCase();
            const level = String(edu?.level || '').toLowerCase();
            return `${college} ${course} ${board} ${level}`;
          }).join(' ').toLowerCase();
          
          // Address data - handle both string and object formats
          let nativeAddressText = '';
          let currentAddressText = '';
          
          // Native address - check multiple locations and handle object/string
          const nativeAddress = studentProfile?.nativeAddress || 
                               enrichedUserData?.studentProfile?.nativeAddress ||
                               userData?.nativeAddress || 
                               userData?.profile?.studentProfile?.nativeAddress;
          if (typeof nativeAddress === 'object' && nativeAddress !== null) {
            nativeAddressText = [
              nativeAddress.city || nativeAddress.cityVillage || '',
              nativeAddress.district || '',
              nativeAddress.state || '',
              nativeAddress.address || ''
            ].filter(Boolean).join(' ').toLowerCase();
          } else {
            nativeAddressText = String(nativeAddress || '').toLowerCase();
          }
          
          // Current address - check multiple locations and handle object/string
          const currentAddress = studentProfile?.currentAddress || 
                                enrichedUserData?.studentProfile?.currentAddress ||
                                userData?.currentAddress || 
                                userData?.profile?.studentProfile?.currentAddress;
          if (typeof currentAddress === 'object' && currentAddress !== null) {
            currentAddressText = [
              currentAddress.city || currentAddress.cityVillage || '',
              currentAddress.district || '',
              currentAddress.state || '',
              currentAddress.address || ''
            ].filter(Boolean).join(' ').toLowerCase();
          } else {
            currentAddressText = String(currentAddress || '').toLowerCase();
          }
          
          const addressText = `${nativeAddressText} ${currentAddressText}`.toLowerCase();
          
          // Job/Experience data - check multiple locations
          const role = String(
            studentProfile?.role || 
            enrichedUserData?.studentProfile?.role ||
            userData?.role || 
            ''
          ).toLowerCase();
          const company = String(
            studentProfile?.company || 
            enrichedUserData?.studentProfile?.company ||
            userData?.company || 
            ''
          ).toLowerCase();
          
          // Experience array - search through all experience entries
          const experienceArray = studentProfile?.experience || enrichedUserData?.studentProfile?.experience || [];
          const experienceText = experienceArray.map((exp: any) => {
            const expCompany = String(exp?.companyName || '').toLowerCase();
            const expRole = String(exp?.designation || '').toLowerCase();
            const expDept = String(exp?.department || '').toLowerCase();
            const expLocation = String(exp?.location || '').toLowerCase();
            const expAbout = String(exp?.aboutRole || '').toLowerCase();
            return `${expCompany} ${expRole} ${expDept} ${expLocation} ${expAbout}`;
          }).join(' ').toLowerCase();
          
          const jobText = `${role} ${company} ${experienceText}`.toLowerCase();
          
          // Skills data - check multiple locations (same as UserProfileCard)
          // Prioritize enriched data, then fallback to userData
          const technicalSkills = (Array.isArray(enrichedUserData?.studentProfile?.technicalSkills) ? enrichedUserData.studentProfile.technicalSkills :
                                  Array.isArray(studentProfile?.technicalSkills) ? studentProfile.technicalSkills : 
                                  Array.isArray(userData?.technicalSkills) ? userData.technicalSkills :
                                  Array.isArray(userData?.profile?.studentProfile?.technicalSkills) ? userData.profile.studentProfile.technicalSkills :
                                  [])
            .map((s: any) => String(s || '').toLowerCase())
            .filter((s: string) => s.length > 0)
            .join(' ');
          const softSkills = (Array.isArray(enrichedUserData?.studentProfile?.softSkills) ? enrichedUserData.studentProfile.softSkills :
                             Array.isArray(studentProfile?.softSkills) ? studentProfile.softSkills :
                             Array.isArray(userData?.softSkills) ? userData.softSkills :
                             Array.isArray(userData?.profile?.studentProfile?.softSkills) ? userData.profile.studentProfile.softSkills :
                             [])
            .map((s: any) => String(s || '').toLowerCase())
            .filter((s: string) => s.length > 0)
            .join(' ');
          const generalSkills = (Array.isArray(enrichedUserData?.studentProfile?.professionalSkills) ? enrichedUserData.studentProfile.professionalSkills :
                                Array.isArray(studentProfile?.professionalSkills) ? studentProfile.professionalSkills :
                                Array.isArray(userData?.professionalSkills) ? userData.professionalSkills :
                                Array.isArray(userData?.profile?.studentProfile?.professionalSkills) ? userData.profile.studentProfile.professionalSkills :
                                [])
            .map((s: any) => String(s || '').toLowerCase())
            .filter((s: string) => s.length > 0)
            .join(' ');
          const skillsText = `${technicalSkills} ${softSkills} ${generalSkills}`.toLowerCase();
          
          // Interests data - check ALL possible locations (same as UserProfileCard)
          // Check in this order: enriched data > studentProfile > userData root > profile nested
          let interestsArray: any[] = [];
          
          // First check enriched data (from connections - most complete)
          if (enrichedUserData?.studentProfile?.interestHobbies) {
            interestsArray = enrichedUserData.studentProfile.interestHobbies;
          } else if (enrichedUserData?.studentProfile?.interests) {
            interestsArray = enrichedUserData.studentProfile.interests;
          }
          // Then check original studentProfile
          else if (studentProfile?.interestHobbies) {
            interestsArray = studentProfile.interestHobbies;
          } else if (studentProfile?.interests) {
            interestsArray = studentProfile.interests;
          }
          // Then check userData root level
          else if (userData?.interestHobbies) {
            interestsArray = userData.interestHobbies;
          } else if (userData?.interests) {
            interestsArray = userData.interests;
          }
          // Then check nested profile
          else if (userData?.profile?.studentProfile?.interestHobbies) {
            interestsArray = userData.profile.studentProfile.interestHobbies;
          } else if (userData?.profile?.studentProfile?.interests) {
            interestsArray = userData.profile.studentProfile.interests;
          }
          // Also check enrichedUserData root level
          else if (enrichedUserData?.interestHobbies) {
            interestsArray = enrichedUserData.interestHobbies;
          } else if (enrichedUserData?.interests) {
            interestsArray = enrichedUserData.interests;
          }
          
          // Convert to searchable string
          // Handle both array and comma-separated string formats
          let interests = '';
          if (Array.isArray(interestsArray) && interestsArray.length > 0) {
            interests = interestsArray
              .map((i: any) => String(i || '').toLowerCase().trim())
              .filter((i: string) => i.length > 0)
              .join(' ');
          } else if (typeof interestsArray === 'string' && interestsArray.trim()) {
            // Handle comma-separated string
            interests = interestsArray
              .split(',')
              .map((i: string) => i.toLowerCase().trim())
              .filter((i: string) => i.length > 0)
              .join(' ');
          }
          
          // Extract user data for search - check multiple locations for name
          const firstName = String(
            studentProfile?.firstName || 
            enrichedUserData?.studentProfile?.firstName ||
            enrichedUserData?.firstName ||
            userData?.firstName || 
            ''
          ).toLowerCase();
          const lastName = String(
            studentProfile?.lastName || 
            enrichedUserData?.studentProfile?.lastName ||
            enrichedUserData?.lastName ||
            userData?.lastName || 
            ''
          ).toLowerCase();
          
          // Email - check multiple locations
          const email = String(
            enrichedUserData?.email || 
            userData?.email || 
            ''
          ).toLowerCase();
          
          // Also extract email username part for better matching
          const emailUsername = email.split('@')[0] || '';
          
          // Build fullName
          let fullName = `${firstName} ${lastName}`.trim();
          if (!fullName && emailUsername) {
            fullName = emailUsername;
          }
          
          // Self Intro - searchable field
          const selfIntro = String(
            studentProfile?.selfIntro || 
            enrichedUserData?.selfIntro ||
            userData?.selfIntro || 
            userData?.profile?.studentProfile?.selfIntro || 
            ''
          ).toLowerCase();
          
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
          
          // If there's a search query (but no active filter), search across ALL fields
          // Skip client-side search filtering if results came from backend search (backend already filtered)
          if (query && !shouldSkipClientSearch) {
            // Search across ALL fields including name, email, interests, skills, education, etc.
            const userId = String(userData?.id || '').toLowerCase();
            const mobile = String(userData?.mobile || enrichedUserData?.mobile || '').toLowerCase();
            
            const matchesFullName = fullName.includes(query);
            const matchesEmail = email.includes(query);
            const matchesEmailUsername = emailUsername.includes(query);
            const matchesEducation = educationText.includes(query);
            const matchesAddress = addressText.includes(query);
            const matchesJob = jobText.includes(query);
            const matchesSkills = skillsText.includes(query);
            const matchesInterests = interests.includes(query);
            const matchesSelfIntro = selfIntro.includes(query);
            const matchesUserId = userId.includes(query);
            const matchesMobile = mobile.includes(query);
            
            const matchesSearch = 
              matchesFullName ||
              matchesEmail ||
              matchesEmailUsername ||
              matchesEducation ||
              matchesAddress ||
              matchesJob ||
              matchesSkills ||
              matchesInterests ||
              matchesSelfIntro ||
              matchesUserId ||
              matchesMobile;
            
            return matchesSearch;
          }
          
          // If using backend search, backend already filtered by search query, so just return true
          // (activeFilter will be applied separately if set)
          if (query && shouldSkipClientSearch) {
            return true; // Backend already filtered, just apply activeFilter if set
          }
          
          // If there's an active filter but no query, show users that have that field filled
          if (activeFilter) {
            switch (activeFilter) {
              case 'skills':
                return skillsText.length > 0;
              case 'interests':
                return interests.length > 0;
              case 'education':
                return educationText.length > 0;
              case 'address':
                return addressText.length > 0;
              case 'job':
                return jobText.length > 0;
              default:
                return true;
            }
          }
          
          // If there's no search query and no filter, show all users
          return true;
        } catch (err) {
          console.error('Error filtering user:', err);
          return false;
        }
      });
    }

    // Get current user's type and status for sorting
    const currentUserType = currentUserProfile?.userType || user?.userType;
    const currentUserStatus = currentUserProfile?.studentProfile?.userStatus || user?.userStatus;

    // Helper function to check if user has completed profile
    // A completed profile should have: name, education, and at least skills or interests
    const hasCompletedProfile = (userData: any) => {
      const studentProfile = userData?.studentProfile || {};
      
      // Check for name (firstName and lastName)
      const hasName = !!(studentProfile?.firstName && studentProfile?.lastName);
      
      // Check for education data
      const hasEducation = !!(studentProfile?.education && Array.isArray(studentProfile.education) && studentProfile.education.length > 0);
      
      // Check for skills
      const technicalSkills = studentProfile?.technicalSkills || [];
      const softSkills = studentProfile?.softSkills || [];
      const professionalSkills = studentProfile?.professionalSkills || [];
      const hasSkills = (Array.isArray(technicalSkills) && technicalSkills.length > 0) ||
                       (Array.isArray(softSkills) && softSkills.length > 0) ||
                       (Array.isArray(professionalSkills) && professionalSkills.length > 0);
      
      // Check for interests
      const interests = studentProfile?.interestHobbies || studentProfile?.interests || [];
      const hasInterests = Array.isArray(interests) && interests.length > 0;
      
      // Profile is considered completed if it has name, education, and at least skills or interests
      return hasName && hasEducation && (hasSkills || hasInterests);
    };

    // Helper function to check if user has rich profile (skills, interests, etc.)
    // This is a less strict check than completed profile
    const hasRichProfile = (userData: any) => {
      const studentProfile = userData?.studentProfile || {};
      const technicalSkills = studentProfile?.technicalSkills || [];
      const softSkills = studentProfile?.softSkills || [];
      const professionalSkills = studentProfile?.professionalSkills || [];
      const interests = studentProfile?.interestHobbies || studentProfile?.interests || [];
      const hasSkills = (Array.isArray(technicalSkills) && technicalSkills.length > 0) ||
                       (Array.isArray(softSkills) && softSkills.length > 0) ||
                       (Array.isArray(professionalSkills) && professionalSkills.length > 0);
      const hasInterests = Array.isArray(interests) && interests.length > 0;
      return hasSkills || hasInterests;
    };

    // Helper function to determine user category
    const getUserCategory = (userData: any) => {
      const userType = userData?.userType;
      const userStatus = userData?.studentProfile?.userStatus || userData?.userStatus;
      
      if (userType === 'FACULTY') {
        return 'faculty';
      } else if (userType === 'STUDENT') {
        if (userStatus === 'WORKING_PROFESSIONAL') {
          return 'working_professional';
        } else {
          return 'student';
        }
      }
      return 'other';
    };

    // Determine priority category based on current user
    let priorityCategory = 'student';
    if (currentUserType === 'FACULTY') {
      priorityCategory = 'faculty';
    } else if (currentUserType === 'STUDENT' && currentUserStatus === 'WORKING_PROFESSIONAL') {
      priorityCategory = 'working_professional';
    } else if (currentUserType === 'STUDENT') {
      priorityCategory = 'student';
    }

                // Log filtered results
                if (__DEV__ && activeFilter) {
                  console.log('[ExploreTab] ✅ Filtered results:', {
                    totalBeforeFilter: allUsersData?.length || 0,
                    totalAfterFilter: safeData.length,
                    activeFilter,
                  });
                }

    // Limit displayed results to prevent UI freezing (show 100 at a time, load more when scrolling)
    // This prevents crashes when there are too many search results
    const MAX_DISPLAYED_USERS = DISPLAY_BATCH_SIZE;
    const totalFilteredCount = safeData.length;
    // Show only the first displayedUsersCount users (starts at 100, increases by 100 when scrolling)
    const limitedData = safeData.slice(0, displayedUsersCount);
    
    // Sort users: completed profiles first, then rich profiles, then priority category
    const sortedLimitedData = [...limitedData].sort((a: any, b: any) => {
      const categoryA = getUserCategory(a);
      const categoryB = getUserCategory(b);
      const hasCompletedProfileA = hasCompletedProfile(a);
      const hasCompletedProfileB = hasCompletedProfile(b);
      const hasRichProfileA = hasRichProfile(a);
      const hasRichProfileB = hasRichProfile(b);
      
      // Completed profiles always on top (have name, education, and skills/interests)
      if (hasCompletedProfileA && !hasCompletedProfileB) {
        return -1;
      }
      if (hasCompletedProfileB && !hasCompletedProfileA) {
        return 1;
      }
      
      // Then rich profiles (have skills or interests but may be missing name/education)
      if (hasRichProfileA && !hasRichProfileB) {
        return -1;
      }
      if (hasRichProfileB && !hasRichProfileA) {
        return 1;
      }
      
      // Then priority category (Students see Students first, Working Professionals see Working Professionals first)
      if (categoryA === priorityCategory && categoryB !== priorityCategory) {
        return -1;
      }
      if (categoryB === priorityCategory && categoryA !== priorityCategory) {
        return 1;
      }
      
      // Within same category and completion status, prioritize rich profiles
      if (hasRichProfileA && !hasRichProfileB) {
        return -1;
      }
      if (hasRichProfileB && !hasRichProfileA) {
        return 1;
      }
      
      return 0;
    });
    
    // Return both sorted data and total count
    return { users: sortedLimitedData, totalCount: totalFilteredCount };
    } catch (err) {
      console.error('Error sorting users:', err);
      return { users: [], totalCount: 0 };
    }
  }, [allUsersData, user?.id, searchQuery, activeFilter, currentUserProfile?.userType, currentUserProfile?.studentProfile?.userStatus, getUserDisplayName, debouncedSearchQuery, fullProfilesMap, displayedUsersCount, DISPLAY_BATCH_SIZE, isFromBackendSearch]);


  // Safe search handler
  const handleSearchChange = useCallback((text: string) => {
    try {
      const safeText = text || '';
      setSearchQuery(safeText);
    } catch (err) {
      console.error('[ExploreTab] Error updating search query:', err);
      // Fallback: set empty string
      setSearchQuery('');
    }
  }, []);

  const renderSearchBar = () => {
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
    <View style={styles.container}>
      {/* Search Bar with Filters */}
      <View style={styles.searchWrapper}>
        {renderSearchBar()}
      </View>

      {/* Users List */}
      {error ? (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
          <Text style={styles.emptyText}>Error loading users</Text>
          <Text style={styles.emptySubtext}>Please try again</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : isLoading && allLoadedUsers.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          {__DEV__ && (
            <Text style={{ marginTop: 10, color: colors.textSecondary }}>
              Loading users... (Page {currentPage})
            </Text>
          )}
        </View>
      ) : (() => {
        // Use memoized sorted users
        const sortedUsersList = Array.isArray(sortedUsers) ? sortedUsers : (sortedUsers?.users || []);
        const totalCount = sortedUsers?.totalCount || sortedUsersList.length;
        const MAX_DISPLAYED_USERS = DISPLAY_BATCH_SIZE;
        
        // Calculate how many users to actually display (limited by displayedUsersCount)
        const usersToDisplay = sortedUsersList.slice(0, Math.min(displayedUsersCount, sortedUsersList.length));
        
        if (sortedUsersList.length === 0) {
          return (
            <ScrollView
              contentContainerStyle={styles.emptyListContainer}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
              <View style={styles.emptyContainer}>
                <Ionicons name="people-outline" size={64} color={colors.textTertiary} />
                <Text style={styles.emptyText}>
                  {searchQuery || activeFilter 
                    ? 'No users found matching your search' 
                    : 'No users found'}
                </Text>
                <Text style={styles.emptySubtext}>
                  {searchQuery || activeFilter
                    ? 'Try adjusting your search or filters'
                    : 'Start connecting with users'}
                </Text>
              </View>
            </ScrollView>
          );
        }
        
        return (
          <ScrollView
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            contentContainerStyle={styles.scrollContent}
            onScroll={({ nativeEvent }) => {
              const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
              const paddingToBottom = 20;
              const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;
              if (isCloseToBottom && !isLoadingMore && !isLoading) {
                handleLoadMore();
              }
            }}
            scrollEventThrottle={400}
            removeClippedSubviews={true}
          >
            {usersToDisplay.map((userData: any, index: number) => {
              // Ensure stable, unique key
              const stableKey = userData?.id 
                ? `user-${userData.id}` 
                : userData?.email 
                  ? `user-email-${userData.email}` 
                  : userData?.mobile 
                    ? `user-mobile-${userData.mobile}` 
                    : `user-index-${index}`;
              
              try {
                if (!userData || !userData.id) {
                  return null;
                }
                
                // Additional safety check to prevent crashes (shouldn't happen but safety first)
                if (index >= displayedUsersCount) {
                  return null; // Don't render beyond displayed count
                }
                
                // Enrich userData with full profile if available from connections
                // The search API may not return full studentProfile data, so we use connection data when available
                const fullProfile = fullProfilesMap.get(userData.id);
                
                // If we have full profile from connections, use it completely (it has all the data)
                // Otherwise, use whatever the search API returned
                let enrichedUserData;
                if (fullProfile) {
                  // Use the full profile data from connections (which has complete studentProfile)
                  enrichedUserData = {
                    ...fullProfile,
                    // Keep the connection status from search results if needed
                    connection: userData.connection,
                  };
                  
                  // Removed excessive logging for performance
                } else {
                  // Use search API data as-is (may have incomplete studentProfile)
                  enrichedUserData = {
                    ...userData,
                    // Ensure studentProfile exists (even if empty)
                    studentProfile: userData.studentProfile || {},
                  };
                  
                  // Removed excessive logging for performance
                }
                
                const status = getConnectionStatus(userData);
                const isConnecting = connectingUserId === userData.id;
                
                return (
                  <TouchableOpacity
                    key={stableKey}
                    style={styles.userCardWrapper}
                    onPress={() => {
                      // Navigate to full user card view with all data
                      const parentNav = navigation.getParent();
                      if (parentNav) {
                        parentNav.navigate('UserCardView', {
                          userId: userData.id,
                          userData: enrichedUserData, // Pass current data as initial data
                        });
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <UserProfileCard
                      userData={enrichedUserData}
                      connectionStatus={status}
                      onConnect={() => handleConnect(userData)}
                      onAccept={() => {
                        const connectionId = userData.connection?.id;
                        if (connectionId) {
                          acceptRequestMutation.mutate(connectionId);
                        }
                      }}
                      onDecline={() => {
                        const connectionId = userData.connection?.id;
                        if (connectionId) {
                          declineRequestMutation.mutate(connectionId);
                        }
                      }}
                      onChat={() => {
                        const parentNav = navigation.getParent();
                        if (parentNav) {
                          parentNav.navigate('Chat', { userId: userData.id });
                        }
                      }}
                      isConnecting={isConnecting}
                    />
                  </TouchableOpacity>
                );
              } catch (err) {
                console.error(`Error rendering user card at index ${index}:`, err);
                return null;
              }
            })}
            {/* Show message if results are limited */}
            {totalCount > displayedUsersCount && (
              <View style={styles.limitMessageContainer}>
                <Text style={styles.limitMessageText}>
                  Showing {usersToDisplay.length} of {totalCount} results. Scroll down to load more.
                </Text>
              </View>
            )}
            {isLoadingMore || isLoading ? (
              <View style={styles.loadMoreContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadMoreText}>
                  {debouncedSearchQuery.trim() ? 'Loading more results...' : 'Loading more users...'}
                </Text>
              </View>
            ) : !hasMorePages && sortedUsersList.length > 0 && displayedUsersCount >= totalCount ? (
              <View style={styles.loadMoreContainer}>
                <Text style={styles.loadMoreText}>No more users to load</Text>
              </View>
            ) : null}
          </ScrollView>
        );
      })()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyListContainer: {
    flexGrow: 1,
  },
  scrollContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: 0,
  },
  userCardWrapper: {
    paddingHorizontal: spacing.md,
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
  discoverCard: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderRadius: 20,
    padding: spacing.lg,
    backgroundColor: '#FFF8E1', // Light cream/beige background - same as My Network
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  discoverCardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  discoverAvatarContainer: {
    marginRight: spacing.md,
  },
  discoverAvatar: {
    width: 80,
    height: 80,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: colors.primary,
  },
  discoverAvatarPlaceholder: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.primary,
  },
  discoverAvatarText: {
    ...typography.heading,
    color: colors.white,
    fontSize: 28,
    fontWeight: typography.fontWeight.bold,
  },
  discoverUserInfo: {
    flex: 1,
    paddingTop: spacing.xs,
  },
  discoverUserName: {
    ...typography.heading,
    fontSize: 20,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  discoverInstitute: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 4,
  },
  discoverCourse: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 4,
  },
  discoverRole: {
    ...typography.body,
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 4,
  },
  discoverCompany: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textTertiary,
    marginBottom: spacing.sm,
  },
  discoverStat: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
    gap: spacing.xs / 2,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  discoverStatText: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  skillsSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  interestsSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  sectionLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textTertiary,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontWeight: typography.fontWeight.semiBold,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  skillTag: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  skillText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.black,
    fontWeight: typography.fontWeight.medium,
  },
  interestsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  interestTag: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  interestText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  connectButtonContainer: {
    marginTop: spacing.sm,
    alignItems: 'flex-end',
  },
  connectButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectButtonDisabled: {
    backgroundColor: colors.gray300,
    opacity: 0.6,
  },
  loadMoreContainer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  limitMessageContainer: {
    padding: spacing.md,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.primary + '20',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary + '40',
  },
  limitMessageText: {
    ...typography.body,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  retryButtonText: {
    ...typography.body,
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
  },
  connectButtonText: {
    ...typography.body,
    color: colors.black,
    fontSize: 14,
    fontWeight: typography.fontWeight.semiBold,
  },
  chatButton: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    gap: spacing.xs / 2,
  },
  chatButtonText: {
    ...typography.body,
    color: colors.white,
    fontSize: 14,
    fontWeight: typography.fontWeight.semiBold,
  },
  pendingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: colors.gray200,
    gap: spacing.xs / 2,
  },
  pendingButtonText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: typography.fontWeight.semiBold,
  },
  loadMoreContainer: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  loadMoreText: {
    ...typography.body,
    color: colors.textTertiary,
    fontSize: 12,
  },
});
