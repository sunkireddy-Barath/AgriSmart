import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

// ⚠️ Replace these with your actual Firebase credentials
// Get them from: https://console.firebase.google.com/project/YOUR_PROJECT/settings/general
const firebaseConfig = {
  apiKey: 'AIzaSyDw71lENcVs2hABkCtbCHQdTZyCjDP5go4',
  authDomain: 'agrismart-cc038.firebaseapp.com',
  projectId: 'agrismart-cc038',
  storageBucket: 'agrismart-cc038.firebasestorage.app',
  messagingSenderId: '575013924123',
  appId: '1:575013924123:web:f8016b53f1b80e56c8b7be',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Google Auth Provider
export const provider = new GoogleAuthProvider();

