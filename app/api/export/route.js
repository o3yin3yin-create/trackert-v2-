import prisma from '@/lib/prisma';
import {
  authorizeExternalApi,
  formatTodayInTimeZone,
  handleStrictCorsOptions,
  isLiveTask,
  jsonResponse,
  resolveApiTargetUser,
  shiftYmd,
  toPublicTask,
} from '@/lib/externalApi';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req) {
  return handleStrictCorsOptions(req);
}

function isHabitCompletedOnDate(habit, dateStr, logsObj) {
  if (!logsObj || typeof logsObj !== 'object') return false;
  if (habit.type === 'multi' && Array.isArray(habit.subItems) && habit.subItems.length > 0) {
    return habit.subItems.every((sub) => Boolean(logsObj[`${dateStr}-${habit.id}-${sub}`]));
  }
  return Boolean(logsObj[`${dateStr}-${habit.id}`]);
}

function computeStreak(historySet, todayStr) {
  let streak = 0;
  let cursor = historySet.has(todayStr) ? todayStr : shiftYmd(todayStr, -1);
  while (historySet.has(cursor)) {
    streak += 1;
    cursor = shiftYmd(cursor, -1);
  }
  return streak;
}

export async function GET(req) {
  const auth = await authorizeExternalApi(req, 'read');
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const user = await resolveApiTargetUser();
    if (!user) {
      return jsonResponse(
        req,
        {
          user: { id: '', name: '' },
          tasks: [],
          habits: [],
          stats: { focusMinutes30d: 0, consistencyPct: 0 },
          generatedAt: new Date().toISOString(),
        },
        200
      );
    }

    const [rawHabits, dailyLogs] = await Promise.all([
      prisma.habit.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, type: true, subItems: true },
      }),
      prisma.dailyLog.findMany({
        where: { userId: user.id },
        orderBy: { date: 'asc' },
        select: { date: true, logs: true, tasks: true, focusTime: true, updatedAt: true },
      }),
    ]);

    const deletedSet = new Set(
      user.grantedCards &&
      typeof user.grantedCards === 'object' &&
      Array.isArray(user.grantedCards._deletedHabits)
        ? user.grantedCards._deletedHabits
        : []
    );
    const activeHabits = rawHabits.filter((h) => !deletedSet.has(h.id));

    const todayStr = formatTodayInTimeZone(user.timezone);
    const window30Start = shiftYmd(todayStr, -29);

    // 1. Collect live tasks across all DailyLogs
    const tasks = [];
    const seenTaskIds = new Set();
    for (const log of dailyLogs) {
      if (!Array.isArray(log.tasks)) continue;
      for (const rawTask of log.tasks) {
        if (!isLiveTask(rawTask)) continue;
        const pub = toPublicTask(log.date, rawTask, log.updatedAt);
        if (seenTaskIds.has(pub.id)) continue;
        seenTaskIds.add(pub.id);
        tasks.push(pub);
      }
    }

    // 2. Build habit history + streaks + 30d consistency
    const logsByDate = new Map();
    let focusSeconds30d = 0;

    for (const log of dailyLogs) {
      logsByDate.set(log.date, log.logs && typeof log.logs === 'object' ? log.logs : {});
      if (log.date >= window30Start && log.date <= todayStr) {
        focusSeconds30d += Math.max(0, Number(log.focusTime) || 0);
      }
    }

    const habits = activeHabits.map((habit) => {
      const history = [];
      for (const [dateStr, logsObj] of logsByDate.entries()) {
        if (isHabitCompletedOnDate(habit, dateStr, logsObj)) {
          history.push(dateStr);
        }
      }
      history.sort();
      const historySet = new Set(history);
      return {
        id: habit.id,
        name: habit.name,
        streak: computeStreak(historySet, todayStr),
        history,
      };
    });

    // 3. 30-day consistency percentage
    let consistencyPct = 0;
    if (activeHabits.length > 0) {
      let totalCompleted30d = 0;
      const totalPossible30d = activeHabits.length * 30;
      for (let i = 0; i < 30; i += 1) {
        const dStr = shiftYmd(todayStr, -i);
        const logsObj = logsByDate.get(dStr);
        if (!logsObj) continue;
        for (const habit of activeHabits) {
          if (isHabitCompletedOnDate(habit, dStr, logsObj)) {
            totalCompleted30d += 1;
          }
        }
      }
      consistencyPct = Math.round((totalCompleted30d / totalPossible30d) * 100);
    }

    return jsonResponse(
      req,
      {
        user: {
          id: user.id,
          name: user.name || '',
        },
        tasks,
        habits,
        stats: {
          focusMinutes30d: Math.round(focusSeconds30d / 60),
          consistencyPct,
        },
        generatedAt: new Date().toISOString(),
      },
      200
    );
  } catch (err) {
    console.error('[API /api/export] Error:', err);
    return jsonResponse(req, { error: 'Internal Server Error' }, 500);
  }
}
