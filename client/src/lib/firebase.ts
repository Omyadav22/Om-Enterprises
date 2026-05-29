import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyDMWobDq-_vjtUIbrLHMugFwtVYR6rcGNI",
  authDomain: "om-inventory-82372.firebaseapp.com",
  projectId: "om-inventory-82372",
  storageBucket: "om-inventory-82372.firebasestorage.app",
  messagingSenderId: "340753723754",
  appId: "1:340753723754:web:0333c96b55638de217b513",
  measurementId: "G-6JPNT55CMZ"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export default app;
