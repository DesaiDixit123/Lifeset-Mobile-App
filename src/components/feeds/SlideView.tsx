import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { colors } from '../../theme/colors';

interface SlideViewProps {
  items: any[];
  renderItem: (item: any, index: number) => React.ReactNode;
  onPageSelected?: (index: number) => void;
  emptyComponent?: React.ReactNode;
  loadingComponent?: React.ReactNode;
  isLoading?: boolean;
  initialPage?: number;
  style?: any;
  contentStyle?: any;
  refreshing?: boolean;
  onRefresh?: () => void;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function SlideView({
  items,
  renderItem,
  onPageSelected,
  emptyComponent,
  loadingComponent,
  isLoading = false,
  initialPage = 0,
  style,
  contentStyle,
  refreshing = false,
  onRefresh,
}: SlideViewProps) {
  const scrollViewRef = useRef<ScrollView>(null);
  const currentIndexRef = useRef(initialPage);
  const { height: windowHeight } = useWindowDimensions();
  const [containerHeight, setContainerHeight] = useState(windowHeight || SCREEN_HEIGHT);
  const hasInitializedRef = useRef(false);
  const isScrollingRef = useRef(false);
  const isUserScrollingRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const itemsLengthRef = useRef(items.length);
  const lastClampTimeRef = useRef(0);

  // Update items length ref
  useEffect(() => {
    itemsLengthRef.current = items.length;
  }, [items.length]);

  // Measure container height
  const onLayout = useCallback((event: any) => {
    const { height } = event.nativeEvent.layout;
    if (height > 0 && height !== containerHeight) {
      // Only update if we haven't initialized yet, or if height changed significantly (more than 50px)
      // This prevents re-initialization from small layout changes that cause automatic scrolling
      if (!hasInitializedRef.current || Math.abs(height - containerHeight) > 50) {
        setContainerHeight(height);
      }
    }
  }, [containerHeight]);

  // Ensure container height is set immediately
  useEffect(() => {
    if (containerHeight <= 0) {
      setContainerHeight(windowHeight || SCREEN_HEIGHT);
    }
  }, [windowHeight]);

  // Set initial scroll position - CRITICAL: Must be done after layout, ONLY ONCE
  useEffect(() => {
    // Only initialize once, even if items or containerHeight change
    if (scrollViewRef.current && items.length > 0 && containerHeight > 0 && !hasInitializedRef.current) {
      const targetIndex = Math.min(Math.max(0, initialPage), items.length - 1);
      const targetY = targetIndex * containerHeight;
      
      // Mark as attempting initialization to prevent multiple attempts
      hasInitializedRef.current = true;
      
      // Use a longer delay to ensure layout is completely stable
      const timeoutId = setTimeout(() => {
        if (!scrollViewRef.current) return;
        
        try {
          // Prevent any automatic scrolling during initialization
          isUserScrollingRef.current = false;
          scrollViewRef.current.scrollTo({
            y: targetY,
            animated: false,
          });
          currentIndexRef.current = targetIndex;
          lastScrollYRef.current = targetY;
          if (onPageSelected && typeof onPageSelected === 'function') {
            try {
              onPageSelected(targetIndex);
            } catch (error) {
              if (__DEV__) {
                console.warn('SlideView: Error in onPageSelected callback during init', error);
              }
            }
          }
        } catch (error) {
          if (__DEV__) {
            console.warn('SlideView: Error setting initial position', error);
          }
          // Reset flag on error so it can retry
          hasInitializedRef.current = false;
        }
      }, 300); // Increased delay to ensure layout is stable

      return () => clearTimeout(timeoutId);
    }
  }, [initialPage, items.length, containerHeight]); // Keep dependencies but guard with hasInitializedRef

  // Handle scroll begin - mark that user is scrolling
  const handleScrollBeginDrag = useCallback(() => {
    isUserScrollingRef.current = true;
    isScrollingRef.current = true;
    // Clear any pending scroll timeouts
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    }
  }, []);

  // Handle scroll - prevent scrolling beyond one page (smooth like GK)
  const CLAMP_THROTTLE_MS = 8; // Reduced throttle for smoother scrolling
  const handleScroll = useCallback((event: any) => {
    try {
      if (!isScrollingRef.current) {
        isScrollingRef.current = true;
      }
      
      if (!event?.nativeEvent?.contentOffset) return;
      
      const offsetY = event.nativeEvent.contentOffset.y ?? 0;
      const pageHeight = containerHeight;
      
      if (pageHeight <= 0 || itemsLengthRef.current <= 0) {
        lastScrollYRef.current = offsetY;
        return;
      }
      
      // Calculate page boundaries - only allow current and adjacent pages
      const currentPageStart = currentIndexRef.current * pageHeight;
      const nextPageStart = Math.min((currentIndexRef.current + 1) * pageHeight, (itemsLengthRef.current - 1) * pageHeight);
      const prevPageStart = Math.max((currentIndexRef.current - 1) * pageHeight, 0);
      
      // Clamp scroll position to prevent scrolling beyond one page
      let clampedY = offsetY;
      let needsClamp = false;
      
      if (offsetY > currentPageStart) {
        // Scrolling down - allow up to next page only
        if (offsetY > nextPageStart) {
          clampedY = nextPageStart;
          needsClamp = true;
        }
      } else if (offsetY < currentPageStart) {
        // Scrolling up - allow down to previous page only
        if (offsetY < prevPageStart) {
          clampedY = prevPageStart;
          needsClamp = true;
        }
      }
      
      // Throttle clamping to prevent glitchy behavior (reduced throttle for smoother feel)
      const now = Date.now();
      if (needsClamp && (now - lastClampTimeRef.current) >= CLAMP_THROTTLE_MS) {
        if (scrollViewRef.current) {
          lastClampTimeRef.current = now;
          // Use requestAnimationFrame for smooth correction
          requestAnimationFrame(() => {
            if (scrollViewRef.current) {
              scrollViewRef.current.scrollTo({
                y: clampedY,
                animated: false, // Instant correction but throttled
              });
            }
          });
        }
        lastScrollYRef.current = clampedY;
      } else if (!needsClamp) {
        lastScrollYRef.current = offsetY;
      }
    } catch (error) {
      if (__DEV__) {
        console.warn('SlideView: Error in handleScroll', error);
      }
    }
  }, [containerHeight]);

  // Handle scroll end drag - snap to nearest page (exactly like GK)
  const handleScrollEndDrag = useCallback((event: any) => {
    try {
      if (!isUserScrollingRef.current || !event?.nativeEvent) {
        return;
      }

      const offsetY = event.nativeEvent.contentOffset?.y ?? 0;
      const pageHeight = containerHeight;
      
      if (pageHeight <= 0 || itemsLengthRef.current <= 0) return;
      
      // Reduced threshold for more responsive snapping
      const threshold = pageHeight * 0.12;
      const currentPageStart = currentIndexRef.current * pageHeight;
      const scrollDelta = offsetY - currentPageStart;
      const isScrollingDown = scrollDelta > 0;
      
      let finalPage = currentIndexRef.current;
      if (Math.abs(scrollDelta) > threshold) {
        finalPage = isScrollingDown 
          ? Math.min(currentIndexRef.current + 1, itemsLengthRef.current - 1)
          : Math.max(currentIndexRef.current - 1, 0);
      }
      
      // Ensure finalPage is valid
      finalPage = Math.max(0, Math.min(finalPage, itemsLengthRef.current - 1));
      const finalY = finalPage * pageHeight;
      
      if (scrollViewRef.current) {
        // Use smoother animation timing
        scrollViewRef.current.scrollTo({
          y: finalY,
          animated: true,
        });
      }
      
      if (finalPage >= 0 && finalPage < itemsLengthRef.current && finalPage !== currentIndexRef.current) {
        currentIndexRef.current = finalPage;
        if (onPageSelected && typeof onPageSelected === 'function') {
          try {
            onPageSelected(finalPage);
          } catch (error) {
            if (__DEV__) {
              console.warn('SlideView: Error in onPageSelected callback', error);
            }
          }
        }
      }
      
      isScrollingRef.current = false;
    } catch (error) {
      if (__DEV__) {
        console.warn('SlideView: Error in handleScrollEndDrag', error);
      }
      isScrollingRef.current = false;
    }
  }, [containerHeight, onPageSelected]);

  // Handle momentum scroll end - always snap to nearest page (prevent scrollbar behavior)
  const handleMomentumScrollEnd = useCallback((event: any) => {
    try {
      isScrollingRef.current = false;
      
      // Reset user scrolling flag after a delay
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = setTimeout(() => {
        isUserScrollingRef.current = false;
      }, 300);
      
      // Check if user was scrolling before processing
      const wasUserScrolling = isUserScrollingRef.current;
      
      if (!wasUserScrolling || !event?.nativeEvent) {
        return;
      }

      const offsetY = event.nativeEvent.contentOffset?.y ?? 0;
      const pageHeight = containerHeight;
      
      if (pageHeight <= 0 || itemsLengthRef.current <= 0) return;
      
      // Always snap to the nearest page - prevent scrollbar-like behavior
      // Calculate which page we're closest to
      const nearestPage = Math.round(offsetY / pageHeight);
      
      // Ensure we only move one page from current position (prevent jumping multiple pages)
      let finalPage = currentIndexRef.current;
      const pageDifference = nearestPage - currentIndexRef.current;
      
      if (Math.abs(pageDifference) > 0) {
        // Only allow moving one page at a time
        if (pageDifference > 0) {
          finalPage = Math.min(currentIndexRef.current + 1, itemsLengthRef.current - 1);
        } else {
          finalPage = Math.max(currentIndexRef.current - 1, 0);
        }
      }
      
      // Ensure finalPage is valid
      finalPage = Math.max(0, Math.min(finalPage, itemsLengthRef.current - 1));
      const finalY = finalPage * pageHeight;
      
      // Smoothly snap to ensure we're on exactly one page (matching GK smooth behavior)
      // Reduced threshold for more precise snapping
      if (Math.abs(offsetY - finalY) > 0.5 && scrollViewRef.current) {
        scrollViewRef.current.scrollTo({
          y: finalY,
          animated: true,
        });
      }
      
      // Update index
      if (finalPage >= 0 && finalPage < itemsLengthRef.current && finalPage !== currentIndexRef.current) {
        currentIndexRef.current = finalPage;
        if (onPageSelected && typeof onPageSelected === 'function') {
          try {
            onPageSelected(finalPage);
          } catch (error) {
            if (__DEV__) {
              console.warn('SlideView: Error in onPageSelected callback', error);
            }
          }
        }
      }
    } catch (error) {
      if (__DEV__) {
        console.warn('SlideView: Error in handleMomentumScrollEnd', error);
      }
      isScrollingRef.current = false;
    }
  }, [containerHeight, onPageSelected]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  if (isLoading) {
    return (
      <View style={[styles.container, style]}>
        {loadingComponent || (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
      </View>
    );
  }

  if (!items || items.length === 0) {
    return (
      <View style={[styles.container, style]}>
        {emptyComponent || (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
      </View>
    );
  }

  const pageHeight = containerHeight;

  return (
    <View 
      style={[styles.container, style]} 
      onLayout={onLayout}
    >
      <ScrollView
        ref={scrollViewRef}
        style={[styles.scrollView, { overflow: 'hidden' }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        pagingEnabled={false}
        decelerationRate={Platform.OS === 'ios' ? 0.92 : 'fast'}
        snapToInterval={undefined}
        snapToAlignment="start"
        disableIntervalMomentum={true}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScroll={handleScroll}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        scrollEventThrottle={8}
        bounces={false}
        removeClippedSubviews={false}
        scrollEnabled={true}
        directionalLockEnabled={true}
        // Performance optimizations
        nestedScrollEnabled={false}
        overScrollMode="never"
        // Android specific
        {...(Platform.OS === 'android' && {
          nestedScrollEnabled: false,
          overScrollMode: 'never',
        })}
        // iOS specific
        {...(Platform.OS === 'ios' && {
          alwaysBounceVertical: false,
          automaticallyAdjustContentInsets: false,
          decelerationRate: 0.92,
        })}
      >
        {items.map((item, index) => {
          if (!item) return null;
          try {
            const rendered = renderItem(item, index);
            if (!rendered) return null;
            // Use stable key to prevent view hierarchy issues
            const stableKey = item?.id?.toString() || `slide-${index}-${item?.title?.substring(0, 10) || ''}`;
            return (
              <View 
                key={stableKey}
                style={[
                  styles.page, 
                  { 
                    height: pageHeight,
                    width: '100%',
                    overflow: 'hidden',
                    justifyContent: 'flex-start',
                  }, 
                  contentStyle
                ]}
                collapsable={false}
                removeClippedSubviews={false}
              >
                {rendered}
              </View>
            );
          } catch (error) {
            if (__DEV__) {
              console.warn('SlideView: Error rendering item', error);
            }
            return null;
          }
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
    height: '100%',
  },
  scrollContent: {
    flexGrow: 1,
  },
  page: {
    width: '100%',
    overflow: 'hidden',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
