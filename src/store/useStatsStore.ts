'use client';
import { create } from 'zustand';
import { WeeklyData, MonthlyProgress } from '@/types';

interface StatsState {
  weeklyData: WeeklyData[];
  monthlyProgress: MonthlyProgress[];
  setWeeklyData: (data: WeeklyData[]) => void;
  setMonthlyProgress: (progress: MonthlyProgress[]) => void;
}

export const useStatsStore = create<StatsState>((set) => ({
  weeklyData: [],
  monthlyProgress: [],

  setWeeklyData: (weeklyData) => set({ weeklyData }),
  setMonthlyProgress: (monthlyProgress) => set({ monthlyProgress }),
}));
