"use client";

import React, { useState, useEffect } from 'react';
import {
  Flame, ShieldAlert, Headphones, Users, ArrowRight, ArrowLeft, Check,
  Clock, Volume2, ShieldCheck, Bell, ListChecks, Plus, Edit2,
  Target, PlaneTakeoff, Timer, Sparkles, BarChart2, Settings, BookOpen, Calendar, Lock, Radio
} from 'lucide-react';
import { SignIn } from '@/components/AuthBridge';
import {
  enablePushNotifications,
  ensurePushServiceWorker,
  iosNeedsHomeScreen,
} from '@/lib/pushClient';
import { showLocalNotification } from '@/lib/localNotifications';

// ============================================================================
// 1. AUTOMATIC BROWSER NOTIFICATION PERMISSION REQUESTER
//    Triggers the native browser permission dialog ("Allow") automatically
//    on mount and on the user's first tap/click anywhere if the browser
//    requires a user gesture, with zero extra custom modal steps.
// ============================================================================
export function NotificationGateModal({ isSignedIn = false, onGranted }) {
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    ensurePushServiceWorker().catch(() => {});

    const triggerNativeBrowserPrompt = async () => {
      try {
        if (iosNeedsHomeScreen()) return;

        if (Notification.permission === 'granted') {
          await enablePushNotifications().catch(() => {});
          onGranted?.();
          return;
        }

        if (Notification.permission === 'default') {
          const res = await Notification.requestPermission();
          if (res === 'granted') {
            await enablePushNotifications().catch(() => {});
            showLocalNotification('Notifications Enabled', {
              body: 'You are all set for habit reminders, lectures, focus timers & friend alerts.',
              tag: 'push_enabled',
            });
            onGranted?.();
          }
        }
      } catch (_) {}
    };

    // 1) Request immediately when the app opens
    triggerNativeBrowserPrompt();

    // 2) Fallback: if the browser requires a user gesture to pop the native "Allow" dialog,
    //    fire it automatically on the very first tap/click/keydown anywhere on the screen
    const handleFirstInteraction = () => {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        triggerNativeBrowserPrompt();
      }
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };

    if (Notification.permission === 'default') {
      window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
      window.addEventListener('keydown', handleFirstInteraction, { once: true });
    }

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [isSignedIn, onGranted]);

  return null;
}

// ============================================================================
// 2. PRE-LOGIN WELCOME SCREEN (Completely Redesigned Single-Screen Hero)
//    Zero feature-tour repetition — pure brand philosophy, identity, and Sign In.
// ============================================================================
export function PreLoginWelcomeTourModal() {
  return (
    <div className="fixed inset-0 z-[100100] bg-[#060608] text-white flex flex-col justify-between selection:bg-white/20 select-none overflow-y-auto font-sans">
      {/* Subtle monochrome top ambient light */}
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[520px] h-[240px] bg-white/[0.04] blur-[120px] rounded-full" />

      {/* Top Bar (Safe-area aware for iPhone notch / Dynamic Island) */}
      <header className="relative z-20 w-full max-w-5xl mx-auto px-6 pt-[max(3.25rem,calc(env(safe-area-inset-top,0px)+1.25rem))] pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo-transparent.webp"
            alt="bokra"
            className="h-8 w-auto object-contain select-none"
          />
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-mono text-white/70">
          <span>Personal Discipline OS</span>
        </span>
      </header>

      {/* Main Centered Welcome Hero & Sign-In */}
      <main className="relative z-10 w-full max-w-5xl mx-auto px-6 py-4 flex-1 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Brand Manifesto & Philosophy (No repeated tour text) */}
          <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-[11px] font-mono text-white/60 mb-4">
              <span>Built for deep focus and consistency</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-[1.12] mb-3.5">
              Own Your Today.
              <br />
              <span className="text-white/55 font-bold">Shape Your Tomorrow.</span>
            </h1>

            <p className="text-xs sm:text-sm text-white/55 leading-relaxed max-w-md mb-6 font-normal">
              A quiet, distraction-free dark workspace engineered for students, builders, and high performers who value real daily momentum over noise.
            </p>

            {/* Minimalist Manifesto Pillars */}
            <div className="w-full max-w-md grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-[#111114] border border-white/[0.08] flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-1">
                <span className="text-xs font-mono font-semibold text-white whitespace-nowrap">01 · Clarity</span>
                <span className="text-[11px] text-white/45 leading-snug">Zero clutter, pure dark UI</span>
              </div>
              <div className="p-3 rounded-2xl bg-[#111114] border border-white/[0.08] flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-1">
                <span className="text-xs font-mono font-semibold text-white whitespace-nowrap">02 · Offline-first</span>
                <span className="text-[11px] text-white/45 leading-snug">Local speed and cloud sync</span>
              </div>
              <div className="p-3 rounded-2xl bg-[#111114] border border-white/[0.08] flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-1">
                <span className="text-xs font-mono font-semibold text-white whitespace-nowrap">03 · Free forever</span>
                <span className="text-[11px] text-white/45 leading-snug">No ads, no paywalls</span>
              </div>
            </div>
          </div>

          {/* Right Column: Official Google Sign-In Card */}
          <div className="lg:col-span-5 w-full flex flex-col items-center">
            <SignIn embedded={true} />
          </div>
        </div>
      </main>

      {/* Bottom Minimal Footer */}
      <footer className="relative z-20 w-full max-w-5xl mx-auto px-6 pb-[max(1.75rem,calc(env(safe-area-inset-bottom,0px)+1rem))] pt-2 flex items-center justify-center lg:justify-between text-[11px] font-mono text-white/35">
        <span>bokra · Crafted for daily excellence</span>
        <span className="hidden lg:inline">Web · macOS · Windows · iOS · Android</span>
      </footer>
    </div>
  );
}

// ============================================================================
// 3. POST-LOGIN NEW USER INTERACTIVE GUIDE TOUR MODAL
//    Complete 8-step tour covering all app features & modals with native terms:
//    1. Manage Habits & Schedule Planner
//    2. Today's Tasks & Automatic Rollover
//    3. Set Mission & Date Switcher
//    4. Emergency Shields ( Dedicated Step )
//    5. Focus Menu (Pomodoro & Flight Focus)
//    6. Ambient Sounds & Spotify Integration ( Dedicated Step )
//    7. Friends, Live Presence & Quiet Study Rooms ( Dedicated Step )
//    8. Privacy, Ghost Mode, Analytics & Appearance ( Dedicated Step )
// ============================================================================
const POST_LOGIN_TOUR_STEPS = [
  {
    id: 'habits_tasks_guide',
    badge: 'Step 1 of 4 · Daily Momentum',
    title: 'Habits, Tasks & Emergency Shields',
    subtitle: 'Manage habits, daily checklists & streak protection',
    description:
      'Add single or checklist habits with reminders and repeating intervals. Track one-off daily to-dos in Tasks, and earn 1 Emergency Shield per habit every 7-day streak to repair a missed day.',
    preview: (
      <div className="w-full p-3.5 rounded-2xl bg-[#141415] border border-white/10 flex flex-col gap-2 text-left">
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
            <Plus size={16} strokeWidth={2.5} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">Habits &amp; Ready-Made Presets</p>
            <p className="text-[11px] text-white/50 truncate">Single, checklist, repeating intervals &amp; weekly schedule</p>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
            <ShieldAlert size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">Emergency Shields</p>
            <p className="text-[11px] text-white/50 truncate">Reach 7 days to unlock streak repair inside Settings</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'focus_modals_guide',
    badge: 'Step 2 of 4 · Focus Modes',
    title: 'Pomodoro Zen & Flight Focus',
    subtitle: 'Tap Focus in the bottom bar + Ambient Sounds at top-right',
    description:
      'Run 10–60 min Pomodoro cycles with proportional breaks, Dot-Matrix Sandglass, automatic Zen Mode, and round alerts — or board a real live flight in Flight Focus. Layer Ambient Sounds anytime.',
    preview: (
      <div className="w-full p-3.5 rounded-2xl bg-[#141415] border border-white/10 flex flex-col gap-2 text-left">
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-3">
          <Timer size={16} className="text-white/85 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-white">Pomodoro &amp; Zen Mode</p>
            <p className="text-[11px] text-white/50 truncate">10–60m focus · 4-round cycle rail · auto Zen clock</p>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-3">
          <PlaneTakeoff size={16} className="text-white/85 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-white">Flight Focus &amp; Ambient Mixer</p>
            <p className="text-[11px] text-white/50 truncate">Live radar, boarding pass vault &amp; layered soundscapes</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'analytics_close_day_guide',
    badge: 'Step 3 of 4 · Analytics & Close Today',
    title: '91-Day Dot Matrix & Plan bokra',
    subtitle: 'Top-right Moon icon & Settings → Analytics',
    description:
      'Tap the Moon icon each evening to review today, move or drop unfinished tasks, and pin tomorrow’s first priority. Open Analytics anytime to inspect your 91-day dot matrix, streaks and habit reliability.',
    preview: (
      <div className="w-full p-3.5 rounded-2xl bg-[#141415] border border-white/10 flex flex-col gap-2 text-left">
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-3">
          <BarChart2 size={16} className="text-white/85 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-white">Analytics V2 (7d / 30d / 90d)</p>
            <p className="text-[11px] text-white/50 truncate">Interactive 91-day dot matrix &amp; habit reliability ranking</p>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex items-center gap-3">
          <Target size={16} className="text-white/85 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-white">Close Today &amp; Plan bokra</p>
            <p className="text-[11px] text-white/50 truncate">Carry tasks cleanly and seal tomorrow’s top priority</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'friends_privacy_guide',
    badge: 'Step 4 of 4 · Friends & Privacy',
    title: 'Live Presence, Study Rooms & Ghost Mode',
    subtitle: 'Friends tab & Settings → Privacy',
    description:
      'Add study partners by @username to see live focus timers, share weekly schedules, or join quiet Study Rooms. Toggle Ghost Mode anytime inside Settings → Privacy.',
    preview: (
      <div className="w-full p-3.5 rounded-2xl bg-[#141415] border border-white/10 grid grid-cols-2 gap-2 text-left">
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex flex-col gap-1">
          <Users size={14} className="text-white/80" />
          <p className="text-xs font-bold text-white">Friends &amp; Rooms</p>
          <p className="text-[10px] text-white/50">Live presence, nudges &amp; quiet study sessions</p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#19191b] border border-white/10 flex flex-col gap-1">
          <Lock size={14} className="text-white/80" />
          <p className="text-xs font-bold text-white">Privacy &amp; Ghost mode</p>
          <p className="text-[10px] text-white/50">Full control over what friends can see</p>
        </div>
      </div>
    ),
  },
];

export function PostLoginQuickTourModal({ isOpen, onClose }) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (isOpen) setStepIdx(0);
  }, [isOpen]);

  if (!isOpen) return null;

  const step = POST_LOGIN_TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === POST_LOGIN_TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      onClose?.();
    } else {
      setStepIdx((p) => Math.min(p + 1, POST_LOGIN_TOUR_STEPS.length - 1));
    }
  };

  const handlePrev = () => {
    if (!isFirst) {
      setStepIdx((p) => Math.max(p - 1, 0));
    }
  };

  return (
    <div className="fixed inset-0 z-[100150] bg-black/92 backdrop-blur-2xl flex flex-col justify-center items-center px-4 pt-[max(3.25rem,calc(env(safe-area-inset-top,0px)+1.25rem))] pb-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))] select-none font-sans animate-in fade-in duration-200 overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl bg-[#121215] border border-white/15 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.95)] flex flex-col justify-between relative my-auto">
        {/* Top Progress & Skip */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1.5 flex-1">
            {POST_LOGIN_TOUR_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIdx(idx)}
                className="h-1.5 flex-1 rounded-full overflow-hidden bg-white/15 cursor-pointer"
                aria-label={`Tour step ${idx + 1}`}
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    idx === stepIdx
                      ? 'bg-white w-full'
                      : idx < stepIdx
                      ? 'bg-white/55 w-full'
                      : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-mono font-semibold text-white/65 hover:text-white px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/10 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            Skip Tour
          </button>
        </div>

        {/* Badge & Headings */}
        <div className="flex flex-col items-start text-left mb-3.5">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/12 text-[11px] font-mono text-white/80 mb-2.5 whitespace-nowrap">
            {step.badge}
          </span>
          <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight leading-snug mb-1">
            {step.title}
          </h2>
          <p className="text-xs font-semibold text-white/75 mb-1.5">
            {step.subtitle}
          </p>
          <p className="text-xs text-white/55 leading-relaxed">
            {step.description}
          </p>
        </div>

        {/* Visual Card Preview */}
        <div className="w-full mb-4">
          {step.preview}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center gap-2.5 pt-3 border-t border-white/10 w-full">
          {!isFirst && (
            <button
              type="button"
              onClick={handlePrev}
              className="h-11 px-4 rounded-2xl bg-white/[0.06] hover:bg-white/12 border border-white/12 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all shrink-0 whitespace-nowrap"
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            className="h-11 px-5 rounded-2xl bg-white hover:bg-white/90 text-black text-xs sm:text-sm font-bold flex-1 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all shadow-lg whitespace-nowrap"
          >
            <span>{isLast ? 'Start Using bokra' : 'Next Tip'}</span>
            {isLast ? <Check size={16} strokeWidth={2.5} className="shrink-0" /> : <ArrowRight size={16} strokeWidth={2.2} className="shrink-0" />}
          </button>
        </div>
      </div>
    </div>
  );
}
