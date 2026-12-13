'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Cake, Check, ChevronLeft, Lock, Sparkles, Unlock, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const EASE = [0.22, 1, 0.36, 1];
const BIRTHDAY_GOLD = '#E5C890';

export function getTodayLocalIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function isBirthdayCapsuleLocked(capsule) {
  if (!capsule || typeof capsule !== 'object' || !capsule.promise) return false;
  if (typeof capsule.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(capsule.targetDate)) {
    return capsule.targetDate > getTodayLocalIso();
  }
  return false;
}

export function computeNextBirthdayInfo(birthdayStr) {
  if (!birthdayStr || typeof birthdayStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthdayStr)) {
    return null;
  }
  const [bYear, bMonth, bDay] = birthdayStr.split('-').map(Number);
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let targetYear = now.getFullYear();
  let nextDate = new Date(targetYear, bMonth - 1, bDay);
  if (nextDate < todayMid) {
    targetYear += 1;
    nextDate = new Date(targetYear, bMonth - 1, bDay);
  }

  const diffMs = nextDate.getTime() - todayMid.getTime();
  const daysLeft = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const nextAge = bYear > 1920 && bYear < targetYear ? targetYear - bYear : null;
  const targetDateStr = `${targetYear}-${String(bMonth).padStart(2, '0')}-${String(bDay).padStart(2, '0')}`;
  const formattedDate = nextDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return {
    daysLeft,
    isToday: daysLeft === 0,
    nextAge,
    targetDateStr,
    formattedDate,
  };
}

export default function BirthdayCapsuleModal({
  isOpen,
  onClose,
  birthday = '',
  capsule = null,
  isPreview = false,
  onSaveCapsule,
  onOpenProfile,
  onOpenBirthdayCelebration,
}) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const info = useMemo(() => computeNextBirthdayInfo(birthday), [birthday]);

  useEffect(() => {
    if (!isOpen) return;
    setDraft('');
    setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const hasSealed = isBirthdayCapsuleLocked(capsule);
  const hasPastUnsealed = Boolean(capsule?.promise && !hasSealed);

  const writtenDateLabel = capsule?.writtenAt
    ? new Date(capsule.writtenAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  const handleSeal = async (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) {
      setError('Write a promise to your future self first.');
      return;
    }
    setError('');
    setSaving(true);

    const nextCapsule = {
      promise: clean,
      writtenAt: Date.now(),
      targetDate: info?.targetDateStr || '',
      targetChapter: info?.nextAge || null,
    };

    try {
      if (!isPreview) {
        const res = await apiFetch('/api/user/privacy', {
          method: 'POST',
          body: JSON.stringify({ birthdayCapsule: nextCapsule }),
        });
        if (!res.ok) throw new Error('save_failed');
      }
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('bokra_birthday_capsule_v1', JSON.stringify(nextCapsule));
        } catch (_) {}
      }
      onSaveCapsule?.(nextCapsule);
      setDraft('');
    } catch {
      setError('Could not save your promise. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10005] bg-black overflow-y-auto text-white antialiased animate-in fade-in duration-150">
      <div className="min-h-screen w-full max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] flex flex-col justify-between gap-6">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft size={17} />
              </button>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  Birthday Promise
                </h2>
                <p className="text-xs text-white/45 mt-0.5">
                  Time-locked note for your next birthday
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {!info ? (
            /* Missing Birthday Prompt */
            <div className="p-6 rounded-3xl bg-[#0B0B0D] border border-white/10 flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#E5C890]">
                <Cake size={20} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">Add your birthday first</h3>
                <p className="text-xs text-white/45 mt-1 leading-relaxed max-w-xs">
                  Set your birthday in your profile so bokra knows when to unlock your sealed promise.
                </p>
              </div>
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="px-5 py-2.5 rounded-xl bg-white text-black text-xs font-bold hover:bg-white/90 transition-colors cursor-pointer"
                >
                  Open Your Profile
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Countdown Time-Capsule Hero Card */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="relative p-5 rounded-3xl bg-[#0B0B0D] border border-[#E5C890]/25 overflow-hidden flex flex-col gap-4"
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-28"
                  style={{
                    background:
                      'radial-gradient(65% 80% at 50% 0%, rgba(229,200,144,0.12) 0%, rgba(0,0,0,0) 80%)',
                  }}
                />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border"
                    style={{
                      backgroundColor: 'rgba(229,200,144,0.12)',
                      borderColor: 'rgba(229,200,144,0.3)',
                      color: BIRTHDAY_GOLD,
                    }}
                  >
                    {info.isToday ? <Unlock size={11} /> : <Lock size={11} />}
                    <span>
                      {info.isToday
                        ? 'UNLOCKS TODAY'
                        : info.nextAge
                        ? `CHAPTER ${info.nextAge} CAPSULE`
                        : 'NEXT BIRTHDAY CAPSULE'}
                    </span>
                  </span>
                  <span className="text-xs font-mono text-white/50">{info.formattedDate}</span>
                </div>

                <div className="relative z-10 flex items-baseline justify-between gap-4 pt-1">
                  <div>
                    <div className="text-4xl font-mono font-bold tracking-tight text-white tabular-nums">
                      {info.isToday ? 'Today' : `${info.daysLeft}d`}
                    </div>
                    <div className="text-xs text-white/45 mt-1">
                      {info.isToday
                        ? 'Your birthday is here — open your Birthday Pass'
                        : `Until your promise opens on ${info.formattedDate}`}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-[#E5C890]/10 border border-[#E5C890]/25 flex items-center justify-center text-[#E5C890] shrink-0">
                    <Cake size={20} strokeWidth={1.7} />
                  </div>
                </div>

                {info.isToday && onOpenBirthdayCelebration && (
                  <button
                    type="button"
                    onClick={onOpenBirthdayCelebration}
                    className="relative z-10 w-full py-3 rounded-2xl text-black text-xs font-bold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer"
                    style={{ backgroundColor: BIRTHDAY_GOLD }}
                  >
                    <Sparkles size={14} />
                    <span>Open 3D Birthday Pass</span>
                  </button>
                )}
              </motion.div>

              {/* Sealed State (Strictly Locked — No Editing or Peeking) vs One-Time Editor */}
              {hasSealed ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="p-5 rounded-3xl bg-[#0B0B0D] border border-white/10 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Lock size={14} className="text-[#E5C890]" />
                      <span>Time-locked capsule</span>
                    </div>
                    {writtenDateLabel && (
                      <span className="text-[11px] font-mono text-white/40">
                        Sealed {writtenDateLabel}
                      </span>
                    )}
                  </div>

                  <div className="p-5 rounded-2xl bg-black border border-white/[0.08] flex flex-col items-center text-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-[#E5C890]/10 border border-[#E5C890]/30 flex items-center justify-center text-[#E5C890]">
                      <Lock size={16} strokeWidth={1.8} />
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {info.isToday
                        ? 'Ready to unseal today'
                        : `Locked until ${info.formattedDate}`}
                    </div>
                    <p className="text-xs text-white/45 leading-relaxed max-w-xs">
                      Your promise is sealed and cannot be viewed or edited until your birthday arrives.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-3.5 rounded-2xl bg-white hover:bg-white/90 text-black text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Check size={15} strokeWidth={2.4} />
                    <span>Done</span>
                  </button>
                </motion.div>
              ) : (
                <div className="flex flex-col gap-4">
                  {/* If a previous birthday promise already reached its unlock date, reveal it before writing the next year's promise */}
                  {hasPastUnsealed && (
                    <div className="p-4 rounded-3xl bg-[#0B0B0D] border border-[#E5C890]/30 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#E5C890]">
                        <span className="inline-flex items-center gap-1.5">
                          <Unlock size={11} />
                          <span>UNSEALED PAST PROMISE</span>
                        </span>
                        {writtenDateLabel && (
                          <span className="text-white/40">Written {writtenDateLabel}</span>
                        )}
                      </div>
                      <p className="text-sm text-white/90 leading-relaxed">
                        &ldquo;{capsule.promise}&rdquo;
                      </p>
                    </div>
                  )}

                  <form
                    onSubmit={handleSeal}
                    className="p-5 rounded-3xl bg-[#0B0B0D] border border-white/10 flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between">
                      <label htmlFor="capsule-promise" className="text-sm font-semibold text-white">
                        {hasPastUnsealed ? 'Write a new promise for next year' : 'Write to your future self'}
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-white/40">
                        {draft.length}/240
                      </span>
                    </div>

                    <textarea
                      id="capsule-promise"
                      rows={4}
                      maxLength={240}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={
                        info.nextAge
                          ? `By Chapter ${info.nextAge}, I promise myself I will...`
                          : 'By my next birthday, I promise myself I will...'
                      }
                      className="w-full p-3.5 rounded-2xl bg-black border border-white/15 focus:border-[#E5C890]/65 text-sm text-white placeholder:text-white/30 outline-none resize-none leading-relaxed transition-colors"
                    />

                    <p className="text-[11px] text-white/45 leading-relaxed">
                      Once sealed, this promise is permanently locked — you won&apos;t be able to view or edit it until {info.formattedDate}.
                    </p>

                    {error && <p className="text-xs text-red-400">{error}</p>}

                    <button
                      type="submit"
                      disabled={saving || !draft.trim()}
                      className="w-full py-3.5 rounded-2xl text-black text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-40 cursor-pointer"
                      style={{ backgroundColor: BIRTHDAY_GOLD }}
                    >
                      {saving ? (
                        <span>Sealing…</span>
                      ) : (
                        <>
                          <Lock size={14} strokeWidth={2.2} />
                          <span>Seal until {info.formattedDate}</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
