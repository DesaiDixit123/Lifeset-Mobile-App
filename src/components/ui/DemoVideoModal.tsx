/**
 * Demo Video Modal Component
 * Displays a demo video modal that opens videos in external browser
 */

import React from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface DemoVideoModalProps {
  visible: boolean;
  videoUrl: string | null;
  onClose: () => void;
  featureName?: string;
}

/**
 * Extract YouTube video ID from various URL formats
 */
const extractYouTubeVideoId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  
  return null;
};

/**
 * Check if URL is a YouTube URL
 */
const isYouTubeUrl = (url: string): boolean => {
  return url.includes('youtube.com') || url.includes('youtu.be');
};

/**
 * Get YouTube embed URL
 */
const getYouTubeEmbedUrl = (videoId: string): string => {
  // Use iframe embed with proper parameters
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent('https://lifeset.com')}&controls=1&showinfo=0`;
};

/**
 * Create YouTube iframe HTML (alternative approach)
 */
const createYouTubeIframeHTML = (videoId: string): string => {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; frame-src *;">
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          html, body {
            width: 100%;
            height: 100%;
            background: #000;
            overflow: hidden;
          }
          body {
            display: flex;
            justify-content: center;
            align-items: center;
          }
          iframe {
            width: 100%;
            height: 100%;
            border: none;
            background: #000;
          }
        </style>
      </head>
      <body>
        <iframe 
          src="https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&controls=1&showinfo=0"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
          style="width: 100%; height: 100%;">
        </iframe>
      </body>
    </html>
  `;
};

/**
 * Create HTML video player for direct video URLs
 */
const createVideoPlayerHTML = (videoUrl: string): string => {
  // Escape the URL to prevent XSS
  const escapedUrl = videoUrl.replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob:;">
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          html, body {
            width: 100%;
            height: 100%;
            background: #000;
            overflow: hidden;
          }
          body {
            display: flex;
            justify-content: center;
            align-items: center;
          }
          video {
            width: 100%;
            height: 100%;
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            background: #000;
          }
        </style>
      </head>
      <body>
        <video 
          id="videoPlayer"
          controls 
          autoplay 
          playsinline
          webkit-playsinline
          x5-playsinline
          preload="auto"
          style="width: 100%; height: 100%; background: #000;">
          <source src="${escapedUrl}" type="video/mp4">
          <source src="${escapedUrl}" type="video/webm">
          <source src="${escapedUrl}" type="video/ogg">
          Your browser does not support the video tag.
        </video>
        <script>
          (function() {
            var video = document.getElementById('videoPlayer');
            if (video) {
              video.addEventListener('loadeddata', function() {
                console.log('Video loaded successfully');
                try {
                  video.play().catch(function(err) {
                    console.log('Autoplay prevented:', err);
                  });
                } catch(e) {
                  console.log('Play error:', e);
                }
              });
              video.addEventListener('error', function(e) {
                console.error('Video error:', e);
                console.error('Video error code:', video.error ? video.error.code : 'unknown');
                console.error('Video error message:', video.error ? video.error.message : 'unknown');
              });
              video.addEventListener('loadstart', function() {
                console.log('Video load started');
              });
              video.addEventListener('canplay', function() {
                console.log('Video can play');
              });
            }
          })();
        </script>
      </body>
    </html>
  `;
};

export default function DemoVideoModal({
  visible,
  videoUrl,
  onClose,
  featureName,
}: DemoVideoModalProps) {
  if (!videoUrl) {
    return null;
  }

  const handleOpenVideo = async () => {
    try {
      console.log('[DemoVideoModal] Opening video URL:', videoUrl);
      
      // Check if URL can be opened
      const canOpen = await Linking.canOpenURL(videoUrl);
      
      if (canOpen) {
        await Linking.openURL(videoUrl);
        // Close modal after opening
        setTimeout(() => {
          onClose();
        }, 500);
      } else {
        // canOpenURL can return false even for valid URLs, so try anyway
        console.warn('[DemoVideoModal] canOpenURL returned false, but attempting to open anyway:', videoUrl);
        try {
          await Linking.openURL(videoUrl);
          // Close modal after opening
          setTimeout(() => {
            onClose();
          }, 500);
        } catch (openError: any) {
          console.error('[DemoVideoModal] ❌ Cannot open video URL:', videoUrl);
          console.error('[DemoVideoModal] Error details:', openError?.message || openError);
          // Show user-friendly error
          Alert.alert(
            'Cannot Open Video',
            'Unable to open the video. Please check your internet connection or try again later.',
            [{ text: 'OK' }]
          );
        }
      }
    } catch (error: any) {
      console.error('[DemoVideoModal] ❌ Error opening video URL:', videoUrl);
      console.error('[DemoVideoModal] Error details:', error?.message || error);
      // Show user-friendly error
      Alert.alert(
        'Error',
        'An error occurred while trying to open the video. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {featureName && (
                <Text style={styles.headerTitle}>
                  {featureName} Demo Video
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={28} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Video Container */}
          <View style={styles.videoContainer}>
            <View style={styles.videoInfoContainer}>
              <Ionicons name="play-circle" size={80} color={colors.primary} />
              <Text style={styles.videoInfoTitle}>
                {featureName ? `${featureName} Demo Video` : 'Demo Video'}
              </Text>
              <Text style={styles.videoInfoText}>
                Tap the button below to watch the demo video in your browser
              </Text>
              <TouchableOpacity
                style={styles.playButton}
                onPress={handleOpenVideo}
                activeOpacity={0.8}
              >
                <Ionicons name="play" size={24} color={colors.white} />
                <Text style={styles.playButtonText}>Watch Video</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '95%',
    maxWidth: 600,
    height: '80%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h4,
    color: colors.textPrimary,
  },
  closeButton: {
    padding: spacing.xs,
    marginLeft: spacing.sm,
  },
  videoContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoInfoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  videoInfoTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  videoInfoText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 12,
    gap: spacing.sm,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  playButtonText: {
    ...typography.bodyBold,
    color: colors.black,
    fontSize: 16,
  },
  cancelButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  cancelButtonText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
