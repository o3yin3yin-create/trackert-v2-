import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireMe, json, OPTIONS } from '@/lib/friends'
import { rateLimit } from '@/lib/rateLimit'

export { OPTIONS }

const ALLOWED_PRIVACY_KEYS = [
  'ghostMode',
  'focusSessions',
  'focusFlights',
  'scheduledHabits',
  'lectures',
  'habits',
  'spotify',
]

export async function GET(req) {
  const me = await requireMe(req)
  if (!me) return json({ error: 'unauthorized' }, 401, req)

  const user = await prisma.user.findUnique({
    where: { id: me.id },
    select: { privacySettings: true }
  })

  return json({ privacySettings: user?.privacySettings || {} }, 200, req)
}

export async function POST(req) {
  const me = await requireMe(req)
  if (!me) return json({ error: 'unauthorized' }, 401, req)

  if (!await rateLimit(`privacy:${me.id}`, 30, 60_000)) {
    return json({ error: 'too_many_requests' }, 429, req)
  }

  try {
    const body = await req.json()
    const rawIncoming = (body.privacySettings && typeof body.privacySettings === 'object') ? body.privacySettings : body

    // Sanitize and strictly whitelist allowed keys
    const sanitizedIncoming = {}
    if (rawIncoming && typeof rawIncoming === 'object') {
      for (const key of ALLOWED_PRIVACY_KEYS) {
        if (typeof rawIncoming[key] === 'boolean') {
          sanitizedIncoming[key] = rawIncoming[key]
        }
      }
      if (typeof rawIncoming.morningNotifyEnabled === 'boolean') {
        sanitizedIncoming.morningNotifyEnabled = rawIncoming.morningNotifyEnabled
      }
      if (typeof rawIncoming.morningNotifyTime === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawIncoming.morningNotifyTime)) {
        sanitizedIncoming.morningNotifyTime = rawIncoming.morningNotifyTime
      }
      if (typeof rawIncoming.eveningNotifyEnabled === 'boolean') {
        sanitizedIncoming.eveningNotifyEnabled = rawIncoming.eveningNotifyEnabled
      }
      if (typeof rawIncoming.eveningNotifyTime === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawIncoming.eveningNotifyTime)) {
        sanitizedIncoming.eveningNotifyTime = rawIncoming.eveningNotifyTime
      }
      if (typeof rawIncoming.birthday === 'string' && (/^\d{4}-\d{2}-\d{2}$/.test(rawIncoming.birthday) || rawIncoming.birthday === '')) {
        sanitizedIncoming.birthday = rawIncoming.birthday
      }
      if (typeof rawIncoming.profileRole === 'string') {
        sanitizedIncoming.profileRole = rawIncoming.profileRole.trim().slice(0, 40)
      }
      if (typeof rawIncoming.profileGoal === 'string') {
        sanitizedIncoming.profileGoal = rawIncoming.profileGoal.trim().slice(0, 120)
      }
      if (typeof rawIncoming.profileField === 'string') {
        sanitizedIncoming.profileField = rawIncoming.profileField.trim().slice(0, 80)
      }
      if (typeof rawIncoming.profileCompleted === 'boolean') {
        sanitizedIncoming.profileCompleted = rawIncoming.profileCompleted
      }
      if (typeof rawIncoming.onboardingTourCompleted === 'boolean') {
        sanitizedIncoming.onboardingTourCompleted = rawIncoming.onboardingTourCompleted
      }
      if (rawIncoming.birthdayCapsule === null) {
        sanitizedIncoming.birthdayCapsule = null
      } else if (rawIncoming.birthdayCapsule && typeof rawIncoming.birthdayCapsule === 'object') {
        const cap = rawIncoming.birthdayCapsule
        const promise = typeof cap.promise === 'string' ? cap.promise.trim().slice(0, 280) : ''
        const targetDate = typeof cap.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cap.targetDate)
          ? cap.targetDate
          : ''
        const writtenAt = Number.isFinite(Number(cap.writtenAt)) ? Number(cap.writtenAt) : Date.now()
        const targetChapter = Number.isFinite(Number(cap.targetChapter)) ? Number(cap.targetChapter) : null
        if (promise) {
          sanitizedIncoming.birthdayCapsule = {
            promise,
            targetDate,
            writtenAt,
            targetChapter,
          }
        }
      }
    }

    const existing = await prisma.user.findUnique({
      where: { id: me.id },
      select: { privacySettings: true }
    })

    const current = (existing?.privacySettings && typeof existing.privacySettings === 'object')
      ? existing.privacySettings
      : {}

    // Enforce strict time-lock on sealed birthdayCapsule: cannot overwrite before targetDate arrives
    if ('birthdayCapsule' in sanitizedIncoming && current.birthdayCapsule?.promise && current.birthdayCapsule?.targetDate) {
      const todayIso = new Date().toISOString().slice(0, 10)
      if (current.birthdayCapsule.targetDate > todayIso) {
        delete sanitizedIncoming.birthdayCapsule
      }
    }

    const updated = {
      ...current,
      ...sanitizedIncoming
    }

    await prisma.user.update({
      where: { id: me.id },
      data: { privacySettings: updated }
    })

    return json({ success: true, privacySettings: updated }, 200, req)
  } catch (err) {
    console.error('Privacy update error:', err)
    return json({ error: 'internal_error' }, 500, req)
  }
}
