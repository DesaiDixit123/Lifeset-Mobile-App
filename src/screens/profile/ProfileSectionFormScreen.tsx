import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Image,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { globalApiClient, uploadClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Dropdown from '../../components/ui/Dropdown';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

const SECTIONS = {
  personal: {
    title: 'Personal Details',
    fields: [
      { key: 'firstName', label: 'First Name', required: true },
      { key: 'lastName', label: 'Last Name', required: true },
      { key: 'userStatus', label: 'Current Status', required: false, type: 'dropdown', options: ['Studying in School (10th, 11th or 12th)', 'Studying in College (UG/PG/PhD)', 'Working professional or Other'] },
      { key: 'dateOfBirth', label: 'Date of Birth (YYYY-MM-DD)', required: false },
      { key: 'gender', label: 'Gender', required: false, type: 'dropdown', options: ['Male', 'Female', 'Transgender'] },
      { key: 'languageKnown', label: 'Language Known', required: false },
      { key: 'category', label: 'Category', required: false, type: 'dropdown', options: ['General', 'SC', 'ST', 'OBC', 'Others', 'Prefer not to say'] },
      { key: 'religion', label: 'Religion', required: false, type: 'dropdown', options: ['Hindu', 'Muslim', 'Sikh', 'Jain', 'Christian', 'Buddhist', 'Prefer not to say'] },
      { key: 'fatherName', label: "Father's Name", required: false },
      { key: 'fatherHighestDegree', label: "Father's Highest Degree", required: false },
      { key: 'fatherOccupation', label: "Father's Occupation", required: false },
      { key: 'motherName', label: "Mother's Name", required: false },
      { key: 'motherHighestDegree', label: "Mother's Highest Degree", required: false },
      { key: 'motherOccupation', label: "Mother's Occupation", required: false },
      { key: 'selfIntro', label: 'Self Intro (Optional)', required: false, multiline: true, numberOfLines: 2 },
      { key: 'profilePicture', label: 'Profile Picture (Image Upload)', required: false, type: 'image' },
    ],
  },
  address: {
    title: 'Address',
    fields: [
      { key: 'nativeAddress', label: 'Native of (Origin)', type: 'nestedAddress' },
      { key: 'currentAddress', label: 'Current', type: 'nestedAddress' },
    ],
  },
  education: {
    title: 'Education',
    fields: [
      { key: 'education', label: 'Education', type: 'educationArray' },
    ],
  },
  skills: {
    title: 'Skills',
    fields: [
      { key: 'skills', label: 'Skills', type: 'skillsForm' },
    ],
  },
  competitive: {
    title: 'Competitive Exams',
    fields: [
      { key: 'competitiveExams', label: 'Competitive Exams', type: 'competitiveExamsForm' },
    ],
  },
  projects: {
    title: 'Projects',
    fields: [
      { key: 'projects', label: 'Projects', type: 'projectsForm' },
    ],
  },
  experience: {
    title: 'Experience',
    fields: [
      { key: 'experience', label: 'Experience', type: 'experienceForm' },
    ],
  },
  intro: {
    title: 'Intro Video',
    fields: [
      { key: 'introVideo', label: 'Intro Video', type: 'videoRecording' },
    ],
  },
};

export default function ProfileSectionFormScreen({ navigation, route }: any) {
  const { sectionId, profileData } = route.params || {};
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  
  const section = SECTIONS[sectionId as keyof typeof SECTIONS];
  // Handle nested profile structure: profileData.studentProfile or profileData directly
  const studentProfile = profileData?.studentProfile || profileData || {};
  
  if (__DEV__) {
    console.log('ProfileSectionForm - sectionId:', sectionId);
    console.log('ProfileSectionForm - profileData:', profileData);
    console.log('ProfileSectionForm - studentProfile:', studentProfile);
  }

  // Initialize form data based on section
  const [formData, setFormData] = useState<any>(() => {
    if (sectionId === 'personal') {
      const languageKnown = studentProfile.languageKnown || '';
      if (__DEV__) {
        console.log('🔵 Personal section - Initializing form data:', {
          languageKnown: languageKnown,
          languageKnownType: typeof languageKnown,
          studentProfileLanguageKnown: studentProfile.languageKnown,
          allStudentProfileKeys: Object.keys(studentProfile),
        });
      }
      // Map userStatus to display label
      const getUserStatusLabel = (status: string | undefined) => {
        if (!status) return '';
        const statusLower = status.toLowerCase();
        if (statusLower === 'school') return 'Studying in School (10th, 11th or 12th)';
        if (statusLower === 'college') return 'Studying in College (UG/PG/PhD)';
        if (statusLower === 'working_professional' || statusLower === 'working professional') return 'Working professional or Other';
        return '';
      };
      
      const userStatus = studentProfile.userStatus || studentProfile.exploreStatus || '';
      const userStatusLabel = getUserStatusLabel(userStatus);
      
      return {
        firstName: studentProfile.firstName || '',
        lastName: studentProfile.lastName || '',
        userStatus: userStatusLabel, // Store the display label
        dateOfBirth: studentProfile.dateOfBirth 
          ? new Date(studentProfile.dateOfBirth).toISOString().split('T')[0] 
          : '',
        gender: studentProfile.gender || '',
        languageKnown: languageKnown,
        category: studentProfile.category || '',
        religion: studentProfile.religion || '',
        fatherName: studentProfile.fatherName || '',
        fatherHighestDegree: studentProfile.fatherHighestDegree || '',
        fatherOccupation: studentProfile.fatherOccupation || '',
        motherName: studentProfile.motherName || '',
        motherHighestDegree: studentProfile.motherHighestDegree || '',
        motherOccupation: studentProfile.motherOccupation || '',
        selfIntro: studentProfile.selfIntro || '',
        profilePicture: studentProfile.profilePicture || studentProfile.resume || '',
      };
    } else if (sectionId === 'address') {
      return {
        nativeAddress: studentProfile.nativeAddress || {
          state: '',
          district: '',
          cityVillage: '',
          address: '',
        },
        currentAddress: studentProfile.currentAddress || {
          state: '',
          district: '',
          cityVillage: '',
          address: '',
        },
      };
    } else if (sectionId === 'education') {
      return {
        education: studentProfile.education || [],
      };
    } else if (sectionId === 'skills') {
      return {
        interestHobbies: studentProfile.interestHobbies || [],
        softSkills: studentProfile.softSkills || [],
        technicalSkills: studentProfile.technicalSkills || [],
        professionalSkills: studentProfile.professionalSkills || [],
        internSwitch: studentProfile.internSwitch || '',
        mentorFor: studentProfile.mentorFor || '',
      };
    } else if (sectionId === 'competitive') {
      return {
        competitiveExams: studentProfile.competitiveExams || [],
      };
    } else if (sectionId === 'projects') {
      return {
        projects: studentProfile.projects || [],
      };
    } else if (sectionId === 'experience') {
      const experience = studentProfile.experience || [];
      if (__DEV__) {
        console.log('🔵 Experience section - Initializing form data:', {
          experience: experience,
          experienceCount: Array.isArray(experience) ? experience.length : 0,
          isArray: Array.isArray(experience),
          studentProfileExperience: studentProfile.experience,
          allStudentProfileKeys: Object.keys(studentProfile),
        });
      }
      return {
        experience: experience,
      };
    } else if (sectionId === 'intro') {
      return {
        introVideo: studentProfile.introVideo || '',
      };
    }
    return {};
  });

  const [currentTechnicalSkill, setCurrentTechnicalSkill] = useState('');
  const [currentSoftSkill, setCurrentSoftSkill] = useState('');
  const [currentInterestHobby, setCurrentInterestHobby] = useState('');
  const [currentProfessionalSkill, setCurrentProfessionalSkill] = useState('');
  const [currentExam, setCurrentExam] = useState({ examName: '', year: '', unit: '', score: '', scoreCard: '' });
  const [currentProject, setCurrentProject] = useState({ 
    projectName: '', 
    location: '', 
    department: '', 
    designation: '', 
    startMonthYear: '', 
    endMonthYear: '', 
    aboutProject: '' 
  });
  const [currentExperience, setCurrentExperience] = useState({ 
    companyName: '', 
    companyId: '', // Add companyId to track selected institute
    location: '', 
    department: '', 
    designation: '', 
    isFacultyMember: false,
    currentlyWorking: false,
    startMonthYear: '', 
    endMonthYear: '', 
    aboutRole: '' 
  });
  const [currentEducation, setCurrentEducation] = useState({
    level: '',
    currentlyStudying: false,
    schoolInstituteCollege: '',
    boardUniversity: '',
    country: '',
    state: '',
    city: '',
    startMonthYear: '',
    endMonthYear: '',
    category: '',
    courseSubjects: '',
    year: '',
    unit: '',
    aggregateScore: '',
    mainSubjects: '',
    certificate: '',
    // New fields for college-based education
    college: '',
    collegeId: '',
    courseCategory: '',
    courseCategoryId: '',
    course: '',
    courseId: '',
    section: '',
    sectionId: '',
    semester: '',
    semesterId: '',
  });
  const [showEducationForm, setShowEducationForm] = useState(false);
  const [showExperienceForm, setShowExperienceForm] = useState(false);
  const [editingEducationIndex, setEditingEducationIndex] = useState<number | null>(null);
  const [editingExperienceIndex, setEditingExperienceIndex] = useState<number | null>(null);
  const [editingProjectIndex, setEditingProjectIndex] = useState<number | null>(null);

  // Fetch institutes - try multiple approaches to get ALL colleges
  const { data: institutes, isLoading: isLoadingInstitutes } = useQuery({
    queryKey: ['institutes', 'all'],
    queryFn: async () => {
      try {
        if (__DEV__) {
          console.log('[ProfileSectionForm] Starting to fetch ALL institutes...');
        }
        
        // First, try without pagination params (API might return all)
        let response = await globalApiClient.get('/institutes');
        let responseData = response.data;
        
        if (__DEV__) {
          console.log('[ProfileSectionForm] Initial API response structure:', {
            hasData: !!responseData.data,
            isArray: Array.isArray(responseData),
            dataIsArray: Array.isArray(responseData.data),
            keys: Object.keys(responseData),
            responseDataType: typeof responseData.data,
            sample: JSON.stringify(responseData).substring(0, 500),
          });
        }
        
        let allInstitutes: any[] = [];
        let institutesList: any[] = [];
        
        // Handle different response structures
        if (responseData?.data?.data && Array.isArray(responseData.data.data)) {
          institutesList = responseData.data.data;
          if (__DEV__) {
            console.log('[ProfileSectionForm] Found nested data.data structure, count:', institutesList.length);
          }
        } else if (responseData?.data && Array.isArray(responseData.data)) {
          institutesList = responseData.data;
          if (__DEV__) {
            console.log('[ProfileSectionForm] Found data array structure, count:', institutesList.length);
          }
        } else if (Array.isArray(responseData)) {
          institutesList = responseData;
          if (__DEV__) {
            console.log('[ProfileSectionForm] Response is direct array, count:', institutesList.length);
          }
        } else if (responseData?.data) {
          institutesList = Array.isArray(responseData.data) ? responseData.data : [];
          if (__DEV__) {
            console.log('[ProfileSectionForm] Found data property, count:', institutesList.length);
          }
        }
        
        allInstitutes = [...institutesList];
        
        // Check if we have pagination info and need to fetch more
        const pagination = responseData?.data?.pagination || responseData?.pagination || null;
        
        if (__DEV__) {
          console.log('[ProfileSectionForm] Pagination info:', pagination);
        }
        
        // If pagination exists and there are more pages, fetch them
        if (pagination && pagination.totalPages > 1) {
          if (__DEV__) {
            console.log('[ProfileSectionForm] Pagination detected, fetching remaining pages. Total pages:', pagination.totalPages);
          }
          
          let page = 2; // Start from page 2 since we already have page 1
          const pageSize = pagination.limit || 100;
          
          while (page <= pagination.totalPages) {
            try {
              const pageResponse = await globalApiClient.get('/institutes', {
                params: {
                  page,
                  limit: pageSize,
                },
              });
              
              const pageData = pageResponse.data;
              let pageInstitutes: any[] = [];
              
              // Handle same response structures
              if (pageData?.data?.data && Array.isArray(pageData.data.data)) {
                pageInstitutes = pageData.data.data;
              } else if (pageData?.data && Array.isArray(pageData.data)) {
                pageInstitutes = pageData.data;
              } else if (Array.isArray(pageData)) {
                pageInstitutes = pageData;
              } else if (pageData?.data) {
                pageInstitutes = Array.isArray(pageData.data) ? pageData.data : [];
              }
              
              allInstitutes = [...allInstitutes, ...pageInstitutes];
              
              if (__DEV__) {
                console.log(`[ProfileSectionForm] Fetched page ${page}/${pagination.totalPages}, got ${pageInstitutes.length} institutes. Total so far: ${allInstitutes.length}`);
              }
              
              page++;
              
              // Safety limit
              if (page > 100) {
                if (__DEV__) {
                  console.warn('[ProfileSectionForm] Reached safety limit of 100 pages');
                }
                break;
              }
            } catch (pageError: any) {
              if (__DEV__) {
                console.error(`[ProfileSectionForm] Error fetching page ${page}:`, pageError.response?.data || pageError.message);
              }
              // Continue with next page even if one fails
              page++;
            }
          }
        } else {
          // If no pagination, try fetching with a high limit parameter in case API supports it
          if (allInstitutes.length < 100 && !pagination) {
            if (__DEV__) {
              console.log('[ProfileSectionForm] No pagination detected and low count, trying with limit parameter...');
            }
            try {
              const limitResponse = await globalApiClient.get('/institutes', {
                params: { limit: 10000 }, // Try to get all with high limit
              });
              
              const limitData = limitResponse.data;
              let limitInstitutes: any[] = [];
              
              if (limitData?.data?.data && Array.isArray(limitData.data.data)) {
                limitInstitutes = limitData.data.data;
              } else if (limitData?.data && Array.isArray(limitData.data)) {
                limitInstitutes = limitData.data;
              } else if (Array.isArray(limitData)) {
                limitInstitutes = limitData;
              } else if (limitData?.data) {
                limitInstitutes = Array.isArray(limitData.data) ? limitData.data : [];
              }
              
              if (limitInstitutes.length > allInstitutes.length) {
                if (__DEV__) {
                  console.log(`[ProfileSectionForm] Got more institutes with limit param: ${limitInstitutes.length} vs ${allInstitutes.length}`);
                }
                allInstitutes = limitInstitutes;
              }
            } catch (limitError) {
              if (__DEV__) {
                console.log('[ProfileSectionForm] Limit parameter not supported, using initial fetch');
              }
            }
          }
        }
        
        // Map and filter institutes
        const mappedInstitutes = allInstitutes
          .map((inst: any) => {
            const name = inst.name || inst.instituteName || inst.title || '';
            return {
              id: inst.id || inst._id || String(inst),
              name: name,
              originalData: inst, // Keep original for debugging
            };
          })
          .filter((inst: any) => inst.name && inst.name.trim() !== '') // Filter out invalid entries
          .sort((a, b) => a.name.localeCompare(b.name)); // Sort alphabetically
        
        // Remove duplicates based on ID
        const uniqueInstitutes = Array.from(
          new Map(mappedInstitutes.map((inst) => [inst.id, inst])).values()
        );
        
        if (__DEV__) {
          console.log('[ProfileSectionForm] ✅ Loaded ALL institutes:', {
            rawCount: allInstitutes.length,
            mappedCount: mappedInstitutes.length,
            uniqueCount: uniqueInstitutes.length,
            duplicatesRemoved: mappedInstitutes.length - uniqueInstitutes.length,
            sample: uniqueInstitutes.slice(0, 20).map((inst: any) => `${inst.name} (ID: ${inst.id})`),
            sampleRaw: allInstitutes.slice(0, 3).map((inst: any) => ({
              id: inst.id || inst._id,
              name: inst.name || inst.instituteName,
              keys: Object.keys(inst),
            })),
          });
        }
        
        return uniqueInstitutes;
      } catch (error: any) {
        if (__DEV__) {
          console.error('[ProfileSectionForm] ❌ Error fetching institutes:', {
            message: error.message,
            status: error.response?.status,
            statusText: error.response?.statusText,
            data: error.response?.data,
            stack: error.stack,
          });
        }
        
        // Final fallback: try without any params
        try {
          const fallbackResponse = await globalApiClient.get('/institutes');
          const fallbackData = fallbackResponse.data.data || fallbackResponse.data || [];
          const fallbackInstitutes = Array.isArray(fallbackData) ? fallbackData : [];
          
          const mappedInstitutes = fallbackInstitutes
            .map((inst: any) => ({
              id: inst.id || inst._id || String(inst),
              name: inst.name || inst.instituteName || inst.title || String(inst) || '',
            }))
            .filter((inst: any) => inst.name && inst.name.trim() !== '')
            .sort((a, b) => a.name.localeCompare(b.name));
          
          if (__DEV__) {
            console.log('[ProfileSectionForm] Fallback: Loaded institutes:', {
              count: mappedInstitutes.length,
              sample: mappedInstitutes.slice(0, 10).map((inst: any) => inst.name),
            });
          }
          
          return mappedInstitutes;
        } catch (fallbackError: any) {
          if (__DEV__) {
            console.error('[ProfileSectionForm] ❌ Fallback fetch also failed:', fallbackError.message);
          }
          return [];
        }
      }
    },
    enabled: sectionId === 'education', // Fetch institutes as soon as education section is opened
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 2, // Retry failed requests
  });

  // Fetch institute details (categories, courses)
  const { data: instituteDetails, isLoading: isLoadingInstituteDetails } = useQuery({
    queryKey: ['institute-details', currentEducation.collegeId],
    queryFn: async () => {
      if (!currentEducation.collegeId) return null;
      try {
        // Fetch institute details for categories and courses
        const response = await globalApiClient.get(`/institutes/${currentEducation.collegeId}`);
        return response.data.data || response.data;
      } catch (error) {
        // If endpoint doesn't exist yet, return empty structure
        if (__DEV__) {
          console.log('Institute details endpoint not available, returning empty structure');
        }
        return {
          courseCategories: [],
          courses: [],
        };
      }
    },
    enabled: !!currentEducation.collegeId && showEducationForm && sectionId === 'education',
  });

  // Fetch sections for the selected college
  const { data: sectionsData, isLoading: isLoadingSections } = useQuery({
    queryKey: ['institute-sections', currentEducation.collegeId],
    queryFn: async () => {
      if (!currentEducation.collegeId) return [];
      try {
        const response = await globalApiClient.get(`/institutes/${currentEducation.collegeId}/sections`);
        // Handle different response structures
        if (Array.isArray(response.data)) {
          return response.data;
        } else if (response.data?.data && Array.isArray(response.data.data)) {
          return response.data.data;
        } else if (response.data?.sections && Array.isArray(response.data.sections)) {
          return response.data.sections;
        }
        return [];
      } catch (error) {
        if (__DEV__) {
          console.log('Sections endpoint not available or error:', error);
        }
        return [];
      }
    },
    enabled: !!currentEducation.collegeId && showEducationForm && sectionId === 'education',
  });

  // Fetch semesters list (global list, not college-specific)
  const { data: semestersData, isLoading: isLoadingSemesters } = useQuery({
    queryKey: ['institute-semesters'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/institutes/semesters/list');
        // Handle different response structures
        if (Array.isArray(response.data)) {
          return response.data;
        } else if (response.data?.data && Array.isArray(response.data.data)) {
          return response.data.data;
        } else if (response.data?.semesters && Array.isArray(response.data.semesters)) {
          return response.data.semesters;
        }
        return [];
      } catch (error) {
        if (__DEV__) {
          console.log('Semesters endpoint not available or error:', error);
        }
        return [];
      }
    },
    enabled: showEducationForm && sectionId === 'education',
  });

  // Filter courses by category if selected
  const filteredCourses = instituteDetails?.courses?.filter((course: any) => {
    if (!currentEducation.courseCategoryId) return true;
    return course.categoryId === currentEducation.courseCategoryId || course.courseCategoryId === currentEducation.courseCategoryId;
  }) || [];

  // Reset form visibility when section changes or when education data is loaded
  useEffect(() => {
    if (sectionId === 'education') {
      const educations = formData.education || [];
      // Only show form if there are no educations (for first entry)
      // If educations exist, hide form by default - user must click "Add More"
      setShowEducationForm(educations.length === 0);
    }
    if (sectionId === 'experience') {
      const experiences = formData.experience || [];
      // Only show form if there are no experiences (for first entry)
      // If experiences exist, hide form by default - user must click "Add More"
      setShowExperienceForm(experiences.length === 0);
    }
  }, [sectionId, formData.education, formData.experience]);

  // Reset dependent fields when college changes
  useEffect(() => {
    if (!currentEducation.collegeId) {
      // Clear all dependent fields when college is cleared
      setCurrentEducation((prev) => ({
        ...prev,
        courseCategory: '',
        courseCategoryId: '',
        course: '',
        courseId: '',
        section: '',
        sectionId: '',
        semester: '',
        semesterId: '',
      }));
    }
  }, [currentEducation.collegeId]);

  // Reset course when category changes
  useEffect(() => {
    if (!currentEducation.courseCategoryId) {
      setCurrentEducation((prev) => ({
        ...prev,
        course: '',
        courseId: '',
      }));
    }
  }, [currentEducation.courseCategoryId]);

  // Date picker states
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showMonthYearPicker, setShowMonthYearPicker] = useState(false);
  const [datePickerMode, setDatePickerMode] = useState<'date' | 'dateOfBirth' | 'startMonthYear' | 'endMonthYear'>('date');
  const [currentDateValue, setCurrentDateValue] = useState(new Date());
  const [datePickerContext, setDatePickerContext] = useState<'personal' | 'education' | 'project' | 'experience'>('personal');

  // Education level mapping (display label -> stored value)
  const educationLevelMapping: { [key: string]: string } = {
    'High School (Matriculation / Grade 10)': '10th',
    'Higher Secondary (Intermediate / Grade 12)': '12th',
    'Vocational Education (Diploma / ITI)': 'Diploma',
    "Undergraduate (Bachelor's)": 'UG',
    "Postgraduate (Master's)": 'PG',
    'Doctoral (PhD)': 'PHD',
  };
  
  // Reverse mapping (stored value -> display label)
  const educationLevelDisplay: { [key: string]: string } = {
    '10th': 'High School (Matriculation / Grade 10)',
    '12th': 'Higher Secondary (Intermediate / Grade 12)',
    'Diploma': 'Vocational Education (Diploma / ITI)',
    'UG': "Undergraduate (Bachelor's)",
    'PG': "Postgraduate (Master's)",
    'PHD': 'Doctoral (PhD)',
  };

  // Dropdown states
  const [showDropdown, setShowDropdown] = useState(false);
  const [dropdownOptions, setDropdownOptions] = useState<string[]>([]);
  const [dropdownField, setDropdownField] = useState<string>('');
  const [dropdownContext, setDropdownContext] = useState<'education' | 'exam' | 'form'>('form');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);

  // Helper function to get MIME type from file extension
  const getImageMimeType = (filename: string): string => {
    const extension = filename.split('.').pop()?.toLowerCase() || '';
    
    const mimeTypes: { [key: string]: string } = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'webp': 'image/webp',
      'heic': 'image/heic',
      'heif': 'image/heif',
      'bmp': 'image/bmp',
      'tiff': 'image/tiff',
      'tif': 'image/tiff',
    };
    
    return mimeTypes[extension] || 'image/jpeg';
  };

  // Upload file mutation - CLEAN AND SIMPLE IMPLEMENTATION
  const uploadFileMutation = useMutation({
    mutationFn: async (uri: string): Promise<string> => {
      // Step 1: Prepare FormData
          const formData = new FormData();
          
      // Extract filename
      let filename = uri.split('/').pop() || 'image.jpg';
      filename = filename.split('?')[0]; // Remove query params
          if (!filename.includes('.')) {
            filename = `${filename}.jpg`;
          }
          
      // Get MIME type
          const mimeType = getImageMimeType(filename);
          
      // Prepare file URI for React Native FormData
          let fileUri = uri;
          if (Platform.OS === 'ios') {
            fileUri = uri.replace(/^file:\/\//, '');
          }
      // Android: Keep file:// or content:// as is
          
      // Create file object - React Native FormData format
          const fileObject = {
            uri: fileUri,
            name: filename,
            type: mimeType,
          };
          
          formData.append('file', fileObject as any);

          if (__DEV__) {
        console.log('📤 Upload request:', {
              filename,
              mimeType,
          baseURL: uploadClient.defaults.baseURL,
          endpoint: '/files/upload',
        });
      }
      
      // Step 2: Make upload request
      // uploadClient interceptor handles:
      // - Authorization header
      // - Content-Type removal (FormData sets it with boundary)
      const response = await uploadClient.post('/files/upload', formData);
          
          if (__DEV__) {
        console.log('✅ Upload response:', {
          status: response.status,
          data: response.data,
        });
          }
          
      // Step 3: Parse response
      // Backend returns: { success: true, data: { url: "...", ... }, timestamp: "..." }
          const responseData = response.data?.data || response.data;
      const imageUrl = responseData?.url;
          
          if (!imageUrl) {
        console.error('❌ No URL in response:', response.data);
        throw new Error('Server did not return image URL');
          }
          
          return imageUrl;
    },
    onError: (error: any) => {
      setIsUploadingImage(false);
      
      let errorMessage = 'Failed to upload image. Please try again.';
          
          if (__DEV__) {
        console.error('❌ Upload error:', {
          message: error.message,
          code: error.code,
          status: error.response?.status,
          responseData: error.response?.data,
          hasRequest: !!error.request,
          hasResponse: !!error.response,
        });
      }
      
      if (error.response) {
        // Server responded
        const status = error.response.status;
        if (status === 401) {
          errorMessage = 'Please log in again.';
        } else if (status === 400) {
          errorMessage = error.response.data?.message || 'Invalid file format.';
        } else if (status === 413) {
          errorMessage = 'File too large. Maximum size is 10MB.';
        } else {
          errorMessage = error.response.data?.message || `Upload failed (${status}).`;
        }
      } else if (error.request) {
        // No response - network issue
        if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
          errorMessage = 'Upload timed out. Check your internet connection.';
        } else {
          errorMessage = 'Unable to connect to server. Check your internet connection.';
        }
      } else {
        // Request setup error
        errorMessage = error.message || 'Failed to upload image.';
      }
      
      Alert.alert('Upload Failed', errorMessage);
    },
    onSuccess: () => {
      setIsUploadingImage(false);
    },
  });

  // Helper function to format date as YYYY-MM-DD
  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Helper function to format date as MM/YYYY
  const formatMonthYear = (date: Date): string => {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${year}`;
  };

  // Helper function to parse MM/YYYY string to Date
  const parseMonthYear = (monthYear: string): Date => {
    if (!monthYear || monthYear === '') {
      return new Date();
    }
    const parts = monthYear.split('/');
    if (parts.length === 2) {
      const month = parseInt(parts[0], 10) - 1; // Month is 0-indexed
      const year = parseInt(parts[1], 10);
      return new Date(year, month, 1);
    }
    return new Date();
  };

  // Handle date picker change
  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      setShowMonthYearPicker(false);
    }

    if (selectedDate) {
      if (datePickerMode === 'dateOfBirth') {
        const formattedDate = formatDate(selectedDate);
        setFormData((prev: any) => ({ ...prev, dateOfBirth: formattedDate }));
      } else if (datePickerMode === 'startMonthYear' || datePickerMode === 'endMonthYear') {
        const formattedMonthYear = formatMonthYear(selectedDate);
        if (datePickerContext === 'education') {
          setCurrentEducation((prev: any) => ({
            ...prev,
            [datePickerMode === 'startMonthYear' ? 'startMonthYear' : 'endMonthYear']: formattedMonthYear,
          }));
        } else if (datePickerContext === 'project') {
          setCurrentProject((prev: any) => ({
            ...prev,
            [datePickerMode === 'startMonthYear' ? 'startMonthYear' : 'endMonthYear']: formattedMonthYear,
          }));
        } else if (datePickerContext === 'experience') {
          setCurrentExperience((prev: any) => ({
            ...prev,
            [datePickerMode === 'startMonthYear' ? 'startMonthYear' : 'endMonthYear']: formattedMonthYear,
          }));
        }
      }
    }

    if (Platform.OS === 'ios') {
      // On iOS, keep picker open until user confirms
      return;
    }
  };

  // Open date picker for date of birth
  const openDateOfBirthPicker = () => {
    const currentDate = formData.dateOfBirth
      ? new Date(formData.dateOfBirth)
      : new Date();
    setCurrentDateValue(currentDate);
    setDatePickerMode('dateOfBirth');
    setDatePickerContext('personal');
    setShowDatePicker(true);
  };

  // Open month/year picker
  const openMonthYearPicker = (mode: 'startMonthYear' | 'endMonthYear', context: 'education' | 'project' | 'experience') => {
    let currentValue = '';
    if (context === 'education') {
      currentValue = mode === 'startMonthYear' ? currentEducation.startMonthYear : currentEducation.endMonthYear;
    } else if (context === 'project') {
      currentValue = mode === 'startMonthYear' ? currentProject.startMonthYear : currentProject.endMonthYear;
    } else if (context === 'experience') {
      currentValue = mode === 'startMonthYear' ? currentExperience.startMonthYear : currentExperience.endMonthYear;
    }
    
    const date = parseMonthYear(currentValue);
    setCurrentDateValue(date);
    setDatePickerMode(mode);
    setDatePickerContext(context);
    setShowMonthYearPicker(true);
  };

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      if (__DEV__) {
        console.log('🔵 Updating profile section:', sectionId, 'Data:', JSON.stringify(data, null, 2));
        
        // Enhanced logging for personal section (languageKnown)
        if (sectionId === 'personal') {
          console.log('🔵 Personal section save - Payload being sent:', {
            languageKnown: data.languageKnown,
            languageKnownType: typeof data.languageKnown,
            hasLanguageKnown: 'languageKnown' in data,
            allKeys: Object.keys(data),
            fullPayload: JSON.stringify(data, null, 2),
          });
        }
        
        // Enhanced logging for experience section
        if (sectionId === 'experience') {
          console.log('🔍 Experience save - Payload being sent:', {
            experienceArray: data.experience,
            experienceCount: data.experience?.length || 0,
            hasExperienceField: 'experience' in data,
            experienceEntries: data.experience?.map((exp: any, idx: number) => ({
              index: idx,
              companyName: exp.companyName,
              designation: exp.designation,
              location: exp.location,
              department: exp.department,
              startMonthYear: exp.startMonthYear,
              endMonthYear: exp.endMonthYear,
              currentlyWorking: exp.currentlyWorking,
              isFacultyMember: exp.isFacultyMember,
            })),
            fullPayload: JSON.stringify(data, null, 2),
          });
        }
      }
      
      // For experience section, try dedicated endpoint first, fallback to general endpoint
      let endpoint = '/profiles/student';
      if (sectionId === 'experience') {
        endpoint = '/profiles/student/experience';
      }
      
      try {
        const response = await globalApiClient.put(endpoint, data);
        
        if (__DEV__) {
          console.log('Profile update response:', response.data);
          
          // Enhanced logging for experience section response
          if (sectionId === 'experience') {
            console.log('✅ Experience save - Backend response:', {
              success: response.data?.success,
              data: response.data?.data,
              experienceInResponse: response.data?.data?.experience || response.data?.data?.studentProfile?.experience,
            });
          }
        }
        
        return response;
      } catch (error: any) {
        // For experience section, if dedicated endpoint fails, try general endpoint
        if (sectionId === 'experience' && endpoint === '/profiles/student/experience') {
          if (__DEV__) {
            console.log('⚠️ Dedicated experience endpoint failed, trying general endpoint');
          }
          try {
            const generalEndpoint = '/profiles/student';
            const response = await globalApiClient.put(generalEndpoint, data);
            if (__DEV__) {
              console.log('✅ Experience saved via general endpoint:', response.data);
            }
            return response;
          } catch (generalError: any) {
            // If general endpoint also fails, throw the original error
            throw error;
          }
        }
        
        // If profile doesn't exist, try to create it with the provided data
        const errorMessage = error.response?.data?.error?.message || 
                            error.response?.data?.message || 
                            error.message || '';
        
        if (errorMessage.toLowerCase().includes('profile not found') || 
            errorMessage.toLowerCase().includes('student profile not found')) {
          if (__DEV__) {
            console.log('Profile not found, attempting to create profile with provided data');
          }
          
          // Try to create the profile by sending the same data
          // Some backends allow PUT to create if it doesn't exist, but if not, we'll try POST
          try {
            // First, try POST to create (if endpoint exists)
            const createResponse = await globalApiClient.post(endpoint, data);
            if (__DEV__) {
              console.log('Profile created successfully:', createResponse.data);
            }
            return createResponse;
          } catch (createError: any) {
            // If POST doesn't work, try PUT again with minimal required data
            // Use user's firstName and lastName if available
            const minimalData = {
              ...data,
              firstName: data.firstName || user?.firstName || '',
              lastName: data.lastName || user?.lastName || '',
            };
            
            if (__DEV__) {
              console.log('Trying PUT with minimal data:', minimalData);
            }
            
            // Retry the PUT request
            const retryResponse = await globalApiClient.put(endpoint, minimalData);
            if (__DEV__) {
              console.log('Profile created/updated on retry:', retryResponse.data);
            }
            return retryResponse;
          }
        }
        
        // If it's not a "not found" error, rethrow it
        throw error;
      }
    },
    onSuccess: async (response) => {
      if (__DEV__) {
        console.log('✅ Profile update successful:', response.data);
        
        // Enhanced logging for personal section (languageKnown)
        if (sectionId === 'personal') {
          const responseData = response.data?.data || response.data;
          const studentProfile = responseData?.studentProfile || responseData;
          console.log('✅ Personal section save - Response verification:', {
            languageKnownInResponse: studentProfile?.languageKnown,
            formDataLanguageKnown: formData.languageKnown,
            responseStructure: JSON.stringify(responseData, null, 2),
          });
        }
        
        // Enhanced logging for experience section
        if (sectionId === 'experience') {
          const responseData = response.data?.data || response.data;
          const studentProfile = responseData?.studentProfile || responseData;
          const experienceInResponse = studentProfile?.experience || responseData?.experience;
          console.log('✅ Experience section save - Response verification:', {
            experienceInResponse: experienceInResponse,
            experienceCount: Array.isArray(experienceInResponse) ? experienceInResponse.length : 0,
            formDataExperienceCount: Array.isArray(formData.experience) ? formData.experience.length : 0,
            responseStructure: JSON.stringify(responseData, null, 2),
          });
        }
      }
      
      // Invalidate all profile-related queries
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['profiles', 'student'] });
      queryClient.invalidateQueries({ queryKey: ['profiles', 'student', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['profile-completion'] });
      queryClient.invalidateQueries({ queryKey: ['profile-completion', user?.id] });
      
      // If language preference was updated, also update AsyncStorage
      if (sectionId === 'personal' && formData.languageKnown) {
        try {
          // Update selectedLanguage in AsyncStorage for consistency
          await AsyncStorage.setItem('selectedLanguage', formData.languageKnown.toLowerCase());
          if (__DEV__) {
            console.log('Language preference saved to AsyncStorage:', formData.languageKnown);
          }
        } catch (error) {
          if (__DEV__) {
            console.error('Error saving language to AsyncStorage:', error);
          }
        }
      }
      
      // Refetch profile data to ensure UI is updated
      await queryClient.refetchQueries({ queryKey: ['profile'] });
      await queryClient.refetchQueries({ queryKey: ['profiles', 'student'] });
      await queryClient.refetchQueries({ queryKey: ['profile-completion'] });
      
      // Show success message that disappears in 1 second and redirects
      setShowSuccessMessage(true);
      setTimeout(() => {
        setShowSuccessMessage(false);
        navigation.goBack();
      }, 1000);
    },
    onError: (error: any) => {
      let errorMessage = 'Failed to update profile';
      let isDatabaseError = false;
      let responseData: any = null;
      let errorData: any = null;
      
      // Use enhanced error message if available
      if (error.userMessage) {
        errorMessage = error.userMessage;
      } else if (error.response) {
        // Server responded with error status
        // Check for detailed error messages from backend (especially for experience validation)
        responseData = error.response.data;
        errorData = responseData?.error || responseData;
        const status = error.response.status;
        
        // Check for database-related errors
        const errorMessageLower = (errorData?.message || responseData?.message || '').toLowerCase();
        if (
          errorMessageLower.includes('database') ||
          errorMessageLower.includes('prisma') ||
          errorMessageLower.includes('connection') ||
          errorMessageLower.includes('query') ||
          errorMessageLower.includes('constraint') ||
          errorMessageLower.includes('foreign key') ||
          errorMessageLower.includes('unique constraint') ||
          errorMessageLower.includes('datasource') ||
          errorMessageLower.includes('p1001') ||
          status === 500
        ) {
          isDatabaseError = true;
          errorMessage = 'Database error: Unable to save data. Please try again in a moment.';
          if (sectionId === 'experience') {
            errorMessage = 'Database error: Unable to save experience data. The server may be experiencing issues. Please try again.';
          }
        } else if (errorData?.message) {
          errorMessage = errorData.message;
        } else if (responseData?.message) {
          errorMessage = responseData.message;
        } else if (status === 400) {
          // Bad Request - likely validation error
          errorMessage = 'Validation error: Please check that all required fields are filled correctly.';
          if (sectionId === 'experience') {
            errorMessage = 'Experience validation error: Please ensure all required fields (title/designation, dates) are filled correctly.';
          }
        } else if (status === 500) {
          errorMessage = 'Server error: The server encountered an issue. Please try again later.';
          if (sectionId === 'experience') {
            errorMessage = 'Server error: Unable to save experience data. Please try again.';
          }
        } else {
          errorMessage = `Server error: ${status}`;
        }
      } else if (error.request) {
        // Request was made but no response received (network error)
        errorMessage = 'Network error: Unable to connect to server. Please check your internet connection.';
      } else if (error.message) {
        // Error in request setup
        if (error.message.includes('Cannot')) {
          errorMessage = 'Network error: Unable to reach server. Please check your internet connection and try again.';
        } else {
          errorMessage = error.message;
        }
      }
      
      if (__DEV__) {
        console.error('Profile update error:', {
          sectionId,
          isDatabaseError,
          error: error,
          response: error.response?.data,
          request: error.request,
          message: error.message,
          code: error.code,
          networkError: error.networkError,
          finalMessage: errorMessage,
          status: error.response?.status,
        });
        
        // Additional logging for experience section
        if (sectionId === 'experience') {
          const experienceData = error.response?.data?.error?.data?.experience || 
                                error.response?.data?.data?.experience ||
                                error.response?.data?.experience;
          console.error('Experience save error details:', {
            errorResponse: error.response?.data,
            errorStatus: error.response?.status,
            isDatabaseError,
            errorMessage: errorData?.message || responseData?.message || errorMessage,
            experienceDataInError: experienceData,
            fullErrorData: errorData,
            fullResponseData: responseData,
          });
        }
      }
      
      Alert.alert('Error', errorMessage);
    },
  });

  const handleSave = () => {
    try {
      if (__DEV__) {
        console.log('🔵 Save button clicked for section:', sectionId);
        console.log('🔵 Current formData:', formData);
      }
      
      // Prepare data for saving - allow partial updates
      let dataToSave = { ...formData };
    
    // For personal section, ensure firstName and lastName are included
    // Use user's data if not provided in form (for profile creation)
    if (sectionId === 'personal') {
      if (!dataToSave.firstName && user?.firstName) {
        dataToSave.firstName = user.firstName;
      }
      if (!dataToSave.lastName && user?.lastName) {
        dataToSave.lastName = user.lastName;
      }
      
      // Map userStatus display label back to API value
      if (dataToSave.userStatus) {
        const statusLabel = dataToSave.userStatus;
        if (statusLabel === 'Studying in School (10th, 11th or 12th)') {
          dataToSave.userStatus = 'school';
        } else if (statusLabel === 'Studying in College (UG/PG/PhD)') {
          dataToSave.userStatus = 'college';
        } else if (statusLabel === 'Working professional or Other') {
          dataToSave.userStatus = 'working_professional';
        }
        // Also send as exploreStatus for compatibility (if backend uses that field)
        dataToSave.exploreStatus = dataToSave.userStatus;
      }
      
      // Ensure languageKnown is explicitly included in the save
      // Always include it, even if empty string, to ensure backend stores it
      // Preserve the value as-is, don't convert empty to undefined
      if (formData.languageKnown !== undefined) {
        dataToSave.languageKnown = String(formData.languageKnown).trim();
      } else {
        dataToSave.languageKnown = '';
      }
      
      // Also send preferredLanguage for compatibility
      if (formData.languageKnown !== undefined) {
        dataToSave.preferredLanguage = String(formData.languageKnown).trim();
      }
      
      if (__DEV__) {
        console.log('🔵 Personal section save - userStatus and languageKnown:', {
          userStatus: dataToSave.userStatus,
          exploreStatus: dataToSave.exploreStatus,
          languageKnown: dataToSave.languageKnown,
          formDataUserStatus: formData.userStatus,
          formDataLanguageKnown: formData.languageKnown,
          allFormDataKeys: Object.keys(formData),
          dataToSaveKeys: Object.keys(dataToSave),
        });
      }
    }
    
    // For address section, ensure both nativeAddress and currentAddress are properly structured
    if (sectionId === 'address') {
      // Ensure nativeAddress exists and has proper structure
      if (!dataToSave.nativeAddress) {
        dataToSave.nativeAddress = {
          state: '',
          district: '',
          cityVillage: '',
          address: '',
        };
      } else {
        // Ensure all fields exist (handle partial updates)
        dataToSave.nativeAddress = {
          state: dataToSave.nativeAddress.state || '',
          district: dataToSave.nativeAddress.district || '',
          cityVillage: dataToSave.nativeAddress.cityVillage || '',
          address: dataToSave.nativeAddress.address || '',
        };
      }
      
      // Ensure currentAddress exists and has proper structure
      if (!dataToSave.currentAddress) {
        dataToSave.currentAddress = {
          state: '',
          district: '',
          cityVillage: '',
          address: '',
        };
      } else {
        // Ensure all fields exist (handle partial updates)
        dataToSave.currentAddress = {
          state: dataToSave.currentAddress.state || '',
          district: dataToSave.currentAddress.district || '',
          cityVillage: dataToSave.currentAddress.cityVillage || '',
          address: dataToSave.currentAddress.address || '',
        };
      }
      
      if (__DEV__) {
        console.log('📋 Address save - dataToSave:', {
          nativeAddress: dataToSave.nativeAddress,
          currentAddress: dataToSave.currentAddress,
          formDataNativeAddress: formData.nativeAddress,
          formDataCurrentAddress: formData.currentAddress,
        });
      }
    }
    
    // For education section, if there's data in currentEducation that hasn't been added yet,
    // include it in the save operation
    if (sectionId === 'education') {
      // First, ensure all existing education entries have state and city separated (backward compatibility)
      if (dataToSave.education && Array.isArray(dataToSave.education)) {
        dataToSave.education = dataToSave.education.map((edu: any) => {
          // If entry has stateCity but not separate state/city, convert it
          if (edu.stateCity && (!edu.state || !edu.city)) {
            const parts = edu.stateCity.split(',');
            return {
              ...edu,
              state: edu.state || parts[0]?.trim() || '',
              city: edu.city || parts[1]?.trim() || '',
              // Remove stateCity after conversion
              stateCity: undefined,
            };
          }
          return edu;
        });
      }
      
      // Check if currentEducation has any meaningful data (at least school and board)
      const hasCurrentEducationData = 
        currentEducation.schoolInstituteCollege?.trim() || 
        currentEducation.boardUniversity?.trim() ||
        currentEducation.level;
      
      if (hasCurrentEducationData) {
        // Include currentEducation in the education array for saving
        const existingEducation = dataToSave.education || [];
        // Only add if it's not already in the array (simple check)
        // Check if a similar entry exists by comparing key fields
        const isDuplicate = existingEducation.some((edu: any) => 
          edu.schoolInstituteCollege === currentEducation.schoolInstituteCollege &&
          edu.boardUniversity === currentEducation.boardUniversity &&
          edu.level === currentEducation.level
        );
        
        if (!isDuplicate) {
          // Ensure state and city are properly set (handle backward compatibility)
          const educationToAdd = {
            ...currentEducation,
            // Remove stateCity if it exists, ensure state and city are separate
            state: currentEducation.state || ((currentEducation as any).stateCity ? (currentEducation as any).stateCity.split(',')[0]?.trim() : ''),
            city: currentEducation.city || ((currentEducation as any).stateCity ? (currentEducation as any).stateCity.split(',')[1]?.trim() : ''),
          };
          // Remove stateCity from the object if it exists
          delete (educationToAdd as any).stateCity;
          
          dataToSave.education = [...existingEducation, educationToAdd];
          
          if (__DEV__) {
            console.log('Including currentEducation in save:', educationToAdd);
          }
        }
      }
    }
    
    // For competitive exams section, if there's data in currentExam that hasn't been added yet,
    // include it in the save operation
    if (sectionId === 'competitive') {
      // Check if currentExam has any meaningful data (at least examName)
      const hasCurrentExamData = currentExam.examName?.trim();
      
      if (hasCurrentExamData) {
        const existingExams = dataToSave.competitiveExams || [];
        // Check if a similar entry exists by comparing key fields
        const isDuplicate = existingExams.some((exam: any) => 
          exam.examName === currentExam.examName &&
          exam.year === currentExam.year
        );
        
        if (!isDuplicate) {
          dataToSave.competitiveExams = [...existingExams, { ...currentExam }];
          
          if (__DEV__) {
            console.log('Including currentExam in save:', currentExam);
          }
        }
      }
    }
    
    // For projects section, if there's data in currentProject that hasn't been added yet,
    // include it in the save operation
    if (sectionId === 'projects') {
      // Check if currentProject has any meaningful data (at least projectName)
      const hasCurrentProjectData = currentProject.projectName?.trim();
      
      if (hasCurrentProjectData) {
        const existingProjects = dataToSave.projects || [];
        // Check if a similar entry exists by comparing key fields
        const isDuplicate = existingProjects.some((project: any) => 
          project.projectName === currentProject.projectName &&
          project.location === currentProject.location
        );
        
        if (!isDuplicate) {
          dataToSave.projects = [...existingProjects, { ...currentProject }];
          
          if (__DEV__) {
            console.log('Including currentProject in save:', currentProject);
          }
        }
      }
    }
    
    // For experience section, save the experience array from formData
    // User must add experiences using "Add More" button before saving
    if (sectionId === 'experience') {
      // Initialize experience array from formData
      let experiencesToSave = formData.experience || [];
      
      if (__DEV__) {
        console.log('📋 Experience save - initial data:', {
          formDataExperience: formData.experience,
          experiencesToSave,
          length: experiencesToSave?.length || 0,
          isArray: Array.isArray(experiencesToSave),
          currentExperience,
        });
      }
      
      // Check if currentExperience has meaningful data to include in save
      // Add safety check for currentExperience
      if (currentExperience) {
        const hasCurrentExperienceData = 
          (currentExperience.companyName && currentExperience.companyName.trim()) ||
          (currentExperience.designation && currentExperience.designation.trim()) ||
          (currentExperience.location && currentExperience.location.trim()) ||
          (currentExperience.department && currentExperience.department.trim()) ||
          (currentExperience.startMonthYear && currentExperience.startMonthYear.trim()) ||
          (currentExperience.aboutRole && currentExperience.aboutRole.trim());
        
        // If currentExperience has data, validate and add it
        if (hasCurrentExperienceData) {
          // Validate required fields
          if (!currentExperience.companyName || !currentExperience.companyName.trim()) {
            Alert.alert('Validation Error', 'Company name is required');
            return;
          }
          if (!currentExperience.location || !currentExperience.location.trim()) {
            Alert.alert('Validation Error', 'Location is required');
            return;
          }
          if (!currentExperience.department || !currentExperience.department.trim()) {
            Alert.alert('Validation Error', 'Department is required');
            return;
          }
          if (!currentExperience.designation || !currentExperience.designation.trim()) {
            Alert.alert('Validation Error', 'Designation is required');
            return;
          }
          if (!currentExperience.startMonthYear || !currentExperience.startMonthYear.trim()) {
            Alert.alert('Validation Error', 'Start month & year is required');
            return;
          }
          if (!currentExperience.currentlyWorking && (!currentExperience.endMonthYear || !currentExperience.endMonthYear.trim())) {
            Alert.alert('Validation Error', 'End month & year is required when not currently working');
            return;
          }
          if (!currentExperience.aboutRole || !currentExperience.aboutRole.trim()) {
            Alert.alert('Validation Error', 'About role is required');
            return;
          }
          
          // Add currentExperience to the array
          const currentExpEntry = {
            companyName: (currentExperience.companyName || '').trim(),
            location: (currentExperience.location || '').trim(),
            department: (currentExperience.department || '').trim(),
            designation: (currentExperience.designation || '').trim(),
            isFacultyMember: currentExperience.isFacultyMember || false,
            currentlyWorking: currentExperience.currentlyWorking || false,
            startMonthYear: (currentExperience.startMonthYear || '').trim(),
            endMonthYear: currentExperience.currentlyWorking ? '' : ((currentExperience.endMonthYear || '').trim()),
            aboutRole: (currentExperience.aboutRole || '').trim(),
          };
          
          experiencesToSave = [...experiencesToSave, currentExpEntry];
        }
      }
      
      // Ensure all experience entries are properly formatted for backend
      if (experiencesToSave && Array.isArray(experiencesToSave) && experiencesToSave.length > 0) {
        dataToSave.experience = experiencesToSave.map((exp: any, index: number) => {
          // Clean up the experience entry
          const cleanedExp: any = {
            companyName: exp.companyName?.trim() || '',
            location: exp.location?.trim() || '',
            department: exp.department?.trim() || '',
            designation: exp.designation?.trim() || '',
            isFacultyMember: exp.isFacultyMember || false,
            currentlyWorking: exp.currentlyWorking || false,
            startMonthYear: exp.startMonthYear?.trim() || '',
            endMonthYear: exp.currentlyWorking ? '' : (exp.endMonthYear?.trim() || ''),
            aboutRole: exp.aboutRole?.trim() || '',
          };
          
          return cleanedExp;
        });
      } else {
        // Allow saving empty array to clear all experiences
        dataToSave.experience = [];
      }
      
      // Ensure experience is always an array (even if empty)
      if (!dataToSave.experience || !Array.isArray(dataToSave.experience)) {
        dataToSave.experience = [];
      }
      
      // Ensure experience field is always present in the payload
      // This is critical for backend to store/update the field
      // Also send as 'experiences' for compatibility
      if (!('experience' in dataToSave)) {
        dataToSave.experience = [];
      }
      // Send both 'experience' and 'experiences' to ensure backend receives it
      if (!('experiences' in dataToSave)) {
        dataToSave.experiences = dataToSave.experience;
      }
      
      if (__DEV__) {
        console.log('📋 Experience save - final dataToSave:', {
          experience: dataToSave.experience,
          experienceLength: dataToSave.experience?.length || 0,
          formDataExperience: formData.experience,
          formDataExperienceLength: formData.experience?.length || 0,
          hasExperienceField: 'experience' in dataToSave,
          fullDataToSave: JSON.stringify(dataToSave, null, 2),
        });
        console.log('📋 Experience entries being saved:', JSON.stringify(dataToSave.experience, null, 2));
      }
    }
    
      // Allow saving even with partial data - backend should handle merging
      updateMutation.mutate(dataToSave);
    } catch (error: any) {
      if (__DEV__) {
        console.error('❌ Error in handleSave:', error);
      }
      Alert.alert('Error', 'An error occurred while saving. Please try again.');
    }
  };

  const handleAddSkill = (type: 'technical' | 'soft', skill: string) => {
    if (!skill.trim()) return;
    setFormData((prev: any) => ({
      ...prev,
      [type === 'technical' ? 'technicalSkills' : 'softSkills']: [
        ...(prev[type === 'technical' ? 'technicalSkills' : 'softSkills'] || []),
        skill.trim(),
      ],
    }));
  };

  const handleRemoveSkill = (type: 'technical' | 'soft', index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      [type === 'technical' ? 'technicalSkills' : 'softSkills']: prev[
        type === 'technical' ? 'technicalSkills' : 'softSkills'
      ].filter((_: any, i: number) => i !== index),
    }));
  };

  const handleAddInterestHobby = () => {
    if (!currentInterestHobby.trim()) return;
    setFormData((prev: any) => ({
      ...prev,
      interestHobbies: [...(prev.interestHobbies || []), currentInterestHobby.trim()],
    }));
    setCurrentInterestHobby('');
  };

  const handleRemoveInterestHobby = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      interestHobbies: prev.interestHobbies.filter((_: any, i: number) => i !== index),
    }));
  };

  const handleAddProfessionalSkill = () => {
    if (!currentProfessionalSkill.trim()) return;
    setFormData((prev: any) => ({
      ...prev,
      professionalSkills: [...(prev.professionalSkills || []), currentProfessionalSkill.trim()],
    }));
    setCurrentProfessionalSkill('');
  };

  const handleRemoveProfessionalSkill = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      professionalSkills: prev.professionalSkills.filter((_: any, i: number) => i !== index),
    }));
  };

  const handleAddExam = () => {
    if (!currentExam.examName.trim()) return;
    setFormData((prev: any) => ({
      ...prev,
      competitiveExams: [...(prev.competitiveExams || []), { ...currentExam }],
    }));
    setCurrentExam({ examName: '', year: '', unit: '', score: '', scoreCard: '' });
  };

  const handleRemoveExam = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      competitiveExams: prev.competitiveExams.filter((_: any, i: number) => i !== index),
    }));
  };

  const handleAddProject = () => {
    if (!currentProject.projectName.trim()) return;
    const projects = formData.projects || [];
    
    if (editingProjectIndex !== null) {
      // Update existing project
      const updatedProjects = [...projects];
      updatedProjects[editingProjectIndex] = { ...currentProject };
      setFormData((prev: any) => ({
        ...prev,
        projects: updatedProjects,
      }));
      setEditingProjectIndex(null);
    } else {
      // Add new project
      setFormData((prev: any) => ({
        ...prev,
        projects: [...projects, { ...currentProject }],
      }));
    }
    
    setCurrentProject({ 
      projectName: '', 
      location: '', 
      department: '', 
      designation: '', 
      startMonthYear: '', 
      endMonthYear: '', 
      aboutProject: '' 
    });
  };

  const handleRemoveProject = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      projects: prev.projects.filter((_: any, i: number) => i !== index),
    }));
  };

  const handleAddExperience = () => {
    // Validate required fields
    if (!currentExperience.companyName?.trim()) {
      Alert.alert('Validation Error', 'Company name is required');
      return;
    }
    if (!currentExperience.location?.trim()) {
      Alert.alert('Validation Error', 'Location is required');
      return;
    }
    if (!currentExperience.department?.trim()) {
      Alert.alert('Validation Error', 'Department is required');
      return;
    }
    if (!currentExperience.designation?.trim()) {
      Alert.alert('Validation Error', 'Designation is required');
      return;
    }
    if (!currentExperience.startMonthYear?.trim()) {
      Alert.alert('Validation Error', 'Start month & year is required');
      return;
    }
    if (!currentExperience.currentlyWorking && !currentExperience.endMonthYear?.trim()) {
      Alert.alert('Validation Error', 'End month & year is required when not currently working');
      return;
    }
    if (!currentExperience.aboutRole?.trim()) {
      Alert.alert('Validation Error', 'About role is required');
      return;
    }

    // Prepare experience entry
    const experienceEntry = {
      companyName: currentExperience.companyName.trim(),
      location: currentExperience.location.trim(),
      department: currentExperience.department.trim(),
      designation: currentExperience.designation.trim(),
      isFacultyMember: currentExperience.isFacultyMember || false,
      currentlyWorking: currentExperience.currentlyWorking || false,
      startMonthYear: currentExperience.startMonthYear.trim(),
      endMonthYear: currentExperience.currentlyWorking ? '' : (currentExperience.endMonthYear?.trim() || ''),
      aboutRole: currentExperience.aboutRole.trim(),
    };

    const experiences = formData.experience || [];
    
    if (editingExperienceIndex !== null) {
      // Update existing experience
      const updatedExperiences = [...experiences];
      updatedExperiences[editingExperienceIndex] = experienceEntry;
      setFormData((prev: any) => ({
        ...prev,
        experience: updatedExperiences,
      }));
      setEditingExperienceIndex(null);
    } else {
      // Add new experience
      setFormData((prev: any) => ({
        ...prev,
        experience: [...experiences, experienceEntry],
      }));
    }
    
    // Reset form
    setCurrentExperience({ 
      companyName: '', 
      companyId: '', // Reset companyId
      location: '', 
      department: '', 
      designation: '', 
      isFacultyMember: false,
      currentlyWorking: false,
      startMonthYear: '', 
      endMonthYear: '', 
      aboutRole: '' 
    });
    // Hide form after adding/editing experience
    setShowExperienceForm(false);
  };

  const handleRemoveExperience = (index: number) => {
    const experience = formData.experience?.[index];
    const experienceTitle = experience?.designation || experience?.companyName || 'this experience';
    
    Alert.alert(
      'Delete Experience',
      `Are you sure you want to delete ${experienceTitle}? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setFormData((prev: any) => ({
              ...prev,
              experience: prev.experience.filter((_: any, i: number) => i !== index),
            }));
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleAddEducation = () => {
    // Validation: require either college or schoolInstituteCollege
    const hasSchoolOrCollege = currentEducation.college?.trim() || currentEducation.schoolInstituteCollege?.trim();
    if (!hasSchoolOrCollege || !currentEducation.boardUniversity.trim()) return;
    
    const educations = formData.education || [];
    
    if (editingEducationIndex !== null) {
      // Update existing education
      const updatedEducations = [...educations];
      updatedEducations[editingEducationIndex] = { ...currentEducation };
      setFormData((prev: any) => ({
        ...prev,
        education: updatedEducations,
      }));
      setEditingEducationIndex(null);
    } else {
      // Add new education
      setFormData((prev: any) => ({
        ...prev,
        education: [...educations, { ...currentEducation }],
      }));
    }
    
    // Reset form
    setCurrentEducation({
      level: '',
      currentlyStudying: false,
      schoolInstituteCollege: '',
      boardUniversity: '',
      country: '',
      state: '',
      city: '',
      startMonthYear: '',
      endMonthYear: '',
      category: '',
      courseSubjects: '',
      year: '',
      unit: '',
      aggregateScore: '',
      mainSubjects: '',
      certificate: '',
      // Reset new fields
      college: '',
      collegeId: '',
      courseCategory: '',
      courseCategoryId: '',
      course: '',
      courseId: '',
      section: '',
      sectionId: '',
      semester: '',
      semesterId: '',
    });
    // Hide form after adding/updating education
    setShowEducationForm(false);
  };

  const handleRemoveEducation = (index: number) => {
    const education = formData.education?.[index];
    const educationTitle = education?.level || education?.schoolInstituteCollege || education?.college || 'this education';
    
    Alert.alert(
      'Delete Education',
      `Are you sure you want to delete ${educationTitle}? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setFormData((prev: any) => ({
              ...prev,
              education: prev.education.filter((_: any, i: number) => i !== index),
            }));
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleEditEducation = (index: number) => {
    const educations = formData.education || [];
    const educationToEdit = educations[index];
    if (educationToEdit) {
      setCurrentEducation({ ...educationToEdit });
      setEditingEducationIndex(index);
      setShowEducationForm(true);
    }
  };

  const handleEditExperience = (index: number) => {
    const experiences = formData.experience || [];
    const experienceToEdit = experiences[index];
    if (experienceToEdit) {
      setCurrentExperience({ ...experienceToEdit });
      setEditingExperienceIndex(index);
      setShowExperienceForm(true);
    }
  };

  const handleEditProject = (index: number) => {
    const projects = formData.projects || [];
    const projectToEdit = projects[index];
    if (projectToEdit) {
      setCurrentProject({ ...projectToEdit });
      setEditingProjectIndex(index);
    }
  };

  const handleImagePicker = async (fieldKey: string) => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant permission to access your photos.');
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: fieldKey === 'profilePicture' ? [1, 1] : [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const imageUri = result.assets[0].uri;
        
        // For profile picture, upload the image and store the URL
        if (fieldKey === 'profilePicture') {
          setIsUploadingImage(true);
          try {
            if (__DEV__) {
              console.log('📤 Uploading profile picture from image picker...');
            }
            
            const imageUrl = await uploadFileMutation.mutateAsync(imageUri);
            
            if (imageUrl) {
              setFormData((prev: any) => ({
                ...prev,
                [fieldKey]: imageUrl,
              }));
              
              if (__DEV__) {
                console.log('✅ Profile picture uploaded and stored:', imageUrl);
              }
            } else {
              throw new Error('No URL returned from upload');
            }
          } catch (error: any) {
            if (__DEV__) {
              console.error('❌ Failed to upload profile picture:', error);
            }
            // Error alert is already shown by uploadFileMutation.onError
          } finally {
            setIsUploadingImage(false);
          }
        } else {
          // For other images (certificates, etc.), just store the local URI
          // They will be uploaded when the form is saved
          setFormData((prev: any) => ({
            ...prev,
            [fieldKey]: imageUri,
          }));
        }
      }
    } catch (error) {
      setIsUploadingImage(false);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
      if (__DEV__) {
        console.error('Image picker error:', error);
      }
    }
  };

  // Helper function to check if file is PDF
  const isPDF = (uri: string): boolean => {
    if (!uri) return false;
    return uri.toLowerCase().endsWith('.pdf') || uri.toLowerCase().includes('pdf') || uri.toLowerCase().includes('application/pdf');
  };

  // Handle document picker for PDFs and images (certificates, degrees, educational documents)
  const handleDocumentPicker = async (fieldKey: string, context: 'education' | 'exam' = 'education') => {
    try {
      // Show action sheet to choose between image and PDF
      Alert.alert(
        'Select Document Type',
        'Choose the type of document you want to upload',
        [
          {
            text: 'Image (JPG/PNG)',
            onPress: async () => {
              try {
                const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (status !== 'granted') {
                  Alert.alert('Permission Required', 'Please grant permission to access your photos.');
                  return;
                }
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  allowsEditing: true,
                  aspect: [4, 3],
                  quality: 0.8,
                });
                if (!result.canceled && result.assets && result.assets.length > 0) {
                  const fileUri = result.assets[0].uri;
                  if (context === 'education') {
                    setCurrentEducation({ ...currentEducation, [fieldKey]: fileUri });
                  } else if (context === 'exam') {
                    setCurrentExam({ ...currentExam, [fieldKey]: fileUri });
                  }
                }
              } catch (error) {
                Alert.alert('Error', 'Failed to pick image. Please try again.');
              }
            },
          },
          {
            text: 'PDF Document',
            onPress: async () => {
              try {
                const result = await DocumentPicker.getDocumentAsync({
                  type: 'application/pdf',
                  copyToCacheDirectory: true,
                });
                if (!result.canceled && result.assets && result.assets.length > 0) {
                  const fileUri = result.assets[0].uri;
                  if (context === 'education') {
                    setCurrentEducation({ ...currentEducation, [fieldKey]: fileUri });
                  } else if (context === 'exam') {
                    setCurrentExam({ ...currentExam, [fieldKey]: fileUri });
                  }
                }
              } catch (error) {
                Alert.alert('Error', 'Failed to pick PDF. Please try again.');
              }
            },
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to pick document. Please try again.');
    }
  };

  const renderField = (field: any) => {
    // Handle image upload field
    if (field.type === 'image') {
      const imageUri = formData[field.key] || '';
      return (
        <View key={field.key} style={styles.imageUploadSection}>
          <Text style={styles.imageUploadLabel}>{field.label}</Text>
          {imageUri ? (
            <View style={styles.imagePreviewContainer}>
              <Image source={{ uri: imageUri }} style={styles.imagePreview} />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={() => setFormData((prev: any) => ({ ...prev, [field.key]: '' }))}
              >
                <Ionicons name="close-circle" size={24} color={colors.error} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.imageUploadButton}
              onPress={() => handleImagePicker(field.key)}
              disabled={isUploadingImage || uploadFileMutation.isPending}
            >
              {isUploadingImage || uploadFileMutation.isPending ? (
                <>
                  <Ionicons name="hourglass-outline" size={32} color={colors.primary} />
                  <Text style={styles.imageUploadText}>Uploading...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="camera-outline" size={32} color={colors.textTertiary} />
                  <Text style={styles.imageUploadText}>Tap to upload image</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      );
    }
    if (field.type === 'nestedAddress') {
      // Ensure nestedData always has the proper structure
      const nestedData = formData[field.key] || {
        state: '',
        district: '',
        cityVillage: '',
        address: '',
      };
      
      // Ensure all fields exist (handle partial data)
      const safeNestedData = {
        state: nestedData.state || '',
        district: nestedData.district || '',
        cityVillage: nestedData.cityVillage || '',
        address: nestedData.address || '',
      };
      
      return (
        <View key={field.key} style={styles.nestedAddressSection}>
          <Text style={styles.nestedAddressTitle}>{field.label}</Text>
          <Input
            label="State"
            placeholder="Enter state"
            value={safeNestedData.state}
            onChangeText={(text) => {
              setFormData((prev: any) => {
                const currentNested = prev[field.key] || {
                  state: '',
                  district: '',
                  cityVillage: '',
                  address: '',
                };
                return {
                  ...prev,
                  [field.key]: { ...currentNested, state: text },
                };
              });
            }}
          />
          <Input
            label="District"
            placeholder="Enter district"
            value={safeNestedData.district}
            onChangeText={(text) => {
              setFormData((prev: any) => {
                const currentNested = prev[field.key] || {
                  state: '',
                  district: '',
                  cityVillage: '',
                  address: '',
                };
                return {
                  ...prev,
                  [field.key]: { ...currentNested, district: text },
                };
              });
            }}
          />
          <Input
            label="City/Village"
            placeholder="Enter city or village"
            value={safeNestedData.cityVillage}
            onChangeText={(text) => {
              setFormData((prev: any) => {
                const currentNested = prev[field.key] || {
                  state: '',
                  district: '',
                  cityVillage: '',
                  address: '',
                };
                return {
                  ...prev,
                  [field.key]: { ...currentNested, cityVillage: text },
                };
              });
            }}
          />
          <Input
            label="Address"
            placeholder="Enter address"
            value={safeNestedData.address}
            onChangeText={(text) => {
              setFormData((prev: any) => {
                const currentNested = prev[field.key] || {
                  state: '',
                  district: '',
                  cityVillage: '',
                  address: '',
                };
                return {
                  ...prev,
                  [field.key]: { ...currentNested, address: text },
                };
              });
            }}
            multiline
          />
        </View>
      );
    }
    if (field.type === 'nested') {
      const nestedData = formData[field.key] || {};
      return (
        <View key={field.key} style={styles.nestedSection}>
          <Text style={styles.nestedTitle}>{field.label}</Text>
          {field.key === 'graduation' ? (
            <>
              <Input
                placeholder="Degree"
                value={nestedData.degree || ''}
                onChangeText={(text) =>
                  setFormData((prev: any) => ({
                    ...prev,
                    [field.key]: { ...nestedData, degree: text },
                  }))
                }
              />
              <Input
                placeholder="Institution"
                value={nestedData.institution || ''}
                onChangeText={(text) =>
                  setFormData((prev: any) => ({
                    ...prev,
                    [field.key]: { ...nestedData, institution: text },
                  }))
                }
              />
              <View style={styles.row}>
                <Input
                  placeholder="Year"
                  value={nestedData.year || ''}
                  onChangeText={(text) =>
                    setFormData((prev: any) => ({
                      ...prev,
                      [field.key]: { ...nestedData, year: text },
                    }))
                  }
                  style={styles.halfInput}
                />
                <Input
                  placeholder="Percentage"
                  value={nestedData.percentage || ''}
                  onChangeText={(text) =>
                    setFormData((prev: any) => ({
                      ...prev,
                      [field.key]: { ...nestedData, percentage: text },
                    }))
                  }
                  style={styles.halfInput}
                />
              </View>
            </>
          ) : (
            <>
              <Input
                placeholder="Institution"
                value={nestedData.institution || ''}
                onChangeText={(text) =>
                  setFormData((prev: any) => ({
                    ...prev,
                    [field.key]: { ...nestedData, institution: text },
                  }))
                }
              />
              <View style={styles.row}>
                <Input
                  placeholder="Year"
                  value={nestedData.year || ''}
                  onChangeText={(text) =>
                    setFormData((prev: any) => ({
                      ...prev,
                      [field.key]: { ...nestedData, year: text },
                    }))
                  }
                  style={styles.halfInput}
                />
                <Input
                  placeholder="Percentage"
                  value={nestedData.percentage || ''}
                  onChangeText={(text) =>
                    setFormData((prev: any) => ({
                      ...prev,
                      [field.key]: { ...nestedData, percentage: text },
                    }))
                  }
                  style={styles.halfInput}
                />
              </View>
            </>
          )}
        </View>
      );
    }

    if (field.type === 'educationArray') {
      const educations = formData.education || [];
      const hasEducations = educations.length > 0;
      // Show form only if:
      // 1. There are no educations (first time entry), OR
      // 2. User explicitly clicked "Add More" (showEducationForm is true)
      const shouldShowForm = !hasEducations || showEducationForm;
      
      return (
        <View key={field.key} style={styles.arraySection}>
          {/* List of Saved Educations - Always Show First When They Exist */}
          {hasEducations && educations.map((edu: any, index: number) => (
            <Card key={index} style={styles.arrayCard} variant="outlined">
              <View style={styles.arrayCardHeader}>
                <View>
                  <Text style={styles.arrayCardTitle}>{edu.level || 'Education Entry'}</Text>
                  <Text style={styles.arrayCardSubtitle}>{edu.schoolInstituteCollege}</Text>
                </View>
                <View style={styles.arrayCardActions}>
                  <TouchableOpacity onPress={() => handleEditEducation(index)} style={styles.editButton}>
                    <Ionicons name="create-outline" size={18} color={colors.black} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleRemoveEducation(index)}>
                    <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.arrayCardText}>Board/University: {edu.boardUniversity}</Text>
              <Text style={styles.arrayCardText}>Country: {edu.country}</Text>
              <Text style={styles.arrayCardText}>State: {edu.state || (edu as any).stateCity}</Text>
              <Text style={styles.arrayCardText}>City: {edu.city || ((edu as any).stateCity ? (edu as any).stateCity.split(',')[1]?.trim() : '')}</Text>
              {edu.currentlyStudying && (
                <Text style={styles.arrayCardText}>Currently Studying: Yes</Text>
              )}
            </Card>
          ))}

          {/* Add More Button - Show below saved educations when form is hidden */}
          {hasEducations && !showEducationForm && (
            <Button
              title="Add More"
              onPress={() => setShowEducationForm(true)}
              variant="primary"
              size="large"
              style={styles.addMoreButtonNoFlex}
            />
          )}

          {/* Education Form - Show only when there are no educations OR when "Add More" is clicked */}
          {shouldShowForm && (
            <Card style={styles.educationFormCard} variant="outlined">
            <View>
              <Text style={styles.inputLabel}>Select Level*</Text>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={() => {
                  setDropdownField('level');
                  setDropdownOptions([
                    'High School (Matriculation / Grade 10)',
                    'Higher Secondary (Intermediate / Grade 12)',
                    'Vocational Education (Diploma / ITI)',
                    "Undergraduate (Bachelor's)",
                    "Postgraduate (Master's)",
                    'Doctoral (PhD)',
                  ]);
                  setShowDropdown(true);
                }}
              >
                <Text style={[styles.dropdownText, !currentEducation.level && styles.dropdownPlaceholder]}>
                  {currentEducation.level ? (educationLevelDisplay[currentEducation.level] || currentEducation.level) : 'Select Level'}
                </Text>
                <Ionicons name="chevron-down" size={20} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.checkboxContainer}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => setCurrentEducation({ ...currentEducation, currentlyStudying: !currentEducation.currentlyStudying })}
              >
                {currentEducation.currentlyStudying ? (
                  <Ionicons name="checkbox" size={24} color={colors.primary} />
                ) : (
                  <Ionicons name="square-outline" size={24} color={colors.textTertiary} />
                )}
                <Text style={styles.checkboxLabel}>Currently Studying Here</Text>
              </TouchableOpacity>
            </View>

            {/* College Dropdown - Show for all levels */}
            {(__DEV__ || institutes) && (
              <View style={{ marginBottom: spacing.xs }}>
                {isLoadingInstitutes ? (
                  <Text style={{ fontSize: 11, color: colors.textTertiary, fontStyle: 'italic' }}>
                    Loading colleges...
                  </Text>
                ) : institutes && institutes.length > 0 ? (
                  <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                    {institutes.length} {institutes.length === 1 ? 'college' : 'colleges'} available
                  </Text>
                ) : institutes && institutes.length === 0 ? (
                  <Text style={{ fontSize: 11, color: colors.warning }}>
                    No colleges found. Please check your connection or contact support.
                  </Text>
                ) : null}
              </View>
            )}
            <Dropdown
              label="College*"
              placeholder="Select or type college name"
              value={currentEducation.college}
              options={institutes || []}
              isLoading={isLoadingInstitutes}
              onChangeText={(text) => {
                // Find if the text matches an option (case-insensitive, space-normalized)
                const normalizeForMatch = (str: string) => str.toLowerCase().trim().replace(/\s+/g, ' ');
                const normalizedText = normalizeForMatch(text);
                const matchedOption = institutes?.find((inst: any) => {
                  const normalizedName = normalizeForMatch(inst.name || '');
                  return normalizedName === normalizedText || inst.name?.toLowerCase() === text.toLowerCase();
                });
                setCurrentEducation((prev) => ({
                  ...prev,
                  college: text,
                  collegeId: matchedOption ? String(matchedOption.id) : '',
                  // Keep schoolInstituteCollege for backward compatibility
                  schoolInstituteCollege: text,
                }));
              }}
              onSelect={(option) => {
                setCurrentEducation((prev) => ({
                  ...prev,
                  college: option.name,
                  collegeId: String(option.id),
                  schoolInstituteCollege: option.name,
                }));
              }}
            />

            <Input
              label="Board/University*"
              placeholder="Enter board/university"
              value={currentEducation.boardUniversity}
              onChangeText={(text) => setCurrentEducation({ ...currentEducation, boardUniversity: text })}
            />

            <Input
              label="Country*"
              placeholder="Enter country"
              value={currentEducation.country}
              onChangeText={(text) => setCurrentEducation({ ...currentEducation, country: text })}
            />

            <Input
              label="State*"
              placeholder="Enter state"
              value={currentEducation.state}
              onChangeText={(text) => setCurrentEducation({ ...currentEducation, state: text })}
            />

            <Input
              label="City*"
              placeholder="Enter city"
              value={currentEducation.city}
              onChangeText={(text) => setCurrentEducation({ ...currentEducation, city: text })}
            />

            <View>
              <Text style={styles.inputLabel}>Start Month & Year*</Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => openMonthYearPicker('startMonthYear', 'education')}
              >
                <Text style={[styles.datePickerText, !currentEducation.startMonthYear && styles.datePickerPlaceholder]}>
                  {currentEducation.startMonthYear || 'Select Start Month & Year'}
                </Text>
                <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            
            {/* Only show End Month & Year if not currently studying */}
            {!currentEducation.currentlyStudying && (
              <View>
                <Text style={styles.inputLabel}>End Month & Year</Text>
                <TouchableOpacity
                  style={styles.datePickerButton}
                  onPress={() => openMonthYearPicker('endMonthYear', 'education')}
                >
                  <Text style={[styles.datePickerText, !currentEducation.endMonthYear && styles.datePickerPlaceholder]}>
                    {currentEducation.endMonthYear || 'Select End Month & Year'}
                  </Text>
                  <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            )}

            {/* Only show Category, Course, Section, and Semester if level is NOT 10th or 12th */}
            {currentEducation.level !== '10th' && currentEducation.level !== '12th' && (
              <>
                {/* Course Category - Only show if college is selected */}
                {currentEducation.collegeId ? (
                  <Dropdown
                    label="Course Category*"
                    placeholder="Select or type course category"
                    value={currentEducation.courseCategory}
                    options={(instituteDetails?.courseCategories || [])
                      .map((cat: any) => ({
                        id: cat.id || cat._id || String(cat),
                        name: cat.name || cat.categoryName || cat.title || String(cat) || '',
                      }))
                      .filter((cat: any) => cat.name && cat.name.trim() !== '')}
                    onChangeText={(text) => {
                      const categories = instituteDetails?.courseCategories || [];
                      const matchedOption = categories.find((cat: any) => 
                        (cat.name || cat.categoryName || cat.title) === text
                      );
                      setCurrentEducation((prev) => ({
                        ...prev,
                        courseCategory: text,
                        courseCategoryId: matchedOption ? String(matchedOption.id) : '',
                        category: text,
                      }));
                    }}
                    onSelect={(option) => {
                      setCurrentEducation((prev) => ({
                        ...prev,
                        courseCategory: option.name,
                        courseCategoryId: String(option.id),
                        category: option.name,
                      }));
                    }}
                    isLoading={isLoadingInstituteDetails}
                  />
                ) : (
                  <Input
                    label="Category*"
                    placeholder="Enter category (select college first to see options)"
                    value={currentEducation.category}
                    onChangeText={(text) => setCurrentEducation({ ...currentEducation, category: text })}
                  />
                )}

                {/* Course - Only show if college is selected */}
                {currentEducation.collegeId ? (
                  <Dropdown
                    label="Course*"
                    placeholder="Select or type course name"
                    value={currentEducation.course}
                    options={filteredCourses
                      .map((course: any) => ({
                        id: course.id || course._id || String(course),
                        name: course.name || course.courseName || course.title || String(course) || '',
                      }))
                      .filter((course: any) => course.name && course.name.trim() !== '')}
                    onChangeText={(text) => {
                      const matchedOption = filteredCourses.find((course: any) => 
                        (course.name || course.courseName || course.title) === text
                      );
                      setCurrentEducation((prev) => ({
                        ...prev,
                        course: text,
                        courseId: matchedOption ? String(matchedOption.id) : '',
                        courseSubjects: text,
                      }));
                    }}
                    onSelect={(option) => {
                      setCurrentEducation((prev) => ({
                        ...prev,
                        course: option.name,
                        courseId: String(option.id),
                        courseSubjects: option.name,
                      }));
                    }}
                    isLoading={isLoadingInstituteDetails}
                  />
                ) : (
                  <Input
                    label="Course/Subjects*"
                    placeholder="Enter course/subjects (select college first to see options)"
                    value={currentEducation.courseSubjects}
                    onChangeText={(text) => setCurrentEducation({ ...currentEducation, courseSubjects: text })}
                  />
                )}

                {/* Semester - Only show if college is selected */}
                {currentEducation.collegeId ? (() => {
                  // Transform semesters data for dropdown - handle various formats
                  const semesterOptions = (semestersData || [])
                    .map((sem: any, index: number) => {
                      try {
                        // Handle different data structures: objects, strings, numbers
                        if (typeof sem === 'string' || typeof sem === 'number') {
                          return {
                            id: String(sem),
                            name: String(sem),
                          };
                        }
                        // Handle object structure with various possible property names
                        if (sem && typeof sem === 'object') {
                          const id = sem.id || sem._id || sem.semesterId || index;
                          const name = sem.name || sem.semesterName || sem.title || sem.label || String(sem.value || sem);
                          if (name && String(name).trim() !== '') {
                            return {
                              id: String(id || index),
                              name: String(name).trim(),
                            };
                          }
                        }
                        return null;
                      } catch (error) {
                        if (__DEV__) {
                          console.warn('[Education Form] Error processing semester option:', sem, error);
                        }
                        return null;
                      }
                    })
                    .filter((sem: any): sem is { id: string; name: string } => sem !== null && sem?.name && sem.name.trim() !== '');

                  if (__DEV__) {
                    console.log('[Education Form] Semester options:', semesterOptions.length, 'from', semestersData);
                  }

                  return (
                    <Dropdown
                      label="Semester"
                      placeholder="Select or type semester"
                      value={currentEducation.semester}
                      options={semesterOptions}
                      onChangeText={(text) => {
                        const semesters = semestersData || [];
                        const matchedOption = semesters.find((sem: any) => {
                          if (typeof sem === 'string' || typeof sem === 'number') {
                            return String(sem) === text;
                          }
                          if (sem && typeof sem === 'object') {
                            const name = sem.name || sem.semesterName || sem.title || sem.label || String(sem.value || sem);
                            return String(name) === text;
                          }
                          return false;
                        });
                        setCurrentEducation((prev) => ({
                          ...prev,
                          semester: text,
                          semesterId: matchedOption 
                            ? (typeof matchedOption === 'object' && (matchedOption.id || matchedOption._id || matchedOption.semesterId)
                                ? String(matchedOption.id || matchedOption._id || matchedOption.semesterId)
                                : String(matchedOption))
                            : '',
                          year: text,
                        }));
                      }}
                      onSelect={(option) => {
                        setCurrentEducation((prev) => ({
                          ...prev,
                          semester: option.name,
                          semesterId: String(option.id),
                          year: option.name,
                        }));
                      }}
                      isLoading={isLoadingSemesters}
                    />
                  );
                })() : (
                  <Input
                    label="Semester"
                    placeholder="Enter semester (select college first to see options)"
                    value={currentEducation.year}
                    onChangeText={(text) => setCurrentEducation({ ...currentEducation, year: text })}
                  />
                )}

                {/* Section - Only show if college is selected */}
                {currentEducation.collegeId ? (() => {
                  // Transform sections data for dropdown - handle various formats
                  const sectionOptions = (sectionsData || [])
                    .map((sec: any, index: number) => {
                      try {
                        // Handle different data structures: objects, strings, numbers
                        if (typeof sec === 'string' || typeof sec === 'number') {
                          return {
                            id: String(sec),
                            name: String(sec),
                          };
                        }
                        // Handle object structure with various possible property names
                        if (sec && typeof sec === 'object') {
                          const id = sec.id || sec._id || sec.sectionId || index;
                          const name = sec.name || sec.sectionName || sec.title || sec.label || String(sec.value || sec);
                          if (name && String(name).trim() !== '') {
                            return {
                              id: String(id || index),
                              name: String(name).trim(),
                            };
                          }
                        }
                        return null;
                      } catch (error) {
                        if (__DEV__) {
                          console.warn('[Education Form] Error processing section option:', sec, error);
                        }
                        return null;
                      }
                    })
                    .filter((sec: any): sec is { id: string; name: string } => sec !== null && sec?.name && sec.name.trim() !== '');

                  if (__DEV__) {
                    console.log('[Education Form] Section options:', sectionOptions.length, 'from', sectionsData);
                  }

                  return (
                    <Dropdown
                      label="Section*"
                      placeholder="Select or type section"
                      value={currentEducation.section}
                      options={sectionOptions}
                      onChangeText={(text) => {
                        const sections = sectionsData || [];
                        const matchedOption = sections.find((sec: any) => {
                          if (typeof sec === 'string' || typeof sec === 'number') {
                            return String(sec) === text;
                          }
                          if (sec && typeof sec === 'object') {
                            const name = sec.name || sec.sectionName || sec.title || sec.label || String(sec.value || sec);
                            return String(name) === text;
                          }
                          return false;
                        });
                        setCurrentEducation((prev) => ({
                          ...prev,
                          section: text,
                          sectionId: matchedOption 
                            ? (typeof matchedOption === 'object' && (matchedOption.id || matchedOption._id || matchedOption.sectionId)
                                ? String(matchedOption.id || matchedOption._id || matchedOption.sectionId)
                                : String(matchedOption))
                            : '',
                        }));
                      }}
                      onSelect={(option) => {
                        setCurrentEducation((prev) => ({
                          ...prev,
                          section: option.name,
                          sectionId: String(option.id),
                        }));
                      }}
                      isLoading={isLoadingSections}
                    />
                  );
                })() : null}
              </>
            )}

            <View>
              <Text style={styles.inputLabel}>Select Unit (CGPA/PERCENTAGE/SCORE)*</Text>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={() => {
                  setDropdownField('unit');
                  setDropdownContext('education');
                  setDropdownOptions(['CGPA', 'PERCENTAGE', 'SCORE']);
                  setShowDropdown(true);
                }}
              >
                <Text style={[styles.dropdownText, !currentEducation.unit && styles.dropdownPlaceholder]}>
                  {currentEducation.unit || 'Select Unit'}
                </Text>
                <Ionicons name="chevron-down" size={20} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>

            <Input
              label="Value*"
              placeholder="Enter value"
              value={currentEducation.aggregateScore}
              onChangeText={(text) => setCurrentEducation({ ...currentEducation, aggregateScore: text })}
            />

            <Input
              label="Mention Main Subjects*"
              placeholder="Enter main subjects"
              value={currentEducation.mainSubjects}
              onChangeText={(text) => setCurrentEducation({ ...currentEducation, mainSubjects: text })}
            />

            <View style={styles.imageUploadSection}>
              <Text style={styles.imageUploadLabel}>Upload Certificate/Degree (Image or PDF)</Text>
              {currentEducation.certificate ? (
                <View style={styles.documentPreviewContainer}>
                  {isPDF(currentEducation.certificate) ? (
                    <View style={styles.pdfPreview}>
                      <Ionicons name="document-text" size={48} color={colors.primary} />
                      <Text style={styles.pdfPreviewText}>PDF Document</Text>
                      <Text style={styles.pdfPreviewSubtext}>Certificate/Degree PDF</Text>
                    </View>
                  ) : (
                    <Image source={{ uri: currentEducation.certificate }} style={styles.imagePreview} />
                  )}
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={() => setCurrentEducation({ ...currentEducation, certificate: '' })}
                  >
                    <Ionicons name="close-circle" size={24} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.imageUploadButton}
                  onPress={() => handleDocumentPicker('certificate', 'education')}
                >
                  <Ionicons name="document-attach-outline" size={32} color={colors.textTertiary} />
                  <Text style={styles.imageUploadText}>Tap to upload certificate/degree</Text>
                  <Text style={styles.imageUploadSubtext}>Supports JPG, PNG, or PDF</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.formActionButtons}>
              <Button
                title={editingEducationIndex !== null ? "Save Changes" : "Add Education"}
                onPress={handleAddEducation}
                variant="primary"
                size="medium"
                style={hasEducations ? styles.addMoreButtonFlex : styles.addMoreButton}
                textStyle={styles.addEducationButtonText}
              />
              {hasEducations && (
                <Button
                  title="Cancel"
                  onPress={() => {
                    setShowEducationForm(false);
                    setEditingEducationIndex(null);
                    // Reset form
                    setCurrentEducation({
                      level: '',
                      currentlyStudying: false,
                      schoolInstituteCollege: '',
                      boardUniversity: '',
                      country: '',
                      state: '',
                      city: '',
                      startMonthYear: '',
                      endMonthYear: '',
                      category: '',
                      courseSubjects: '',
                      year: '',
                      unit: '',
                      aggregateScore: '',
                      mainSubjects: '',
                      certificate: '',
                      // Reset new fields
                      college: '',
                      collegeId: '',
                      courseCategory: '',
                      courseCategoryId: '',
                      course: '',
                      courseId: '',
                      section: '',
                      sectionId: '',
                      semester: '',
                      semesterId: '',
                    });
                  }}
                  variant="outline"
                  size="medium"
                  style={styles.cancelButton}
                />
              )}
            </View>
          </Card>
          )}
        </View>
      );
    }

    if (field.type === 'skillsForm') {
      const interestHobbies = formData.interestHobbies || [];
      const softSkills = formData.softSkills || [];
      const technicalSkills = formData.technicalSkills || [];
      const professionalSkills = formData.professionalSkills || [];
      
      return (
        <View key={field.key} style={styles.arraySection}>
          <View style={styles.skillSection}>
            <Text style={styles.columnLabel}>Interest/Hobbies*</Text>
            <View style={styles.inputWithButtonContainer}>
              <Input
                placeholder="Add interest/hobby"
                value={currentInterestHobby}
                onChangeText={setCurrentInterestHobby}
              />
              <Button
                title="Add"
                onPress={handleAddInterestHobby}
                variant="primary"
                size="small"
                style={styles.addSkillButton}
              />
            </View>
            {interestHobbies.length > 0 && (
              <View style={styles.arrayItems}>
                {interestHobbies.map((item: string, index: number) => (
                  <View key={index} style={styles.arrayItem}>
                    <Text style={styles.arrayItemText}>{item}</Text>
                    <TouchableOpacity onPress={() => handleRemoveInterestHobby(index)}>
                      <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.skillSection}>
            <Text style={styles.columnLabel}>Soft Skills</Text>
            <View style={styles.inputWithButtonContainer}>
              <Input
                placeholder="Add soft skill"
                value={currentSoftSkill}
                onChangeText={setCurrentSoftSkill}
              />
              <Button
                title="Add"
                onPress={() => {
                  if (currentSoftSkill.trim()) {
                    handleAddSkill('soft', currentSoftSkill);
                    setCurrentSoftSkill('');
                  }
                }}
                variant="primary"
                size="small"
                style={styles.addSkillButton}
              />
            </View>
            {softSkills.length > 0 && (
              <View style={styles.arrayItems}>
                {softSkills.map((item: string, index: number) => (
                  <View key={index} style={styles.arrayItem}>
                    <Text style={styles.arrayItemText}>{item}</Text>
                    <TouchableOpacity onPress={() => handleRemoveSkill('soft', index)}>
                      <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.skillSection}>
            <Text style={styles.columnLabel}>Technical Skills</Text>
            <View style={styles.inputWithButtonContainer}>
              <Input
                placeholder="Add technical skill"
                value={currentTechnicalSkill}
                onChangeText={setCurrentTechnicalSkill}
              />
              <Button
                title="Add"
                onPress={() => {
                  if (currentTechnicalSkill.trim()) {
                    handleAddSkill('technical', currentTechnicalSkill);
                    setCurrentTechnicalSkill('');
                  }
                }}
                variant="primary"
                size="small"
                style={styles.addSkillButton}
              />
            </View>
            {technicalSkills.length > 0 && (
              <View style={styles.arrayItems}>
                {technicalSkills.map((item: string, index: number) => (
                  <View key={index} style={styles.arrayItem}>
                    <Text style={styles.arrayItemText}>{item}</Text>
                    <TouchableOpacity onPress={() => handleRemoveSkill('technical', index)}>
                      <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.skillSection}>
            <Text style={styles.columnLabel}>Professional Skills</Text>
            <View style={styles.inputWithButtonContainer}>
              <Input
                placeholder="Add professional skill"
                value={currentProfessionalSkill}
                onChangeText={setCurrentProfessionalSkill}
              />
              <Button
                title="Add"
                onPress={handleAddProfessionalSkill}
                variant="primary"
                size="small"
                style={styles.addSkillButton}
              />
            </View>
            {professionalSkills.length > 0 && (
              <View style={styles.arrayItems}>
                {professionalSkills.map((item: string, index: number) => (
                  <View key={index} style={styles.arrayItem}>
                    <Text style={styles.arrayItemText}>{item}</Text>
                    <TouchableOpacity onPress={() => handleRemoveProfessionalSkill(index)}>
                      <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Intern Switch Section */}
          <View style={[styles.descriptionSection, { marginTop: spacing.lg }]}>
            <Text style={styles.descriptionTitle}>For UnPaid/Paid Intern Switch</Text>
            <Text style={styles.descriptionSubtext}>
              Let others know what kind of work you're open to as a freelancer and how you can help.
            </Text>
            <Input
              placeholder="Describe your freelance availability and skills"
              value={formData.internSwitch || ''}
              onChangeText={(text) => setFormData((prev: any) => ({ ...prev, internSwitch: text }))}
              multiline
              style={styles.descriptionInput}
            />
          </View>

          {/* Mentor Section */}
          <View style={styles.descriptionSection}>
            <Text style={styles.descriptionTitle}>Become a Industry Mentor for</Text>
            <Text style={styles.descriptionSubtext}>
              Let others know how you can support them — mention your areas of expertise and how you'd like to contribute as a mentor.
            </Text>
            <Input
              placeholder="Describe your mentorship contributions and expertise"
              value={formData.mentorFor || ''}
              onChangeText={(text) => setFormData((prev: any) => ({ ...prev, mentorFor: text }))}
              multiline
              style={styles.descriptionInput}
            />
          </View>
        </View>
      );
    }

    if (field.type === 'competitiveExamsForm') {
      const exams = formData.competitiveExams || [];
      return (
        <View key={field.key} style={styles.arraySection}>
          {/* Exam Form */}
          <Card style={styles.examFormCard} variant="outlined">
            <Input
              label="Exam Name*"
              placeholder="Enter exam name"
              value={currentExam.examName}
              onChangeText={(text) => setCurrentExam({ ...currentExam, examName: text })}
            />
            <Input
              label="Year*"
              placeholder="Enter year"
              value={currentExam.year}
              onChangeText={(text) => setCurrentExam({ ...currentExam, year: text })}
            />
            <View>
              <Text style={styles.inputLabel}>Select Unit (Percentile/Rank/Score)*</Text>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={() => {
                  setDropdownField('unit');
                  setDropdownContext('exam');
                  setDropdownOptions(['Percentile', 'Rank', 'Score']);
                  setShowDropdown(true);
                }}
              >
                <Text style={[styles.dropdownText, !currentExam.unit && styles.dropdownPlaceholder]}>
                  {currentExam.unit || 'Select Unit'}
                </Text>
                <Ionicons name="chevron-down" size={20} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>
            <Input
              label="Value*"
              placeholder="Enter value"
              value={currentExam.score}
              onChangeText={(text) => setCurrentExam({ ...currentExam, score: text })}
            />

            {/* Upload Score Card */}
            <View style={styles.imageUploadSection}>
              <Text style={styles.imageUploadLabel}>Upload Score card / Supporting Doc (Image or PDF)</Text>
              {currentExam.scoreCard ? (
                <View style={styles.documentPreviewContainer}>
                  {isPDF(currentExam.scoreCard) ? (
                    <View style={styles.pdfPreview}>
                      <Ionicons name="document-text" size={48} color={colors.primary} />
                      <Text style={styles.pdfPreviewText}>PDF Document</Text>
                      <Text style={styles.pdfPreviewSubtext}>Score Card PDF</Text>
                    </View>
                  ) : (
                    <Image source={{ uri: currentExam.scoreCard }} style={styles.imagePreview} />
                  )}
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={() => setCurrentExam({ ...currentExam, scoreCard: '' })}
                  >
                    <Ionicons name="close-circle" size={24} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.imageUploadButton}
                  onPress={() => handleDocumentPicker('scoreCard', 'exam')}
                >
                  <Ionicons name="document-attach-outline" size={32} color={colors.textTertiary} />
                  <Text style={styles.imageUploadText}>Tap to upload score card</Text>
                  <Text style={styles.imageUploadSubtext}>Supports JPG, PNG, or PDF</Text>
                </TouchableOpacity>
              )}
            </View>

            <Button
              title="Add More"
              onPress={handleAddExam}
              variant="primary"
              size="large"
              style={styles.addMoreButton}
            />
          </Card>

          {/* List of Added Exams */}
          {exams.map((exam: any, index: number) => (
            <Card key={index} style={styles.arrayCard} variant="outlined">
              <View style={styles.arrayCardHeader}>
                <View>
                  <Text style={styles.arrayCardTitle}>{exam.examName || 'Exam Entry'}</Text>
                  <Text style={styles.arrayCardSubtitle}>Year: {exam.year} | Unit: {exam.unit} | Value: {exam.score}</Text>
                </View>
                <TouchableOpacity onPress={() => handleRemoveExam(index)}>
                  <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                </TouchableOpacity>
              </View>
            </Card>
          ))}
        </View>
      );
    }

    if (field.type === 'projectsForm') {
      const projects = formData.projects || [];
      return (
        <View key={field.key} style={styles.arraySection}>
          {/* Project Form */}
          <Card style={styles.projectFormCard} variant="outlined">
            <Input
              label="Project Name*"
              placeholder="Enter project name"
              value={currentProject.projectName}
              onChangeText={(text) => setCurrentProject({ ...currentProject, projectName: text })}
            />
            <Input
              label="Location*"
              placeholder="Enter location"
              value={currentProject.location}
              onChangeText={(text) => setCurrentProject({ ...currentProject, location: text })}
            />
            <Input
              label="Department*"
              placeholder="Enter department"
              value={currentProject.department}
              onChangeText={(text) => setCurrentProject({ ...currentProject, department: text })}
            />
            <Input
              label="Designation*"
              placeholder="Enter designation"
              value={currentProject.designation}
              onChangeText={(text) => setCurrentProject({ ...currentProject, designation: text })}
            />
            <View>
              <Text style={styles.inputLabel}>Start Month & Year*</Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => openMonthYearPicker('startMonthYear', 'project')}
              >
                <Text style={[styles.datePickerText, !currentProject.startMonthYear && styles.datePickerPlaceholder]}>
                  {currentProject.startMonthYear || 'Select Start Month & Year'}
                </Text>
                <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View>
              <Text style={styles.inputLabel}>End Month & Year*</Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => openMonthYearPicker('endMonthYear', 'project')}
              >
                <Text style={[styles.datePickerText, !currentProject.endMonthYear && styles.datePickerPlaceholder]}>
                  {currentProject.endMonthYear || 'Select End Month & Year'}
                </Text>
                <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View>
              <Input
                label="About Project*"
                placeholder="Describe the project"
                value={currentProject.aboutProject}
                onChangeText={(text) => setCurrentProject({ ...currentProject, aboutProject: text })}
                multiline
                numberOfLines={6}
              />
            </View>

            <Button
              title={editingProjectIndex !== null ? "Save Changes" : "Add More"}
              onPress={handleAddProject}
              variant="primary"
              size="medium"
              style={styles.addMoreButton}
            />
            {editingProjectIndex !== null && (
              <Button
                title="Cancel"
                onPress={() => {
                  setEditingProjectIndex(null);
                  setCurrentProject({ 
                    projectName: '', 
                    location: '', 
                    department: '', 
                    designation: '', 
                    startMonthYear: '', 
                    endMonthYear: '', 
                    aboutProject: '' 
                  });
                }}
                variant="outline"
                size="medium"
                style={styles.cancelButton}
              />
            )}
          </Card>

          {/* List of Added Projects */}
          {projects.map((project: any, index: number) => (
            <Card key={index} style={styles.arrayCard} variant="outlined">
              <View style={styles.arrayCardHeader}>
                <View>
                  <Text style={styles.arrayCardTitle}>{project.projectName || 'Project Entry'}</Text>
                  <Text style={styles.arrayCardSubtitle}>
                    {project.location} | {project.department} | {project.designation}
                  </Text>
                </View>
                <View style={styles.arrayCardActions}>
                  <TouchableOpacity onPress={() => handleEditProject(index)} style={styles.editButton}>
                    <Ionicons name="create-outline" size={18} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleRemoveProject(index)}>
                    <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.arrayCardText}>Period: {project.startMonthYear} - {project.endMonthYear}</Text>
              <Text style={styles.arrayCardText}>{project.aboutProject}</Text>
            </Card>
          ))}
        </View>
      );
    }

    if (field.type === 'array') {
      if (field.key === 'technicalSkills' || field.key === 'softSkills') {
        const type = field.key === 'technicalSkills' ? 'technical' : 'soft';
        const skills = formData[field.key] || [];
        return (
          <View key={field.key} style={styles.arraySection}>
            <View style={styles.arrayInputContainer}>
              <Input
                placeholder={`Add ${field.label.toLowerCase()}`}
                value={type === 'technical' ? currentTechnicalSkill : currentSoftSkill}
                onChangeText={type === 'technical' ? setCurrentTechnicalSkill : setCurrentSoftSkill}
                style={styles.arrayInput}
              />
              <Button
                title="Add"
                onPress={() => {
                  const skill = type === 'technical' ? currentTechnicalSkill : currentSoftSkill;
                  if (skill.trim()) {
                    handleAddSkill(type, skill);
                    if (type === 'technical') {
                      setCurrentTechnicalSkill('');
                    } else {
                      setCurrentSoftSkill('');
                    }
                  }
                }}
                variant="primary"
                size="small"
                style={styles.addButton}
              />
            </View>
            <View style={styles.arrayItems}>
              {skills.map((item: string, index: number) => (
                <View key={index} style={styles.arrayItem}>
                  <Text style={styles.arrayItemText}>{item}</Text>
                  <TouchableOpacity onPress={() => handleRemoveSkill(type, index)}>
                    <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        );
      }
    }

    if (field.type === 'experienceForm') {
      const experiences = formData.experience || [];
      const hasExperiences = experiences.length > 0;
      // Show form only if:
      // 1. There are no experiences (first time entry), OR
      // 2. User explicitly clicked "Add More" (showExperienceForm is true)
      const shouldShowForm = !hasExperiences || showExperienceForm;
      
      return (
        <View key={field.key} style={styles.arraySection}>
          {/* List of Saved Experiences - Always Show First When They Exist */}
          {hasExperiences && experiences.map((exp: any, index: number) => (
            <Card key={index} style={styles.arrayCard} variant="outlined">
              <View style={styles.arrayCardHeader}>
                <View>
                  <Text style={styles.arrayCardTitle}>{exp.designation || 'Experience Entry'}</Text>
                  <Text style={styles.arrayCardSubtitle}>
                    {exp.companyName} | {exp.location} | {exp.department}
                  </Text>
                </View>
                <View style={styles.arrayCardActions}>
                  <TouchableOpacity onPress={() => handleEditExperience(index)} style={styles.editButton}>
                    <Ionicons name="create-outline" size={18} color={colors.black} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleRemoveExperience(index)}>
                    <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              </View>
              {exp.isFacultyMember && (
                <Text style={styles.arrayCardText}>Faculty Member: Yes</Text>
              )}
              {exp.currentlyWorking && (
                <Text style={styles.arrayCardText}>Currently Working: Yes</Text>
              )}
              <Text style={styles.arrayCardText}>Period: {exp.startMonthYear} - {exp.currentlyWorking ? 'Present' : exp.endMonthYear}</Text>
              <Text style={styles.arrayCardText}>{exp.aboutRole}</Text>
            </Card>
          ))}

          {/* Add More Button - Show below saved experiences when form is hidden */}
          {hasExperiences && !showExperienceForm && (
            <Button
              title="Add More"
              onPress={() => setShowExperienceForm(true)}
              variant="primary"
              size="large"
              style={styles.addMoreButtonNoFlex}
            />
          )}

          {/* Experience Form - Show only when there are no experiences OR when "Add More" is clicked */}
          {shouldShowForm && (
            <Card style={styles.experienceFormCard} variant="outlined">
            {/* Company Name Dropdown - Same as College in Education */}
            {(__DEV__ || institutes) && (
              <View style={{ marginBottom: spacing.xs }}>
                {isLoadingInstitutes ? (
                  <Text style={{ fontSize: 11, color: colors.textTertiary, fontStyle: 'italic' }}>
                    Loading companies...
                  </Text>
                ) : institutes && institutes.length > 0 ? (
                  <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                    {institutes.length} {institutes.length === 1 ? 'company' : 'companies'} available
                  </Text>
                ) : institutes && institutes.length === 0 ? (
                  <Text style={{ fontSize: 11, color: colors.warning }}>
                    No companies found. Please check your connection or contact support.
                  </Text>
                ) : null}
              </View>
            )}
            <Dropdown
              label="Company Name*"
              placeholder="Select or type company name"
              value={currentExperience.companyName}
              options={institutes || []}
              isLoading={isLoadingInstitutes}
              onChangeText={(text) => {
                // Find if the text matches an option (case-insensitive, space-normalized)
                const normalizeForMatch = (str: string) => str.toLowerCase().trim().replace(/\s+/g, ' ');
                const normalizedText = normalizeForMatch(text);
                const matchedOption = institutes?.find((inst: any) => {
                  const normalizedName = normalizeForMatch(inst.name || '');
                  return normalizedName === normalizedText || inst.name?.toLowerCase() === text.toLowerCase();
                });
                setCurrentExperience((prev) => ({
                  ...prev,
                  companyName: text,
                  companyId: matchedOption ? String(matchedOption.id) : '',
                }));
              }}
              onSelect={(option) => {
                setCurrentExperience((prev) => ({
                  ...prev,
                  companyName: option.name,
                  companyId: String(option.id),
                }));
              }}
            />

            <View style={styles.checkboxContainer}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => setCurrentExperience({ ...currentExperience, isFacultyMember: !currentExperience.isFacultyMember })}
              >
                {currentExperience.isFacultyMember ? (
                  <Ionicons name="checkbox" size={24} color={colors.primary} />
                ) : (
                  <Ionicons name="square-outline" size={24} color={colors.textTertiary} />
                )}
                <Text style={styles.checkboxLabel}>Are you a Faculty Member?</Text>
              </TouchableOpacity>
            </View>

            <Input
              label="Location*"
              placeholder="Enter location"
              value={currentExperience.location}
              onChangeText={(text) => setCurrentExperience({ ...currentExperience, location: text })}
            />
            <Input
              label="Department*"
              placeholder="Enter department"
              value={currentExperience.department}
              onChangeText={(text) => setCurrentExperience({ ...currentExperience, department: text })}
            />

            <View style={styles.checkboxContainer}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => {
                  const newCurrentlyWorking = !currentExperience.currentlyWorking;
                  setCurrentExperience({ 
                    ...currentExperience, 
                    currentlyWorking: newCurrentlyWorking,
                    // Clear endMonthYear if currently working
                    endMonthYear: newCurrentlyWorking ? '' : currentExperience.endMonthYear
                  });
                }}
              >
                {currentExperience.currentlyWorking ? (
                  <Ionicons name="checkbox" size={24} color={colors.primary} />
                ) : (
                  <Ionicons name="square-outline" size={24} color={colors.textTertiary} />
                )}
                <Text style={styles.checkboxLabel}>Currently Working here</Text>
              </TouchableOpacity>
            </View>

            <Input
              label="Designation*"
              placeholder="Enter designation"
              value={currentExperience.designation}
              onChangeText={(text) => setCurrentExperience({ ...currentExperience, designation: text })}
            />

            <View>
              <Text style={styles.inputLabel}>Start Month & Year*</Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => openMonthYearPicker('startMonthYear', 'experience')}
              >
                <Text style={[styles.datePickerText, !currentExperience.startMonthYear && styles.datePickerPlaceholder]}>
                  {currentExperience.startMonthYear || 'Select Start Month & Year'}
                </Text>
                <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View>
              <Text style={styles.inputLabel}>End Month & Year{currentExperience.currentlyWorking ? ' (Optional)' : '*'}</Text>
              {currentExperience.currentlyWorking && (
                <Text style={styles.helperText}>Not required when currently working</Text>
              )}
              <TouchableOpacity
                style={[styles.datePickerButton, currentExperience.currentlyWorking && styles.datePickerButtonDisabled]}
                onPress={() => !currentExperience.currentlyWorking && openMonthYearPicker('endMonthYear', 'experience')}
                disabled={currentExperience.currentlyWorking}
              >
                <Text style={[styles.datePickerText, !currentExperience.endMonthYear && styles.datePickerPlaceholder, currentExperience.currentlyWorking && styles.datePickerTextDisabled]}>
                  {currentExperience.currentlyWorking ? 'NA' : (currentExperience.endMonthYear || 'Select End Month & Year')}
                </Text>
                <Ionicons name="calendar-outline" size={24} color={currentExperience.currentlyWorking ? colors.textTertiary : colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <Input
              label="About Role*"
              placeholder="Describe your role and responsibilities"
              value={currentExperience.aboutRole}
              onChangeText={(text) => setCurrentExperience({ ...currentExperience, aboutRole: text })}
              multiline
              numberOfLines={6}
              style={{ minHeight: 100 }} // Reduced from 120 to save space
              textAlignVertical="top"
            />

            <View style={styles.formActionButtons}>
              <Button
                title={editingExperienceIndex !== null ? "Save Changes" : (hasExperiences ? "Add Experience" : "Add More")}
                onPress={handleAddExperience}
                variant="primary"
                size="medium"
                style={hasExperiences ? styles.addMoreButtonFlex : styles.addMoreButton}
                textStyle={styles.experienceButtonText}
              />
              {hasExperiences && (
                <Button
                  title="Cancel"
                  onPress={() => {
                    setShowExperienceForm(false);
                    setEditingExperienceIndex(null);
                    // Reset form
                    setCurrentExperience({ 
                      companyName: '', 
                      companyId: '', // Reset companyId
                      location: '', 
                      department: '', 
                      designation: '', 
                      startMonthYear: '', 
                      endMonthYear: '', 
                      aboutRole: '', 
                      currentlyWorking: false,
                      isFacultyMember: false,
                    });
                  }}
                  variant="primary"
                  size="medium"
                  style={styles.cancelButton}
                  textStyle={styles.cancelButtonText}
                />
              )}
            </View>
          </Card>
          )}
        </View>
      );
    }

    if (field.type === 'videoRecording') {
      const videoUri = formData.introVideo || '';
      const videoPrompts = [
        "What is your name and what does it mean?",
        "Where are you from?",
        "Where are you studying currently?",
        "Who all are there in your family?",
        "What do you enjoy the most in your free time?",
        "Your favourite sport",
        "Your favourite celebrity",
      ];

      return (
        <View key={field.key} style={styles.videoSection}>
          <Text style={styles.videoTitle}>{field.label}</Text>
          <Text style={styles.videoDescription}>
            In this section of the profile, record a 30-second video using the front camera.
          </Text>
          <Text style={styles.videoPurpose}>
            Object of recording this video is to have a small clip of students for the recruiter to get an idea about the candidate.
          </Text>

          {/* Video Prompts */}
          <Card style={styles.promptsCard} variant="outlined">
            <Text style={styles.promptsTitle}>Answer these questions in your video:</Text>
            {videoPrompts.map((prompt, index) => (
              <View key={index} style={styles.promptItem}>
                <Text style={styles.promptNumber}>{index + 1}.</Text>
                <Text style={styles.promptText}>{prompt}</Text>
              </View>
            ))}
          </Card>

          {/* Video Recording Section */}
          {videoUri ? (
            <Card style={styles.videoPreviewCard} variant="outlined">
              <View style={styles.videoPreviewContainer}>
                <Ionicons name="videocam" size={48} color={colors.textTertiary} />
                <Text style={styles.videoPreviewText}>Video recorded</Text>
                <TouchableOpacity
                  style={styles.removeVideoButton}
                  onPress={() => setFormData((prev: any) => ({ ...prev, introVideo: '' }))}
                >
                  <Ionicons name="trash-outline" size={24} color={colors.error} />
                  <Text style={styles.removeVideoText}>Remove Video</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ) : (
            <Card style={styles.videoRecordCard} variant="outlined">
              <TouchableOpacity
                style={styles.videoRecordButton}
                onPress={async () => {
                  try {
                    const { status } = await ImagePicker.requestCameraPermissionsAsync();
                    if (status !== 'granted') {
                      Alert.alert('Permission Required', 'Please grant permission to access your camera.');
                      return;
                    }
                    const result = await ImagePicker.launchCameraAsync({
                      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
                      allowsEditing: true,
                      videoMaxDuration: 30,
                      quality: 0.8,
                    });
                    if (!result.canceled && result.assets && result.assets.length > 0) {
                      setFormData((prev: any) => ({ ...prev, introVideo: result.assets[0].uri }));
                    }
                  } catch (error) {
                    Alert.alert('Error', 'Failed to record video. Please try again.');
                  }
                }}
              >
                <Ionicons name="videocam-outline" size={48} color={colors.textInverse} />
                <Text style={styles.videoRecordText}>Record 30-Second Video</Text>
                <Text style={styles.videoRecordSubtext}>Tap to start recording</Text>
              </TouchableOpacity>
            </Card>
          )}
        </View>
      );
    }

    // Handle date of birth with calendar picker
    if (field.key === 'dateOfBirth') {
      return (
        <View key={field.key}>
          <Text style={styles.inputLabel}>{field.label}</Text>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={openDateOfBirthPicker}
          >
            <Text style={[styles.datePickerText, !formData.dateOfBirth && styles.datePickerPlaceholder]}>
              {formData.dateOfBirth || 'Select Date of Birth'}
            </Text>
            <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      );
    }

    // Handle dropdown fields
    if (field.type === 'dropdown' && field.options) {
      return (
        <View key={field.key}>
          <Text style={styles.inputLabel}>{field.label}</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => {
              setDropdownField(field.key);
              setDropdownOptions(field.options || []);
              setShowDropdown(true);
            }}
          >
            <Text style={[styles.dropdownText, !formData[field.key] && styles.dropdownPlaceholder]}>
              {formData[field.key] || `Select ${field.label}`}
            </Text>
            <Ionicons name="chevron-down" size={20} color={colors.textTertiary} />
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <Input
        key={field.key}
        label={field.label}
        placeholder={`Enter ${field.label.toLowerCase()}`}
        value={formData[field.key] || ''}
        onChangeText={(text) =>
          setFormData((prev: any) => ({ ...prev, [field.key]: text }))
        }
        multiline={field.multiline}
        numberOfLines={field.numberOfLines || 1}
        keyboardType={field.keyboardType}
      />
    );
  };

  if (!section) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.errorContainer}>
          <Text>Section not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{section.title}</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled={true}
          scrollEnabled={true}
        >
          {sectionId === 'address' ? (
            <View>
              {section.fields.map((field) => (
                <Card key={field.key} style={styles.addressCard} variant="default">
                  {renderField(field)}
                  <Button
                    title="Save"
                    onPress={handleSave}
                    loading={updateMutation.isPending}
                    disabled={updateMutation.isPending}
                    variant="primary"
                    size="large"
                    style={styles.saveButton}
                  />
                </Card>
              ))}
            </View>
          ) : (
            <Card style={styles.formCard} variant="default">
              {section.fields.map((field) => renderField(field))}
              <Button
                title="Save"
                onPress={handleSave}
                loading={updateMutation.isPending}
                disabled={updateMutation.isPending}
                variant="primary"
                size="large"
                style={styles.saveButton}
              />
            </Card>
          )}
        </ScrollView>
      </View>

      {/* Success Message */}
      {showSuccessMessage && (
        <View style={styles.successMessageContainer}>
          <Text style={styles.successMessageText}>Profile saved successfully</Text>
        </View>
      )}

      {/* Android Date Picker */}
      {Platform.OS === 'android' && showDatePicker && (
        <DateTimePicker
          value={currentDateValue}
          mode="date"
          display="default"
          onChange={handleDateChange}
          maximumDate={new Date()}
        />
      )}

      {Platform.OS === 'android' && showMonthYearPicker && (
        <DateTimePicker
          value={currentDateValue}
          mode="date"
          display="default"
          onChange={handleDateChange}
          minimumDate={new Date(1900, 0, 1)}
          maximumDate={new Date()}
        />
      )}

      {/* iOS Date Picker Modal */}
      {Platform.OS === 'ios' && (showDatePicker || showMonthYearPicker) && (
        <View style={styles.iosPickerContainer}>
          <View style={styles.iosPickerHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowDatePicker(false);
                setShowMonthYearPicker(false);
              }}
            >
              <Text style={styles.iosPickerButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.iosPickerTitle}>
              {datePickerMode === 'dateOfBirth' ? 'Select Date of Birth' : 
               datePickerMode === 'startMonthYear' ? 'Select Start Month & Year' : 
               'Select End Month & Year'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (showDatePicker) {
                  handleDateChange(null, currentDateValue);
                } else if (showMonthYearPicker) {
                  handleDateChange(null, currentDateValue);
                }
                setShowDatePicker(false);
                setShowMonthYearPicker(false);
              }}
            >
              <Text style={[styles.iosPickerButton, styles.iosPickerButtonConfirm]}>Done</Text>
            </TouchableOpacity>
          </View>
          {(showDatePicker || showMonthYearPicker) && (
            <DateTimePicker
              value={currentDateValue}
              mode="date"
              display="spinner"
              onChange={(event, date) => {
                if (date) {
                  setCurrentDateValue(date);
                }
              }}
              maximumDate={new Date()}
            />
          )}
        </View>
      )}

      {/* Dropdown Modal */}
      <Modal
        visible={showDropdown}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDropdown(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Option</Text>
              <TouchableOpacity onPress={() => setShowDropdown(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScrollView}>
              {dropdownOptions.map((option, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.dropdownOption}
                  onPress={() => {
                    if (dropdownField === 'level') {
                      // Store the short value, not the display label
                      const storedValue = educationLevelMapping[option] || option;
                      setCurrentEducation({ ...currentEducation, level: storedValue });
                    } else if (dropdownField === 'unit') {
                      if (dropdownContext === 'exam') {
                        setCurrentExam({ ...currentExam, unit: option });
                      } else if (dropdownContext === 'education') {
                        setCurrentEducation({ ...currentEducation, unit: option });
                      } else {
                        setFormData((prev: any) => ({ ...prev, [dropdownField]: option }));
                      }
                    } else {
                      setFormData((prev: any) => ({ ...prev, [dropdownField]: option }));
                    }
                    setShowDropdown(false);
                  }}
                >
                  <Text style={styles.dropdownOptionText}>{option}</Text>
                  {(dropdownField === 'level' ? currentEducation.level === (educationLevelMapping[option] || option) : 
                    dropdownField === 'unit' ? (
                      dropdownContext === 'exam' ? currentExam.unit === option :
                      dropdownContext === 'education' ? currentEducation.unit === option :
                      formData[dropdownField] === option
                    ) :
                    formData[dropdownField] === option) && (
                    <Ionicons name="checkmark" size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_700Bold',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenPadding,
    paddingTop: spacing.base,
    paddingBottom: spacing.xl,
  },
  formCard: {
    padding: spacing.xl,
    marginHorizontal: 0,
    width: '100%',
  },
  nestedSection: {
    marginBottom: spacing.xl,
    paddingBottom: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  nestedTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.md,
  },
  nestedAddressSection: {
    marginBottom: 0,
  },
  addressCard: {
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  nestedAddressTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfInput: {
    flex: 1,
  },
  arraySection: {
    marginBottom: spacing.xl,
    width: '100%',
  },
  arrayTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.md,
  },
  arrayInputContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
    alignItems: 'flex-end',
  },
  arrayInput: {
    flex: 1,
  },
  fullWidthInput: {
    flex: 1,
    minWidth: 0,
  },
  addButton: {
    minWidth: 80,
  },
  inputWithButtonContainer: {
    marginBottom: spacing.sm,
  },
  addSkillButton: {
    width: '100%',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    alignSelf: 'flex-start',
  },
  addMoreButton: {
    width: '100%',
    marginTop: spacing.md,
  },
  addMoreButtonFlex: {
    width: '100%',
    marginTop: 0,
    flex: 1,
  },
  addMoreButtonNoFlex: {
    width: '100%',
    marginTop: spacing.lg,
  },
  formActionButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  cancelButton: {
    flex: 1,
    marginTop: 0,
  },
  cancelButtonText: {
    color: colors.black, // Black text on yellow background
  },
  experienceButtonText: {
    fontSize: 13, // Smaller font to fit "Add Experience" text
  },
  addEducationButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  skillSection: {
    marginBottom: spacing.xl,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  arrayItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  arrayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 16,
    backgroundColor: colors.primary,
    gap: spacing.xs,
  },
  arrayItemText: {
    ...typography.captionBold,
    color: colors.textInverse,
    fontFamily: 'Montserrat_600SemiBold',
  },
  arrayCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  arrayCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  arrayCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  editButton: {
    padding: spacing.xs,
  },
  arrayCardTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
  },
  arrayCardSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
  },
  arrayCardText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginBottom: spacing.xs,
  },
  arrayCardLink: {
    ...typography.caption,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_400Regular',
  },
  saveButton: {
    width: '100%',
    marginTop: spacing.xl,
  },
  imageUploadSection: {
    marginBottom: spacing.xl,
  },
  imageUploadLabel: {
    ...typography.captionBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.sm,
  },
  imageUploadButton: {
    height: 150,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.gray50,
  },
  imageUploadText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginTop: spacing.sm,
  },
  imageUploadSubtext: {
    ...typography.small,
    color: colors.textTertiary,
    fontFamily: 'Montserrat_400Regular',
    marginTop: spacing.xs,
    fontSize: 11,
  },
  imagePreviewContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  documentPreviewContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  imagePreview: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  pdfPreview: {
    width: '100%',
    height: 200,
    backgroundColor: colors.gray50,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  pdfPreviewText: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginTop: spacing.sm,
  },
  pdfPreviewSubtext: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginTop: spacing.xs,
  },
  removeImageButton: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: spacing.xs,
    zIndex: 10,
  },
  checkboxContainer: {
    marginBottom: spacing.sm,
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  checkboxLabel: {
    ...typography.body,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_400Regular',
    marginLeft: spacing.sm,
    fontSize: 13, // Reduced from 14 to match education form optimization
  },
  educationFormCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
    overflow: 'visible', // Allow dropdowns to overflow and appear above other fields
  },
  twoColumnLayout: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  column: {
    flex: 1,
  },
  columnLabel: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.md,
    marginTop: spacing.base,
  },
  descriptionSection: {
    marginBottom: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.gray50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  descriptionTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.sm,
  },
  descriptionSubtext: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  descriptionInput: {
    minHeight: 100,
  },
  examFormCard: {
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  projectFormCard: {
    marginBottom: spacing.md,
    padding: spacing.md, // Reduced from spacing.lg to match education/experience
    overflow: 'visible', // Allow dropdowns to overflow if needed
  },
  halfButton: {
    flex: 1,
    marginHorizontal: spacing.xs,
  },
  experienceFormCard: {
    marginBottom: spacing.md,
    padding: spacing.md, // Reduced from spacing.lg to match education form
    overflow: 'visible', // Allow dropdowns to overflow if needed
  },
  videoSection: {
    marginBottom: spacing.xl,
  },
  videoTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_700Bold',
    marginBottom: spacing.md,
  },
  videoDescription: {
    ...typography.body,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginBottom: spacing.sm,
    lineHeight: 22,
  },
  videoPurpose: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  promptsCard: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  promptsTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.md,
  },
  promptItem: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
    alignItems: 'flex-start',
  },
  promptNumber: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginRight: spacing.sm,
    minWidth: 20,
  },
  promptText: {
    ...typography.body,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    flex: 1,
    lineHeight: 22,
  },
  videoRecordCard: {
    marginBottom: spacing.md,
    padding: spacing.xl,
  },
  videoRecordButton: {
    height: 200,
    borderRadius: 12,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  videoRecordText: {
    ...typography.h4,
    color: colors.textInverse,
    fontFamily: 'Montserrat_600SemiBold',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  videoRecordSubtext: {
    ...typography.caption,
    color: colors.textInverse,
    fontFamily: 'Montserrat_400Regular',
    opacity: 0.8,
  },
  inputLabel: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.xs,
    fontSize: 12,
  },
  helperText: {
    ...typography.small,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginBottom: spacing.xs,
    marginTop: -spacing.xs,
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    minHeight: 44,
  },
  datePickerButtonDisabled: {
    opacity: 0.5,
    backgroundColor: colors.gray100,
  },
  datePickerText: {
    ...typography.body,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_400Regular',
    flex: 1,
    fontSize: 15,
  },
  datePickerPlaceholder: {
    color: colors.textTertiary,
  },
  datePickerTextDisabled: {
    color: colors.textTertiary,
  },
  iosPickerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  iosPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iosPickerButton: {
    ...typography.body,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 16,
  },
  iosPickerButtonConfirm: {
    color: colors.primary,
    fontFamily: 'Montserrat_600SemiBold',
  },
  iosPickerTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
  },
  videoPreviewCard: {
    marginBottom: spacing.md,
    padding: spacing.xl,
  },
  videoPreviewContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  videoPreviewText: {
    ...typography.body,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  removeVideoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.gray100,
    gap: spacing.sm,
  },
  removeVideoText: {
    ...typography.body,
    color: colors.error,
    fontFamily: 'Montserrat_600SemiBold',
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    minHeight: 44,
  },
  dropdownText: {
    ...typography.body,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_400Regular',
    flex: 1,
    fontSize: 15,
  },
  dropdownPlaceholder: {
    color: colors.textTertiary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    paddingBottom: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
  },
  modalScrollView: {
    maxHeight: 400,
  },
  dropdownOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  dropdownOptionText: {
    ...typography.body,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_400Regular',
    flex: 1,
  },
  successMessageContainer: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 1000,
  },
  successMessageText: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 8,
    ...typography.body,
    fontFamily: 'Montserrat_600SemiBold',
    backgroundColor: colors.success,
    color: colors.white,
  },
  projectDescriptionInput: {
    minHeight: 120,
  },
});
