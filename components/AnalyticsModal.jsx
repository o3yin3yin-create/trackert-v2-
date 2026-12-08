'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Plane,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import BoardingPassCard from './BoardingPassCard';

function formatKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatHoursMinutes(totalSeconds) {
  const mins = Math.round((totalSeconds || 0) / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function formatShortDate(dateKey) {
  const parts = String(dateKey || '').split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getHabitDayFraction(habit, dateKey, dailyData) {
  if (!habit) return 0;
  if (habit.type === 'single') {
    return dailyData[`${dateKey}-${habit.id}`] ? 1 : 0;
  }
  const subs = Array.isArray(habit.subItems) ? habit.subItems : [];
  if (subs.length > 0) {
    const checked = subs.filter((sub) => dailyData[`${dateKey}-${habit.id}-${sub}`]).length;
    return checked / subs.length;
  }
  return dailyData[`${dateKey}-${habit.id}`] ? 1 : 0;
}

const AnalyticsModal = React.memo(function AnalyticsModal({
  isOpen,
  onClose,
  habits = [],
  dailyData = {},
  focusTimeData = {},
  pomodoroTasksData = {},
  finishedTickets = [],
  isHabitScheduledForDate,
  lang = 'en',
  onOpenTicket,
}) {
  const [rangeDays, setRangeDays] = useState(30); // 7 | 30 | 90
  const [subView, setSubView] = useState('overview'); // 'overview' | 'sessions' | 'tickets'
  const [selectedDayKey, setSelectedDayKey] = useState(null);
  const [expandedTicketIndex, setExpandedTicketIndex] = useState(null);

  const analytics = useMemo(() => {
    if (!isOpen) return null;

    const today = new Date();
    today.setHours(12, 0, 0, 0);

    const checkScheduled = (h, dateKey) => {
      if (typeof isHabitScheduledForDate === 'function') {
        return isHabitScheduledForDate(h, dateKey);
      }
      return true;
    };

    const days91 = [];
    for (let i = 90; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatKey(d);

      let scheduledCount = 0;
      let fractionSum = 0;
      let completedFull = 0;

      for (const h of habits) {
        if (!checkScheduled(h, key)) continue;
        scheduledCount += 1;
        const frac = getHabitDayFraction(h, key, dailyData);
        fractionSum += frac;
        if (frac >= 1) completedFull += 1;
      }

      const pct = scheduledCount > 0 ? Math.round((fractionSum / scheduledCount) * 100) : 0;
      const focusSec = focusTimeData?.[key] || 0;

      days91.push({
        key,
        completed: completedFull,
        total: scheduledCount,
        pct,
        focusSec,
      });
    }

    const currentSlice = days91.slice(days91.length - rangeDays);
    const hasFullPrior = days91.length >= rangeDays * 2;
    const priorSlice = hasFullPrior
      ? days91.slice(days91.length - rangeDays * 2, days91.length - rangeDays)
      : [];

    const avgPct = (arr) =>
      arr.length ? Math.round(arr.reduce((s, d) => s + d.pct, 0) / arr.length) : 0;
    const sumFocus = (arr) => arr.reduce((s, d) => s + d.focusSec, 0);

    const currentScore = avgPct(currentSlice);
    const priorScore = avgPct(priorSlice);
    const scoreDelta = hasFullPrior ? currentScore - priorScore : null;

    const currentFocusSec = sumFocus(currentSlice);
    const avgDailyFocusSec = currentSlice.length
      ? Math.round(currentFocusSec / currentSlice.length)
      : 0;
    const priorFocusSec = sumFocus(priorSlice);
    const focusDeltaPct =
      hasFullPrior && priorFocusSec > 0
        ? Math.round(((currentFocusSec - priorFocusSec) / priorFocusSec) * 100)
        : null;

    // Streak (>= 50% completion on scheduled days)
    let currentStreak = 0;
    for (let i = days91.length - 1; i >= 0; i--) {
      const day = days91[i];
      if (day.total === 0) continue;
      if (day.pct >= 50) currentStreak += 1;
      else break;
    }

    let bestStreak = 0;
    let run = 0;
    for (const day of days91) {
      if (day.total === 0) continue;
      if (day.pct >= 50) {
        run += 1;
        if (run > bestStreak) bestStreak = run;
      } else {
        run = 0;
      }
    }

    // Per-habit reliability in selected range
    const habitStats = habits
      .map((h) => {
        let scheduledDays = 0;
        let fractionTotal = 0;
        let fullDays = 0;
        for (const day of currentSlice) {
          if (!checkScheduled(h, day.key)) continue;
          scheduledDays += 1;
          const frac = getHabitDayFraction(h, day.key, dailyData);
          fractionTotal += frac;
          if (frac >= 1) fullDays += 1;
        }
        const rate = scheduledDays > 0 ? Math.round((fractionTotal / scheduledDays) * 100) : 0;
        return {
          id: h.id,
          name: h.name,
          doneCount: fullDays,
          totalDays: scheduledDays,
          rate,
        };
      })
      .filter((h) => h.totalDays > 0)
      .sort((a, b) => b.rate - a.rate);

    // Aggregated focus sessions across the entire selected range
    const sessionMap = new Map();
    for (const day of currentSlice) {
      const list = Array.isArray(pomodoroTasksData?.[day.key]) ? pomodoroTasksData[day.key] : [];
      for (const item of list) {
        if (!item || !item.name || item.name.includes('✈') || typeof item.timeSpent !== 'number') {
          continue;
        }
        const prev = sessionMap.get(item.name) || { name: item.name, seconds: 0, count: 0 };
        prev.seconds += item.timeSpent;
        prev.count += 1;
        sessionMap.set(item.name, prev);
      }
    }
    const aggregatedSessions = Array.from(sessionMap.values()).sort(
      (a, b) => b.seconds - a.seconds
    );

    const weeks = [];
    for (let w = 0; w < 13; w++) {
      weeks.push(days91.slice(w * 7, w * 7 + 7));
    }

    const trendDays = currentSlice.slice(-14);

    return {
      days91,
      weeks,
      trendDays,
      currentScore,
      scoreDelta,
      currentFocusSec,
      avgDailyFocusSec,
      focusDeltaPct,
      currentStreak,
      bestStreak,
      habitStats,
      aggregatedSessions,
      latestDay: days91[days91.length - 1],
    };
  }, [isOpen, habits, dailyData, focusTimeData, pomodoroTasksData, rangeDays, isHabitScheduledForDate]);

  if (!isOpen || !analytics) return null;

  const inspectedDay =
    (selectedDayKey && analytics.days91.find((d) => d.key === selectedDayKey)) ||
    analytics.latestDay;

  const dotOpacity = (pct) => {
    if (pct === 0) return 'bg-white/[0.08]';
    if (pct < 40) return 'bg-white/25';
    if (pct < 70) return 'bg-white/50';
    if (pct < 90) return 'bg-white/80';
    return 'bg-white';
  };

  const handleClose = () => {
    setSubView('overview');
    setExpandedTicketIndex(null);
    onClose?.();
  };

  const rangeLabel =
    rangeDays === 7 ? 'prior 7 days' : rangeDays === 30 ? 'prior 30 days' : '90-day baseline';

  return (
    <div className="fixed inset-0 z-[10005] bg-black overflow-y-auto text-white animate-in fade-in duration-150">
      <div className="min-h-screen w-full max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)] sm:pt-[calc(env(safe-area-inset-top,0px)+2.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (subView !== 'overview') setSubView('overview');
                  else handleClose();
                }}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/80 transition-colors cursor-pointer shrink-0"
                aria-label="Back"
              >
                <ChevronLeft size={16} strokeWidth={1.75} />
              </button>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-white truncate">
                  {subView === 'overview'
                    ? 'Analytics'
                    : subView === 'sessions'
                      ? 'Focus sessions'
                      : 'Flight tickets'}
                </h2>
                <p className="text-xs text-white/45 truncate">
                  {subView === 'overview'
                    ? `Last ${rangeDays} days · ${habits.length} habits`
                    : subView === 'sessions'
                      ? `Aggregated across last ${rangeDays} days`
                      : `${finishedTickets.length} stamped tickets`}
                </p>
              </div>
            </div>

            {subView === 'overview' ? (
              <div className="inline-flex items-center p-1 rounded-xl bg-white/[0.05] border border-white/[0.08] shrink-0">
                {[7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRangeDays(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                      rangeDays === d ? 'bg-white text-black' : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/65 hover:text-white transition-colors cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            )}
          </div>

          {subView === 'overview' && (
            <>
              {/* Top 3 Compact Stat Cards */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-1">
                  <span className="text-xs text-white/45">Consistency</span>
                  <span className="text-2xl font-semibold tabular-nums text-white tracking-tight">
                    {analytics.currentScore}%
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-white/55 tabular-nums">
                    {analytics.scoreDelta !== null ? (
                      <>
                        {analytics.scoreDelta >= 0 ? (
                          <TrendingUp size={12} strokeWidth={1.75} />
                        ) : (
                          <TrendingDown size={12} strokeWidth={1.75} />
                        )}
                        {analytics.scoreDelta >= 0
                          ? `+${analytics.scoreDelta}%`
                          : `${analytics.scoreDelta}%`}
                      </>
                    ) : (
                      <span>90d avg</span>
                    )}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-1">
                  <span className="text-xs text-white/45">Focus time</span>
                  <span className="text-2xl font-semibold tabular-nums text-white tracking-tight">
                    {formatHoursMinutes(analytics.currentFocusSec)}
                  </span>
                  <span className="text-[11px] text-white/50 tabular-nums truncate">
                    {analytics.focusDeltaPct !== null
                      ? `${analytics.focusDeltaPct >= 0 ? `+${analytics.focusDeltaPct}%` : `${analytics.focusDeltaPct}%`} vs ${rangeDays}d`
                      : `${formatHoursMinutes(analytics.avgDailyFocusSec)} / day`}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-1">
                  <span className="text-xs text-white/45">Streak</span>
                  <span className="text-2xl font-semibold tabular-nums text-white tracking-tight">
                    {analytics.currentStreak}d
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-white/50 tabular-nums">
                    <Flame size={12} strokeWidth={1.75} />
                    Best {analytics.bestStreak}d
                  </span>
                </div>
              </div>

              {/* Hero Moment: 91-Day Dot-Matrix Consistency Heatmap */}
              <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-white">91-day dot matrix</div>
                    <div className="text-xs text-white/45">Tap any dot to inspect that day</div>
                  </div>
                  {inspectedDay && (
                    <div className="text-right shrink-0">
                      <div className="text-xs font-medium text-white tabular-nums">
                        {formatShortDate(inspectedDay.key)} · {inspectedDay.pct}%
                      </div>
                      <div className="text-[11px] text-white/45 tabular-nums">
                        {inspectedDay.completed}/{inspectedDay.total} habits ·{' '}
                        {formatHoursMinutes(inspectedDay.focusSec)}
                      </div>
                    </div>
                  )}
                </div>

                <div
                  className="grid gap-1.5 py-1"
                  style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
                >
                  {analytics.weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1.5 items-center">
                      {week.map((day) => {
                        const isSelected = inspectedDay?.key === day.key;
                        return (
                          <button
                            key={day.key}
                            type="button"
                            onClick={() => setSelectedDayKey(day.key)}
                            title={`${formatShortDate(day.key)}: ${day.pct}% · ${formatHoursMinutes(day.focusSec)}`}
                            className={`w-3.5 h-3.5 rounded-full transition-[transform,opacity] cursor-pointer ${dotOpacity(
                              day.pct
                            )} ${
                              isSelected
                                ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0B0B0D] scale-110'
                                : 'hover:scale-110'
                            }`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px] text-white/40">
                  <span>13 weeks ago</span>
                  <div className="flex items-center gap-1.5">
                    <span>Less</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/30" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/65" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white" />
                    <span>More</span>
                  </div>
                  <span>Today</span>
                </div>
              </div>

              {/* Daily Rhythm Strip */}
              <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-white">Daily rhythm</span>
                  <span className="text-xs text-white/40">vs {rangeLabel}</span>
                </div>

                <div className="h-24 flex items-end gap-1.5 pt-2">
                  {analytics.trendDays.map((day) => {
                    const isToday = day.key === analytics.latestDay?.key;
                    return (
                      <button
                        key={day.key}
                        type="button"
                        onClick={() => setSelectedDayKey(day.key)}
                        className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
                        title={`${formatShortDate(day.key)} · ${day.pct}%`}
                      >
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-sm transition-[opacity,background-color] ${
                              isToday
                                ? 'bg-white'
                                : selectedDayKey === day.key
                                  ? 'bg-white/85'
                                  : 'bg-white/25 group-hover:bg-white/50'
                            }`}
                            style={{ height: `${Math.max(8, day.pct)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Habit Reliability Ranking */}
              {analytics.habitStats.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-white">Habit reliability</span>
                    <span className="text-xs text-white/40 tabular-nums">Last {rangeDays}d</span>
                  </div>

                  <div className="flex flex-col gap-3">
                    {analytics.habitStats.map((h, idx) => (
                      <div key={h.id} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-white/85 font-medium truncate pr-3">{h.name}</span>
                          <span className="text-white/55 font-mono tabular-nums shrink-0">
                            {h.rate}% · {h.doneCount}/{h.totalDays}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              idx === 0 ? 'bg-white' : h.rate < 55 ? 'bg-white/35' : 'bg-white/70'
                            }`}
                            style={{ width: `${h.rate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Drill-down Rows */}
              <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSubView('sessions')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/75">
                      <Clock size={16} strokeWidth={1.6} />
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-medium text-white">Focus sessions</div>
                      <div className="text-xs text-white/45">
                        {analytics.aggregatedSessions.length > 0
                          ? `${analytics.aggregatedSessions.length} topics logged in ${rangeDays} days`
                          : 'No focus sessions logged in this range'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-white/40" />
                </button>

                <button
                  type="button"
                  onClick={() => setSubView('tickets')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/75">
                      <Plane size={16} strokeWidth={1.6} />
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-medium text-white">Flight tickets history</div>
                      <div className="text-xs text-white/45">
                        {finishedTickets.length} stamped boarding passes
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-white/40" />
                </button>
              </div>
            </>
          )}

          {subView === 'sessions' && (
            analytics.aggregatedSessions.length > 0 ? (
              <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                {analytics.aggregatedSessions.map((s) => (
                  <div key={s.name} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{s.name}</div>
                      <div className="text-xs text-white/45 tabular-nums">{s.count} sessions</div>
                    </div>
                    <span className="text-sm font-mono tabular-nums text-white/85 shrink-0">
                      {formatHoursMinutes(s.seconds)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-white/45 flex flex-col items-center gap-3">
                <Clock size={28} strokeWidth={1.5} className="text-white/30" />
                <span>No focus sessions logged in the last {rangeDays} days</span>
              </div>
            )
          )}

          {subView === 'tickets' && (
            finishedTickets.length > 0 ? (
              <div className="flex flex-col gap-3">
                {finishedTickets.map((ticket, idx) => {
                  const isExpanded = expandedTicketIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        if (isExpanded) {
                          onOpenTicket?.(ticket);
                        } else {
                          setExpandedTicketIndex(idx);
                        }
                      }}
                      className="w-full flex flex-col cursor-pointer rounded-[2rem]"
                    >
                      <BoardingPassCard
                        flight={ticket}
                        seat={ticket.seat}
                        date={ticket.date}
                        isArrived={true}
                        lang={lang}
                        isExpanded={isExpanded}
                        onToggleExpand={() => setExpandedTicketIndex(isExpanded ? null : idx)}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-white/45 flex flex-col items-center gap-3">
                <Plane size={28} strokeWidth={1.5} className="text-white/30" />
                <span>No stamped flight tickets yet</span>
              </div>
            )
          )}
        </div>

        {/* Bottom Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="w-full py-3.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.08] text-sm font-medium text-white transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
});

export default AnalyticsModal;
