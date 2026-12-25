'use client';
import { create } from 'zustand';
import { Question } from '@/types';
import { useAuthStore } from './useAuthStore';

function getBookmarkKey(): string {
  const user = useAuthStore.getState().user;
  const scope = user?.id || user?.email || 'guest';
  return `english_app_bookmarks_${scope}`;
}

export interface Bookmark {
  id: string;
  title: string;
  type: 'listening' | 'reading';
  difficulty: string;
  questionCount: number;
  author: string;
  publishedAt: string;
  videoId?: string;
  audioUrl?: string;
  passage?: string;
  questions: Question[];
  plays?: number;
  likes?: number;
  topic?: string;
}

interface BookmarkState {
  bookmarks: Bookmark[];
  toggleBookmark: (item: Omit<Bookmark, 'type'> & { type: 'listening' | 'reading' }) => void;
  isBookmarked: (id: string) => boolean;
  setBookmarks: (bookmarks: Bookmark[]) => void;
  loadBookmarks: () => void;
}

export const useBookmarkStore = create<BookmarkState>((set, get) => ({
  bookmarks: [],

  toggleBookmark: (item) => {
    set((state) => {
      const isAlreadyBookmarked = state.bookmarks.some((b) => b.id === item.id);
      let updatedBookmarks: Bookmark[];

      if (isAlreadyBookmarked) {
        updatedBookmarks = state.bookmarks.filter((b) => b.id !== item.id);
      } else {
        updatedBookmarks = [...state.bookmarks, item as Bookmark];
      }

      if (typeof window !== 'undefined') {
        localStorage.setItem(getBookmarkKey(), JSON.stringify(updatedBookmarks));
      }

      return { bookmarks: updatedBookmarks };
    });
  },

  isBookmarked: (id) => {
    return get().bookmarks.some((b) => b.id === id);
  },

  setBookmarks: (bookmarks) => set({ bookmarks }),

  loadBookmarks: () => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(getBookmarkKey());
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          set({ bookmarks: parsed });
          return;
        } catch (e) {
          console.error('Failed to parse bookmarks from localStorage', e);
        }
      }
      set({ bookmarks: [] });
    }
  },
}));
