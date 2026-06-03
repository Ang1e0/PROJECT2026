/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Reward } from '../types';
import { 
  Award, 
  Sparkles, 
  Calendar, 
  Check, 
  HelpCircle,
  RefreshCw 
} from 'lucide-react';

export default function RewardsShelf() {
  const [badges, setBadges] = useState<Reward[]>([]);
  const [streakInfo, setStreakInfo] = useState({ dailyStreak: 0, maxStreak: 0, weeklyStreak: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBadges();
  }, []);

  async function fetchBadges() {
    setLoading(true);
    try {
      const data = await api.getStreaksAndBadges();
      setBadges(data.badges || []);
      setStreakInfo({
        dailyStreak: data.dailyStreak || 0,
        maxStreak: data.maxStreak || 0,
        weeklyStreak: data.weeklyStreak || 0
      });
    } catch (err) {
      console.error("Badges load failed:", err);
    } finally {
      setLoading(false);
    }
  }

  // Pre-configured list of theoretically awardable badges for user reference
  const predefinedBadges = [
    { name: 'Mindful Journaler', description: 'Log your very first structured emotional diary entry reflecting mood.', icon: '📝', group: 'Journaling' },
    { name: 'Active Pacing', description: 'Cross 8,000 baseline steps logged in database records.', icon: '🏃‍♂️', group: 'Activity' },
    { name: '7-Day Streak Master', description: 'Maintain consistent step counts or journals 7 days consecutively.', icon: '🔥', group: 'Streak' },
    { name: 'Milestone Crusher', description: 'Achieve 100% full progress rating on a configured target goal.', icon: '🎯', group: 'Goals' },
    { name: 'Deep Introspection', description: 'Document 5 reflecting wellness journal entries.', icon: '🧠', group: 'Journaling' },
    { name: '30-Day Grit Champion', description: 'Maintain complete active journaling/sensor streak records for 30 consecutive days.', icon: '🏆', group: 'Streak' },
  ];

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div>
        <h1 className="text-xl font-sans font-medium text-slate-800 dark:text-white">Achievements & Badges</h1>
        <p className="text-sm text-slate-500">View wellness streaks and unlocked badges earned through routine, steps, and journaling consistency.</p>
      </div>

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <RefreshCw className="h-5 w-5 animate-spin text-gray-300" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Unlocked Badges (Left column spanning 2 cols) */}
          <div className="lg:col-span-2 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
            <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white flex items-center gap-1.5 font-sans">
              <Sparkles className="h-4.5 w-4.5 text-amber-500 animate-pulse" /> Unlocked Accomplishments ({badges.length})
            </h2>
            
            {badges.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {badges.map((badge) => {
                  // Find predefined match to fetch icon
                  const match = predefinedBadges.find(p => badge.badge_name.toLowerCase().includes(p.name.toLowerCase()));
                  const icon = match?.icon || '🏅';
                  
                  return (
                    <div 
                      key={badge.reward_id} 
                      className="p-4 border border-amber-200/50 bg-gradient-to-r from-amber-500/5 to-yellow-500/5 rounded-2xl flex items-start gap-3.5"
                    >
                      <div className="text-3xl p-2 bg-amber-100 border border-amber-200 rounded-xl relative">
                        {icon}
                        <div className="absolute -bottom-1 -right-1 p-0.5 bg-amber-500 border border-white rounded-full">
                          <Check className="h-2 w-2 text-white stroke-[3]" />
                        </div>
                      </div>
                      <div className="space-y-0.5">
                        <h3 className="text-xs font-sans font-semibold text-slate-800 dark:text-white">{badge.badge_name}</h3>
                        <p className="text-[10px] text-slate-500 leading-normal">{badge.description}</p>
                        <div className="flex items-center gap-1 text-[9px] font-mono text-amber-600 mt-1">
                          <Calendar className="h-3 w-3" /> Unlocked: {badge.date_earned}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 text-xs text-slate-400">
                You haven't unlocked any badges yet! Try checking off routines, adding 8,000 steps, or logging a reflection today.
              </div>
            )}
          </div>

          {/* Achievement Milestones Handbook (Right Column) */}
          <div className="lg:col-span-1 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div className="space-y-4">
              <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white flex items-center gap-1">
                <Award className="h-4.5 w-4.5 text-indigo-500" /> Reward Criteria Handbook
              </h2>
              
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1 scrollbar-thin">
                {predefinedBadges.map((pre, idx) => {
                  const unlocked = badges.some(b => b.badge_name.toLowerCase().includes(pre.name.toLowerCase()));
                  return (
                    <div key={idx} className={`p-3 border rounded-xl flex items-start gap-2.5 transition duration-150 ${unlocked ? 'border-indigo-100 bg-indigo-50/20' : 'border-slate-100 dark:border-slate-850 opacity-60'}`}>
                      <span className="text-xl">{pre.icon}</span>
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-white">
                          <span>{pre.name}</span>
                          {unlocked && <span className="text-[8px] font-mono p-0.5 px-1 bg-indigo-100 text-indigo-700 rounded-full">Unlocked</span>}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-normal">{pre.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-4 text-[10px] font-mono text-slate-400 leading-relaxed flex items-center gap-1">
              <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" /> Stored rewards persist inside user relational profiles automatically.
            </p>
          </div>

        </div>
      )}

    </div>
  );
}
