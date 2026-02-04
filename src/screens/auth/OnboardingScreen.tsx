import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Image, Dimensions, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Swiper from 'react-native-swiper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../theme/colors';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';

const w = Dimensions.get('window').width;
const h = Dimensions.get('window').height;

const onboardingSlides = [
  {
    key: 'slide1',
    title: 'Welcome to LifeSet',
    description:
      'Your personalized guide to career success and personal growth. Start your journey towards achieving your professional goals.',
    image: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=2084&q=80',
  },
  {
    key: 'slide2',
    title: 'Explore Opportunities',
    description:
      'Discover jobs, internships, and freelancing gigs tailored for you. Find the perfect opportunity that matches your skills and aspirations.',
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=2070&q=80',
  },
  {
    key: 'slide3',
    title: 'Connect & Grow',
    description:
      'Network with peers, mentors, and join vibrant student communities. Build meaningful connections that help you grow professionally.',
    image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=2071&q=80',
  },
  {
    key: 'slide4',
    title: 'Learn & Achieve',
    description:
      'Boost your knowledge with MCQs, current affairs, and personality quizzes. Enhance your skills and stay ahead in your career journey.',
    image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=2072&q=80',
  },
];

export default function OnboardingScreen({ navigation }: any) {
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const swiperRef = useRef<Swiper>(null);
  const { token, user, isAuthenticated } = useAuthStore();

  // Check onboarding status and auth state (run immediately, don't wait for fonts)
  useEffect(() => {
    const checkNavigation = async () => {
      try {
        // Check if language is selected, if Hindi then redirect to Hindi onboarding
        const selectedLanguage = await AsyncStorage.getItem('selectedLanguage');
        if (selectedLanguage === 'hindi') {
          navigation.replace('OnboardingHindi');
          return;
        }
        
        // If no language selected, redirect to language selection
        if (!selectedLanguage) {
          navigation.replace('LanguageSelection');
          return;
        }
        
        // If user is logged out (not authenticated), skip onboarding and go to AuthChoice
        // This handles the case where user logs out - they've already seen onboarding
        if (!isAuthenticated) {
          const onboardingCompleted = await AsyncStorage.getItem('onboardingCompleted');
          if (onboardingCompleted === 'true') {
            // User has seen onboarding before and is logged out - go to AuthChoice
            if (__DEV__) {
              console.log('OnboardingScreen: User logged out, skipping onboarding to AuthChoice');
            }
            navigation.replace('AuthChoice');
            return;
          }
          // If onboarding not completed and user is logged out, show onboarding
          // (first time user)
          return;
        }
        
        // User is authenticated - check if they need to complete language/status
        if (isAuthenticated && token) {
          const languageStatusCompleted = await AsyncStorage.getItem('languageStatusCompleted');
          const hasLanguageStatus = 
            (user?.studentProfile?.preferredLanguage && user?.studentProfile?.userStatus) ||
            (user?.preferredLanguage && user?.userStatus);
          
          if (!languageStatusCompleted && !hasLanguageStatus) {
            // User is authenticated but hasn't completed language/status - redirect immediately
            if (__DEV__) {
              console.log('OnboardingScreen: Redirecting to LanguageAndStatus - authenticated user but language/status not completed');
            }
            navigation.replace('LanguageAndStatus');
          }
        }
      } catch (error) {
        console.error('Error in OnboardingScreen checkNavigation:', error);
        // If there's an error, just show the onboarding screen
      }
    };
    
    checkNavigation();
  }, [isAuthenticated, token, user, navigation]);

  // Don't block on fonts - show content immediately, fonts will load in background
  // This makes the onboarding appear instantly

  const handleFinish = async () => {
    try {
      // Mark onboarding as completed (don't await - navigate immediately)
      AsyncStorage.setItem('onboardingCompleted', 'true').catch(err => {
        console.error('Error saving onboarding completion:', err);
      });
      
      // Navigate immediately to AuthChoice
      navigation.replace('AuthChoice');
    } catch (error) {
      console.error('Error in handleFinish:', error);
      // Navigate even if there's an error
      navigation.replace('AuthChoice');
    }
  };


  return (
    <Swiper
      ref={swiperRef}
      buttonWrapperStyle={{
        backgroundColor: 'transparent',
        flexDirection: 'row',
        position: 'absolute',
        bottom: 0,
        left: 0,
        flex: 1,
        paddingHorizontal: 30,
        paddingVertical: 20,
        justifyContent: 'flex-end',
        alignItems: 'flex-end',
      }}
      style={styles.wrapper}
      showsButtons={true}
      paginationStyle={{
        marginRight: w * 0.7,
        marginBottom: h * 0.02,
      }}
      activeDotColor="#FFD700"
      dotColor="#998FA2"
      loop={false}
      onIndexChanged={(index) => {
        setCurrentIndex(index);
      }}
      nextButton={
        currentIndex === onboardingSlides.length - 1 ? (
          <View style={{ width: 0 }} />
        ) : (
          <TouchableOpacity
            onPress={() => {
              swiperRef.current?.scrollBy(1);
            }}
            style={{
              height: 60,
              borderRadius: 30,
              alignItems: 'center',
              justifyContent: 'center',
              width: 60,
              backgroundColor: '#FFD700',
            }}
          >
            <Image 
              source={require('../../../assets/icons/right-arrow.png')}
              style={{ width: 22, height: 22, tintColor: '#000' }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )
      }
      prevButton={
        currentIndex === 0 || currentIndex === onboardingSlides.length - 1 ? (
          <View style={{ width: 0 }} />
        ) : (
          <TouchableOpacity
            onPress={() => {
              swiperRef.current?.scrollBy(-1);
            }}
            style={{
              height: 60,
              borderRadius: 30,
              alignItems: 'center',
              justifyContent: 'center',
              width: 60,
              backgroundColor: '#FFD700',
              marginHorizontal: 20,
            }}
          >
            <Image 
              source={require('../../../assets/icons/arrow.png')}
              style={{ width: 22, height: 22, tintColor: '#000' }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )
      }
    >
      {onboardingSlides.map((slide, index) => (
        <View key={slide.key} style={styles.slide}>
          <Image 
            source={{ uri: slide.image }} 
            style={styles.img}
            onError={(error) => {
              console.error('Image load error:', error);
            }}
            resizeMode="cover"
          />
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.text}>{slide.description}</Text>
          {index === onboardingSlides.length - 1 && (
            <View style={styles.getStartedButtonContainer}>
              <TouchableOpacity
                onPress={handleFinish}
                style={styles.getStartedButton}
                activeOpacity={0.7}
              >
                <Text style={styles.getStartedText}>Get Started</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ))}
    </Swiper>
  );
}

const styles = StyleSheet.create({
  wrapper: {},
  slide: {
    flex: 1,
    paddingTop: 40,
    marginHorizontal: 30,
  },
  img: {
    alignSelf: 'center',
    borderTopRightRadius: 80,
    borderBottomLeftRadius: 80,
    height: h * 0.5,
    width: w * 0.9,
    resizeMode: 'cover',
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    marginTop: 30,
    marginHorizontal: 10,
    fontSize: 32,
    color: colors.textPrimary,
  },
  text: {
    color: '#767676',
    fontFamily: 'Montserrat_400Regular',
    marginTop: 20,
    fontSize: 16,
    lineHeight: 25,
    marginLeft: 10,
  },
  getStartedButtonContainer: {
    position: 'absolute',
    bottom: 20,
    right: 30,
    alignItems: 'flex-end',
  },
  getStartedButton: {
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    backgroundColor: '#FFD700',
  },
  getStartedText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    color: colors.black,
    fontWeight: '600',
  },
});
