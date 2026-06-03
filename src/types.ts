/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  user_id: string;
  username: string;
  email: string;
  password_hash: string;
  salt: string;
  created_at: string;
}

export interface ActivityLog {
  activity_id: string;
  user_id: string;
  steps: number;
  movement_duration: number; // in seconds
  date: string; // YYYY-MM-DD
  accel_peaks?: number; // counts of accelerometer peaks
  gyro_variance?: number; // accumulated gyroscope variance/energy
}

export interface Routine {
  routine_id: string;
  user_id: string;
  title: string;
  status: 'completed' | 'pending';
  category: 'exercise' | 'study' | 'hydration' | 'reading' | 'sleep' | 'other';
  last_updated: string;
}

export interface RoutineHistory {
  history_id: string;
  routine_id: string;
  user_id: string;
  title: string;
  date: string; // YYYY-MM-DD
  status: 'completed' | 'pending';
}

export interface Goal {
  goal_id: string;
  user_id: string;
  title: string;
  target_date: string; // YYYY-MM-DD
  progress: number; // 0 to 100
}

export interface JournalEntry {
  journal_id: string;
  user_id: string;
  mood: 'excellent' | 'good' | 'neutral' | 'low' | 'stressed';
  entry_text: string;
  date: string; // YYYY-MM-DD
  created_at: string;
}

export interface AIFeedback {
  feedback_id: string;
  user_id: string;
  recommendation: string;
  explanation: string;
  date: string; // YYYY-MM-DD
}

export interface Reward {
  reward_id: string;
  user_id: string;
  badge_name: string;
  description: string;
  date_earned: string; // YYYY-MM-DD
}

export interface AuthState {
  isAuthenticated: boolean;
  user: {
    user_id: string;
    username: string;
    email: string;
  } | null;
  token: string | null;
}
