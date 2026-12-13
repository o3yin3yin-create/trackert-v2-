import prisma from '@/lib/prisma';
import {
  authorizeExternalApi,
  formatTodayInTimeZone,
  generateTaskId,
  handleStrictCorsOptions,
  isValidYmd,
  jsonResponse,
  resolveApiTargetUser,
  toPublicTask,
} from '@/lib/externalApi';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req) {
  return handleStrictCorsOptions(req);
}

export async function POST(req) {
  const auth = await authorizeExternalApi(req, 'write');
  if (auth.errorResponse) return auth.errorResponse;

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON body' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(req, { error: 'Request body must be a JSON object' }, 400);
  }

  if (typeof body.title !== 'string') {
    return jsonResponse(req, { error: 'Field "title" is required and must be a string' }, 400);
  }

  const title = body.title.trim();
  if (title.length === 0 || title.length > 200) {
    return jsonResponse(
      req,
      { error: 'Field "title" must be between 1 and 200 characters' },
      400
    );
  }

  if (body.due !== undefined && body.due !== null && body.due !== '') {
    if (!isValidYmd(body.due)) {
      return jsonResponse(req, { error: 'Field "due" must be a valid YYYY-MM-DD date' }, 400);
    }
  }

  try {
    const user = await resolveApiTargetUser();
    if (!user) {
      return jsonResponse(req, { error: 'No user account found' }, 404);
    }

    const due =
      typeof body.due === 'string' && isValidYmd(body.due)
        ? body.due
        : formatTodayInTimeZone(user.timezone);

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const id = generateTaskId();

    const newRawTask = {
      id,
      text: title,
      completed: false,
      due,
      createdAt: nowIso,
      updatedAt: nowMs,
      deleted: false,
      timeSpent: 0,
    };

    const existingLog = await prisma.dailyLog.findUnique({
      where: { userId_date: { userId: user.id, date: due } },
      select: { id: true, tasks: true },
    });

    const currentTasks = Array.isArray(existingLog?.tasks) ? existingLog.tasks : [];
    const nextTasks = [...currentTasks, newRawTask];

    await prisma.dailyLog.upsert({
      where: { userId_date: { userId: user.id, date: due } },
      create: {
        userId: user.id,
        date: due,
        logs: {},
        tasks: nextTasks,
      },
      update: {
        tasks: nextTasks,
      },
    });

    // Bump user.updatedAt so synced bokra clients pick up the new task
    await prisma.user
      .update({
        where: { id: user.id },
        data: { updatedAt: new Date() },
      })
      .catch(() => {});

    return jsonResponse(req, toPublicTask(due, newRawTask, nowIso), 201);
  } catch (err) {
    console.error('[API POST /api/tasks] Error:', err);
    return jsonResponse(req, { error: 'Internal Server Error' }, 500);
  }
}
