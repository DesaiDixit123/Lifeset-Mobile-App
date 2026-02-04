/**
 * Firebase Configuration
 * 
 * Replace these values with your actual Firebase project configuration
 * You can find these in your Firebase Console:
 * - Project Settings > General > Your apps
 */

// For Firebase JS SDK
// Values extracted from google-services.json
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "AIzaSyAkpvB2uV59zTGjFtn9qQuLjWg0Z_T7dR8",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "lifeset-2cdb2.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "lifeset-2cdb2",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "lifeset-2cdb2.firebasestorage.app",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "867657346723",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "1:867657346723:android:6c238a3717283105675916",
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || "", // Optional, for Analytics - set in Firebase Console
};

// Check if Firebase is properly configured
export const isFirebaseConfigured = () => {
  return (
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    firebaseConfig.projectId !== "YOUR_PROJECT_ID" &&
    firebaseConfig.appId !== "YOUR_APP_ID"
  );
};
