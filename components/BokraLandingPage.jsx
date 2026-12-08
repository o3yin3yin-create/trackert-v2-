'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  AnimatePresence,
} from 'framer-motion';
import {
  ArrowRight,
  BarChart2,
  Bell,
  CalendarCheck2,
  Check,
  Download,
  Flame,
  Headphones,
  Laptop,
  Pause,
  PlaneTakeoff,
  Play,
  RotateCcw,
  Shield,
  ShieldCheck,
  Smartphone,
  Timer,
  Trash2,
  Users,
  WifiOff,
} from 'lucide-react';
import { SignIn } from './AuthBridge';
import InstallGuideModal from './InstallGuideModal';

const EASE = [0.22, 1, 0.36, 1];

const INITIAL_HABITS = [
  { id: 'h1', name: 'Deep Work Block', sub: '08:30 · 90m', streak: 21, done: true },
  { id: 'h2', name: 'Read 25 Pages', sub: 'Evening', streak: 14, done: true },
  { id: 'h3', name: 'Strength Session', sub: '17:00 · 45m', streak: 9, done: false },
  { id: 'h4', name: 'Zero Phone Before Bed', sub: '22:30', streak: 16, done: false },
];

const INITIAL_TASKS = [
  { id: 't1', text: 'Finalize Q2 architecture doc', move: true },
  { id: 't2', text: 'Review system design notes', move: true },
  { id: 't3', text: 'Sort inbox & archive threads', move: false },
];

// Deterministic 91-day consistency matrix (13 weeks x 7 days)
const MATRIX_91 = Array.from({ length: 91 }, (_, i) => {
  const wave = Math.sin(i * 0.43) * 0.36 + Math.cos(i * 0.18) * 0.24;
  const boost = i > 64 ? 0.3 : i > 38 ? 0.1 : 0;
  const raw = Math.max(0, Math.min(1, 0.54 + wave + boost));
  const pct = i === 90 ? 100 : i % 17 === 0 ? 0 : Math.round(raw * 4) * 25;
  return { index: i, pct, dayOffset: 90 - i };
});

const RELIABILITY_BARS = [
  { name: 'Deep Work Block', pct: 94 },
  { name: 'Read 25 Pages', pct: 88 },
  { name: 'Strength Session', pct: 82 },
];

// Subtle mouse-tracking Linear-grade specular surface
function SpotlightSurface({ children, className = '', contentClassName = '' }) {
  const [spot, setSpot] = useState({ x: 0, y: 0, on: false });

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSpot({ x: e.clientX - r.left, y: e.clientY - r.top, on: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.6, ease: EASE }}
      onMouseMove={onMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, on: false }))}
      className={`relative rounded-[28px] bg-[#09090B] border border-white/[0.09] overflow-hidden ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: spot.on ? 1 : 0,
          background: `radial-gradient(420px circle at ${spot.x}px ${spot.y}px, rgba(255,255,255,0.10), transparent 55%)`,
        }}
      />
      <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <div className={`relative z-10 h-full ${contentClassName}`}>{children}</div>
    </motion.div>
  );
}

export default function BokraLandingPage() {
  const scrollerRef = useRef(null);
  const stageRef = useRef(null);

  const [signInOpen, setSignInOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  // Interactive 3D Window State
  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'flight' | 'focus' | 'analytics'
  const [habits, setHabits] = useState(INITIAL_HABITS);
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [hoveredCell, setHoveredCell] = useState(MATRIX_91[90]);

  // Working Pomodoro + Ambient state inside Tab 3
  const [pomoMinutes, setPomoMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [ambient, setAmbient] = useState({ rain: 72, cabin: 45, brown: 28 });

  // Interactive Storytelling Band states
  const [ritualSealed, setRitualSealed] = useState(false);
  const [shieldRepaired, setShieldRepaired] = useState(false);
  const [ghostMode, setGhostMode] = useState(false);

  // Global scroll progress bar
  const { scrollYProgress: pageProgress } = useScroll({ container: scrollerRef });
  const topBarScale = useSpring(pageProgress, { stiffness: 160, damping: 28, restDelta: 0.001 });

  // 3D Studio Stage scroll-linked perspective transform
  const { scrollYProgress: stageProgress } = useScroll({
    container: scrollerRef,
    target: stageRef,
    offset: ['start end', 'center center'],
  });
  const smoothStage = useSpring(stageProgress, { stiffness: 105, damping: 24 });
  const stageRotateX = useTransform(smoothStage, [0, 1], [20, 0]);
  const stageScale = useTransform(smoothStage, [0, 1], [0.91, 1]);
  const stageY = useTransform(smoothStage, [0, 1], [44, 0]);
  const rimOpacity = useTransform(smoothStage, [0, 1], [0.25, 1]);

  useEffect(() => {
    if (!pomoRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : pomoMinutes * 60));
    }, 1000);
    return () => clearInterval(id);
  }, [pomoRunning, pomoMinutes]);

  const completedCount = habits.filter((h) => h.done).length;
  const missionPct = Math.round((completedCount / habits.length) * 100);
  const formattedMins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const formattedSecs = String(secondsLeft % 60).padStart(2, '0');

  const todayDisplay = useMemo(() => {
    try {
      const now = new Date();
      return {
        weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
        day: String(now.getDate()).padStart(2, '0'),
      };
    } catch {
      return { weekday: 'Today', day: '01' };
    }
  }, []);

  const scrollToId = (id) => {
    const container = scrollerRef.current;
    const el = document.getElementById(id);
    if (!container || !el) return;
    const top =
      el.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      76;
    container.scrollTo({ top, behavior: 'smooth' });
  };

  const toggleHabit = (id) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id
          ? { ...h, done: !h.done, streak: h.done ? Math.max(0, h.streak - 1) : h.streak + 1 }
          : h
      )
    );
  };

  const toggleTask = (id) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, move: !t.move } : t)));
  };

  return (
    <div
      ref={scrollerRef}
      className="fixed inset-0 z-[100100] bg-[#020203] text-white overflow-y-auto overflow-x-hidden antialiased selection:bg-white/20 font-sans"
    >
      {/* Volumetric Top Studio Spotlight Cone */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[680px] z-0"
        style={{
          background:
            'radial-gradient(58% 52% at 50% -10%, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 40%, rgba(0,0,0,0) 76%)',
        }}
      />

      {/* Subtle Architectural Studio Grid (masked softly at edges) */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage:
            'radial-gradient(ellipse 70% 45% at 50% 10%, black 15%, transparent 85%)',
        }}
      />

      {/* Sticky Glass Header + Scroll Progress Hairline */}
      <header className="sticky top-0 z-40 backdrop-blur-2xl bg-black/65 border-b border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => scrollerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <img
              src="/logo-transparent.webp"
              alt="bokra"
              className="h-7 w-auto object-contain opacity-95 group-hover:opacity-100 transition-opacity"
            />
            <span className="text-sm font-semibold tracking-tight text-white">bokra</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-white/50">
            <button
              type="button"
              onClick={() => scrollToId('studio-stage')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => scrollToId('nightly-ritual')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Nightly Ritual
            </button>
            <button
              type="button"
              onClick={() => scrollToId('craft-pillars')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => scrollToId('get-started')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Start
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInstallGuideOpen(true)}
              className="px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white/85 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer"
            >
              <Download size={13} strokeWidth={2} />
              <span>How to install</span>
            </button>
            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              className="px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-white/90 transition-colors active:scale-[0.98] cursor-pointer"
            >
              Sign in
            </button>
          </div>
        </div>
        <motion.div
          style={{ scaleX: topBarScale }}
          className="h-[1.5px] bg-white/80 origin-left"
        />
      </header>

      {/* ===================================================================== */}
      {/* 1. CINEMATIC STUDIO HERO                                              */}
      {/* ===================================================================== */}
      <section className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-10 sm:pb-14 text-center flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.12] text-[11px] font-mono text-white/75 mb-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
          <span>Personal Discipline OS</span>
          <span className="text-white/25">·</span>
          <span className="text-white/50">Free forever</span>
        </motion.div>

        <div className="overflow-hidden">
          <motion.h1
            initial={{ y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.78, delay: 0.06, ease: EASE }}
            className="text-[40px] sm:text-[56px] lg:text-[84px] font-semibold tracking-[-0.045em] leading-[1.03] text-white"
          >
            Silence the noise.
          </motion.h1>
        </div>
        <div className="overflow-hidden mb-6">
          <motion.h1
            initial={{ y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.78, delay: 0.16, ease: EASE }}
            className="text-[40px] sm:text-[56px] lg:text-[84px] font-semibold tracking-[-0.045em] leading-[1.03] bg-gradient-to-b from-white/80 via-white/55 to-white/25 bg-clip-text text-transparent"
          >
            Master bokra.
          </motion.h1>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.28, ease: EASE }}
          className="text-sm sm:text-[17px] text-white/50 max-w-xl leading-relaxed mb-9 text-balance"
        >
          Daily habits, deep Pomodoro &amp; Flight Focus, a 91-day consistency matrix, and a
          30-second nightly ritual — crafted into one weightless dark studio.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.36, ease: EASE }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            onClick={() => setSignInOpen(true)}
            className="group px-7 py-3.5 rounded-full bg-white text-black text-sm font-semibold inline-flex items-center gap-2 hover:bg-white/90 transition-[transform,background-color,box-shadow] active:scale-[0.98] shadow-[0_0_45px_rgba(255,255,255,0.2)] hover:shadow-[0_0_60px_rgba(255,255,255,0.3)] cursor-pointer"
          >
            <span>Continue with Google</span>
            <ArrowRight
              size={15}
              strokeWidth={2.2}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </button>

          <button
            type="button"
            onClick={() => setInstallGuideOpen(true)}
            className="px-6 py-3.5 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/15 text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer"
          >
            <Download size={15} strokeWidth={2} />
            <span>How to install</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToId('studio-stage')}
            className="px-5 py-3.5 rounded-full bg-transparent hover:bg-white/[0.06] text-sm font-medium text-white/65 hover:text-white transition-colors cursor-pointer"
          >
            Try live studio
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.5, ease: EASE }}
          className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-mono text-white/35"
        >
          <span>Offline-first</span>
          <span>·</span>
          <span>macOS &amp; Windows</span>
          <span>·</span>
          <span>iOS &amp; Android</span>
          <span>·</span>
          <span>Zero ads</span>
        </motion.div>
      </section>

      {/* ===================================================================== */}
      {/* 2. 3D PERSPECTIVE SCROLL-TILT INTERACTIVE STUDIO WINDOW               */}
      {/* ===================================================================== */}
      <section
        id="studio-stage"
        ref={stageRef}
        className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 pt-4 pb-24 sm:pb-32"
        style={{ perspective: '1500px' }}
      >
        {/* Ambient Back-Halo that blooms subtly as the window tilts upright */}
        <motion.div
          style={{ opacity: rimOpacity }}
          className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[80%] h-40 rounded-full blur-[90px] bg-white/[0.08]"
        />

        <motion.div
          style={{
            rotateX: stageRotateX,
            scale: stageScale,
            y: stageY,
            transformStyle: 'preserve-3d',
          }}
          className="relative rounded-[30px] bg-gradient-to-b from-white/[0.20] via-white/[0.07] to-white/[0.02] p-[1px] shadow-[0_50px_140px_rgba(0,0,0,0.98)]"
        >
          {/* Specular Top Edge Rim Highlight */}
          <div className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent" />

          <div className="rounded-[29px] bg-[#070709] overflow-hidden">
            {/* Window Top Bar with Animated Shared layoutId Tab Switcher */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-white/[0.02]">
              <div className="hidden sm:flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
              </div>

              {/* Sliding Pill Mode Switcher */}
              <div className="flex items-center gap-1 p-1 rounded-full bg-black border border-white/10 mx-auto sm:mx-0 overflow-x-auto max-w-full">
                {[
                  { id: 'today', label: 'Today', icon: Check },
                  { id: 'flight', label: 'Flight Focus', icon: PlaneTakeoff },
                  { id: 'focus', label: 'Zen & Sound', icon: Timer },
                  { id: 'analytics', label: 'Analytics 91d', icon: BarChart2 },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative px-3 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                        isActive ? 'text-black' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="studio-window-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-white"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <Icon size={12} strokeWidth={2} />
                        <span>{tab.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="hidden md:inline text-[11px] font-mono text-white/35">
                {todayDisplay.weekday} {todayDisplay.day}
              </span>
            </div>

            {/* Interactive Window Viewport */}
            <div className="p-4 sm:p-7 min-h-[410px]">
              <AnimatePresence mode="wait">
                {/* TAB 1: TODAY (Live Mission + Habits + Tasks) */}
                {activeTab === 'today' && (
                  <motion.div
                    key="today"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                  >
                    <div className="lg:col-span-7 flex flex-col gap-3.5">
                      {/* Signature #EDEDED bokra Mission Card */}
                      <div className="p-5 rounded-[20px] bg-[#EDEDED] text-[#111113] flex flex-col gap-3">
                        <div className="flex items-center justify-between text-[11px] font-mono text-black/55">
                          <span>TODAY&apos;S MISSION</span>
                          <span className="tabular-nums">
                            {completedCount}/{habits.length} DONE · TAP HABITS BELOW
                          </span>
                        </div>
                        <div className="text-lg sm:text-xl font-bold tracking-tight leading-snug">
                          Finish deep work before noon and keep the streak alive
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-[6px] rounded-full bg-black/15 overflow-hidden">
                            <motion.div
                              animate={{ width: `${missionPct}%` }}
                              transition={{ duration: 0.4, ease: EASE }}
                              className="h-full bg-[#111113] rounded-full"
                            />
                          </div>
                          <span className="text-sm font-mono font-bold tabular-nums w-10 text-right">
                            {missionPct}%
                          </span>
                        </div>
                      </div>

                      {/* Interactive 2x2 Habit Grid */}
                      <div className="grid grid-cols-2 gap-3">
                        {habits.map((h) => (
                          <motion.button
                            key={h.id}
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => toggleHabit(h.id)}
                            className={`p-3.5 sm:p-4 rounded-[18px] border text-left flex flex-col justify-between gap-3 transition-colors duration-200 cursor-pointer ${
                              h.done
                                ? 'bg-[#EDEDED] text-[#111113] border-[#EDEDED]'
                                : 'bg-[#121215] text-white border-white/[0.08] hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-semibold truncate">
                                  {h.name}
                                </div>
                                <div
                                  className={`text-[11px] mt-0.5 ${
                                    h.done ? 'text-black/55' : 'text-white/40'
                                  }`}
                                >
                                  {h.sub}
                                </div>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                                  h.done
                                    ? 'bg-[#111113] border-[#111113] text-white'
                                    : 'border-white/25 text-transparent'
                                }`}
                              >
                                <Check size={11} strokeWidth={2.8} />
                              </span>
                            </div>
                            <div
                              className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums ${
                                h.done ? 'text-black/65' : 'text-white/45'
                              }`}
                            >
                              <Flame size={11} />
                              <span>{h.streak}d streak</span>
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </div>

                    {/* Right Panel: Interactive Task Rollover */}
                    <div className="lg:col-span-5 p-5 rounded-[20px] bg-[#0F0F12] border border-white/[0.08] flex flex-col justify-between gap-5">
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-xs font-semibold text-white flex items-center gap-2">
                            <CalendarCheck2 size={14} /> Today&apos;s Tasks
                          </span>
                          <span className="text-[10px] font-mono text-white/45">
                            Tap to roll over
                          </span>
                        </div>

                        <div className="flex flex-col gap-2.5">
                          {tasks.map((task) => (
                            <div
                              key={task.id}
                              className="p-3 rounded-xl bg-black border border-white/[0.07] flex items-center justify-between gap-2.5"
                            >
                              <span
                                className={`text-xs truncate transition-colors ${
                                  task.move ? 'text-white/90' : 'text-white/35 line-through'
                                }`}
                              >
                                {task.text}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleTask(task.id)}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                                  task.move
                                    ? 'bg-white text-black'
                                    : 'bg-white/[0.08] text-white/60 hover:text-white'
                                }`}
                              >
                                {task.move ? (
                                  <>
                                    <ArrowRight size={10} />
                                    <span>To bokra</span>
                                  </>
                                ) : (
                                  <>
                                    <Trash2 size={10} />
                                    <span>Dropped</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                        <div className="text-[10px] font-mono text-white/45">
                          PINNED FOR TOMORROW · MORNING
                        </div>
                        <div className="text-xs sm:text-sm font-medium text-white mt-1">
                          90-minute uninterrupted architecture session
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 2: FLIGHT FOCUS (Animated Great-Circle SVG Route + Boarding Pass) */}
                {activeTab === 'flight' && (
                  <motion.div
                    key="flight"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
                  >
                    <div className="lg:col-span-7 p-6 rounded-[20px] bg-black border border-white/[0.08] flex flex-col justify-between gap-6">
                      <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
                        <span>FLIGHT BK-104 · LIVE RADAR</span>
                        <span className="text-white/80 tabular-nums">36,000 FT · 482 KTS</span>
                      </div>

                      <div className="relative h-36 flex items-center justify-center">
                        <svg viewBox="0 0 460 120" className="w-full h-full overflow-visible">
                          <path
                            d="M 24 94 Q 230 2 436 94"
                            fill="none"
                            stroke="rgba(255,255,255,0.16)"
                            strokeWidth="1.5"
                            strokeDasharray="4 4"
                          />
                          <motion.path
                            d="M 24 94 Q 230 2 436 94"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="2.2"
                            initial={{ pathLength: 0.08 }}
                            animate={{ pathLength: [0.08, 0.94, 0.08] }}
                            transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
                          />
                          <circle cx="24" cy="94" r="4.5" fill="#FFFFFF" />
                          <circle cx="436" cy="94" r="4.5" fill="rgba(255,255,255,0.4)" />
                        </svg>
                        <div className="absolute top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.08] border border-white/10 text-[11px] font-mono text-white">
                          <PlaneTakeoff size={12} />
                          <span>Deep Focus Route · 90m</span>
                        </div>
                      </div>

                      <div className="flex items-end justify-between pt-3 border-t border-white/[0.08]">
                        <div>
                          <div className="text-3xl font-mono font-bold">CAI</div>
                          <div className="text-xs text-white/45">Cairo International</div>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-mono font-bold">HND</div>
                          <div className="text-xs text-white/45">Tokyo Haneda</div>
                        </div>
                      </div>
                    </div>

                    {/* Collectible Boarding Pass Preview */}
                    <div className="lg:col-span-5 p-6 rounded-[20px] bg-[#0F0F12] border border-white/[0.08] flex flex-col justify-between gap-6">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">Boarding Pass</span>
                        <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-white/80">
                          SEAT 12A
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 py-4 border-y border-dashed border-white/15 text-xs font-mono">
                        <div>
                          <span className="text-white/40 block text-[10px]">DURATION</span>
                          <span className="text-white text-sm mt-0.5 block">01h 30m</span>
                        </div>
                        <div>
                          <span className="text-white/40 block text-[10px]">CABIN AUDIO</span>
                          <span className="text-white text-sm mt-0.5 block">Cabin Hum</span>
                        </div>
                        <div>
                          <span className="text-white/40 block text-[10px]">VIEW</span>
                          <span className="text-white text-sm mt-0.5 block">3D Window Seat</span>
                        </div>
                        <div>
                          <span className="text-white/40 block text-[10px]">ARCHIVE</span>
                          <span className="text-white text-sm mt-0.5 block">Saved to Vault</span>
                        </div>
                      </div>

                      <p className="text-xs text-white/45 leading-relaxed">
                        Every completed flight stamps a collectible boarding pass into your Analytics ticket vault.
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* TAB 3: LIVE WORKING POMODORO ZEN + OFFLINE AMBIENT MIXER */}
                {activeTab === 'focus' && (
                  <motion.div
                    key="focus"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                  >
                    <div className="lg:col-span-7 p-6 rounded-[20px] bg-black border border-white/[0.08] flex flex-col justify-between gap-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold inline-flex items-center gap-2">
                          <Timer size={14} /> Pomodoro Zen
                        </span>
                        <div className="flex items-center gap-1.5">
                          {[15, 25, 45, 60].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => {
                                setPomoRunning(false);
                                setPomoMinutes(m);
                                setSecondsLeft(m * 60);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                                pomoMinutes === m
                                  ? 'bg-white text-black border-white font-semibold'
                                  : 'bg-[#0F0F12] text-white/55 border-white/10 hover:text-white'
                              }`}
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="text-center py-4">
                        <div className="text-5xl sm:text-6xl font-mono font-semibold tracking-tight tabular-nums text-white">
                          {formattedMins}:{formattedSecs}
                        </div>
                        <div className="w-56 mx-auto h-1.5 rounded-full bg-white/10 overflow-hidden mt-4">
                          <motion.div
                            animate={{
                              width: `${
                                Math.max(
                                  6,
                                  ((pomoMinutes * 60 - secondsLeft) / (pomoMinutes * 60)) * 100
                                )
                              }%`,
                            }}
                            className="h-full bg-white rounded-full"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPomoRunning((r) => !r)}
                          className="px-6 py-2.5 rounded-full bg-white text-black text-xs font-bold inline-flex items-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
                        >
                          {pomoRunning ? <Pause size={13} /> : <Play size={13} />}
                          <span>{pomoRunning ? 'Pause session' : 'Start live preview'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPomoRunning(false);
                            setSecondsLeft(pomoMinutes * 60);
                          }}
                          aria-label="Reset timer"
                          className="p-2.5 rounded-full bg-white/[0.07] hover:bg-white/15 text-white/75 transition-colors cursor-pointer"
                        >
                          <RotateCcw size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5 p-6 rounded-[20px] bg-[#0F0F12] border border-white/[0.08] flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold inline-flex items-center gap-2">
                          <Headphones size={14} /> Ambient Soundscapes
                        </span>
                        <span className="text-[10px] font-mono text-white/45">100% OFFLINE</span>
                      </div>

                      <div className="flex flex-col gap-3">
                        {[
                          { key: 'rain', label: 'Night Rain' },
                          { key: 'cabin', label: 'Cabin Hum' },
                          { key: 'brown', label: 'Brown Noise' },
                        ].map((track) => (
                          <div
                            key={track.key}
                            className="p-3 rounded-xl bg-black border border-white/[0.07] flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-white/85">{track.label}</span>
                              <span className="font-mono text-white/45 tabular-nums">
                                {ambient[track.key]}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={ambient[track.key]}
                              onChange={(e) =>
                                setAmbient((prev) => ({
                                  ...prev,
                                  [track.key]: Number(e.target.value),
                                }))
                              }
                              className="w-full h-1.5 bg-white/15 rounded-full appearance-none cursor-pointer accent-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 4: INTERACTIVE 91-DAY DOT MATRIX + RELIABILITY */}
                {activeTab === 'analytics' && (
                  <motion.div
                    key="analytics"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                  >
                    <div className="lg:col-span-7 p-5 rounded-[20px] bg-black border border-white/[0.08] flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-white">91-Day Consistency</div>
                          <div className="text-[11px] text-white/45">Hover or tap any day</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-[#0F0F12] border border-white/10 text-[11px] font-mono tabular-nums text-white/85">
                          {hoveredCell.dayOffset === 0 ? 'Today' : `${hoveredCell.dayOffset}d ago`} ·{' '}
                          {hoveredCell.pct}%
                        </span>
                      </div>

                      <div
                        className="grid gap-1.5"
                        style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
                      >
                        {MATRIX_91.map((cell) => {
                          const active = hoveredCell.index === cell.index;
                          const shade =
                            cell.pct === 0
                              ? 'bg-white/[0.06]'
                              : cell.pct <= 25
                              ? 'bg-white/20'
                              : cell.pct <= 50
                              ? 'bg-white/45'
                              : cell.pct <= 75
                              ? 'bg-white/70'
                              : 'bg-white';
                          return (
                            <button
                              key={cell.index}
                              type="button"
                              onMouseEnter={() => setHoveredCell(cell)}
                              onClick={() => setHoveredCell(cell)}
                              aria-label={`Day ${cell.index + 1}: ${cell.pct}%`}
                              className={`aspect-square rounded-[4px] transition-transform cursor-pointer ${shade} ${
                                active ? 'ring-2 ring-white ring-offset-2 ring-offset-black scale-110' : ''
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="lg:col-span-5 p-5 rounded-[20px] bg-[#0F0F12] border border-white/[0.08] flex flex-col justify-between gap-4">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3.5 rounded-xl bg-black border border-white/[0.07]">
                          <div className="text-xl font-mono font-bold tabular-nums">89%</div>
                          <div className="text-[11px] text-white/45">30d average</div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-black border border-white/[0.07]">
                          <div className="text-xl font-mono font-bold tabular-nums">34.5h</div>
                          <div className="text-[11px] text-white/45">Focus logged</div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3">
                        <div className="text-[11px] font-mono text-white/45">HABIT RELIABILITY</div>
                        {RELIABILITY_BARS.map((bar, i) => (
                          <div key={bar.name} className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-white/80">{bar.name}</span>
                              <span className="font-mono text-white/55 tabular-nums">{bar.pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${bar.pct}%` }}
                                transition={{ duration: 0.6, delay: i * 0.1, ease: EASE }}
                                className="h-full bg-white rounded-full"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ===================================================================== */}
      {/* 3. NIGHTLY RITUAL STORYTELLING BAND                                   */}
      {/* ===================================================================== */}
      <section
        id="nightly-ritual"
        className="relative z-10 border-t border-white/[0.07] py-20 sm:py-28"
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="lg:col-span-6 flex flex-col gap-4"
          >
            <div className="inline-flex items-center gap-2 text-xs font-mono text-white/50">
              <Bell size={13} />
              <span>20:00 Nightly Notification</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.08] text-white">
              Close today cleanly.
              <br />
              <span className="text-white/40">Wake up locked in.</span>
            </h2>
            <p className="text-sm sm:text-base text-white/50 leading-relaxed max-w-md">
              Every evening at your chosen time, bokra sends one quiet nudge. Move unfinished
              tasks to tomorrow or drop them guilt-free, then seal one priority that waits at the
              top of your screen the next morning.
            </p>
          </motion.div>

          <SpotlightSurface className="lg:col-span-6 p-6">
            <div className="flex flex-col gap-4">
              {/* Mock Push Notification Pill */}
              <div className="p-3.5 rounded-2xl bg-black border border-white/[0.10] flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/10 flex items-center justify-center shrink-0">
                  <CalendarCheck2 size={16} className="text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">Close today &amp; plan bokra</span>
                    <span className="text-[10px] font-mono text-white/40">20:00</span>
                  </div>
                  <p className="text-[11px] text-white/45 truncate mt-0.5">
                    Take 30 seconds to wrap up today and lock tomorrow&apos;s first priority.
                  </p>
                </div>
              </div>

              {/* Interactive Seal Preview */}
              <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-white/45">TOMORROW&apos;S PRIORITY</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.07] text-white/75">
                    {ritualSealed ? 'Sealed' : 'Draft'}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white">
                  Complete 90-minute deep work block before checking messages
                </div>
                <button
                  type="button"
                  onClick={() => setRitualSealed((v) => !v)}
                  className={`mt-1 w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    ritualSealed
                      ? 'bg-white/10 text-white border border-white/15'
                      : 'bg-white text-black hover:bg-white/90'
                  }`}
                >
                  {ritualSealed ? (
                    <>
                      <Check size={14} strokeWidth={2.4} />
                      <span>Sealed for bokra · Tap to undo</span>
                    </>
                  ) : (
                    <span>Seal tomorrow&apos;s plan</span>
                  )}
                </button>
              </div>
            </div>
          </SpotlightSurface>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. ARCHITECTURE BENTO: OFFLINE SYNC, EMERGENCY SHIELDS & GHOST MODE   */}
      {/* ===================================================================== */}
      <section
        id="craft-pillars"
        className="relative z-10 border-t border-white/[0.07] py-20 sm:py-28"
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: EASE }}
            className="max-w-xl mb-12"
          >
            <span className="text-xs font-mono text-white/45">ENGINEERED FOR REAL LIFE</span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-white mt-2">
              Fast offline. Forgiving on hard days. Private when you need solitude.
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Offline-first + Cross-Platform */}
            <SpotlightSurface
              className="md:col-span-7"
              contentClassName="p-6 flex flex-col justify-between gap-6"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                  <WifiOff size={17} className="text-white" />
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-white/45">
                  <Laptop size={13} />
                  <Smartphone size={13} />
                  <span>Instant local sync</span>
                </div>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Offline-first speed, cloud continuity</h3>
                <p className="text-xs sm:text-sm text-white/50 leading-relaxed mt-2">
                  Every check-in writes locally first in milliseconds — even on airplane mode —
                  then syncs quietly across Web, macOS, Windows, iOS, and Android.
                </p>
              </div>
            </SpotlightSurface>

            {/* Interactive Emergency Shield Card */}
            <SpotlightSurface
              className="md:col-span-5"
              contentClassName="p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                  <ShieldCheck size={17} className="text-white" />
                </div>
                <button
                  type="button"
                  onClick={() => setShieldRepaired((v) => !v)}
                  className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/10 text-[11px] font-mono text-white cursor-pointer transition-colors"
                >
                  {shieldRepaired ? 'Repaired' : 'Use Shield'}
                </button>
              </div>

              {/* 7-day Streak Strip */}
              <div className="grid grid-cols-7 gap-1.5">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => {
                  const isMissed = idx === 4;
                  const filled = !isMissed || shieldRepaired;
                  return (
                    <div
                      key={idx}
                      className={`py-2 rounded-lg text-center text-[10px] font-mono border transition-colors ${
                        filled
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-black text-white/35 border-dashed border-white/25'
                      }`}
                    >
                      {d}
                    </div>
                  );
                })}
              </div>

              <div>
                <h3 className="text-base font-semibold text-white">Emergency Shields</h3>
                <p className="text-xs text-white/50 leading-relaxed mt-1.5">
                  Earn 1 shield every 7-day streak to repair a missed day without losing momentum.
                </p>
              </div>
            </SpotlightSurface>

            {/* Quiet Social + Interactive Ghost Mode */}
            <SpotlightSurface
              className="md:col-span-12"
              contentClassName="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            >
              <div className="flex items-start gap-4 max-w-xl">
                <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                  {ghostMode ? <Shield size={17} /> : <Users size={17} />}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    {ghostMode ? 'Ghost Mode active — complete solitude' : 'Quiet study rooms & live presence'}
                  </h3>
                  <p className="text-xs sm:text-sm text-white/50 leading-relaxed mt-1.5">
                    {ghostMode
                      ? 'Your habits, active sessions, and presence stay completely invisible until you switch back.'
                      : 'Focus side by side with friends, share weekly schedules, or flip Ghost Mode on anytime for zero visibility.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setGhostMode((v) => !v)}
                className="self-start sm:self-center inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-black border border-white/15 text-xs font-medium text-white shrink-0 cursor-pointer hover:border-white/30 transition-colors"
              >
                <span>Ghost Mode</span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors ${
                    ghostMode ? 'bg-white justify-end' : 'bg-white/20 justify-start'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full ${ghostMode ? 'bg-black' : 'bg-white'}`}
                  />
                </span>
              </button>
            </SpotlightSurface>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. SPOTLIGHT SIGN-IN FINALE                                           */}
      {/* ===================================================================== */}
      <section
        id="get-started"
        className="relative z-10 border-t border-white/[0.07] py-24 sm:py-32 px-5 overflow-hidden"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(52% 44% at 50% 34%, rgba(255,255,255,0.075) 0%, rgba(255,255,255,0.02) 45%, rgba(0,0,0,0) 76%)',
          }}
        />
        <div className="relative z-10 max-w-md mx-auto flex flex-col items-center text-center gap-6">
          <img src="/logo-transparent.webp" alt="bokra" className="h-8 w-auto object-contain" />
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.035em] text-white">
            Designed for every day ahead.
          </h2>
          <p className="text-xs sm:text-sm text-white/50 text-balance">
            Start in seconds with Google. Free forever, synced across all your devices.
          </p>
          <div className="w-full pt-1">
            <SignIn embedded={true} />
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="relative z-10 border-t border-white/[0.07] py-8">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] font-mono text-white/35">
          <span>bokra · Personal Discipline OS</span>
          <span>Web · macOS · Windows · iOS · Android</span>
        </div>
      </footer>

      {/* Install Guide Modal (PWA Install Instructions for iOS, Android, macOS, Windows, Linux) */}
      <InstallGuideModal
        isOpen={installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
      />

      {/* Instant Sign-In Modal */}
      <AnimatePresence>
        {signInOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={() => setSignInOpen(false)}
            className="fixed inset-0 z-[100200] bg-black/80 backdrop-blur-xl flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.28, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px]"
            >
              <SignIn embedded={false} onClose={() => setSignInOpen(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
