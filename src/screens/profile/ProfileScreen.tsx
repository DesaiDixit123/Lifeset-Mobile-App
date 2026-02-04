import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import { globalApiClient, uploadClient } from '../../services/api/client';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export default function ProfileScreen({ navigation }: any) {
  const { user, logout } = useAuthStore();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);

  // Fetch profile data
  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const response = await globalApiClient.get('/profiles/me');
      return response.data.data || response.data;
    },
    enabled: !!user?.id,
  });

  // Fetch profile completion
  const { data: profileCompletion } = useQuery({
    queryKey: ['profile-completion', user?.id],
    queryFn: async () => {
      const response = await globalApiClient.get('/profiles/me/completion');
      return response.data.data || response.data;
    },
    enabled: !!user?.id,
  });

  // Fetch connections count
  const { data: connectionsData } = useQuery({
    queryKey: ['my-connections', user?.id],
    queryFn: async () => {
      const response = await globalApiClient.get('/network/connections');
      return response.data.data || response.data || [];
    },
    enabled: !!user?.id,
  });

  // Fetch posts count - get only posts created by the current user
  const { data: postsData } = useQuery({
    queryKey: ['my-posts', user?.id],
    queryFn: async () => {
      try {
        if (!user?.id) {
          return { total: 0 };
        }
        
        // Get posts created by the current user
        // Use userId query parameter to filter posts by creator
        const response = await globalApiClient.get('/feeds', {
          params: {
            userId: user.id, // Filter by user ID to get only user's own posts
            limit: 1, // We only need the count, not the actual posts
            page: 1,
          },
        });
        
        if (__DEV__) {
          console.log('Posts count response:', {
            userId: user.id,
            responseData: response.data,
            pagination: response.data?.data?.pagination,
          });
        }
        
        const data = response.data.data || response.data;
        const total = data.pagination?.total || 0;
        
        if (__DEV__) {
          console.log('Posts count for user:', { userId: user.id, total });
        }
        
        return {
          total,
        };
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching posts count:', {
            error: error.message,
            response: error.response?.data,
            userId: user?.id,
          });
        }
        // If endpoint doesn't support userId filter, return 0
        return { total: 0 };
      }
    },
    enabled: !!user?.id,
  });

  // Calculate stats from real data
  const profileCompletionPercentage = profileCompletion?.completion || profileCompletion?.score || 0;
  const connectionsCount = Array.isArray(connectionsData) ? connectionsData.length : 0;
  const postsCount = postsData?.total || 0;

  const profileImage = profile?.studentProfile?.profileImage || profile?.profileImage || user?.profileImage;
  const firstName = profile?.studentProfile?.firstName || '';
  const lastName = profile?.studentProfile?.lastName || '';
  const displayName = firstName && lastName ? `${firstName} ${lastName}` : user?.email?.split('@')[0] || 'User';
  const initials = firstName && lastName
    ? `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
    : (user?.email?.charAt(0).toUpperCase() || 'U');

  // Upload profile picture mutation
  const uploadProfileImageMutation = useMutation({
    mutationFn: async (imageUrl: string) => {
      const response = await globalApiClient.post('/profiles/me/profile-image', { imageUrl });
      return response.data.data || response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['my-card'] });
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
    },
    onError: (error: any) => {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update profile picture');
    },
  });

  // Handle image picker
  const handleImagePicker = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need camera roll permissions to upload profile pictures');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true, // Get base64 as fallback option
      });

      if (!result.canceled && result.assets[0]) {
        setUploading(true);
        const asset = result.assets[0];
        const uri = asset.uri;
        const type = (asset as any).mimeType || (asset as any).type || 'image/jpeg';
        const filename = uri.split('/').pop() || `profile-${Date.now()}.jpg`;

        if (__DEV__) {
          console.log('📸 Starting profile picture upload:', {
            uri: uri.substring(0, 50) + '...',
            type,
            filename,
            assetWidth: asset.width,
            assetHeight: asset.height,
            assetSize: asset.fileSize,
          });
        }

        // Create FormData - React Native format
        const formData = new FormData();
        
        // Extract filename properly
        let finalFilename = filename || uri.split('/').pop() || `profile-${Date.now()}.jpg`;
        finalFilename = finalFilename.split('?')[0]; // Remove query params
        if (!finalFilename.includes('.')) {
          finalFilename = `${finalFilename}.jpg`;
        }
        
        // Get MIME type
        const mimeType = type || (finalFilename.toLowerCase().endsWith('.png') ? 'image/png' : 
                                 finalFilename.toLowerCase().endsWith('.gif') ? 'image/gif' :
                                 finalFilename.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');
        
        // Prepare file URI for React Native FormData
        // iOS: Remove file:// prefix
        // Android: Keep file:// or content:// as is
        let fileUri = uri;
        if (Platform.OS === 'ios') {
          fileUri = uri.replace(/^file:\/\//, '');
        }
        
        // Create file object - React Native FormData format
        const fileObject = {
          uri: fileUri,
          name: finalFilename,
          type: mimeType,
        };
        
        formData.append('file', fileObject as any);

        if (__DEV__) {
          const formDataParts = (formData as any)._parts;
          console.log('📦 FormData created:', {
            hasParts: !!formDataParts,
            partsCount: formDataParts?.length || 0,
            firstPart: formDataParts?.[0] ? {
              key: formDataParts[0][0],
              hasUri: !!formDataParts[0][1]?.uri,
              hasType: !!formDataParts[0][1]?.type,
              hasName: !!formDataParts[0][1]?.name,
            } : 'no parts',
            fileObject: fileObject,
          });
        }

        try {
          // Method 1: Try FormData upload first
          let imageUrl: string | null = null;
          let uploadMethod = 'formdata';
          
          try {
            if (__DEV__) {
              const formDataParts = (formData as any)._parts;
              console.log('📤 Method 1: Uploading via FormData to /files/upload...', {
                formDataKeys: formDataParts?.map((p: any) => p[0]) || 'no parts',
                hasFile: !!formDataParts?.find((p: any) => p[0] === 'file'),
                fileObject: fileObject,
                baseURL: uploadClient.defaults.baseURL,
              });
            }
            
            // Retry logic for network errors
            let uploadResponse;
            let lastError;
            const maxRetries = 2;
            
            for (let attempt = 0; attempt <= maxRetries; attempt++) {
              try {
                if (attempt > 0) {
                  if (__DEV__) {
                    console.log(`🔄 Retry attempt ${attempt} of ${maxRetries}...`);
                  }
                  await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
                }
                
                uploadResponse = await uploadClient.post('/files/upload', formData, {
                  headers: {},
                  timeout: 300000,
                });
                
                break;
              } catch (uploadError: any) {
                lastError = uploadError;
                
                if (uploadError.code === 'ERR_NETWORK' && attempt < maxRetries) {
                  if (__DEV__) {
                    console.log(`⚠️ Network error on attempt ${attempt + 1}, will retry...`);
                  }
                  continue;
                }
                
                throw uploadError;
              }
            }
            
            if (!uploadResponse) {
              throw lastError || new Error('Upload failed after retries');
            }

            if (__DEV__) {
              console.log('✅ FormData upload response:', {
                status: uploadResponse.status,
                data: uploadResponse.data,
              });
            }

            // Extract URL from response
            if (uploadResponse.data) {
              const response = uploadResponse.data;
              imageUrl = response?.data?.data?.url 
                || response?.data?.url 
                || response?.url
                || response?.data?.data?.data?.url
                || response?.data?.imageUrl
                || response?.imageUrl
                || (typeof response === 'string' ? response : null);
            }

            if (imageUrl) {
              if (__DEV__) {
                console.log('✅ FormData upload successful, got image URL:', imageUrl);
              }
            } else {
              throw new Error('No image URL in FormData upload response');
            }
          } catch (formDataError: any) {
            // If FormData upload fails, try base64 fallback
            if (__DEV__) {
              console.warn('⚠️ FormData upload failed, trying base64 fallback...', {
                error: formDataError.message,
                code: formDataError.code,
              });
            }
            
            // Method 2: Base64 fallback - use base64 from ImagePicker
            try {
              if (__DEV__) {
                console.log('📤 Method 2: Using base64 from ImagePicker...');
              }
              
              // Check if we have base64 data from ImagePicker
              if (!result.assets[0]?.base64) {
                throw new Error('Base64 data not available from ImagePicker');
              }
              
              const base64Data = result.assets[0].base64;
              const base64MimeType = result.assets[0].mimeType || mimeType;
              
              // Create data URL
              const dataUrl = `data:${base64MimeType};base64,${base64Data}`;
              
              if (__DEV__) {
                console.log('✅ Base64 conversion successful, size:', {
                  base64Length: base64Data.length,
                  dataUrlLength: dataUrl.length,
                  estimatedSizeKB: Math.round(dataUrl.length / 1024),
                });
              }
              
              // Check if base64 is too large (backend might have limits)
              // Most backends can handle up to 10MB base64 images
              const maxBase64Size = 10 * 1024 * 1024; // 10MB
              if (dataUrl.length > maxBase64Size) {
                throw new Error('Image is too large for base64 upload. Please try a smaller image.');
              }
              
              // Use base64 data URL directly as imageUrl
              imageUrl = dataUrl;
              uploadMethod = 'base64';
              
              if (__DEV__) {
                console.log('✅ Using base64 data URL as imageUrl');
              }
            } catch (base64Error: any) {
              if (__DEV__) {
                console.error('❌ Base64 fallback also failed:', base64Error);
              }
              // Re-throw the original FormData error with base64 error info
              throw new Error(`Upload failed: ${formDataError.message}. Base64 fallback also failed: ${base64Error.message}`);
            }
          }

          // Update profile with image URL (works for both FormData URL and base64)
          if (imageUrl) {
            if (__DEV__) {
              console.log(`✅ Upload successful via ${uploadMethod}, updating profile...`);
            }
            await uploadProfileImageMutation.mutateAsync(imageUrl);
          } else {
            throw new Error('No image URL available after all upload methods');
          }
        } catch (uploadError: any) {
          // Enhanced error logging
          const errorDetails = {
            message: uploadError.message,
            code: uploadError.code,
            response: uploadError.response ? {
              status: uploadError.response.status,
              statusText: uploadError.response.statusText,
              data: uploadError.response.data,
              headers: uploadError.response.headers,
            } : null,
            request: uploadError.request ? {
              path: uploadError.config?.url,
              method: uploadError.config?.method,
              baseURL: uploadError.config?.baseURL,
              hasAuth: !!uploadError.config?.headers?.Authorization,
              timeout: uploadError.config?.timeout,
              headers: Object.keys(uploadError.config?.headers || {}),
            } : null,
            networkError: uploadError.networkError,
            setupError: uploadError.setupError,
            userMessage: uploadError.userMessage,
            stack: uploadError.stack,
          };
          
          if (__DEV__) {
            console.error('❌ Upload error details:', JSON.stringify(errorDetails, null, 2));
            console.error('❌ Full error object:', uploadError);
            
            // Additional diagnostics for network errors
            if (uploadError.code === 'ERR_NETWORK' || uploadError.networkError) {
              console.error('🌐 Network Error Diagnostics:', {
                baseURL: uploadError.config?.baseURL,
                url: uploadError.config?.url,
                fullUrl: `${uploadError.config?.baseURL}${uploadError.config?.url}`,
                hasRequest: !!uploadError.request,
                hasResponse: !!uploadError.response,
                message: 'Request was made but no response received. This usually means:',
                possibleCauses: [
                  '1. Network connectivity issue - check WiFi/Mobile Data',
                  '2. Firewall blocking HTTP connections',
                  '3. DNS resolution failure',
                  '4. Server not accessible from your network',
                  '5. Mobile carrier blocking HTTP (try HTTPS if available)',
                ],
                suggestion: 'Try switching between WiFi and Mobile Data, or check if HTTPS is available',
              });
            }
          }
          
          let errorMessage = 'Failed to upload image. ';
          
          // More specific error messages
          if (uploadError.code === 'ERR_NETWORK' || uploadError.networkError) {
            errorMessage += 'Network error: Unable to connect to server.\n\n';
            if (uploadError.message?.includes('timeout')) {
              errorMessage += 'The request timed out. Please try:\n';
              errorMessage += '• Using a smaller image\n';
              errorMessage += '• Checking your connection\n';
              errorMessage += '• Switching between WiFi and Mobile Data';
            } else {
              errorMessage += 'Please try:\n';
              errorMessage += '• Check your internet connection\n';
              errorMessage += '• Switch between WiFi and Mobile Data\n';
              errorMessage += '• Ensure your network allows HTTP connections\n';
              errorMessage += '• Try again in a few moments';
            }
          } else if (uploadError.code === 'ECONNABORTED') {
            errorMessage += 'Request timed out. The image may be too large or your connection is slow. Please try a smaller image.';
          } else if (uploadError.response) {
            const status = uploadError.response.status;
            if (status === 413) {
              errorMessage += 'Image is too large. Maximum size is 10MB.';
            } else if (status === 400) {
              errorMessage += uploadError.response.data?.message || 'Invalid image format. Please use JPEG, PNG, GIF, or WebP.';
            } else if (status === 401) {
              errorMessage += 'Authentication failed. Please log in again.';
            } else if (status >= 500) {
              errorMessage += `Server error (${status}). Please try again later.`;
            } else {
              errorMessage += uploadError.response.data?.message || 
                             uploadError.response.data?.error?.message ||
                             `Server error (${status}): ${uploadError.response.statusText}`;
            }
          } else if (uploadError.userMessage) {
            errorMessage += uploadError.userMessage;
          } else {
            errorMessage += uploadError.message || 'Unknown error occurred.';
          }
          
          Alert.alert('Upload Error', errorMessage);
        }
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('❌ Image picker error:', error);
      }
      Alert.alert('Error', error.message || 'Failed to select image');
    } finally {
      setUploading(false);
    }
  };

  const menuItems = [
    { icon: '✏️', title: 'Complete Profile', screen: 'ProfileWizard' },
    { icon: '💳', title: 'My Card', screen: 'MyCard' },
    { icon: '📊', title: 'My Performance', screen: 'Performance' },
    { icon: '🎁', title: 'Refer & Earn', screen: 'Referral' },
    { icon: '⚙️', title: 'Settings', screen: 'Settings' },
    { icon: '📞', title: 'Help & Support', screen: 'HelpSupport' },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <TouchableOpacity
            style={styles.avatarWrapper}
            onPress={handleImagePicker}
            disabled={uploading}
          >
            {profileImage ? (
              <Image
                source={{ uri: profileImage }}
                style={styles.avatar}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
            {uploading ? (
              <View style={styles.uploadOverlay}>
                <ActivityIndicator size="small" color={colors.textInverse} />
              </View>
            ) : (
              <View style={styles.editIconContainer}>
                <Image 
                  source={require('../../../assets/icons/image-upload.png')}
                  style={{ width: 20, height: 20, tintColor: colors.textInverse }}
                  resizeMode="contain"
                />
              </View>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.name}>
          {firstName && lastName ? `${firstName}\u200A${lastName}` : displayName}
        </Text>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{Math.round(profileCompletionPercentage)}%</Text>
          <Text style={styles.statLabel}>Profile</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{connectionsCount}</Text>
          <Text style={styles.statLabel}>Connections</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{postsCount}</Text>
          <Text style={styles.statLabel}>Posts</Text>
        </View>
      </View>

      <View style={styles.menuContainer}>
        {menuItems.map((item, index) => (
          <TouchableOpacity
            key={index}
            style={styles.menuItem}
            onPress={() => {
              if (item.screen) {
                navigation.navigate(item.screen);
              } else if (item.onPress) {
                item.onPress();
              }
            }}
          >
            <Text style={styles.menuIcon}>{item.icon}</Text>
            <Text style={styles.menuTitle}>{item.title}</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={() => {
          logout();
          navigation.replace('Auth');
        }}
      >
        <Text style={styles.logoutButtonText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: spacing.md,
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    fontSize: 40,
    fontWeight: 'bold',
    color: colors.textInverse,
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: colors.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
  },
  uploadOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    marginTop: spacing.md,
    marginHorizontal: spacing.md,
    borderRadius: 16,
    padding: spacing.lg,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  menuContainer: {
    marginTop: spacing.md,
    marginHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuIcon: {
    fontSize: 24,
    marginRight: spacing.md,
    color: colors.primary,
  },
  menuTitle: {
    flex: 1,
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  logoutButton: {
    margin: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: spacing.md,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: colors.black,
    fontSize: 16,
    fontWeight: '600',
  },
});
