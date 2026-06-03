/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { ActivityLog, JournalEntry, AIFeedback, Routine, Goal } from '../types';
import { 
  Sparkles, 
  Activity, 
  CheckSquare, 
  Target, 
  TrendingUp, 
  Award, 
  AlertCircle, 
  RefreshCw,
  Heart
} from 'lucide-react';

interface DashboardProps {
  user: { username: string; email: string };
  onNavigate: (tab: string) => void;
  triggerRefresh: boolean;
}

export default function Dashboard({ user, onNavigate, triggerRefresh }: DashboardProps) {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [feedback, setFeedback] = useState<AIFeedback[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [streaks, setStreaks] = useState<{ dailyStreak: number; maxStreak: number; badges: any[] }>({ dailyStreak: 0, maxStreak: 0, badges: [] });
  const [loading, setLoading] = useState(true);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [activeFeedback, setActiveFeedback] = useState<AIFeedback | null>(null);

  useEffect(() => {
    fetchDashboardStates();
  }, [triggerRefresh]);

  async function fetchDashboardStates() {
    setLoading(true);
    try {
      const [acts, jours, fbs, rts, gls, strks] = await Promise.all([
        api.getActivities(),
        api.getJournals(),
        api.getFeedbackHistory(),
        api.getRoutines(),
        api.getGoals(),
        api.getStreaksAndBadges()
      ]);
      setActivities(acts);
      setJournals(jours);
      setFeedback(fbs);
      setRoutines(rts.routines || []);
      setGoals(gls);
      setStreaks(strks);
      
      if (fbs.length > 0) {
        setActiveFeedback(fbs[0]);
      }
    } catch (err) {
      console.error("Dashboard population failed:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleAIGenerate() {
    setAiGenerating(true);
    try {
      const res = await api.generateFeedback();
      if (res.latestFeedback) {
        setActiveFeedback(res.latestFeedback);
        fetchDashboardStates();
      }
    } catch (err) {
      alert("AI analysis failed. Please verify network access.");
    } finally {
      setAiGenerating(false);
    }
  }

  // Calculate stats
  const stepsToday = activities.length > 0 && activities[0].date === new Date().toISOString().split('T')[0]
    ? activities[0].steps
    : 0;

  const routineDoneCount = routines.filter(r => r.status === 'completed').length;
  const routinePercentage = routines.length > 0 ? Math.round((routineDoneCount / routines.length) * 100) : 0;

  const latestMood = journals.length > 0 ? journals[0].mood : 'No data';
  const moodColors: Record<string, string> = {
    excellent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/25',
    good: 'text-teal-600 bg-teal-50 dark:bg-teal-950/25',
    neutral: 'text-slate-600 bg-slate-50 dark:bg-slate-950/25',
    low: 'text-amber-600 bg-amber-50 dark:bg-amber-950/25',
    stressed: 'text-rose-600 bg-rose-50 dark:bg-rose-950/25'
  };

  // 7 days calculation log for SVG graph
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const slug = d.toISOString().split('T')[0];
    const item = activities.find(a => a.date === slug);
    return {
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      steps: item ? item.steps : 0
    };
  });

  const maxStepsGraphLimit = Math.max(10000, ...last7Days.map(x => x.steps));

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div id="dashboard_panel" className="space-y-6 font-sans">
      <header className="mb-6 p-6 md:p-8 bg-gradient-to-r from-pink-500/10 via-rose-500/5 to-indigo-500/10 dark:from-slate-900/60 dark:via-purple-950/20 dark:to-indigo-950/20 border border-pink-100 dark:border-pink-900/20 rounded-3xl relative overflow-hidden">
        {/* Absolute decorative gradient highlights */}
        <div className="absolute right-0 bottom-0 top-0 w-1/3 bg-[radial-gradient(circle_at_bottom_right,rgba(244,63,94,0.07),transparent)] pointer-events-none" />
        <div className="absolute left-1/3 top-1/4 w-32 h-32 bg-amber-200/10 rounded-full blur-[40px] pointer-events-none" />

        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-pink-500/10 to-rose-500/10 text-pink-600 dark:text-pink-400 rounded-full font-display text-[10px] font-bold uppercase tracking-wider">
            ✨ AI ASSISTED SELF MANAGEMENT PROGRAM
          </div>
          <h1 className="text-3xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user.username}! 👋
          </h1>
          <p className="text-sm font-sans text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Every step you record and peaceful journal entry you log builds a stronger foundation of daily wellness and consistency. We are so glad to have you with us today!
          </p>
        </div>
      </header>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Widget 1: Steps */}
        <div id="stat_steps" className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 transition duration-150 hover:shadow-md hover:border-pink-100 dark:hover:border-slate-700/80 shadow-sm">
          <div className="flex items-center justify-between mb-3.5">
            <span className="text-xs font-display font-bold text-slate-400 uppercase tracking-wide">Your Daily Steps 🏃‍♂️</span>
            <div className="px-2.5 py-0.5 text-[10px] font-mono rounded-full font-bold bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">Pedometer</div>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-3xl font-display font-bold text-slate-850 dark:text-white">{stepsToday.toLocaleString()}</span>
            <span className="text-xs text-slate-400 font-mono">/ 8,000 steps</span>
          </div>
          <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-400 to-blue-600 h-1.5 rounded-full" style={{ width: `${Math.min(100, (stepsToday / 8000) * 100)}%` }} />
          </div>
          <button 
            onClick={() => onNavigate('activities')}
            className="mt-4 flex items-center text-xs font-display font-bold text-blue-500 hover:text-blue-600 gap-1.5 select-none cursor-pointer"
          >
            <Activity className="h-4 w-4" /> Go to Sensors Tracking
          </button>
        </div>

        {/* Widget 2: Routines */}
        <div id="stat_routines" className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 transition duration-150 hover:shadow-md hover:border-pink-100 dark:hover:border-slate-700/80 shadow-sm">
          <div className="flex items-center justify-between mb-3.5">
            <span className="text-xs font-display font-bold text-slate-400 uppercase tracking-wide">Daily Habits 📝</span>
            <div className="px-2.5 py-0.5 text-[10px] font-mono rounded-full font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">Habits</div>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-3xl font-display font-bold text-slate-850 dark:text-white">{routinePercentage}%</span>
            <span className="text-xs text-slate-400 font-mono">completed</span>
          </div>
          <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-1.5 rounded-full" style={{ width: `${routinePercentage}%` }} />
          </div>
          <button 
            onClick={() => onNavigate('routines')}
            className="mt-4 flex items-center text-xs font-display font-bold text-emerald-500 hover:text-emerald-600 gap-1.5 select-none cursor-pointer"
          >
            <CheckSquare className="h-4 w-4" /> Go to Habits Checklist
          </button>
        </div>

        {/* Widget 3: Mood Tracker */}
        <div id="stat_mood" className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 transition duration-150 hover:shadow-md hover:border-pink-100 dark:hover:border-slate-700/80 shadow-sm">
          <div className="flex items-center justify-between mb-3.5">
            <span className="text-xs font-display font-bold text-slate-400 uppercase tracking-wide">How You're Feeling 💛</span>
            <div className={`px-2.5 py-0.5 text-[10px] font-mono rounded-full font-bold capitalize ${moodColors[latestMood] || 'bg-slate-100 text-slate-600'}`}>{latestMood}</div>
          </div>
          <div className="flex items-baseline h-8 overflow-hidden select-none">
            <span className="text-sm font-sans font-medium text-slate-600 dark:text-slate-300 italic truncate block">
              {journals.length > 0 ? (
                `"${journals[0].entry_text}"`
              ) : (
                'No reflections saved today'
              )}
            </span>
          </div>
          <div className="mt-3 pt-1 border-t border-slate-50 dark:border-slate-800/50">
            <p className="text-[10px] font-mono text-slate-400">Total reflections logged: {journals.length}</p>
          </div>
          <button 
            onClick={() => onNavigate('journals')}
            className="mt-3 flex items-center text-xs font-display font-bold text-purple-500 hover:text-purple-600 gap-1.5 select-none cursor-pointer"
          >
            <Heart className="h-4 w-4" /> Go to Mood Journaling
          </button>
        </div>

        {/* Widget 4: Streaks */}
        <div id="stat_streaks" className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 transition duration-150 hover:shadow-md hover:border-pink-100 dark:hover:border-slate-700/80 shadow-sm">
          <div className="flex items-center justify-between mb-3.5">
            <span className="text-xs font-display font-bold text-slate-400 uppercase tracking-wide">Splendid Streak 🔥</span>
            <div className="px-2.5 py-0.5 text-[10px] font-mono rounded-full font-bold bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">Streak</div>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-3xl font-display font-bold text-slate-850 dark:text-white">{streaks.dailyStreak} Days</span>
            <span className="text-xs text-slate-400 font-mono">consecutive</span>
          </div>
          <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div className="bg-gradient-to-r from-amber-400 to-rose-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, streaks.dailyStreak * 10)}%` }} />
          </div>
          <button 
            onClick={() => onNavigate('rewards')}
            className="mt-4 flex items-center text-xs font-display font-bold text-amber-500 hover:text-amber-600 gap-1.5 select-none cursor-pointer"
          >
            <Award className="h-4 w-4" /> See Earned Badges
          </button>
        </div>
      </div>

      {/* Main Panel Content: AI recommendations & charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left column: AI companion feedback */}
        <div className="lg:col-span-1 flex flex-col p-6 bg-gradient-to-br from-slate-950 via-slate-900 to-pink-950/20 text-white rounded-3xl shadow-lg border border-slate-900 relative overflow-hidden">
          {/* Subtle asset/design accent */}
          <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-pink-500/10 rounded-full blur-[40px] pointer-events-none" />
          <div className="absolute top-10 left-10 w-32 h-32 bg-indigo-500/5 rounded-full blur-[30px] pointer-events-none" />
          
          <div className="flex items-center gap-2 mb-5">
            <div className="p-1 px-2.5 rounded-full bg-pink-500/20 text-pink-400 font-display text-[10px] uppercase font-extrabold tracking-wide">AI Companion</div>
            <h2 className="text-sm font-display font-bold text-slate-100">Reflections & Support ✨</h2>
          </div>
 
          <div className="flex-grow space-y-4 relative z-10">
            {activeFeedback ? (
              <div id="feedback_bubble" className="space-y-4">
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5 space-y-2">
                  <h3 className="text-[10px] font-display font-bold text-pink-400 uppercase tracking-widest flex items-center gap-1">✨ Companion Recommendation</h3>
                  <p className="text-sm text-slate-100 leading-relaxed font-sans font-medium">{activeFeedback.recommendation}</p>
                </div>
                <div className="p-4 bg-stone-900/40 rounded-2xl border border-white/5 space-y-2">
                  <h3 className="text-[10px] font-display font-bold text-indigo-300 uppercase tracking-widest flex items-center gap-1">🧘‍♀️ Why this helps (Logic explanation)</h3>
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">{activeFeedback.explanation}</p>
                </div>
                <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between">
                  <span>Self-evaluation evaluation rules</span>
                  <span>Logged: {activeFeedback.date}</span>
                </div>
              </div>
            ) : (
              <div className="text-center py-10 text-slate-500 text-sm select-none">
                <div className="mb-3 text-3xl">☕</div>
                <p className="font-sans font-medium">No companion reflections created yet today.</p>
                <p className="text-xs text-slate-600 mt-2">Tap below to let your helpful AI Assistant evaluate your physical motion step counts and daily journaling notes!</p>
              </div>
            )}
          </div>
 
          <div className="mt-6 pt-4 border-t border-slate-900">
            <button
              onClick={handleAIGenerate}
              disabled={aiGenerating}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-pink-500 via-rose-500 to-indigo-600 rounded-full text-xs font-display font-bold text-white hover:opacity-95 select-none cursor-pointer duration-150 active:scale-[0.98] disabled:opacity-50 shadow-md shadow-pink-900/10"
            >
              {aiGenerating ? (
                <>
                  <RefreshCw className="h-4.5 w-4.5 animate-spin" /> Reflecting with your companion...
                </>
              ) : (
                <>
                  <Sparkles className="h-4.5 w-4.5 text-yellow-250" /> Generate AI Reflection Feedback
                </>
              )}
            </button>
            <p className="mt-3 text-[10px] font-mono text-center text-slate-500 leading-normal">
              Not a medical tool. Insights derived dynamically through explicit well-being rules logic models.
            </p>
          </div>
        </div>

        {/* Right column: Custom SVG Charts */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Step History Graph */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-sans font-medium text-slate-900 dark:text-white">7-Day Motion Step History</h3>
                <p className="text-xs text-slate-500">Accumulated dynamic pedometer data readings</p>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-blue-500 rounded" /> Logged Steps</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 border-t-2 border-dashed border-rose-500 h-0" /> Target Goal</span>
              </div>
            </div>

            {/* SVG Pedometer Chart */}
            <div className="h-56 w-full flex items-end justify-between px-2 pt-4 relative">
              
              {/* Goal Line Accent */}
              <div 
                className="absolute left-0 right-0 border-t border-dashed border-rose-400/50 z-0 flex justify-end" 
                style={{ bottom: `${(8000 / maxStepsGraphLimit) * 100}%` }}
              >
                <span className="text-[9px] font-mono text-rose-500 bg-white dark:bg-slate-900 px-1 -mt-2">8,000 steps baseline</span>
              </div>

              {last7Days.map((d, index) => {
                const heightPercent = maxStepsGraphLimit > 0 ? (d.steps / maxStepsGraphLimit) * 100 : 0;
                return (
                  <div key={index} className="flex flex-col items-center justify-end w-1/8 h-full z-10 group relative">
                    {/* Hover text flag */}
                    <span className="absolute bottom-full mb-1 bg-slate-950 text-white text-[10px] font-mono rounded px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition shadow-lg pointer-events-none whitespace-nowrap">
                      {d.steps.toLocaleString()} steps
                    </span>

                    <div 
                      className="w-full max-w-[32px] bg-gradient-to-t from-blue-600 to-blue-400 hover:opacity-85 duration-150 rounded-t-md transition-all cursor-pointer"
                      style={{ height: `${Math.max(4, heightPercent)}%` }}
                    />
                    <span className="mt-2 text-[10px] font-mono text-slate-400 tracking-tight">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Goal Milestones & Achievements Check */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <h3 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-3">Key Milestones Targets</h3>
            {goals.length > 0 ? (
              <div className="space-y-3.5">
                {goals.slice(0, 3).map((g, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-sans">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{g.title}</span>
                      <span className="font-mono text-slate-500">Target: {g.target_date} ({g.progress}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2">
                      <div className="bg-purple-500 h-2 rounded-full transition-all duration-300" style={{ width: `${g.progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-xs text-slate-500">
                No targets mapped out yet. Click Goal Tracking to establish your milestones.
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
