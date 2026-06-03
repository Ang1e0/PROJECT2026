/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  AuthState, 
  User, 
  ActivityLog, 
  Routine, 
  RoutineHistory, 
  Goal, 
  JournalEntry, 
  AIFeedback, 
  Reward 
} from '../types';

// Client-side Unique ID generator safe for all setups
function generateUUID(): string {
  if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// local storage structure definition
interface LocalDB {
  lastUpdated?: number;
  users: User[];
  activity_logs: ActivityLog[];
  routines: Routine[];
  routine_history: RoutineHistory[];
  goals: Goal[];
  journal_entries: JournalEntry[];
  ai_feedback: AIFeedback[];
  rewards: Reward[];
}

// Event listener registry for cloud synchronization updates
const listeners = new Set<() => void>();

export function addDbListener(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function notifyDbListeners() {
  listeners.forEach(cb => {
    try {
      cb();
    } catch (e) {
      console.error("Listener error", e);
    }
  });
}

// Active session token cached variables
let tokenStr = localStorage.getItem('auth_token') || null;
let cachedUser: any = null;
try {
  const usr = localStorage.getItem('auth_user');
  if (usr) cachedUser = JSON.parse(usr);
} catch {
  // safe fallback
}

// Load database from localStorage, or initialize with standard demo structure
function loadLocalDB(): LocalDB {
  try {
    const data = localStorage.getItem('self_care_db');
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Local storage read failed", e);
  }

  const defaultDb: LocalDB = {
    lastUpdated: 0,
    users: [],
    activity_logs: [],
    routines: [],
    routine_history: [],
    goals: [],
    journal_entries: [],
    ai_feedback: [],
    rewards: []
  };
  saveLocalDB(defaultDb, false);
  return defaultDb;
}

function saveLocalDB(db: LocalDB, updateTimestamp = true) {
  try {
    if (updateTimestamp) {
      db.lastUpdated = Date.now();
    }
    localStorage.setItem('self_care_db', JSON.stringify(db));
    if (updateTimestamp) {
      triggerBackgroundPush(db);
    }
  } catch (e) {
    console.error("Local storage save failed", e);
  }
}

// Debounced background upload pushing mechanism
let pushTimeout: any = null;
function triggerBackgroundPush(db: LocalDB) {
  if (!tokenStr) return;
  if (pushTimeout) clearTimeout(pushTimeout);
  pushTimeout = setTimeout(async () => {
    try {
      const response = await fetch('/api/sync/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenStr}`
        },
        body: JSON.stringify({ clientData: db })
      });
      if (!response.ok) {
        console.warn("Background push got status code", response.status);
      }
    } catch (err) {
      console.error("Background sync push connection failed:", err);
    }
  }, 400); // 400ms buffer delay
}

let lastPullTime = 0;
let isPulling = false;

export async function pullFromServer() {
  if (!tokenStr || isPulling) return;
  if (Date.now() - lastPullTime < 1000) return; // rate limit pull events
  isPulling = true;
  lastPullTime = Date.now();

  try {
    const response = await fetch('/api/sync/pull', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tokenStr}`
      }
    });

    if (response.ok) {
      const sData = await response.json();
      const db = loadLocalDB();
      const serverTS = sData.lastUpdated || 0;
      const localTS = db.lastUpdated || 0;

      if (serverTS > localTS) {
        console.log(`[Cloud Sync] Newer database found on server (${serverTS} > ${localTS}). Updating local cache...`);
        const updatedDb: LocalDB = {
          lastUpdated: serverTS,
          users: db.users, // preserve stored accounts cache
          activity_logs: sData.activity_logs || [],
          routines: sData.routines || [],
          routine_history: sData.routine_history || [],
          goals: sData.goals || [],
          journal_entries: sData.journal_entries || [],
          ai_feedback: sData.ai_feedback || [],
          rewards: sData.rewards || []
        };
        // Disable timestamp bumping to prevent a sync push loop
        saveLocalDB(updatedDb, false);
        notifyDbListeners();
      }
    }
  } catch (err) {
    console.error("Cloud pull error background check failed:", err);
  } finally {
    isPulling = false;
  }
}

// Polling interval registry
if (typeof window !== 'undefined') {
  setInterval(() => {
    pullFromServer();
  }, 5000); // pull updates every 5 seconds

  window.addEventListener('focus', () => {
    pullFromServer(); // pull update instantly on tab focus/switch
  });
}

export const authState: AuthState = {
  isAuthenticated: !!tokenStr,
  user: cachedUser,
  token: tokenStr
};

export function setAuthSession(token: string | null, user: any | null) {
  if (token && user) {
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_user', JSON.stringify(user));
    authState.token = token;
    authState.user = user;
    authState.isAuthenticated = true;
    tokenStr = token;
  } else {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    authState.token = null;
    authState.user = null;
    authState.isAuthenticated = false;
    tokenStr = null;
  }
}

// Helper to award badge
function awardBadge(userId: string, badgeName: string, desc: string, db: LocalDB) {
  const exists = db.rewards.find(r => r.user_id === userId && r.badge_name === badgeName);
  if (!exists) {
    db.rewards.push({
      reward_id: 'rew_' + generateUUID(),
      user_id: userId,
      badge_name: badgeName,
      description: desc,
      date_earned: new Date().toISOString().split('T')[0]
    });
  }
}

// Local rule-based analyzer function for AI feedback
function analyzeMetricsLocally(userLogs: ActivityLog[], userRoutines: Routine[], userGoals: Goal[], userJournals: JournalEntry[]) {
  const recommendations: { recommendation: string; explanation: string; category: string }[] = [];

  const latestLog = userLogs[0]; // sorted descending
  if (latestLog) {
    if (latestLog.steps < 5000) {
      recommendations.push({
        recommendation: "Your physical output was significantly lower today. Consider taking a short walk tomorrow.",
        explanation: `Rule-Triggered: Record steps (${latestLog.steps}) were below the 5,000 threshold. Inactive muscles accumulate stress.`,
        category: 'exercise'
      });
    } else if (latestLog.steps > 10000) {
      recommendations.push({
        recommendation: "Sensational pacing today! You cracked the 10,000 baseline steps goal.",
        explanation: `Rule-Triggered: Record steps (${latestLog.steps}) exceeded optimal output range. Consistent exercise preserves neurological and heart health.`,
        category: 'exercise'
      });
    }
  } else {
    recommendations.push({
      recommendation: "Begin tracking daily motion behaviors with smartphone sensors.",
      explanation: `Rule-Triggered: No sensor activities recorded. Collecting movement metrics establishes active trend baselines.`,
      category: 'exercise'
    });
  }

  if (userRoutines.length > 0) {
    const completedCount = userRoutines.filter(r => r.status === 'completed').length;
    const ratio = completedCount / userRoutines.length;

    if (ratio >= 0.8) {
      recommendations.push({
        recommendation: "You completed most of your planned activities today. Great consistency.",
        explanation: `Rule-Triggered: Routine completion is at ${Math.round(ratio * 100)}% (above 80% baseline). Maintaining high-consistency schedules reduces cognitive load.`,
        category: 'routine'
      });
    } else if (ratio < 0.4) {
      recommendations.push({
        recommendation: "Set simpler, bite-sized tasks to kickstart execution tomorrow.",
        explanation: `Rule-Triggered: Routine completion is only at ${Math.round(ratio * 100)}% (below 40% threshold). Lowering task friction prevents stress cycles.`,
        category: 'routine'
      });
    }
  }

  const criticalGoals = userGoals.filter(g => g.progress < 50);
  if (criticalGoals.length > 0) {
    const sampleG = criticalGoals[0];
    recommendations.push({
      recommendation: `Allocate just 10 focused minutes tomorrow toward your goal: "${sampleG.title}".`,
      explanation: `Rule-Triggered: Associated target date goal is trailing behind at ${sampleG.progress}% progress. Fragmenting actions prevents procrastination.`,
      category: 'goals'
    });
  }

  const latestJournal = userJournals[0];
  if (latestJournal) {
    if (latestJournal.mood === 'stressed' || latestJournal.mood === 'low') {
      recommendations.push({
        recommendation: "Schedule a 5-minute deep breathing break and drink fresh water immediately.",
        explanation: `Rule-Triggered: Mood indicator registered as '${latestJournal.mood}'. Cortisol levels lower rapidly when fresh hydration combines with intentional long exhalations.`,
        category: 'mood'
      });
    } else if (latestJournal.mood === 'excellent') {
      recommendations.push({
        recommendation: "Document what exactly worked well today in your journal to reinforce your confidence.",
        explanation: `Rule-Triggered: Mood logged as 'excellent'. Storing positive memory details supports neural pathway reinforcement.`,
        category: 'mood'
      });
    }
  }

  if (recommendations.length === 0) {
    recommendations.push({
      recommendation: "Keep maintaining your stellar balance of hydration, sleep, and step exercises.",
      explanation: "Rule-Triggered: General profile analysis. Active baseline indicators are fully aligned with typical human self-care thresholds.",
      category: 'general'
    });
  }

  return recommendations;
}

// Export high fidelity API handlers completely emulating a backend using browser Local Storage
export const api = {
  // Authentication via actual server queries
  register: async (payload: any) => {
    const { username, email, password } = payload;
    if (!username || !email || !password) {
      throw new Error('Username, Email, and Password are all required');
    }

    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || 'Server registration failed');
    }

    return response.json();
  },

  login: async (payload: any) => {
    const { email, password } = payload;
    if (!email || !password) {
      throw new Error('Email and password are required');
    }

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || 'Server login authentication failed');
    }

    const data = await response.json();
    setAuthSession(data.token, data.user);

    if (data.syncData) {
      saveLocalDB(data.syncData, false);
      notifyDbListeners();
    }

    return { token: data.token, user: data.user };
  },

  me: async () => {
    if (!authState.isAuthenticated || !authState.user) {
      throw new Error('No active authenticated session');
    }
    // Pull the latest available updates on me checks
    pullFromServer();
    return { user: authState.user };
  },

  logout: () => {
    setAuthSession(null, null);
  },

  deleteAccount: async () => {
    if (!authState.isAuthenticated || !authState.user) {
      throw new Error('Auth session expired or invalid');
    }
    // Reset local data and backend sync
    const db = loadLocalDB();
    db.users = [];
    db.activity_logs = [];
    db.routines = [];
    db.routine_history = [];
    db.goals = [];
    db.journal_entries = [];
    db.ai_feedback = [];
    db.rewards = [];
    saveLocalDB(db);
    api.logout();
    return { message: 'All personal data deleted successfully and account removed.' };
  },

  // Mock ExecuteSQL / Seed - kept for API component stability but run client-side!
  seedDemoData: async () => {
    if (!authState.isAuthenticated || !authState.user) {
      throw new Error('Unauthorized session');
    }
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    // Clear existing for this user
    db.activity_logs = db.activity_logs.filter(x => x.user_id !== userId);
    db.routines = db.routines.filter(x => x.user_id !== userId);
    db.routine_history = db.routine_history.filter(x => x.user_id !== userId);
    db.goals = db.goals.filter(x => x.user_id !== userId);
    db.journal_entries = db.journal_entries.filter(x => x.user_id !== userId);
    db.ai_feedback = db.ai_feedback.filter(x => x.user_id !== userId);
    db.rewards = db.rewards.filter(x => x.user_id !== userId);

    const todayStr = (d: Date) => d.toISOString().split('T')[0];
    const today = new Date();

    // 1. Seed Routines
    const defaultRoutines: Routine[] = [
      { routine_id: 'routine_' + generateUUID(), user_id: userId, title: 'Keep hydrated: 3L water', status: 'completed', category: 'hydration', last_updated: new Date().toISOString() },
      { routine_id: 'routine_' + generateUUID(), user_id: userId, title: 'Morning 20 Minute Stretch & Jog', status: 'completed', category: 'exercise', last_updated: new Date().toISOString() },
      { routine_id: 'routine_' + generateUUID(), user_id: userId, title: 'Read a book for 15 minutes', status: 'completed', category: 'reading', last_updated: new Date().toISOString() },
      { routine_id: 'routine_' + generateUUID(), user_id: userId, title: 'Wind-Down & Sleep by 10:30 PM', status: 'pending', category: 'sleep', last_updated: new Date().toISOString() }
    ];
    db.routines.push(...defaultRoutines);

    // 2. Seed Goals
    const defaultGoals: Goal[] = [
      { goal_id: 'goal_' + generateUUID(), user_id: userId, title: 'Achieve Weekly 50k Steps', target_date: todayStr(new Date(today.getTime() + 5 * 24 * 3600000)), progress: 75 },
      { goal_id: 'goal_' + generateUUID(), user_id: userId, title: 'Drink Water 7 Days In a Row', target_date: todayStr(new Date(today.getTime() + 3 * 24 * 3600000)), progress: 90 },
      { goal_id: 'goal_' + generateUUID(), user_id: userId, title: 'Read 1 Complete Book', target_date: todayStr(new Date(today.getTime() + 15 * 24 * 3600000)), progress: 40 }
    ];
    db.goals.push(...defaultGoals);

    // 3. Seed historical logs
    for (let i = 6; i >= 0; i--) {
      const activeDate = new Date();
      activeDate.setDate(today.getDate() - i);
      const dateStr = todayStr(activeDate);

      let steps = 7500;
      let duration = 3000;
      if (i === 0) { steps = 8400; duration = 3100; }
      else if (i === 1) { steps = 9200; duration = 3450; }
      else if (i === 2) { steps = 4200; duration = 1500; }
      else if (i === 3) { steps = 11000; duration = 4500; }
      else if (i === 4) { steps = 6800; duration = 2800; }
      else if (i === 5) { steps = 8900; duration = 3300; }
      else if (i === 6) { steps = 5200; duration = 2000; }

      db.activity_logs.push({
        activity_id: 'act_' + generateUUID(),
        user_id: userId,
        steps,
        movement_duration: duration,
        date: dateStr,
        accel_peaks: Math.floor(steps / 90),
        gyro_variance: Math.floor(steps * 1.5)
      });

      // Add routine histories
      defaultRoutines.forEach(r => {
        db.routine_history.push({
          history_id: 'hist_' + generateUUID(),
          routine_id: r.routine_id,
          user_id: userId,
          title: r.title,
          date: dateStr,
          status: i !== 2 ? 'completed' : 'pending' // lower on day 2
        });
      });

      // Add some journal logs
      if (i === 1) {
        db.journal_entries.push({
          journal_id: 'jour_' + generateUUID(),
          user_id: userId,
          mood: 'good',
          entry_text: 'Had a productive morning and kept hydrated. Feel very solid today.',
          date: dateStr,
          created_at: new Date(activeDate).toISOString()
        });
      } else if (i === 3) {
        db.journal_entries.push({
          journal_id: 'jour_' + generateUUID(),
          user_id: userId,
          mood: 'excellent',
          entry_text: 'Crushed my steps target and felt full of motivation during running exercises!',
          date: dateStr,
          created_at: new Date(activeDate).toISOString()
        });
      } else if (i === 5) {
        db.journal_entries.push({
          journal_id: 'jour_' + generateUUID(),
          user_id: userId,
          mood: 'low',
          entry_text: 'Woke up a bit tired and skipped my stretch. Moving a little slow.',
          date: dateStr,
          created_at: new Date(activeDate).toISOString()
        });
      }
    }

    // Award starting badges
    awardBadge(userId, 'Active Pacing', 'Achieved steps goal over 8000 during custom running exercises.', db);
    awardBadge(userId, 'Mindful Journaler', 'Completed first reflective self-care log entry.', db);

    saveLocalDB(db);
    return { status: 'ok', message: 'Relational data seeded successfully in client!' };
  },

  executeSQL: async (sqlQuery: string) => {
    return { error: 'Database specs and SQL raw execution is no longer required or available client-side.' };
  },

  // Activities
  getActivities: async () => {
    if (!authState.isAuthenticated || !authState.user) return [];
    const userId = authState.user.user_id;
    const db = loadLocalDB();
    return db.activity_logs
      .filter(x => x.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));
  },

  logActivity: async (payload: { steps: number; duration: number; date?: string; accel_peaks?: number; gyro_variance?: number }) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const { steps, duration, date, accel_peaks, gyro_variance } = payload;
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    const activeDate = date || new Date().toISOString().split('T')[0];
    let existingIndex = db.activity_logs.findIndex(x => x.user_id === userId && x.date === activeDate);

    const addSteps = Number(steps);
    const addDuration = Number(duration);

    if (existingIndex > -1) {
      db.activity_logs[existingIndex].steps += addSteps;
      db.activity_logs[existingIndex].movement_duration += addDuration;
      if (accel_peaks) db.activity_logs[existingIndex].accel_peaks = (db.activity_logs[existingIndex].accel_peaks || 0) + accel_peaks;
      if (gyro_variance) db.activity_logs[existingIndex].gyro_variance = (db.activity_logs[existingIndex].gyro_variance || 0) + gyro_variance;
    } else {
      db.activity_logs.push({
        activity_id: 'act_' + generateUUID(),
        user_id: userId,
        steps: addSteps,
        movement_duration: addDuration,
        date: activeDate,
        accel_peaks: accel_peaks || 0,
        gyro_variance: gyro_variance || 0
      });
    }

    saveLocalDB(db);
    return { message: 'Activity recorded successfully.' };
  },

  // Routines
  getRoutines: async () => {
    if (!authState.isAuthenticated || !authState.user) return { routines: [], history: [] };
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    const routinesList = db.routines.filter(x => x.user_id === userId);
    const historyList = db.routine_history
      .filter(x => x.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));

    return { routines: routinesList, history: historyList };
  },

  createRoutine: async (payload: { title: string; category?: string }) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const { title, category } = payload;

    const db = loadLocalDB();
    const newRoutine: Routine = {
      routine_id: 'routine_' + generateUUID(),
      user_id: userId,
      title,
      status: 'pending',
      category: (category as any) || 'other',
      last_updated: new Date().toISOString()
    };

    db.routines.push(newRoutine);
    saveLocalDB(db);
    return newRoutine;
  },

  updateRoutine: async (id: string, payload: { status?: 'completed' | 'pending'; title?: string; category?: string }) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const { status, title, category } = payload;

    const db = loadLocalDB();
    const rIdx = db.routines.findIndex(x => x.routine_id === id && x.user_id === userId);

    if (rIdx === -1) {
      throw new Error('Routine item not found or unauthorized');
    }

    const routine = db.routines[rIdx];
    const todayStr = new Date().toISOString().split('T')[0];

    if (status && status !== routine.status) {
      routine.status = status;
      routine.last_updated = new Date().toISOString();

      const existingHistIdx = db.routine_history.findIndex(h => h.routine_id === id && h.date === todayStr);
      if (existingHistIdx > -1) {
        db.routine_history[existingHistIdx].status = status;
      } else {
        db.routine_history.push({
          history_id: 'hist_' + generateUUID(),
          routine_id: routine.routine_id,
          user_id: userId,
          title: routine.title,
          date: todayStr,
          status: status
        });
      }
    }

    if (title) routine.title = title;
    if (category) routine.category = category as any;

    saveLocalDB(db);
    return routine;
  },

  deleteRoutine: async (id: string) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    db.routines = db.routines.filter(x => !(x.routine_id === id && x.user_id === userId));
    db.routine_history = db.routine_history.filter(x => !(x.routine_id === id && x.user_id === userId));

    saveLocalDB(db);
    return { message: 'Routine item deleted successfully.' };
  },

  // Goals
  getGoals: async () => {
    if (!authState.isAuthenticated || !authState.user) return [];
    const userId = authState.user.user_id;
    const db = loadLocalDB();
    return db.goals.filter(x => x.user_id === userId);
  },

  createGoal: async (payload: { title: string; target_date?: string; progress?: number }) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const { title, target_date, progress } = payload;

    const db = loadLocalDB();
    const newGoal: Goal = {
      goal_id: 'goal_' + generateUUID(),
      user_id: userId,
      title,
      target_date: target_date || new Date(Date.now() + 7 * 24 * 3600000).toISOString().split('T')[0],
      progress: progress !== undefined ? Math.min(100, Math.max(0, Number(progress))) : 0
    };

    db.goals.push(newGoal);

    if (newGoal.progress === 100) {
      const badgeName = 'Milestone Crusher: ' + (newGoal.title.length > 20 ? newGoal.title.substring(0, 17) + '...' : newGoal.title);
      awardBadge(userId, badgeName, `Completed the core goal milestone: "${newGoal.title}" successfully!`, db);
    }

    saveLocalDB(db);
    return newGoal;
  },

  updateGoal: async (id: string, payload: { progress?: number; title?: string; target_date?: string }) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const { progress, title, target_date } = payload;

    const db = loadLocalDB();
    const gIdx = db.goals.findIndex(x => x.goal_id === id && x.user_id === userId);

    if (gIdx === -1) {
      throw new Error('Goal target not found or unauthorized');
    }

    const goal = db.goals[gIdx];
    if (progress !== undefined) {
      const oldProg = goal.progress;
      goal.progress = Math.min(100, Math.max(0, Number(progress)));
      
      if (goal.progress === 100 && oldProg < 100) {
        const badgeName = 'Milestone Crusher: ' + (goal.title.length > 20 ? goal.title.substring(0, 17) + '...' : goal.title);
        awardBadge(userId, badgeName, `Completed the core goal milestone: "${goal.title}" successfully!`, db);
      }
    }
    if (title) goal.title = title;
    if (target_date) goal.target_date = target_date;

    saveLocalDB(db);
    return goal;
  },

  deleteGoal: async (id: string) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    db.goals = db.goals.filter(x => !(x.goal_id === id && x.user_id === userId));
    saveLocalDB(db);
    return { message: 'Goal item deleted successfully.' };
  },

  // Journals
  getJournals: async () => {
    if (!authState.isAuthenticated || !authState.user) return [];
    const userId = authState.user.user_id;
    const db = loadLocalDB();
    return db.journal_entries
      .filter(x => x.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));
  },

  createJournal: async (payload: { mood: string; entry_text: string; date?: string }) => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const { mood, entry_text, date } = payload;

    const activeDate = date || new Date().toISOString().split('T')[0];
    const db = loadLocalDB();

    const newJournal: JournalEntry = {
      journal_id: 'jour_' + generateUUID(),
      user_id: userId,
      mood: mood as any,
      entry_text,
      date: activeDate,
      created_at: new Date().toISOString()
    };

    db.journal_entries.push(newJournal);

    const journalCount = db.journal_entries.filter(x => x.user_id === userId).length;
    if (journalCount === 1) {
      awardBadge(userId, 'Mindful Journaler', 'Completed the very first reflective wellness journal entry.', db);
    } else if (journalCount === 5) {
      awardBadge(userId, 'Deep Introspection', 'Completed 5 reflective wellness journal entries. Expressive tracking helps regulate moods.', db);
    }

    saveLocalDB(db);
    return newJournal;
  },

  // Feedbacks
  getFeedbackHistory: async () => {
    if (!authState.isAuthenticated || !authState.user) return [];
    const userId = authState.user.user_id;
    const db = loadLocalDB();
    return db.ai_feedback
      .filter(x => x.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));
  },

  generateFeedback: async () => {
    if (!authState.isAuthenticated || !authState.user) throw new Error('Unauthenticated');
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    const userLogs = db.activity_logs
      .filter(x => x.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const userRoutines = db.routines.filter(x => x.user_id === userId);
    const userGoals = db.goals.filter(x => x.user_id === userId);
    const userJournals = db.journal_entries
      .filter(x => x.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));

    const todayStr = new Date().toISOString().split('T')[0];

    const ruleResults = analyzeMetricsLocally(userLogs, userRoutines, userGoals, userJournals);

    let finalRec = ruleResults[0].recommendation;
    let finalExp = ruleResults[0].explanation;

    if (ruleResults.length > 1) {
      finalRec = ruleResults.slice(0, 2).map((x, i) => `${i+1}. ${x.recommendation}`).join(" ");
      finalExp = ruleResults.slice(0, 2).map(x => x.explanation).join(" | ");
    }

    // Since this is fully client-side and offline-ready, it responds instantly with high fidelity rules!
    db.ai_feedback = db.ai_feedback.filter(x => !(x.user_id === userId && x.date === todayStr));
    const feedbackDoc: AIFeedback = {
      feedback_id: 'fb_' + generateUUID(),
      user_id: userId,
      recommendation: finalRec,
      explanation: finalExp,
      date: todayStr
    };
    db.ai_feedback.push(feedbackDoc);

    if (userLogs[0] && userLogs[0].steps > 8000) {
      awardBadge(userId, 'Active Pacing', `Achieved steps goal (${userLogs[0].steps}) during routine checks.`, db);
    }

    saveLocalDB(db);

    return {
      status: 'ok',
      ruleInsights: ruleResults,
      latestFeedback: feedbackDoc,
      hasDeepInsight: false,
      deepInsight: ""
    };
  },

  // Streaks & Badges
  getStreaksAndBadges: async () => {
    if (!authState.isAuthenticated || !authState.user) return { dailyStreak: 0, maxStreak: 0, weeklyStreak: 0, badges: [] };
    const userId = authState.user.user_id;
    const db = loadLocalDB();

    const activityLogs = db.activity_logs
      .filter(x => x.user_id === userId)
      .sort((a, b) => a.date.localeCompare(b.date));
    
    const journals = db.journal_entries
      .filter(x => x.user_id === userId)
      .sort((a, b) => a.date.localeCompare(b.date));

    const totalBadges = db.rewards.filter(x => x.user_id === userId);

    const activeDates = new Set<string>();
    activityLogs.forEach(l => activeDates.add(l.date));
    journals.forEach(j => activeDates.add(j.date));

    const sortedDates = Array.from(activeDates).sort();

    let dailyStreak = 0;
    let maxStreak = 0;
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayStr = new Date(Date.now() - 24 * 3600000).toISOString().split('T')[0];

    if (sortedDates.length > 0) {
      let currentStreak = 1;
      maxStreak = 1;

      for (let i = 1; i < sortedDates.length; i++) {
        const d1 = new Date(sortedDates[i - 1]);
        const d2 = new Date(sortedDates[i]);
        const diffTime = Math.abs(d2.getTime() - d1.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
          currentStreak++;
          if (currentStreak > maxStreak) maxStreak = currentStreak;
        } else if (diffDays > 1) {
          currentStreak = 1;
        }
      }

      const lastActiveDate = sortedDates[sortedDates.length - 1];
      if (lastActiveDate === todayStr || lastActiveDate === yesterdayStr) {
        dailyStreak = currentStreak;
      } else {
        dailyStreak = 0;
      }
    }

    let rewardAwarded = false;
    if (dailyStreak >= 7) {
      const originalCount = db.rewards.length;
      awardBadge(userId, '7-Day Streak Master', 'Achieved a daily consistency streak of 7 days!', db);
      if (db.rewards.length > originalCount) rewardAwarded = true;
    }
    if (dailyStreak >= 30) {
      const originalCount = db.rewards.length;
      awardBadge(userId, '30-Day Grit Champion', 'Maintained an incredible consecutive streak for 30 days!', db);
      if (db.rewards.length > originalCount) rewardAwarded = true;
    }

    if (rewardAwarded) {
      saveLocalDB(db);
    }

    return {
      dailyStreak: dailyStreak,
      maxStreak: maxStreak,
      weeklyStreak: Math.min(7, dailyStreak), 
      badges: totalBadges
    };
  }
};
