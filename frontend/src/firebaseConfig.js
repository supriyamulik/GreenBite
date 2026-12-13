// Import the functions you need from the SDKs

import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider} from "firebase/auth"; // Removed duplicate getAuth import
import { getFunctions } from "firebase/functions";
import { getFirestore } from "firebase/firestore"; // Firestore import, if needed elsewhere
import { getDatabase } from "firebase/database"; // Realtime Database import

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};


// Initialize Firebase
// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app); // Authentication
export const functions = getFunctions(app); // Firebase Functions (if needed)
export const db = getFirestore(app); // Firestore (if needed)
export const database = getDatabase(app); // Realtime Database
export const provider = new GoogleAuthProvider(); // Google Auth
