'use client';
import { create } from 'zustand';
import { User } from '@/types';
import { authService, buildUser, getStoredProfile } from '@/services/authService';
import { clearTokens } from '@/lib/api';

interface AuthState {
  user: User | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  isRestoring: boolean;
  error: string | null;
  successMessage: string | null;

  /** Email/password login → calls POST /api/auth/login */
  login: (username: string, password: string) => Promise<void>;

  /** Register new account → calls POST /api/auth/register */
  register: (data: {
    username?: string;
    email: string;
    password: string;
    fullName?: string;
  }) => Promise<void>;

  /** Triggers Google OAuth redirect — browser navigates away */
  loginWithGoogle: (customClientId?: string, customRedirectUri?: string) => void;
  
  /** Called by the /auth/callback page after Google redirects back with ?code=... */
  handleGoogleCallback: (
    code: string,
    endpoint?: string,
    redirectUri?: string
  ) => Promise<void>;
  
  /** Direct exchange with Google ID Token (from GSI / One-Tap / Popup) */
  loginWithGoogleToken: (idToken: string, endpoint?: string) => Promise<void>;
  
  /** Save direct tokens from URL redirect (Spring OAuth2 client) */
  loginWithDirectToken: (accessToken: string, refreshToken?: string) => void;
  
  logout: () => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
  uploadAvatar: (file: File) => Promise<void>;
  updateUserLocal: (data: Partial<User>) => void;
  clearError: () => void;
  clearSuccessMessage: () => void;
  setError: (msg: string | null) => void;
  
  /** Restore session from stored token on app load */
  restoreSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  const storedProfile = typeof window !== 'undefined' ? getStoredProfile() : null;
  const hasProfile = !!(storedProfile && storedProfile.id);

  return {
    user: hasProfile ? (storedProfile as User) : null,
    isLoggedIn: hasProfile,
    isLoading: false,
    isRestoring: true,
    error: null,
    successMessage: null,

  login: async (username, password) => {
    set({ isLoading: true, error: null, successMessage: null });
    try {
      const user = await authService.login(username, password);
      set({ user, isLoggedIn: true, isLoading: false, successMessage: `Welcome back, ${user.name}!` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed.';
      set({ isLoading: false, error: message, isLoggedIn: false });
    }
  },

  register: async (data) => {
    set({ isLoading: true, error: null, successMessage: null });
    try {
      const user = await authService.register(data);
      set({ user, isLoggedIn: true, isLoading: false, successMessage: `Welcome ${user.name} to EnglishAI!` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed.';
      set({ isLoading: false, error: message, isLoggedIn: false });
    }
  },

  loginWithGoogle: (customClientId?: string, customRedirectUri?: string) => {
    set({ error: null });
    try {
      authService.redirectToGoogle(customClientId, customRedirectUri);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to initialize Google login.';
      set({ error: message, isLoading: false });
    }
  },

  handleGoogleCallback: async (code: string, endpoint?: string, redirectUri?: string) => {
    set({ isLoading: true, error: null, successMessage: null });
    try {
      const user = await authService.handleGoogleCallback(code, endpoint, redirectUri);
      set({ user, isLoggedIn: true, isLoading: false, successMessage: `Signed in as ${user.name}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google authentication failed.';
      set({ isLoading: false, error: message, isLoggedIn: false });
      throw err;
    }
  },

  loginWithGoogleToken: async (idToken: string, endpoint?: string) => {
    set({ isLoading: true, error: null, successMessage: null });
    try {
      const user = await authService.loginWithGoogleIdToken(idToken, endpoint);
      set({ user, isLoggedIn: true, isLoading: false, successMessage: `Signed in as ${user.name}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to verify Google token with backend.';
      set({ isLoading: false, error: message, isLoggedIn: false });
      throw err;
    }
  },

  loginWithDirectToken: (accessToken: string, refreshToken?: string) => {
    try {
      const user = authService.loginWithDirectToken(accessToken, refreshToken);
      set({ user, isLoggedIn: true, isLoading: false, error: null, successMessage: `Welcome back, ${user.name}!` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid auth token.';
      set({ isLoading: false, error: message, isLoggedIn: false });
    }
  },

  logout: async () => {
    await authService.logout();
    set({ isLoggedIn: false, user: null, error: null, successMessage: null });
  },

  updateUser: async (data: Partial<User>) => {
    try {
      const updated = await authService.updateProfile(data);
      set((state) => ({
        user: state.user ? { ...state.user, ...updated } : updated,
        successMessage: 'Profile updated successfully!',
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update profile.';
      set({ error: message });
    }
  },

  uploadAvatar: async (file: File) => {
    try {
      const avatarUrl = await authService.uploadAvatar(file);
      set((state) => ({
        user: state.user ? { ...state.user, avatar: avatarUrl } : state.user,
        successMessage: 'Avatar updated successfully!',
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to upload avatar.';
      set({ error: message });
      throw err;
    }
  },

  updateUserLocal: (data: Partial<User>) => {
    set((state) => {
      if (!state.user) return state;
      const updated = { ...state.user, ...data };
      authService.updateProfile(updated).catch(() => {});
      return { user: updated };
    });
  },

  clearError: () => set({ error: null }),
  clearSuccessMessage: () => set({ successMessage: null }),
  setError: (msg: string | null) => set({ error: msg }),

  restoreSession: async () => {
    if (typeof window !== 'undefined') {
      clearTokens();
    }
    try {
      const user = await authService.getMe();
      if (user) {
        try {
          const streakInfo = await authService.getStreak();
          if (streakInfo) {
            user.streak = streakInfo.currentStreak;
            user.maxStreak = streakInfo.maxStreak;
          }
        } catch {
          // ignore streak error
        }
        set({ user, isLoggedIn: true, isRestoring: false });
      } else {
        set({ user: null, isLoggedIn: false, isRestoring: false });
      }
    } catch {
      set({ user: null, isLoggedIn: false, isRestoring: false });
    }
  },
};
});
