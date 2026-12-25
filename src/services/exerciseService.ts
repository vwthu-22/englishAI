// ─── Exercise Service ─────────────────────────────────────────────────────────
// Connects to Studish backend /api/exercises endpoints.

import type { Exercise, BeExerciseSummaryResponse, BeExerciseResponse } from '@/types';
import { mapBeExerciseSummary as _mapBeExerciseSummary } from '@/types';
import type { PageResponse } from '@/lib/api';
import { api } from '@/lib/api';

export const exerciseService = {
  /**
   * Fetch the current user's own exercises.
   * GET /api/exercises/my?page=0&size=50
   */
  getAll: async (): Promise<Exercise[]> => {
    const page = await api.get<PageResponse<BeExerciseSummaryResponse>>(
      '/api/exercises/my?page=0&size=50',
    );
    return page.content.map(_mapBeExerciseSummary);
  },

  /**
   * Search / browse community exercises with optional filters.
   * GET /api/exercises?type=&difficulty=&search=&page=0&size=20
   */
  search: async (params?: {
    type?: 'LISTENING' | 'READING';
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    cefrLevel?: string;
    search?: string;
    keyword?: string;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }): Promise<PageResponse<BeExerciseSummaryResponse>> => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set('type', params.type);
    if (params?.difficulty) qs.set('difficulty', params.difficulty);
    if (params?.cefrLevel) qs.set('cefrLevel', params.cefrLevel);
    const searchTerm = params?.search ?? params?.keyword;
    if (searchTerm) {
      qs.set('search', searchTerm);
      qs.set('keyword', searchTerm);
    }
    qs.set('page', String(params?.page ?? 0));
    qs.set('size', String(params?.size ?? 20));
    qs.set('sortBy', params?.sortBy ?? 'createdAt');
    qs.set('sortDir', params?.sortDir ?? 'desc');
    return api.get<PageResponse<BeExerciseSummaryResponse>>(`/api/exercises?${qs}`);
  },

  /**
   * Get exercise details by ID.
   * GET /api/exercises/{id}
   */
  getById: async (id: number | string): Promise<BeExerciseResponse> => {
    return api.get<BeExerciseResponse>(`/api/exercises/${id}`);
  },

  /**
   * Delete an exercise by ID.
   * DELETE /api/exercises/{id}
   */
  delete: async (id: string): Promise<void> => {
    await api.delete<void>(`/api/exercises/${id}`);
  },

  /**
   * Publish an exercise to the community feed.
   * PATCH /api/exercises/{id}/publish
   */
  publish: async (id: number | string, meta?: { title?: string; description?: string }): Promise<void> => {
    await api.patch<void>(`/api/exercises/${id}/publish`, meta ?? {});
  },

  /**
   * Toggle like on a community exercise.
   * POST /api/exercises/{id}/like
   */
  toggleLike: async (id: number | string): Promise<{ liked?: boolean; likeCount?: number }> => {
    return api.post<{ liked?: boolean; likeCount?: number }>(`/api/exercises/${id}/like`);
  },

  /**
   * Toggle bookmark (save) on a community exercise.
   * POST /api/exercises/{id}/bookmark
   */
  toggleBookmark: async (id: number | string): Promise<{ bookmarked?: boolean }> => {
    return api.post<{ bookmarked?: boolean }>(`/api/exercises/${id}/bookmark`);
  },

  /**
   * Fetch current user's bookmarked exercises.
   * GET /api/exercises/my/bookmarks
   */
  getMyBookmarks: async (): Promise<BeExerciseSummaryResponse[]> => {
    const res = await api.get<PageResponse<BeExerciseSummaryResponse> | BeExerciseSummaryResponse[]>(
      '/api/exercises/my/bookmarks?page=0&size=50',
    );
    return Array.isArray(res) ? res : (res?.content ?? []);
  },
};
