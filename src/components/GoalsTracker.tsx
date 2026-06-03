/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Goal } from '../types';
import { 
  Target, 
  Plus, 
  Trash2, 
  TrendingUp, 
  CheckCircle2, 
  RefreshCw,
  Award,
  Calendar
} from 'lucide-react';

interface GoalsTrackerProps {
  onRefresh: () => void;
}

export default function GoalsTracker({ onRefresh }: GoalsTrackerProps) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  // Creation Box state
  const [newTitle, setNewTitle] = useState('');
  const [newTargetDate, setNewTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14); // 2 weeks default
    return d.toISOString().split('T')[0];
  });
  const [newProgress, setNewProgress] = useState('0');

  useEffect(() => {
    fetchGoals();
  }, []);

  async function fetchGoals() {
    setLoading(true);
    try {
      const data = await api.getGoals();
      setGoals(data);
    } catch (err) {
      console.error("Goals loading failed:", err);
    } finally {
      setLoading(false);
    }
  }

  // Handle addition
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) {
      alert("Goal title is required");
      return;
    }

    try {
      await api.createGoal({
        title: newTitle.trim(),
        target_date: newTargetDate,
        progress: parseInt(newProgress, 10)
      });
      setNewTitle('');
      setNewProgress('0');
      fetchGoals();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Goal creation failed');
    }
  }

  // Trigger slider updating values
  async function handleProgressSlider(id: string, val: number) {
    try {
      // Optimistic layout change
      setGoals(prev => prev.map(g => g.goal_id === id ? { ...g, progress: val } : g));
      await api.updateGoal(id, { progress: val });
    } catch (err) {
      fetchGoals();
    }
  }

  // Finalize slider release change to sync badges completely
  async function handleSliderRelease(id: string, val: number) {
    try {
      await api.updateGoal(id, { progress: val });
      fetchGoals();
      onRefresh();
    } catch (err) {
      alert("Error saving progress");
    }
  }

  // Remove Goal
  async function handleDelete(id: string) {
    if (!confirm("Remove this progress goal completely?")) return;
    try {
      await api.deleteGoal(id);
      fetchGoals();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed deletion');
    }
  }

  const completedGoals = goals.filter(g => g.progress === 100);
  const averageProgress = goals.length > 0 
    ? Math.round(goals.reduce((acc, curr) => acc + curr.progress, 0) / goals.length) 
    : 0;

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div>
        <h1 className="text-xl font-sans font-medium text-slate-800 dark:text-white font-sans">Goal Progress Tracking</h1>
        <p className="text-sm text-slate-500 font-sans">Set wellness targets, modify steps progress checkpoints, and record milestones securely.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left widget panel: creation */}
        <div className="lg:col-span-1 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-3">Add Wellness Goal</h2>
          
          <form onSubmit={handleCreate} className="space-y-4 font-sans text-xs">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Goal Objective Title</label>
              <input 
                type="text"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="e.g. Walk 50,000 steps this week"
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950 font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Target End Date</label>
              <input 
                type="date"
                value={newTargetDate}
                onChange={e => setNewTargetDate(e.target.value)}
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950 text-slate-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Initial Progress ({newProgress}%)</label>
              <input 
                type="range"
                min="0"
                max="100"
                value={newProgress}
                onChange={e => setNewProgress(e.target.value)}
                className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white font-sans text-xs font-medium rounded-lg flex items-center justify-center gap-1 select-none cursor-pointer duration-100"
            >
              <Plus className="h-3.5 w-3.5" /> Launch Goal
            </button>
          </form>

          {/* Core progress stats dashboard */}
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 font-sans text-xs space-y-3">
            <div>
              <span className="block text-slate-400 font-mono text-[10px] uppercase">Goal Completion Rate</span>
              <span className="text-2xl font-semibold text-slate-800 dark:text-white font-sans">{averageProgress}%</span>
              <span className="text-slate-400 block font-mono text-[9px] mt-0.5">Average progress across active items</span>
            </div>
            
            <div className="p-3 bg-indigo-50/40 border border-indigo-100 dark:bg-indigo-950/20 dark:border-indigo-950 rounded-xl flex items-center gap-3">
              <Award className="h-5 w-5 text-indigo-500 shrink-0" />
              <div>
                <p className="font-sans font-medium text-slate-800 dark:text-slate-200">Milestone Unlocks</p>
                <p className="text-[10px] text-slate-400 font-mono">{completedGoals.length} goals fully crusaded!</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right lists and sliders */}
        <div className="lg:col-span-2 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-4 pb-2 border-b border-slate-50 dark:border-slate-800">
            Active Outlined Commitments
          </h2>

          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <RefreshCw className="h-5 w-5 animate-spin text-gray-300" />
            </div>
          ) : goals.length > 0 ? (
            <div className="space-y-5">
              {goals.map((g) => {
                const isDone = g.progress === 100;
                return (
                  <div key={g.goal_id} className="p-4 border border-slate-100 dark:border-slate-800 rounded-2xl hover:shadow-sm duration-100 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className={`mt-0.5 p-1 rounded-full ${isDone ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                          {isDone ? (
                            <CheckCircle2 className="h-4 w-4 stroke-[2.5]" />
                          ) : (
                            <Target className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className={`text-xs font-sans font-semibold text-slate-800 dark:text-white ${isDone ? 'line-through text-slate-400' : ''}`}>
                            {g.title}
                          </p>
                          <div className="flex items-center gap-1 mt-1 text-[10px] font-mono text-slate-400">
                            <Calendar className="h-3 w-3" /> Target limit: {g.target_date}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDelete(g.goal_id)}
                        className="p-1 text-slate-300 hover:text-red-500 hover:bg-slate-50 rounded transition duration-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Progress Slider block */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                        <span>Pacing adjustment</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{g.progress}%</span>
                      </div>
                      <input 
                        type="range"
                        min="0"
                        max="100"
                        value={g.progress}
                        onChange={e => handleProgressSlider(g.goal_id, parseInt(e.target.value, 10))}
                        onMouseUp={e => handleSliderRelease(g.goal_id, parseInt((e.target as HTMLInputElement).value, 10))}
                        onTouchEnd={e => handleSliderRelease(g.goal_id, parseInt((e.target as HTMLInputElement).value, 10))}
                        className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-purple-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-10 text-xs text-slate-400">
              No milestones targets stored in the relational schema. Add an objective parameters left panel.
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
