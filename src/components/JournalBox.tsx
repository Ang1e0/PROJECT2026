/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { JournalEntry } from '../types';
import { 
  Heart, 
  Smile, 
  Meh, 
  Frown, 
  AlertOctagon,
  Calendar,
  Plus,
  RefreshCw 
} from 'lucide-react';

interface JournalBoxProps {
  onRefresh: () => void;
}

export default function JournalBox({ onRefresh }: JournalBoxProps) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [mood, setMood] = useState<'excellent' | 'good' | 'neutral' | 'low' | 'stressed'>('good');
  const [text, setText] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchJournals();
  }, []);

  async function fetchJournals() {
    setLoading(true);
    try {
      const list = await api.getJournals();
      setEntries(list);
    } catch (err) {
      console.error("Journal loading failed:", err);
    } finally {
      setLoading(false);
    }
  }

  // Handle submissions
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) {
      alert("Journal description text is required");
      return;
    }

    try {
      await api.createJournal({ mood, entry_text: text.trim(), date });
      setText('');
      fetchJournals();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Logging attempt failed');
    }
  }

  const moodItems = [
    { value: 'excellent', emoji: '✨', label: 'Excellent', style: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/20' },
    { value: 'good', emoji: '🙂', label: 'Good', style: 'border-teal-200 bg-teal-50 text-teal-800 dark:bg-teal-950/20' },
    { value: 'neutral', emoji: '😐', label: 'Neutral', style: 'border-slate-200 bg-slate-50 text-slate-800 dark:bg-slate-950/20' },
    { value: 'low', emoji: '🙁', label: 'Low', style: 'border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-950/20' },
    { value: 'stressed', emoji: '🤯', label: 'Stressed', style: 'border-rose-200 bg-rose-50 text-rose-800 dark:bg-rose-950/20' }
  ];

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div className="space-y-1">
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white tracking-tight">Structured Daily Journaling ✍️💛</h1>
        <p className="text-sm text-slate-500 font-sans leading-relaxed">Document your daily thoughts, reflect on what went beautifully, and review your mood variations over time.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Entry box */}
        <div className="md:col-span-1 p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-3">Record Daily Reflection</h2>
          
          <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-2">How is your mood today?</label>
              <div className="grid grid-cols-5 gap-1.5">
                {moodItems.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMood(m.value as any)}
                    className={`p-2 border rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer duration-150 transition-all ${
                      mood === m.value 
                        ? 'ring-2 ring-pink-500 scale-[1.05] border-pink-300 bg-pink-50 dark:bg-pink-950/20' 
                        : 'border-slate-100 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-950'
                    }`}
                  >
                    <span className="text-base">{m.emoji}</span>
                    <span className="text-[8px] font-mono whitespace-nowrap">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Journal Reflection Text</label>
              <textarea 
                rows={5}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="What exactly worked well? Note hydration, workouts, coding sessions, or stress mitigators..."
                className="w-full p-2.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-350 focus:outline-none focus:ring-2 focus:ring-pink-500/10 focus:border-pink-500"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Recording Date</label>
              <input 
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-600 font-mono focus:outline-none focus:ring-2 focus:ring-pink-500/10"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-gradient-to-r from-pink-500 to-rose-500 hover:opacity-95 text-white font-display text-xs font-bold rounded-full shadow-md shadow-pink-100/10 flex items-center justify-center gap-1.5 cursor-pointer duration-100 select-none"
            >
              <Plus className="h-4 w-4" /> Commit Reflection Log
            </button>
          </form>
        </div>

        {/* Entries list */}
        <div className="md:col-span-2 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-3">Past Reflections</h2>
          
          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <RefreshCw className="h-5 w-5 animate-spin text-gray-300" />
            </div>
          ) : entries.length > 0 ? (
            <div className="space-y-4 max-h-[460px] overflow-y-auto scrollbar-thin pr-1">
              {entries.map((entry) => {
                const mItem = moodItems.find(m => m.value === entry.mood);
                return (
                  <div key={entry.journal_id} className="p-4 border border-slate-100 dark:border-slate-800 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{mItem?.emoji || '📝'}</span>
                        <span className={`inline-block border text-[9px] font-mono px-2 py-0.5 rounded-full capitalize ${mItem?.style}`}>
                          {entry.mood}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                        <Calendar className="h-3.5 w-3.5" /> {entry.date}
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">{entry.entry_text}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-xs text-slate-400">
              No daily reflections logged yet. Express your state on the left panel.
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
