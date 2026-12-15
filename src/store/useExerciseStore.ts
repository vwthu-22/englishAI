'use client';
import { create } from 'zustand';
import { Exercise } from '@/types';
import { exerciseService } from '@/services/exerciseService';

interface ExerciseState {
  exercises: Exercise[];
  isLoaded: boolean;
  addExercise: (exercise: Exercise) => void;
  deleteExercise: (id: string) => void;
  setExercises: (exercises: Exercise[]) => void;
  /** Fetch user's exercises from backend */
  fetchFromBackend: () => Promise<void>;
}

export const useExerciseStore = create<ExerciseState>((set, get) => ({
  exercises: [],
  isLoaded: false,

  addExercise: (exercise) => {
    set((state) => ({
      exercises: [exercise, ...state.exercises]
    }));
  },

  deleteExercise: (id) => {
    set((state) => ({
      exercises: state.exercises.filter((ex) => ex.id !== id)
    }));
  },

  setExercises: (exercises) => set({ exercises }),

  fetchFromBackend: async () => {
    if (get().isLoaded) return; // only fetch once per session
    try {
      const exercises = await exerciseService.getAll();
      set({ exercises, isLoaded: true });
    } catch {
      set({ exercises: [], isLoaded: true });
    }
  },
}));
