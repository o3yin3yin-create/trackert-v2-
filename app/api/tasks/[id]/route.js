import prisma from '@/lib/prisma';
import {
  authorizeExternalApi,
  getTaskId,
  handleStrictCorsOptions,
  isLiveTask,
  isValidYmd,
  jsonResponse,
  resolveApiTargetUser,
  toPublicTask,
} from '@/lib/externalApi';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req) {
  return handleStrictCorsOptions(req);
}

export async function PATCH(req, context) {
  const auth = await authorizeExternalApi(req, 'write');
  if (auth.errorResponse) return auth.errorResponse;

  const params = await context.params;
  const taskId = typeof params?.id === 'string' ? params.id.trim() : '';
  if (!taskId) {
    return jsonResponse(req, { error: 'Task id is required' }, 400);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON body' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(req, { error: 'Request body must be a JSON object' }, 400);
  }

  const hasDone = Object.prototype.hasOwnProperty.call(body, 'done');
  const hasTitle = Object.prototype.hasOwnProperty.call(body, 'title');
  const hasDue = Object.prototype.hasOwnProperty.call(body, 'due');

  if (!hasDone && !hasTitle && !hasDue) {
    return jsonResponse(
      req,
      { error: 'At least one of "done", "title", or "due" must be provided' },
      400
    );
  }

  if (hasDone && typeof body.done !== 'boolean') {
    return jsonResponse(req, { error: 'Field "done" must be a boolean' }, 400);
  }

  let cleanTitle;
  if (hasTitle) {
    if (typeof body.title !== 'string') {
      return jsonResponse(req, { error: 'Field "title" must be a string' }, 400);
    }
    cleanTitle = body.title.trim();
    if (cleanTitle.length === 0 || cleanTitle.length > 200) {
      return jsonResponse(
        req,
        { error: 'Field "title" must be between 1 and 200 characters' },
        400
      );
    }
  }

  let cleanDue;
  if (hasDue) {
    if (!isValidYmd(body.due)) {
      return jsonResponse(req, { error: 'Field "due" must be a valid YYYY-MM-DD date' }, 400);
    }
    cleanDue = body.due;
  }

  try {
    const user = await resolveApiTargetUser();
    if (!user) {
      return jsonResponse(req, { error: 'Task not found' }, 404);
    }

    const dailyLogs = await prisma.dailyLog.findMany({
      where: { userId: user.id },
      select: { id: true, date: true, tasks: true, updatedAt: true },
    });

    let sourceLog = null;
    let taskIndex = -1;

    for (const log of dailyLogs) {
      if (!Array.isArray(log.tasks)) continue;
      const idx = log.tasks.findIndex(
        (t) => isLiveTask(t) && getTaskId(log.date, t) === taskId
      );
      if (idx !== -1) {
        sourceLog = log;
        taskIndex = idx;
        break;
      }
    }

    if (!sourceLog || taskIndex === -1) {
      return jsonResponse(req, { error: 'Task not found' }, 404);
    }

    const existingTasks = [...sourceLog.tasks];
    const currentTask = existingTasks[taskIndex];
    const nowMs = Date.now();
    const targetDate = cleanDue || sourceLog.date;

    const updatedRawTask = {
      ...currentTask,
      id: getTaskId(sourceLog.date, currentTask),
      text: hasTitle ? cleanTitle : currentTask.text,
      completed: hasDone ? body.done : Boolean(currentTask.completed),
      due: targetDate,
      createdAt:
        currentTask.createdAt ||
        (typeof currentTask.updatedAt === 'number'
          ? new Date(currentTask.updatedAt).toISOString()
          : new Date(sourceLog.updatedAt).toISOString()),
      updatedAt: nowMs,
      deleted: false,
    };

    if (targetDate === sourceLog.date) {
      existingTasks[taskIndex] = updatedRawTask;
      await prisma.dailyLog.update({
        where: { id: sourceLog.id },
        data: { tasks: existingTasks },
      });
    } else {
      // Move task from sourceLog.date to targetDate
      const remainingSourceTasks = existingTasks.filter((_, i) => i !== taskIndex);
      const destLog = await prisma.dailyLog.findUnique({
        where: { userId_date: { userId: user.id, date: targetDate } },
        select: { id: true, tasks: true },
      });
      const destTasks = Array.isArray(destLog?.tasks) ? [...destLog.tasks, updatedRawTask] : [updatedRawTask];

      await prisma.$transaction([
        prisma.dailyLog.update({
          where: { id: sourceLog.id },
          data: { tasks: remainingSourceTasks },
        }),
        prisma.dailyLog.upsert({
          where: { userId_date: { userId: user.id, date: targetDate } },
          create: {
            userId: user.id,
            date: targetDate,
            logs: {},
            tasks: destTasks,
          },
          update: {
            tasks: destTasks,
          },
        }),
      ]);
    }

    await prisma.user
      .update({
        where: { id: user.id },
        data: { updatedAt: new Date() },
      })
      .catch(() => {});

    return jsonResponse(req, toPublicTask(targetDate, updatedRawTask, nowMs), 200);
  } catch (err) {
    console.error('[API PATCH /api/tasks/[id]] Error:', err);
    return jsonResponse(req, { error: 'Internal Server Error' }, 500);
  }
}
