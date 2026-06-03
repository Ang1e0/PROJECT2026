/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { api, authState, setAuthSession, addDbListener } from './lib/api';
import Dashboard from './components/Dashboard';
import ActivityTracker from './components/ActivityTracker';
import RoutinesTracker from './components/RoutinesTracker';
import GoalsTracker from './components/GoalsTracker';
import JournalBox from './components/JournalBox';
import RewardsShelf from './components/RewardsShelf';

import { 
  Activity, 
  CheckSquare, 
  Target, 
  BookOpen, 
  Award, 
  Terminal, 
  LogOut, 
  LayoutDashboard,
  User, 
  ShieldCheck, 
  AlertCircle,
  Menu,
  X,
  Lock,
  Mail,
  UserPlus,
  RefreshCw,
  Sparkles,
  ShieldAlert,
  Sliders,
  Type,
  Eye,
  Sun,
  Moon
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<{ username: string; email: string } | null>(authState.user);
  const [tokenChecked, setTokenChecked] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [triggerRefresh, setTriggerRefresh] = useState(false);

  // Accessibilities & Display configs pre-loaded safely
  const [appTheme, setAppTheme] = useState<'system' | 'light' | 'dark'>(() => {
    return (localStorage.getItem('acc_theme') as any) || 'system';
  });
  const [appFontSize, setAppFontSize] = useState<'normal' | 'large' | 'xlarge'>(() => {
    return (localStorage.getItem('acc_fontsize') as any) || 'normal';
  });
  const [highContrastInputs, setHighContrastInputs] = useState<boolean>(() => {
    return localStorage.getItem('acc_highcontrast') === 'true';
  });
  const [showDisplaySettingsModal, setShowDisplaySettingsModal] = useState(false);

  // Auth Forms
  const [isLoginView, setIsLoginView] = useState(true);
  const [authEmail, setAuthEmail] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Security & Settings Panel
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  // Mobile sidebar
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    checkActiveSession();

    // Subscribe to DB updates fetched from other devices (e.g. mobile phone) via background pooling
    const unsubscribe = addDbListener(() => {
      setTriggerRefresh(prev => !prev);
    });
    return unsubscribe;
  }, []);

  // Sync display settings React state changes in real-time onto document element properties
  useEffect(() => {
    const root = document.documentElement;

    // 1. Theme Configuration Toggling
    root.classList.remove('dark');
    if (appTheme === 'dark') {
      root.classList.add('dark');
    } else if (appTheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        root.classList.add('dark');
      }
    }

    // 2. Class Font Scale Configuration
    root.classList.remove('scale-normal', 'scale-large', 'scale-xlarge');
    root.classList.add(`scale-${appFontSize}`);

    // 3. Heavy-Duty Visibility Input Border Controls
    if (highContrastInputs) {
      root.classList.add('high-visibility-inputs');
    } else {
      root.classList.remove('high-visibility-inputs');
    }

    // Persist user preference choices locally
    localStorage.setItem('acc_theme', appTheme);
    localStorage.setItem('acc_fontsize', appFontSize);
    localStorage.setItem('acc_highcontrast', String(highContrastInputs));
  }, [appTheme, appFontSize, highContrastInputs]);

  async function checkActiveSession() {
    if (authState.token) {
      try {
        const res = await api.me();
        if (res.user) {
          setUser(res.user);
          setAuthSession(authState.token, res.user);
        } else {
          handleLogout();
        }
      } catch (err) {
        handleLogout();
      }
    }
    setTokenChecked(true);
  }

  function handleLogout() {
    api.logout();
    setUser(null);
    setShowSettingsModal(false);
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    
    if (!authEmail || !authPassword || (!isLoginView && !authUsername)) {
      setAuthError('Please fill in all requested fields.');
      return;
    }

    setAuthLoading(true);
    try {
      if (isLoginView) {
        // Login
        const res = await api.login({ email: authEmail, password: authPassword });
        setUser(res.user);
        setTriggerRefresh(prev => !prev);
      } else {
        // Register
        await api.register({ username: authUsername, email: authEmail, password: authPassword });
        // Automatically login
        const res = await api.login({ email: authEmail, password: authPassword });
        setUser(res.user);
        setTriggerRefresh(prev => !prev);
      }
      // Reset form fields safely
      setAuthEmail('');
      setAuthUsername('');
      setAuthPassword('');
    } catch (err: any) {
      setAuthError(err.message || 'Authentication sequence failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleDeleteAccountPermanently() {
    if (deleteConfirmation !== 'DELETE PERMANENTLY') {
      alert("Please type 'DELETE PERMANENTLY' exactly to authorize account wipe.");
      return;
    }

    if (!confirm("CRITICAL WARNING: This action is irreversible. All activity steps logs, habits checklists, goals tracking data, mood journal entries, and recommendation feedback will be deleted forever conformant to user wellness privacy policies. Do you wish to continue?")) {
      return;
    }

    try {
      await api.deleteAccount();
      alert("Your account and all associated relational database entries have been erased forever.");
      handleLogout();
    } catch (err: any) {
      alert(err.message || "Failed account deletion");
    }
  }

  function triggerAppletRefresh() {
    setTriggerRefresh(prev => !prev);
  }

  if (!tokenChecked) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 font-mono text-xs">
        <div className="flex flex-col items-center gap-2">
          <RefreshCw className="h-5 w-5 animate-spin text-purple-500" />
          <span>Verifying secure active profile keys...</span>
        </div>
      </div>
    );
  }

  // GUEST AUTHENTICATION VIEW
  if (!user) {
    return (
      <div id="auth_portal" className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-stone-50 dark:bg-slate-950 font-sans">
        
        {/* Left pane: splash details */}
        <div className="hidden md:flex flex-col justify-between p-12 bg-gradient-to-br from-pink-500 via-rose-500 to-indigo-600 text-white relative overflow-hidden">
          {/* Subtle design visual indicators */}
          <div className="absolute top-1/4 -left-1/4 w-96 h-96 bg-yellow-300/20 rounded-full blur-[80px]" />
          <div className="absolute bottom-1/4 right-0 w-96 h-96 bg-purple-400/20 rounded-full blur-[80px]" />

          <div className="flex items-center gap-2.5 max-w-sm z-10 select-none">
            <div className="p-2 bg-white/10 backdrop-blur-md rounded-2xl">
              <Sparkles className="h-6 w-6 text-amber-300 animate-pulse" />
            </div>
            <span className="font-display font-extrabold tracking-tight text-sm text-white uppercase">AI ASSISTED SELF MANAGEMENT PROGRAM</span>
          </div>

          <div className="space-y-6 max-w-md z-10">
            <h1 className="text-4xl font-display font-bold tracking-tight leading-tight">
              A gentle, supportive wellness companion.
            </h1>
            <p className="text-sm text-pink-50 leading-relaxed font-sans font-normal opacity-90">
              Welcome to your supportive daily companion! Securely log steps, maintain routine checklists, align personal milestones, and receive warm, thoughtful AI-guided feedback. Every detail has been crafted to encourage your daily peace and positive growth.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-pink-100 z-10">
            <ShieldCheck className="h-4.5 w-4.5 text-yellow-300" /> Secure user profile encryption is active.
          </div>
        </div>

        {/* Right pane: form inputs */}
        <div className="flex items-center justify-center p-6 md:p-12 relative animate-fade-in">
          
          {/* Accessible Settings Toggle - available before logging in! */}
          <div className="absolute top-4 right-4 z-20">
            <button
              onClick={() => setShowDisplaySettingsModal(true)}
              className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-full text-[11px] font-sans font-semibold text-slate-800 dark:text-slate-200 hover:text-pink-600 dark:hover:text-pink-400 hover:border-pink-350 flex items-center gap-1.5 shadow-md cursor-pointer select-none duration-100"
            >
              <Sliders className="h-3.5 w-3.5 text-pink-500" />
              <span>Display Settings</span>
            </button>
          </div>

          <div className="w-full max-w-[390px] space-y-6">
            <div className="space-y-2 text-center md:text-left">
              <div className="inline-block px-3 py-1 bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400 font-display text-[11px] font-bold tracking-wider uppercase rounded-full">
                {isLoginView ? 'Welcome Back Friend ✨' : 'Join Our Supportive Space 🌟'}
              </div>
              <h2 className="text-3xl font-display font-semibold text-slate-900 dark:text-white tracking-tight">
                {isLoginView ? 'Good to see you!' : 'Start your journey'}
              </h2>
              <p className="text-sm text-slate-500 font-sans">
                {isLoginView ? 'Sign in to review your warm achievements and personal parameters.' : 'Create your secure companion database profile in seconds.'}
              </p>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authError && (
                <div className="p-3.5 border border-red-250 bg-red-50 text-red-700 text-xs rounded-2xl flex items-center gap-2.5">
                  <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              {!isLoginView && (
                <div className="space-y-1.5 focus-within:text-pink-600 transition text-slate-400">
                  <label className="text-xs font-mono uppercase tracking-wider block">Username</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3.5 h-4 w-4 pointer-events-none" />
                    <input 
                      type="text"
                      placeholder="e.g. wellnessexplorer"
                      value={authUsername}
                      onChange={e => setAuthUsername(e.target.value)}
                      className="w-full text-xs p-3.5 pl-11 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5 focus-within:text-pink-600 transition text-slate-400">
                <label className="text-xs font-mono uppercase tracking-wider block">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 pointer-events-none" />
                  <input 
                    type="email"
                    placeholder="you@domain.com"
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    className="w-full text-xs p-3.5 pl-11 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5 focus-within:text-pink-600 transition text-slate-400">
                <label className="text-xs font-mono uppercase tracking-wider block">Password Key</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 pointer-events-none" />
                  <input 
                    type="password"
                    placeholder="••••••••"
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    className="w-full text-xs p-3.5 pl-11 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-pink-500 via-rose-500 to-indigo-600 hover:opacity-95 text-white font-display text-xs font-semibold rounded-2xl shadow-lg shadow-pink-100/10 cursor-pointer select-none duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5"
              >
                {authLoading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : isLoginView ? (
                  'Sign In to Dashboard'
                ) : (
                  'Register Companion Account'
                )}
              </button>
            </form>

            <div className="text-center pt-2">
              <button
                onClick={() => {
                  setIsLoginView(!isLoginView);
                  setAuthError('');
                }}
                className="text-xs font-display text-pink-600 dark:text-pink-400 hover:underline select-none cursor-pointer font-bold"
              >
                {isLoginView ? "Don't have an account? Start registering" : 'Already have a profile? Sign in here'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // AUTHENTICATED SYSTEM PORTAL
  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-850 font-sans">
      
      {/* 1. SIDEBAR NAVIGATION PANELS (Desktop) */}
      <aside className="hidden lg:flex flex-col justify-between w-64 bg-slate-950 text-slate-100 border-r border-slate-900 relative">
        <div className="p-6">
          <div className="mb-8 select-none space-y-1.5 pt-2">
            <div className="flex items-center gap-2 px-1">
              <Sparkles className="h-4 w-4 text-pink-400 animate-pulse" />
              <span className="font-display font-bold text-[9px] tracking-widest text-pink-400 uppercase">Self-Care Companion</span>
            </div>
            <h1 className="font-display font-extrabold text-[12px] leading-tight tracking-tight text-white uppercase px-1">
              AI ASSISTED SELF MANAGEMENT PROGRAM
            </h1>
          </div>

          <nav className="space-y-1">
            {[
              { id: 'dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
              { id: 'activities', label: 'Sensory Tracking', icon: Activity },
              { id: 'routines', label: 'Habit Schedules', icon: CheckSquare },
              { id: 'goals', label: 'Milestone Goals', icon: Target },
              { id: 'journals', label: 'Mood Journaling', icon: BookOpen },
              { id: 'rewards', label: 'Badges earned', icon: Award }
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 py-2.5 px-4 font-display text-xs font-semibold rounded-xl transition duration-150 select-none cursor-pointer ${
                    isSelected 
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/10' 
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Card & Settings section */}
        <div className="p-4 border-t border-slate-900 space-y-2">
          <div className="flex items-center gap-2 px-2 max-w-full overflow-hidden">
            <div className="p-1 px-2.5 bg-gradient-to-r from-pink-500 to-rose-500 rounded-lg text-white font-mono text-xs font-bold uppercase select-none">
              {user.username.substring(0, 2)}
            </div>
            <div className="space-y-0.5 truncate text-left">
              <p className="text-xs font-sans font-semibold text-slate-100 truncate">{user.username}</p>
              <p className="text-[10px] font-mono text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <div className="space-y-1 pt-1">
            <button
              onClick={() => setShowDisplaySettingsModal(true)}
              className="w-full py-1.5 bg-slate-900 hover:bg-pink-900/30 hover:text-white rounded-lg text-[10px] font-mono tracking-tight text-slate-300 flex items-center justify-center gap-1.5 select-none cursor-pointer duration-100 border border-slate-850"
            >
              <Sliders className="h-3 w-3 text-pink-400" />
              <span>Display & Contrast</span>
            </button>
            <div className="grid grid-cols-2 gap-1">
              <button
                onClick={() => setShowSettingsModal(true)}
                className="py-1.5 border border-slate-850 hover:bg-slate-900 rounded-lg text-[10px] font-mono tracking-tight text-slate-400 flex items-center justify-center gap-1 select-none cursor-pointer"
              >
                <ShieldAlert className="h-3 w-3 text-red-500" /> Privacy
              </button>
              <button
                onClick={handleLogout}
                className="py-1.5 bg-slate-900 hover:bg-slate-800 rounded-lg text-[10px] font-mono tracking-tight text-slate-400 flex items-center justify-center gap-1 select-none cursor-pointer"
              >
                <LogOut className="h-3 w-3" /> Exit
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* MOBILE HEADER BAR */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-slate-950 border-b border-slate-900 flex items-center justify-between px-4 text-white z-50">
        <div className="flex items-center gap-2 select-none">
          <Sparkles className="h-4 w-4 text-pink-400 animate-pulse" />
          <span className="font-display font-extrabold text-[10px] tracking-tight uppercase text-pink-400">AI ASSISTED SELF MANAGEMENT PROGRAM</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-1 text-slate-400 hover:text-white bg-slate-900 rounded-lg cursor-pointer"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* MOBILE NAVIGATION SIDEBAR DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 top-14 bg-slate-950 z-40 lg:hidden flex flex-col justify-between p-6 overflow-y-auto">
          <nav className="space-y-2">
            {[
              { id: 'dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
              { id: 'activities', label: 'Sensory Tracking', icon: Activity },
              { id: 'routines', label: 'Habit Schedules', icon: CheckSquare },
              { id: 'goals', label: 'Milestone Goals', icon: Target },
              { id: 'journals', label: 'Mood Journaling', icon: BookOpen },
              { id: 'rewards', label: 'Badges earned', icon: Award }
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3.5 py-3 px-4 font-display text-xs font-semibold rounded-xl select-none cursor-pointer ${
                    isSelected 
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/10' 
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-900 pt-5 space-y-3.5 mt-8">
            <div className="flex items-center gap-2">
              <div className="p-1 px-2 bg-purple-650 rounded text-white font-mono text-xs font-bold uppercase select-none">
                {user.username.substring(0, 2)}
              </div>
              <div className="truncate">
                <p className="text-xs font-sans font-medium text-slate-100">{user.username}</p>
                <p className="text-[10px] font-mono text-slate-500">{user.email}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <button
                onClick={() => {
                  setShowDisplaySettingsModal(true);
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2 bg-slate-900 hover:bg-pink-950/40 text-xs font-mono rounded-lg text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer border border-slate-850"
              >
                <Sliders className="h-3.5 w-3.5 text-pink-400" /> Display & Contrast
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setShowSettingsModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="py-2 border border-slate-800 hover:bg-slate-900 text-xs font-mono rounded-lg text-slate-400 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-red-500" /> Privacy
                </button>
                <button
                  onClick={handleLogout}
                  className="py-2 bg-slate-900 hover:bg-slate-800 text-xs font-mono rounded-lg text-slate-400 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" /> Exit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. CHOSEN TAB VIEW RENDERER CONTAINER */}
      <main className="flex-1 p-4 md:p-8 pt-20 lg:pt-8 max-w-7xl mx-auto overflow-x-hidden">
        {activeTab === 'dashboard' && (
          <Dashboard user={user} onNavigate={setActiveTab} triggerRefresh={triggerRefresh} />
        )}
        {activeTab === 'activities' && (
          <ActivityTracker onRefresh={triggerAppletRefresh} />
        )}
        {activeTab === 'routines' && (
          <RoutinesTracker onRefresh={triggerAppletRefresh} />
        )}
        {activeTab === 'goals' && (
          <GoalsTracker onRefresh={triggerAppletRefresh} />
        )}
        {activeTab === 'journals' && (
          <JournalBox onRefresh={triggerAppletRefresh} />
        )}
        {activeTab === 'rewards' && (
          <RewardsShelf />
        )}
      </main>

      {/* 3. ETHICAL DATA PRIVACY POPUP MODAL (Clean account deletion) */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-red-600" />
                <h2 className="text-sm font-sans font-semibold text-slate-900 dark:text-white">Account Privacy Cleanups</h2>
              </div>
              <button
                onClick={() => {
                  setShowSettingsModal(false);
                  setDeleteConfirmation('');
                }}
                className="p-1 hover:bg-slate-100 rounded text-slate-400 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-sans text-slate-500 leading-relaxed">
              <p>
                In concordance with the strict ethical, safety, and wellness data regulations of the <strong>AI-Assisted Self-Management Program</strong>, users have absolute control over their individual biometric data logs.
              </p>
              <p className="p-3 bg-red-50 text-red-800 border border-red-100 rounded-xl">
                <strong>CRITICAL WIPE ACTIONS:</strong> Invoking permanent deletion initiates solid cryptographic truncations across the relational tables (Users, Step logs, Habits completions, target checkpoints, reflection logs). <strong>This action is completely final.</strong>
              </p>
              
              <div className="space-y-1 pt-1 text-xs">
                <label className="block font-mono text-slate-400 uppercase">Type <strong>DELETE PERMANENTLY</strong> below to authorize:</label>
                <input 
                  type="text"
                  placeholder="Type instructions exactly"
                  value={deleteConfirmation}
                  onChange={e => setDeleteConfirmation(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowSettingsModal(false);
                  setDeleteConfirmation('');
                }}
                className="py-2 px-4 border border-slate-150 rounded-lg text-xs font-sans font-medium text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccountPermanently}
                className="py-2 px-4 bg-red-600 hover:bg-red-700 font-sans text-xs font-semibold text-white rounded-lg cursor-pointer"
              >
                Perform Permanent Data Wipe
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. DISCOVERABLE DISPLAY & CONTRAST ACCESSIBILITY SETTINGS MODAL */}
      {showDisplaySettingsModal && (
        <div id="display_settings_portal" className="fixed inset-0 z-[100] bg-slate-950/75 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl relative">
            
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4.5 w-4.5 text-pink-500" />
                <h2 className="text-xs font-sans font-bold text-slate-900 dark:text-white uppercase tracking-tight">Display & Accessibility Settings</h2>
              </div>
              <button
                onClick={() => setShowDisplaySettingsModal(false)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer duration-100"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-sans">
              
              {/* Option 1: App Theme Force Mode */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 text-slate-800 dark:text-slate-100 font-bold uppercase tracking-wide text-[10px] font-mono">
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  <span>Color Theme Scheme</span>
                </div>
                <p className="text-[10px] text-slate-500">Configure background modes explicitly to match your phone or browser preference.</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'system', name: 'System Std' },
                    { id: 'light', name: 'Light Mode' },
                    { id: 'dark', name: 'Dark Mode' }
                  ].map(t => (
                    <button
                      key={t.id}
                      onClick={() => setAppTheme(t.id as any)}
                      className={`py-1.5 px-2 border rounded-xl text-xs font-semibold cursor-pointer text-center duration-150 select-none ${
                        appTheme === t.id 
                          ? 'border-pink-500 bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400 font-bold' 
                          : 'border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-350'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Option 2: App Font Scale Size */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-1 text-slate-805 dark:text-slate-100 font-bold uppercase tracking-wide text-[10px] font-mono">
                  <Type className="h-3.5 w-3.5 text-blue-500" />
                  <span>Text Size Scale</span>
                </div>
                <p className="text-[10px] text-slate-500">Scale the application lettering. Increases text area size and checklist reading parameters.</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'normal', name: 'Normal (100%)' },
                    { id: 'large', name: 'Large (115%)' },
                    { id: 'xlarge', name: 'Extra (130%)' }
                  ].map(sz => (
                    <button
                      key={sz.id}
                      onClick={() => setAppFontSize(sz.id as any)}
                      className={`py-1.5 px-1 border rounded-xl text-xs font-semibold cursor-pointer text-center duration-150 select-none ${
                        appFontSize === sz.id 
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold' 
                          : 'border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-350'
                      }`}
                    >
                      {sz.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Option 3: Stark High Contrast Input Fields Toggles */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-1.5 text-slate-805 dark:text-slate-100 font-bold uppercase tracking-wide text-[10px] font-mono">
                  <Eye className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Stark Contrast Textboxes (Highly Recommended)</span>
                </div>
                <p className="text-[10px] text-slate-500">Forces 2.5px solid borders, pure background shading, and thick 700-weight fonts into every textbox across the program.</p>
                
                <button
                  onClick={() => setHighContrastInputs(prev => !prev)}
                  className={`w-full p-2.5 border rounded-xl flex items-center justify-between text-left cursor-pointer duration-155 select-none ${
                    highContrastInputs 
                      ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 font-bold' 
                      : 'border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <div className="space-y-0.5 pr-2">
                    <p className="text-xs font-semibold">Enable Visually Explicit Inputs</p>
                    <p className="text-[9px] font-mono text-slate-500">Forces absolute white-on-black or black-on-white text field designs</p>
                  </div>
                  <div className={`w-9 h-5 rounded-full p-0.5 duration-150 shrink-0 ${highContrastInputs ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                    <div className={`w-4 h-4 rounded-full bg-white shadow-sm duration-150 transform ${highContrastInputs ? 'translate-x-4' : 'translate-x-0'}`} />
                  </div>
                </button>
              </div>

              {/* LIVE DEMO REGISTRY */}
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-150 dark:border-slate-850 space-y-1.5">
                <p className="text-[9px] font-mono uppercase tracking-widest text-slate-400">Live Input Field Test:</p>
                <input 
                  type="text"
                  placeholder="Test words inside the text box here..."
                  className="w-full text-xs p-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none"
                />
                <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-tight">
                  The test box converts your fonts and contrast live so you can preview the clarity before continuing.
                </p>
              </div>

            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-850">
              <button
                onClick={() => setShowDisplaySettingsModal(false)}
                className="w-full py-2 px-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-sans text-xs font-bold rounded-xl cursor-pointer shadow-md select-none hover:opacity-95 text-center duration-100 active:scale-[0.98]"
              >
                Apply Setting Configurations
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
