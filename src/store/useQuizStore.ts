'use client';
import { create } from 'zustand';
import { QuizItem, Question, CompletedTest } from '@/types';
import { useAuthStore } from './useAuthStore';

function getScopedKey(base: string): string {
  const user = useAuthStore.getState().user;
  const scope = user?.id || user?.email || 'guest';
  return `${base}_${scope}`;
}

export interface PublishedQuiz {
  id: string;
  title: string;
  type: 'listening' | 'reading';
  topic?: string;
  audioUrl?: string;   // listening: audio file URL
  youtubeId?: string;  // listening: YouTube video ID (audio-only playback)
  videoId?: string;    // legacy, keep for backward compat
  youtubeUrl?: string; // legacy, keep for backward compat
  passage?: string;    // reading: text passage
  questions: Question[];
  difficulty: string;
  questionCount: number;
  author: string;
  publishedAt: string;
  plays?: number;
  likes: number;
  rating: number;
}


interface QuizState {
  landingQuizzes: QuizItem[];
  publishedListeningQuizzes: PublishedQuiz[];
  publishedReadingQuizzes: PublishedQuiz[];
  completedTests: CompletedTest[];
  likedIds: Set<string>;
  setLandingQuizzes: (quizzes: QuizItem[]) => void;
  addPublishedListeningQuiz: (quiz: PublishedQuiz) => void;
  addPublishedReadingQuiz: (quiz: PublishedQuiz) => void;
  addCompletedTest: (test: CompletedTest) => void;
  setPublishedListeningQuizzes: (quizzes: PublishedQuiz[]) => void;
  setPublishedReadingQuizzes: (quizzes: PublishedQuiz[]) => void;
  loadPublishedQuizzes: () => void;
  toggleLike: (id: string, type: 'listening' | 'reading') => void;
}


export const useQuizStore = create<QuizState>((set) => ({
  landingQuizzes: [],
  publishedListeningQuizzes: [],
  publishedReadingQuizzes: [],
  completedTests: [],
  likedIds: new Set<string>(),

  setLandingQuizzes: (landingQuizzes) => set({ landingQuizzes }),

  addCompletedTest: (test) => {
    set((state) => {
      const updated = [test, ...state.completedTests];
      if (typeof window !== 'undefined') {
        localStorage.setItem(getScopedKey('completed_tests_history'), JSON.stringify(updated));
      }
      return { completedTests: updated };
    });
  },

  addPublishedListeningQuiz: (quiz) => {
    set((state) => {
      const updated = [quiz, ...state.publishedListeningQuizzes];
      if (typeof window !== 'undefined') {
        localStorage.setItem(getScopedKey('published_listening_quizzes'), JSON.stringify(updated));
      }
      return { publishedListeningQuizzes: updated };
    });
  },

  addPublishedReadingQuiz: (quiz) => {
    set((state) => {
      const updated = [quiz, ...state.publishedReadingQuizzes];
      if (typeof window !== 'undefined') {
        localStorage.setItem(getScopedKey('published_reading_quizzes'), JSON.stringify(updated));
      }
      return { publishedReadingQuizzes: updated };
    });
  },

  setPublishedListeningQuizzes: (quizzes) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(getScopedKey('published_listening_quizzes'), JSON.stringify(quizzes));
    }
    set({ publishedListeningQuizzes: quizzes });
  },
  setPublishedReadingQuizzes: (quizzes) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(getScopedKey('published_reading_quizzes'), JSON.stringify(quizzes));
    }
    set({ publishedReadingQuizzes: quizzes });
  },

  loadPublishedQuizzes: () => {
    if (typeof window !== 'undefined') {
      let listeningQuizzes: PublishedQuiz[] = [];
      const listening = localStorage.getItem(getScopedKey('published_listening_quizzes'));
      if (listening) {
        try { listeningQuizzes = JSON.parse(listening); } catch {}
      }

      let readingQuizzes: PublishedQuiz[] = [];
      const reading = localStorage.getItem(getScopedKey('published_reading_quizzes'));
      if (reading) {
        try { readingQuizzes = JSON.parse(reading); } catch {}
      }

      let historyList: CompletedTest[] = [];
      const history = localStorage.getItem(getScopedKey('completed_tests_history'));
      if (history) {
        try { historyList = JSON.parse(history); } catch {}
      }

      let likedSet = new Set<string>();
      const liked = localStorage.getItem(getScopedKey('liked_quiz_ids'));
      if (liked) {
        try { likedSet = new Set(JSON.parse(liked)); } catch {}
      }

      set({
        publishedListeningQuizzes: listeningQuizzes,
        publishedReadingQuizzes: readingQuizzes,
        completedTests: historyList,
        likedIds: likedSet,
      });
    }
  },

  toggleLike: (id) => {
    set((state) => {
      const newLiked = new Set(state.likedIds);
      if (newLiked.has(id)) {
        newLiked.delete(id);
      } else {
        newLiked.add(id);
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem(getScopedKey('liked_quiz_ids'), JSON.stringify(Array.from(newLiked)));
      }
      return { likedIds: newLiked };
    });
  },
}));
