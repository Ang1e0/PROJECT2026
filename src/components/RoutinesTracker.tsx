/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Routine, RoutineHistory } from '../types';
import { 
  CheckSquare, 
  Square, 
  Plus, 
  Trash2, 
  TrendingUp, 
  Filter, 
  Check, 
  AlertCircle,
  Clock,
  RefreshCw 
} from 'lucide-react';

interface RoutinesTrackerProps {
  onRefresh: () => void;
}

export default function RoutinesTracker({ onRefresh }: RoutinesTrackerProps) {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [history, setHistory] = useState<RoutineHistory[]>([]);
  const [loading, setLoading] = useState(true);

  // Creation State
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<'exercise' | 'study' | 'hydration' | 'reading' | 'sleep' | 'other'>('exercise');
  
  // Filtering state
  const [filterCategory, setFilterCategory] = useState<'all' | 'exercise' | 'study' | 'hydration' | 'reading' | 'sleep' | 'other'>('all');

  useEffect(() => {
    fetchRoutinesAndHistory();
  }, []);

  async function fetchRoutinesAndHistory() {
    setLoading(true);
    try {
      const data = await api.getRoutines();
      setRoutines(data.routines || []);
      setHistory(data.history || []);
    } catch (err) {
      console.error("Routines loading failed:", err);
    } finally {
      setLoading(false);
    }
  }

  // Toggle routine items checked state
  async function handleToggleStatus(id: string, currentStatus: 'completed' | 'pending') {
    const nextStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    try {
      // Optimistic state updates
      setRoutines(prev => prev.map(r => r.routine_id === id ? { ...r, status: nextStatus } : r));
      
      await api.updateRoutine(id, { status: nextStatus });
      
      // Refresh list to pull full historical listings
      const data = await api.getRoutines();
      setRoutines(data.routines || []);
      setHistory(data.history || []);
      onRefresh();
    } catch (err) {
      alert("Error toggling routine checkbox");
      fetchRoutinesAndHistory();
    }
  }

  // Handle Routine Creation
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) {
      alert("Title is required");
      return;
    }

    try {
      await api.createRoutine({ title: newTitle.trim(), category: newCategory });
      setNewTitle('');
      fetchRoutinesAndHistory();
      onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed create routine");
    }
  }

  // Handle deletion
  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this routine outline item? This will also remove associated historical logs.")) {
      return;
    }
    try {
      await api.deleteRoutine(id);
      fetchRoutinesAndHistory();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Deletion failed');
    }
  }

  // Filtering list
  const filteredRoutines = routines.filter(r => filterCategory === 'all' || r.category === filterCategory);

  // Stats calculate
  const totalCount = routines.length;
  const completedCount = routines.filter(r => r.status === 'completed').length;
  const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 105) : 0; // standard display capped safely

  const catLabels: Record<string, string> = {
    exercise: '🏋️‍♂️ Exercise',
    study: '📚 Study',
    hydration: '💧 Hydration',
    reading: '📖 Reading',
    sleep: '🌙 Sleep',
    other: '✨ Miscellaneous'
  };

  const catColours: Record<string, string> = {
    exercise: 'border-blue-200 bg-blue-50/40 text-blue-800',
    study: 'border-indigo-200 bg-indigo-50/40 text-indigo-800',
    hydration: 'border-teal-200 bg-teal-50/40 text-teal-800',
    reading: 'border-purple-200 bg-purple-50/40 text-purple-800',
    sleep: 'border-slate-200 bg-slate-50/40 text-slate-800',
    other: 'border-yellow-200 bg-yellow-50/40 text-yellow-800'
  };

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div>
        <h1 className="text-xl font-sans font-medium text-slate-800 dark:text-white">Wellness Habit Routines</h1>
        <p className="text-sm text-slate-500">Plan out recurring activities and mark them checked daily. Stored completion logs calibrate the explainable AI engines.</p>
      </div>

      {/* Routine list grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Creation Box (Left panel) */}
        <div className="lg:col-span-1 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-3">Add Habit Outline</h2>
          
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Routine Title</label>
              <input 
                type="text"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="e.g. Drink 3 liters of water"
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950 font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Category Group</label>
              <select
                value={newCategory}
                onChange={e => setNewCategory(e.target.value as any)}
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950 text-slate-600"
              >
                <option value="exercise">Exercise (Jogging, walking, stretching)</option>
                <option value="study">Study (Coding, work development)</option>
                <option value="hydration">Hydration (Water tracker)</option>
                <option value="reading">Reading (Book chapters)</option>
                <option value="sleep">Sleep (On-time curfew)</option>
                <option value="other">Other/Miscellaneous</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white font-sans text-xs font-medium rounded-lg flex items-center justify-center gap-1 select-none cursor-pointer duration-100"
            >
              <Plus className="h-3.5 w-3.5" /> Initialize Routine
            </button>
          </form>

          {/* Quick Metrics display inside panel */}
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-2">Today compliance progress</h3>
            <div className="flex items-baseline space-x-1.5 mb-1">
              <span className="text-xl font-sans font-semibold text-slate-800 dark:text-white">{completedCount}</span>
              <span className="text-xs text-slate-400">/ {totalCount} completed</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }} />
            </div>
          </div>
        </div>

        {/* Action Panel (Right panels) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Active list card */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-50 dark:border-slate-800/50">
              <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white">Schedules Checklist</h2>
              
              {/* Category selector */}
              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <select
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value as any)}
                  className="p-1 px-1.5 text-[11px] border border-slate-100 dark:border-slate-800 rounded bg-slate-50 text-slate-500"
                >
                  <option value="all">All Groups</option>
                  <option value="exercise">Exercise</option>
                  <option value="hydration">Hydration</option>
                  <option value="reading">Reading</option>
                  <option value="study">Study</option>
                  <option value="sleep">Sleep</option>
                  <option value="other">Miscellaneous</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex h-32 items-center justify-center">
                <RefreshCw className="h-6 w-6 animate-spin text-gray-300" />
              </div>
            ) : filteredRoutines.length > 0 ? (
              <div className="space-y-2.5">
                {filteredRoutines.map((r) => {
                  const isCompleted = r.status === 'completed';
                  return (
                    <div 
                      key={r.routine_id}
                      className={`flex items-center justify-between p-3 border rounded-xl transition duration-150 ${
                        isCompleted 
                          ? 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20' 
                          : 'border-slate-100 dark:border-slate-800 bg-white hover:border-slate-200 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => handleToggleStatus(r.routine_id, r.status)}
                          className="text-slate-400 hover:text-blue-500 transition cursor-pointer"
                        >
                          {isCompleted ? (
                            <div className="p-0.5 rounded bg-blue-100 text-blue-600">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </div>
                          ) : (
                            <Square className="h-5 w-5" />
                          )}
                        </button>
                        
                        <div>
                          <p className={`text-xs font-sans font-medium transition ${isCompleted ? 'line-through text-slate-400' : 'text-slate-800 dark:text-white'}`}>
                            {r.title}
                          </p>
                          <span className={`inline-block border text-[9px] font-mono px-1.5 rounded-full mt-1 ${catColours[r.category]}`}>
                            {catLabels[r.category]}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDelete(r.routine_id)}
                        className="p-1 text-slate-300 hover:text-red-500 hover:bg-slate-50 rounded transition duration-100 cursor-pointer"
                        title="Remove routine outline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-slate-400">
                No active routines matching selected category group. Build one to get started!
              </div>
            )}
          </div>

          {/* Historical Check Logs Card */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-slate-400" /> Historic Habit Completions Log
            </h2>
            <p className="text-xs text-slate-400 mb-3">Snapshots of completed routines cached relational table schemas.</p>
            
            {history.length > 0 ? (
              <div className="max-h-52 overflow-y-auto space-y-2 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                {history.slice(0, 20).map((h) => (
                  <div key={h.history_id} className="flex items-center justify-between text-xs pt-2">
                    <span className="font-mono text-slate-400">{h.date}</span>
                    <span className="font-sans font-medium text-slate-700 dark:text-slate-300 truncate max-w-[200px]">{h.title}</span>
                    <span className={`font-mono text-[9px] px-2 py-0.5 rounded ${h.status === 'completed' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                      {h.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-400">
                No past completion items logged database history logs.
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
