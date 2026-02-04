/**
 * Utility functions to check if user profile is complete
 */

export interface ProfileCompletionCheck {
  isComplete: boolean;
  missingFields: {
    personalInfo: boolean;
    address: boolean;
    education: boolean;
  };
}

/**
 * Check if the user's profile has completed Personal Information, Address, and Education sections
 * 
 * Personal Information: firstName, lastName, dateOfBirth, gender
 * Address: address, city, state, pincode
 * Education: At least one of education10th, education12th, graduation, postGraduation should be filled
 */
export function checkProfileCompletion(profile: any): ProfileCompletionCheck {
  const studentProfile = profile?.studentProfile || {};
  
  if (__DEV__) {
    console.log('🔍 Profile completion check - FULL PROFILE DATA:', JSON.stringify({
      hasStudentProfile: !!studentProfile,
      firstName: studentProfile.firstName,
      lastName: studentProfile.lastName,
      dateOfBirth: studentProfile.dateOfBirth,
      gender: studentProfile.gender,
      address: studentProfile.address,
      city: studentProfile.city,
      state: studentProfile.state,
      pincode: studentProfile.pincode,
      education: studentProfile.education, // New education array format
      education10th: studentProfile.education10th,
      education12th: studentProfile.education12th,
      graduation: studentProfile.graduation,
      postGraduation: studentProfile.postGraduation,
      allKeys: Object.keys(studentProfile || {}),
    }, null, 2));
  }
  
  // Check Personal Information
  const personalInfoComplete = !!(
    studentProfile.firstName &&
    studentProfile.lastName &&
    studentProfile.dateOfBirth &&
    studentProfile.gender
  );
  
  // Check Address - support both old format (address, city, state, pincode) and new format (nativeAddress, currentAddress)
  // Old format: address, city, state, pincode (all required)
  // New format: nativeAddress or currentAddress with nested fields
  const addressValue = studentProfile.address?.trim?.() || studentProfile.address || '';
  const cityValue = studentProfile.city?.trim?.() || studentProfile.city || '';
  const stateValue = studentProfile.state?.trim?.() || studentProfile.state || '';
  const pincodeValue = studentProfile.pincode?.trim?.() || studentProfile.pincode || '';
  
  // Check new format (nested address objects)
  const nativeAddress = studentProfile.nativeAddress || {};
  const currentAddress = studentProfile.currentAddress || {};
  
  // Helper to check if address object has required fields
  const isAddressComplete = (addr: any): boolean => {
    if (!addr || typeof addr !== 'object') return false;
    const address = addr.address?.trim?.() || addr.address || '';
    const city = addr.city?.trim?.() || addr.city || '';
    const state = addr.state?.trim?.() || addr.state || '';
    const district = addr.district?.trim?.() || addr.district || '';
    const cityVillage = addr.cityVillage?.trim?.() || addr.cityVillage || '';
    
    // Address is complete if it has address, city/state/district/cityVillage
    // At minimum: address + (city OR state OR district OR cityVillage)
    return address !== '' && (city !== '' || state !== '' || district !== '' || cityVillage !== '');
  };
  
  const nativeAddressComplete = isAddressComplete(nativeAddress);
  const currentAddressComplete = isAddressComplete(currentAddress);
  
  // Address is complete if either old format is complete OR new format has at least one complete address
  const oldFormatComplete = !!(
    addressValue &&
    cityValue &&
    stateValue &&
    pincodeValue &&
    addressValue !== '' &&
    cityValue !== '' &&
    stateValue !== '' &&
    pincodeValue !== ''
  );
  
  const addressComplete = oldFormatComplete || nativeAddressComplete || currentAddressComplete;
  
  if (__DEV__) {
    console.log('🔍 Address check:', {
      oldFormat: {
        addressValue,
        cityValue,
        stateValue,
        pincodeValue,
        oldFormatComplete,
      },
      newFormat: {
        nativeAddress,
        currentAddress,
        nativeAddressComplete,
        currentAddressComplete,
      },
      addressComplete,
      fullNativeAddress: JSON.stringify(nativeAddress),
      fullCurrentAddress: JSON.stringify(currentAddress),
    });
  }
  
  // Helper to parse JSON education fields (they might be stored as JSON strings)
  const parseEducationField = (field: any) => {
    if (!field) return null;
    if (typeof field === 'string') {
      try {
        return JSON.parse(field);
      } catch {
        return null;
      }
    }
    return field;
  };
  
  // Check Education (at least one education level should be filled)
  // Support both old format (education10th, education12th, graduation, postGraduation) 
  // and new format (education array)
  
  // Check new education array format first
  const educationArray = studentProfile.education;
  // Check if education array has meaningful entries (not just empty objects)
  const hasEducationArray = Array.isArray(educationArray) && educationArray.length > 0 && 
    educationArray.some((edu: any) => {
      if (!edu || typeof edu !== 'object') return false;
      
      // Helper to safely check if a field has a value
      const hasValue = (val: any): boolean => {
        if (!val) return false;
        if (typeof val === 'string') return val.trim() !== '';
        if (typeof val === 'number') return true;
        return false;
      };
      
      // Check if at least some meaningful fields are filled
      const hasLevel = hasValue(edu.level);
      const hasSchool = hasValue(edu.schoolInstituteCollege);
      const hasCollege = hasValue(edu.college);
      const hasBoard = hasValue(edu.boardUniversity);
      const hasCountry = hasValue(edu.country);
      const hasState = hasValue(edu.state);
      const hasCity = hasValue(edu.city);
      const hasCourse = hasValue(edu.course) || hasValue(edu.courseSubjects);
      const hasCategory = hasValue(edu.category) || hasValue(edu.courseCategory);
      
      // Education entry is valid if it has:
      // - level AND (school OR college OR board) OR
      // - (school OR college OR board) AND (country OR state OR city) OR
      // - (course OR category) AND (college OR school)
      return (
        (hasLevel && (hasSchool || hasCollege || hasBoard)) ||
        ((hasSchool || hasCollege || hasBoard) && (hasCountry || hasState || hasCity)) ||
        ((hasCourse || hasCategory) && (hasCollege || hasSchool))
      );
    });
  
  // Also check old format fields
  const education10th = parseEducationField(studentProfile.education10th);
  const education12th = parseEducationField(studentProfile.education12th);
  const graduation = parseEducationField(studentProfile.graduation);
  const postGraduation = parseEducationField(studentProfile.postGraduation);
  
  // Helper to check if education object has meaningful data
  const hasEducationData = (edu: any): boolean => {
    if (!edu) return false;
    if (typeof edu === 'string' && edu.trim() !== '') return true;
    if (typeof edu === 'object') {
      // Check if it's an empty object
      if (Object.keys(edu).length === 0) return false;
      // Check if any field has a non-empty value
      return Object.values(edu).some((val: any) => 
        val && typeof val === 'string' && val.trim() !== ''
      );
    }
    return false;
  };
  
  const hasEducation10th = hasEducationData(education10th);
  const hasEducation12th = hasEducationData(education12th);
  const hasGraduation = hasEducationData(graduation);
  const hasPostGraduation = hasEducationData(postGraduation);
  
  if (__DEV__) {
    console.log('🔍 Education check:', {
      hasEducationArray,
      educationArrayLength: educationArray?.length || 0,
      educationArrayContent: educationArray,
      education10th,
      education12th,
      graduation,
      postGraduation,
      hasEducation10th,
      hasEducation12th,
      hasGraduation,
      hasPostGraduation,
      educationComplete,
    });
  }
  
  // Education is complete if either the new array has entries OR old format fields are filled
  const educationComplete = !!(hasEducationArray || hasEducation10th || hasEducation12th || hasGraduation || hasPostGraduation);
  
  if (__DEV__) {
    console.log('🔍 Completion check results:', {
      personalInfoComplete,
      addressComplete,
      educationComplete,
      hasEducation10th,
      hasEducation12th,
      hasGraduation,
      hasPostGraduation,
    });
  }
  
  const isComplete = personalInfoComplete && addressComplete && educationComplete;
  
  return {
    isComplete,
    missingFields: {
      personalInfo: !personalInfoComplete,
      address: !addressComplete,
      education: !educationComplete,
    },
  };
}

/**
 * Get a list of missing sections for display
 */
export function getMissingSections(check: ProfileCompletionCheck): string[] {
  const missing: string[] = [];
  
  if (check.missingFields.personalInfo) {
    missing.push('Personal Information');
  }
  if (check.missingFields.address) {
    missing.push('Address');
  }
  if (check.missingFields.education) {
    missing.push('Education');
  }
  
  return missing;
}
