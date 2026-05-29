import { create } from 'zustand';
import { auth } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthState {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  theme: 'light' | 'dark';
  logout: () => Promise<void>;
  toggleTheme: () => void;
  _setFirebaseUser: (fbUser: FirebaseUser | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  firebaseUser: null,
  authReady: false,
  theme: (localStorage.getItem('theme') as 'light' | 'dark') || 'light',

  _setFirebaseUser: (fbUser) => {
    if (fbUser) {
      const user: User = {
        id: fbUser.uid,
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Admin',
        email: fbUser.email || '',
        role: 'ADMIN',
      };
      set({ firebaseUser: fbUser, user, authReady: true });
    } else {
      set({ firebaseUser: null, user: null, authReady: true });
    }
  },

  logout: async () => {
    await signOut(auth);
    set({ user: null, firebaseUser: null });
  },

  toggleTheme: () => set((state) => {
    const newTheme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', newTheme);
    if (newTheme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    return { theme: newTheme };
  }),
}));

// Start Firebase auth listener globally
onAuthStateChanged(auth, (fbUser) => {
  useAuthStore.getState()._setFirebaseUser(fbUser);
});
