'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarCheck2, Check, ChevronLeft, RotateCcw, Trash2, X } from 'lucide-react';

function formatFocus(sec) {
  const mins = Math.round((sec || 0) / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function isTaskDone(t) {
  if (!t) return true;
  const activeSubs = Array.isArray(t.subtasks) ? t.subtasks.filter((st) => st && !st.deleted) : [];
  if (activeSubs.length > 0) return activeSubs.every((st) => Boolean(st.completed));
  return Boolean(t.completed);
}

function isHabitDoneForDate(habit, dateStr, dailyData) {
  if (!habit) return false;
  if (habit.type === 'single') return Boolean(dailyData[`${dateStr}-${habit.id}`]);
  const subs = Array.isArray(habit.subItems) ? habit.subItems : [];
  if (subs.length > 0) {
    return subs.every((sub) => Boolean(dailyData[`${dateStr}-${habit.id}-${sub}`]));
  }
  return Boolean(dailyData[`${dateStr}-${habit.id}`]);
}

const PlanBokraModal = React.memo(function PlanBokraModal({
  isOpen,
  onClose,
  habits = [],
  dailyData = {},
  activeDateStr,
  tomorrowStr,
  todayFocusSec = 0,
  dailyTasks = [],
  existingPlanForTomorrow = null,
  onSealDay,
}) {
  const activeTasks = useMemo(
    () =>
      (Array.isArray(dailyTasks) ? dailyTasks : []).filter(
        (t) => t && typeof t.text === 'string' && t.text.trim() !== '' && !t.deleted && !t.name?.includes('✈')
      ),
    [dailyTasks]
  );

  const unfinishedTasks = useMemo(
    () => activeTasks.filter((t) => !isTaskDone(t)),
    [activeTasks]
  );
  const doneTasksCount = activeTasks.length - unfinishedTasks.length;

  const [decisions, setDecisions] = useState({});
  const [tomorrowPriority, setTomorrowPriority] = useState('');
  const [preferredWindow, setPreferredWindow] = useState('Morning');
  const [sealedReceipt, setSealedReceipt] = useState(null);
  const wasOpenRef = useRef(false);

  // Initialize form state ONLY on closed -> open transition (never reset when sealing updates existingPlanForTomorrow)
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    const init = {};
    unfinishedTasks.forEach((t) => {
      init[t.text.trim()] = 'move';
    });
    setDecisions(init);
    setTomorrowPriority(existingPlanForTomorrow?.priority || '');
    setPreferredWindow(existingPlanForTomorrow?.window || 'Morning');
    setSealedReceipt(null);
  }, [isOpen, unfinishedTasks, existingPlanForTomorrow]);

  if (!isOpen) return null;

  const totalHabits = habits.length;
  const completedHabits = habits.filter((h) => isHabitDoneForDate(h, activeDateStr, dailyData)).length;
  const habitPct = totalHabits > 0 ? Math.round((completedHabits / totalHabits) * 100) : 0;

  const movedTasks = unfinishedTasks.filter((t) => decisions[t.text.trim()] !== 'drop');
  const droppedTasks = unfinishedTasks.filter((t) => decisions[t.text.trim()] === 'drop');

  const toggleDecision = (taskText) => {
    const key = taskText.trim();
    setDecisions((prev) => ({
      ...prev,
      [key]: prev[key] === 'drop' ? 'move' : 'drop',
    }));
  };

  const handleSeal = () => {
    const sealedAt = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const payload = {
      fromDate: activeDateStr,
      targetDate: tomorrowStr,
      sealedAt,
      habitPct,
      completedHabits,
      totalHabits,
      todayFocusSec,
      doneTasksCount,
      movedTasks,
      droppedTaskTexts: droppedTasks.map((t) => t.text.trim()),
      priority: tomorrowPriority.trim(),
      window: preferredWindow,
    };
    setSealedReceipt(payload);
    onSealDay?.(payload);
  };

  return (
    <div className="fixed inset-0 z-[10005] bg-black overflow-y-auto text-white animate-in fade-in duration-150">
      <div className="min-h-screen w-full max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)] sm:pt-[calc(env(safe-area-inset-top,0px)+2.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/80 transition-colors cursor-pointer shrink-0"
                aria-label="Back"
              >
                <ChevronLeft size={16} strokeWidth={1.75} />
              </button>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-white">Close today</h2>
                <p className="text-xs text-white/45">Wrap up today and set up bokra</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/65 hover:text-white transition-colors cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>

          {sealedReceipt ? (
            <div className="p-6 rounded-2xl bg-[#0B0B0D] border border-white/[0.12] flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center">
                    <Check size={16} strokeWidth={2.2} />
                  </div>
                  <div>
                    <div className="text-base font-semibold text-white">Day closed</div>
                    <div className="text-xs text-white/45 tabular-nums">
                      Sealed at {sealedReceipt.sealedAt}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-white/55">
                  {sealedReceipt.habitPct}%
                </span>
              </div>

              {sealedReceipt.priority && (
                <div className="p-4 rounded-xl bg-black border border-white/[0.08] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-white/45">
                    <span>First thing tomorrow</span>
                    <span>{sealedReceipt.window}</span>
                  </div>
                  <div className="text-sm font-medium text-white leading-relaxed">
                    {sealedReceipt.priority}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-white/45">
                  <span>Moved to bokra</span>
                  <span className="font-mono tabular-nums">
                    {sealedReceipt.movedTasks.length} carried · {sealedReceipt.droppedTaskTexts.length} dropped
                  </span>
                </div>
                {sealedReceipt.movedTasks.length > 0 ? (
                  <div className="rounded-xl bg-black border border-white/[0.07] divide-y divide-white/[0.06]">
                    {sealedReceipt.movedTasks.map((t, idx) => (
                      <div key={idx} className="px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-white/80">
                        <ArrowRight size={13} className="text-white/40 shrink-0" />
                        <span className="truncate">{t.text}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-white/40">Clean slate for tomorrow</div>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 rounded-full bg-white hover:bg-white/90 text-black text-sm font-semibold transition-colors cursor-pointer"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => setSealedReceipt(null)}
                  className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.08] text-xs font-medium text-white/70 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} strokeWidth={1.6} />
                  Edit closing plan
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Today's Ledger */}
              <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-4">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-xs text-white/45">Habits</div>
                    <div className="text-xl font-semibold tabular-nums text-white mt-0.5">
                      {completedHabits}/{totalHabits}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-white/45">Focus</div>
                    <div className="text-xl font-semibold tabular-nums text-white mt-0.5">
                      {formatFocus(todayFocusSec)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-white/45">Tasks done</div>
                    <div className="text-xl font-semibold tabular-nums text-white mt-0.5">
                      {doneTasksCount}/{activeTasks.length}
                    </div>
                  </div>
                </div>

                {totalHabits > 0 && (
                  <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06]">
                    {habits.map((h) => {
                      const done = isHabitDoneForDate(h, activeDateStr, dailyData);
                      return (
                        <div
                          key={h.id}
                          title={h.name}
                          className={`h-1.5 flex-1 rounded-full ${done ? 'bg-white' : 'bg-white/[0.12]'}`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Unfinished Tasks Rollover */}
              <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="text-sm font-medium text-white">Unfinished tasks</div>
                    <div className="text-xs text-white/45">Choose what moves to tomorrow</div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-white/50">
                    {movedTasks.length} moving
                  </span>
                </div>

                {unfinishedTasks.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {unfinishedTasks.map((task, idx) => {
                      const isMoving = decisions[task.text.trim()] !== 'drop';
                      return (
                        <div
                          key={`${task.text}-${idx}`}
                          className={`px-3.5 py-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                            isMoving
                              ? 'bg-white/[0.04] border-white/[0.12]'
                              : 'bg-black border-white/[0.06] opacity-50'
                          }`}
                        >
                          <span
                            className={`text-sm truncate ${
                              isMoving ? 'text-white' : 'text-white/50 line-through'
                            }`}
                          >
                            {task.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDecision(task.text)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                              isMoving
                                ? 'bg-white text-black'
                                : 'bg-white/[0.08] text-white/65 hover:text-white'
                            }`}
                          >
                            {isMoving ? (
                              <>
                                <ArrowRight size={12} strokeWidth={2} />
                                <span>To bokra</span>
                              </>
                            ) : (
                              <>
                                <Trash2 size={12} strokeWidth={1.7} />
                                <span>Dropped</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-3 text-xs text-white/45 flex items-center gap-2">
                    <CalendarCheck2 size={14} strokeWidth={1.6} className="text-white/45" />
                    <span>All of today&apos;s tasks are done</span>
                  </div>
                )}
              </div>

              {/* One Priority for bokra */}
              <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-3">
                <div>
                  <div className="text-sm font-medium text-white">One priority for bokra</div>
                  <div className="text-xs text-white/45">
                    Waits for you at the top tomorrow morning
                  </div>
                </div>

                <input
                  type="text"
                  value={tomorrowPriority}
                  onChange={(e) => setTomorrowPriority(e.target.value)}
                  placeholder="Write tomorrow's main focus"
                  className="w-full px-3.5 py-3 rounded-xl bg-black border border-white/[0.12] text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40 transition-colors"
                />

                <div className="grid grid-cols-3 gap-2">
                  {['Morning', 'Afternoon', 'Evening'].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setPreferredWindow(slot)}
                      className={`py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        preferredWindow === slot
                          ? 'bg-white text-black border-white'
                          : 'bg-black text-white/55 border-white/[0.08] hover:text-white'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {!sealedReceipt && (
          <button
            type="button"
            onClick={handleSeal}
            className="w-full py-3.5 rounded-full bg-white hover:bg-white/90 text-black text-sm font-semibold transition-colors cursor-pointer"
          >
            Close today &amp; schedule bokra
          </button>
        )}
      </div>
    </div>
  );
});

export default PlanBokraModal;
