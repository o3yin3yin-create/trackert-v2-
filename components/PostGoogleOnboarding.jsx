'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Cake,
  Camera,
  Check,
  Loader2,
  Sun,
  Target,
} from 'lucide-react';
import { useAuth, useUser } from './AuthBridge';
import AvatarIcon, { AVATAR_OPTIONS } from './AvatarIcon';
import { apiFetch } from '@/lib/api';
import { compressAvatarImage } from '@/lib/compressImage';
import { HABIT_PRESETS, getLocalizedPreset } from '@/lib/habitPresets';
import { enablePushNotifications, iosNeedsHomeScreen } from '@/lib/pushClient';

const ROLES = [
  'Student',
  'Developer',
  'Designer',
  'Creator',
  'Entrepreneur',
  'Professional',
  'Other',
];

function isRealPhoto(val) {
  return typeof val === 'string' && (val.startsWith('data:') || val.startsWith('http://') || val.startsWith('https://'));
}

function isValidAvatar(val) {
  if (!val || typeof val !== 'string' || val === 'user') return false;
  if (isRealPhoto(val)) return true;
  return AVATAR_OPTIONS.includes(val);
}

export default function PostGoogleOnboarding({
  initialUsername = null,
  initialAvatar = null,
  initialMission = '',
  existingHabitsCount = 0,
  lang = 'en',
  previewMode = false,
  onSelectAvatar,
  onComplete,
}) {
  const { user } = useUser();
  const { signOut, getToken } = useAuth();

  const startingPhoto = isValidAvatar(initialAvatar) ? initialAvatar : null;

  const hasInitialUsername = Boolean(initialUsername && initialUsername.trim().length >= 4);
  const startStep = hasInitialUsername && isValidAvatar(startingPhoto) ? 2 : 1;

  const [step, setStep] = useState(startStep); // 1 | 2 | 3
  const [checking, setChecking] = useState(!previewMode && !hasInitialUsername);

  // Step 1: Identity (Mandatory Avatar/Photo + Mandatory @username)
  const [username, setUsername] = useState(initialUsername || '');
  const [photo, setPhoto] = useState(startingPhoto || null);
  const [compressing, setCompressing] = useState(false);
  const [step1Saving, setStep1Saving] = useState(false);
  const [step1Error, setStep1Error] = useState('');
  const fileInputRef = useRef(null);

  // Step 2: Rhythm & Profile (Mandatory Birthday + Mandatory Mission + Wake-up/Notify + Optional Role)
  const [birthday, setBirthday] = useState('');
  const [mission, setMission] = useState(initialMission || '');
  const [morningTime, setMorningTime] = useState('08:00');
  const [morningEnabled, setMorningEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });
  const [profileRole, setProfileRole] = useState('');
  const [step2Saving, setStep2Saving] = useState(false);
  const [step2Error, setStep2Error] = useState('');

  // Step 3: Pick starter habits (Zero cold-start!)
  const [selectedPresetIds, setSelectedPresetIds] = useState(['deep_focus', 'reading', 'workout']);
  const [finishing, setFinishing] = useState(false);

  const skipStep3 = existingHabitsCount > 0;
  const totalSteps = skipStep3 ? 2 : 3;

  // Hydrate existing DB username/privacy values on real mount
  useEffect(() => {
    if (previewMode) {
      setChecking(false);
      return;
    }
    let mounted = true;
    Promise.all([
      apiFetch('/api/user/username').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      apiFetch('/api/user/privacy').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([uData, pData]) => {
      if (!mounted) return;
      const resolvedPhoto =
        (isValidAvatar(uData?.avatar) && uData.avatar) ||
        (isValidAvatar(initialAvatar) && initialAvatar) ||
        null;
      if (resolvedPhoto) setPhoto(resolvedPhoto);

      if (uData?.username) {
        setUsername(uData.username);
        if (resolvedPhoto) {
          setStep(2);
        }
      }

      const p = pData?.privacySettings;
      if (p && typeof p === 'object') {
        if (typeof p.birthday === 'string' && p.birthday) setBirthday(p.birthday);
        if (typeof p.profileGoal === 'string' && p.profileGoal.trim()) setMission(p.profileGoal);
        if (typeof p.profileRole === 'string') setProfileRole(p.profileRole);
        if (typeof p.morningNotifyEnabled === 'boolean') setMorningEnabled(p.morningNotifyEnabled);
        if (typeof p.morningNotifyTime === 'string' && /^\d{2}:\d{2}$/.test(p.morningNotifyTime)) {
          setMorningTime(p.morningNotifyTime);
        }
      }
      setChecking(false);
    });
    return () => {
      mounted = false;
    };
  }, [previewMode, initialAvatar]);

  const cleanUsername = username.trim().toLowerCase();
  const usernameValid =
    cleanUsername.length >= 4 &&
    !/^\d+$/.test(cleanUsername) &&
    /^[a-z0-9_.]+$/.test(cleanUsername);
  const hasValidPhoto = isValidAvatar(photo);
  const canContinueStep1 = usernameValid && hasValidPhoto && !step1Saving && !compressing;

  const canContinueStep2 =
    Boolean(birthday) && Boolean(mission.trim()) && Boolean(morningTime) && !step2Saving;

  const curatedPresets = useMemo(
    () =>
      HABIT_PRESETS.map((p) => ({
        raw: p,
        localized: getLocalizedPreset(p, lang),
      })),
    [lang]
  );

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setCompressing(true);
      setStep1Error('');
      const compressed = await compressAvatarImage(file, { maxSize: 256, quality: 0.82 });
      setPhoto(compressed);
      onSelectAvatar?.(compressed);
    } catch {
      setStep1Error('Could not process that photo. Try another image.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleStep1Submit = async (e) => {
    e.preventDefault();
    if (!canContinueStep1) return;
    setStep1Error('');

    if (previewMode) {
      setStep(2);
      return;
    }

    setStep1Saving(true);
    try {
      let token = null;
      if (typeof getToken === 'function') {
        try {
          token = await getToken();
        } catch (_) {}
      }
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await apiFetch('/api/user/username', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: cleanUsername,
          avatar: photo,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStep1Error(data?.error || 'Could not save username. Try another.');
        setStep1Saving(false);
        return;
      }

      const confirmed = data?.username || cleanUsername;
      setUsername(confirmed);
      onSelectAvatar?.(photo);

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('daybase_avatar_v1', photo);
          const sessionUser = localStorage.getItem('bokra_session_user');
          if (sessionUser) {
            const parsed = JSON.parse(sessionUser);
            parsed.username = confirmed;
            parsed.avatar = photo;
            parsed.imageUrl = photo;
            localStorage.setItem('bokra_session_user', JSON.stringify(parsed));
          }
          window.dispatchEvent(new CustomEvent('bokra-avatar-updated', { detail: { avatar: photo } }));
        } catch (_) {}
      }

      apiFetch('/api/sync', {
        method: 'POST',
        body: JSON.stringify({ avatar: photo, updatedAt: Date.now() }),
      }).catch(() => {});

      setStep(2);
    } catch {
      setStep1Error('Network error. Please try again.');
    } finally {
      setStep1Saving(false);
    }
  };

  const requestMorningPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (iosNeedsHomeScreen()) return;
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
      if (res === 'granted' && !previewMode) {
        enablePushNotifications().catch(() => {});
      }
    } catch (_) {}
  };

  const handleStep2Submit = async (e) => {
    e.preventDefault();
    if (!canContinueStep2) {
      setStep2Error('Please add your birthday and main goal to continue.');
      return;
    }
    setStep2Error('');

    if (morningEnabled && notifPermission === 'default' && !previewMode) {
      requestMorningPush();
    }

    if (previewMode) {
      if (skipStep3) {
        onComplete?.({
          username: cleanUsername,
          avatar: photo,
          birthday,
          mission: mission.trim(),
          morningTime,
          morningEnabled,
          profileRole,
          starterPresets: [],
        });
      } else {
        setStep(3);
      }
      return;
    }

    setStep2Saving(true);
    try {
      const res = await apiFetch('/api/user/privacy', {
        method: 'POST',
        body: JSON.stringify({
          morningNotifyEnabled: morningEnabled,
          morningNotifyTime: morningTime,
          birthday,
          profileRole,
          profileGoal: mission.trim(),
          profileCompleted: true,
          onboardingTourCompleted: true,
        }),
      });
      if (!res.ok) {
        setStep2Error('Could not save profile. Please try again.');
        setStep2Saving(false);
        return;
      }

      if (skipStep3) {
        onComplete?.({
          username: cleanUsername,
          avatar: photo,
          birthday,
          mission: mission.trim(),
          morningTime,
          morningEnabled,
          profileRole,
          starterPresets: [],
        });
      } else {
        setStep(3);
      }
    } catch {
      setStep2Error('Network error. Please try again.');
    } finally {
      setStep2Saving(false);
    }
  };

  const togglePreset = (id) => {
    setSelectedPresetIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const finishOnboarding = (useSelected) => {
    if (finishing) return;
    setFinishing(true);
    const chosen = useSelected
      ? HABIT_PRESETS.filter((p) => selectedPresetIds.includes(p.id))
      : [];
    onComplete?.({
      username: cleanUsername,
      avatar: photo,
      birthday,
      mission: mission.trim(),
      morningTime,
      morningEnabled,
      profileRole,
      starterPresets: chosen,
    });
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <Loader2 size={22} className="animate-spin text-white/50" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col justify-between antialiased select-none">
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]">
        {/* Top Bar: Logo + 3-Dash Monochrome Progress Rail */}
        <header className="flex flex-col gap-5 mb-7">
          <div className="flex items-center justify-between">
            <img
              src="/logo-transparent.webp"
              alt="bokra"
              className="h-7 w-auto object-contain opacity-90"
            />
            <span className="text-xs font-mono tabular-nums text-white/45">
              Step {step} of {totalSteps}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {Array.from({ length: totalSteps }).map((_, idx) => {
              const stepNum = idx + 1;
              return (
                <div
                  key={stepNum}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    stepNum <= step ? 'bg-white' : 'bg-white/[0.12]'
                  }`}
                />
              );
            })}
          </div>
        </header>

        {/* STEP 1: IDENTITY (Mandatory Real Photo + @username) */}
        {step === 1 && (
          <form onSubmit={handleStep1Submit} className="flex-1 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">
                  Set up your identity
                </h1>
                <p className="text-xs text-white/50 mt-1">
                  Add your profile photo and handle so friends can find you
                </p>
              </div>

              {/* Mandatory Avatar Card: Photo Upload OR Ready-Made Icon */}
              <div className="p-5 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden shrink-0 ${
                        hasValidPhoto
                          ? 'bg-white/[0.06] border border-white/15'
                          : 'bg-black border border-dashed border-white/20'
                      }`}
                    >
                      {compressing ? (
                        <Loader2 size={18} className="animate-spin text-white/60" />
                      ) : hasValidPhoto ? (
                        isRealPhoto(photo) ? (
                          <img
                            src={photo}
                            alt="Profile"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <AvatarIcon name={photo} size={22} className="text-white" />
                        )
                      ) : (
                        <Camera size={16} strokeWidth={1.6} className="text-white/35" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-2">
                        <span>Avatar or photo</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-white/55">
                          {hasValidPhoto ? 'Ready' : 'Required'}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/45 truncate mt-0.5">
                        {hasValidPhoto
                          ? isRealPhoto(photo)
                            ? 'Photo uploaded'
                            : 'Icon selected'
                          : 'Upload a photo or pick an icon below'}
                      </p>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={compressing}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    <Camera size={13} strokeWidth={1.8} />
                    <span>{compressing ? 'Saving…' : 'Photo'}</span>
                  </button>
                </div>

                {/* Ready-Made Monochrome Icon Avatars */}
                <div className="grid grid-cols-8 gap-2 max-h-[144px] overflow-y-auto pt-3 border-t border-white/[0.08]">
                  {AVATAR_OPTIONS.filter((av) => av !== 'user').map((av) => {
                    const selected = photo === av;
                    return (
                      <button
                        key={av}
                        type="button"
                        onClick={() => {
                          setPhoto(av);
                          onSelectAvatar?.(av);
                          if (step1Error) setStep1Error('');
                        }}
                        title={av}
                        className={`aspect-square rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.04] text-white/55 border-white/[0.06] hover:text-white hover:bg-white/[0.08] hover:border-white/20'
                        }`}
                      >
                        <AvatarIcon name={av} size={16} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mandatory @username Card */}
              <div className="p-5 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="onb-username" className="text-sm font-semibold text-white">
                    Username
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-white/40">
                    {cleanUsername.length}/30
                  </span>
                </div>

                <div className="relative flex items-center">
                  <span className="absolute left-4 text-white/35 font-mono text-sm font-bold pointer-events-none">
                    @
                  </span>
                  <input
                    id="onb-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (step1Error) setStep1Error('');
                    }}
                    placeholder="username"
                    autoFocus
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={30}
                    className="w-full pl-9 pr-4 py-3 rounded-2xl bg-black border border-white/15 focus:border-white/50 text-sm font-mono font-medium text-white placeholder:text-white/25 outline-none transition-colors"
                  />
                </div>

                <p className="text-[11px] text-white/40">
                  Min 4 characters — letters, numbers, underscores or dots
                </p>

                {step1Error && (
                  <div className="p-3 rounded-xl bg-white/[0.04] border border-white/20 text-xs text-white flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0 text-white/80" />
                    <span>{step1Error}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-4">
              <button
                type="submit"
                disabled={!canContinueStep1}
                className="w-full py-4 rounded-2xl bg-white hover:bg-white/90 text-black text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:bg-white/10 disabled:text-white/30 disabled:cursor-not-allowed"
              >
                {step1Saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <span>Continue</span>
                    <ArrowRight size={16} strokeWidth={1.8} />
                  </>
                )}
              </button>

              {!previewMode && signOut && (
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="text-xs text-white/35 hover:text-white/65 py-1 transition-colors cursor-pointer"
                >
                  Sign out
                </button>
              )}
            </div>
          </form>
        )}

        {/* STEP 2: DAILY RHYTHM (Mandatory Birthday + Mandatory Mission + Wake-up + Optional Role) */}
        {step === 2 && (
          <form onSubmit={handleStep2Submit} className="flex-1 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">
                  Your daily rhythm
                </h1>
                <p className="text-xs text-white/50 mt-1">
                  Personalize your mission card, wake-up time and birthday
                </p>
              </div>

              {/* Mandatory Birthday */}
              <div className="p-4 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Cake size={16} strokeWidth={1.8} className="text-white" />
                    <label htmlFor="onb-birthday" className="text-sm font-semibold text-white">
                      Birthday
                    </label>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-white/55">
                    {birthday ? 'Set' : 'Required'}
                  </span>
                </div>
                <div className="w-full rounded-xl bg-black border border-white/10 px-3.5 py-2.5 focus-within:border-white/35 transition-colors">
                  <input
                    id="onb-birthday"
                    type="date"
                    value={birthday}
                    required
                    onChange={(e) => {
                      setBirthday(e.target.value);
                      if (step2Error) setStep2Error('');
                    }}
                    className="w-full bg-transparent border-0 p-0 text-sm font-mono text-white outline-none [color-scheme:dark]"
                  />
                </div>
              </div>

              {/* Mandatory Mission */}
              <div className="p-4 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Target size={16} strokeWidth={1.8} className="text-white" />
                    <label htmlFor="onb-mission" className="text-sm font-semibold text-white">
                      Main goal
                    </label>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.06] text-white/60">
                    Mission Card
                  </span>
                </div>
                <input
                  id="onb-mission"
                  type="text"
                  value={mission}
                  required
                  maxLength={120}
                  onChange={(e) => {
                    setMission(e.target.value);
                    if (step2Error) setStep2Error('');
                  }}
                  placeholder="e.g. Stay consistent with daily study and training"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/10 focus:border-white/35 text-sm text-white placeholder:text-white/30 outline-none transition-colors"
                />
              </div>

              {/* Wake-up Time + In-Context Notifications */}
              <div className="p-4 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sun size={16} strokeWidth={1.8} className="text-white shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Wake-up reminder</div>
                      <div className="text-[11px] text-white/45 truncate">
                        Morning check-in to start your day
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMorningEnabled((v) => !v)}
                    aria-label="Toggle morning reminder"
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      morningEnabled ? 'bg-white' : 'bg-white/15'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full transition-transform ${
                        morningEnabled ? 'translate-x-4 bg-black' : 'translate-x-0 bg-white'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-xl bg-black border border-white/10 px-3.5 py-2.5 focus-within:border-white/35 transition-colors">
                    <input
                      type="time"
                      value={morningTime}
                      required
                      onChange={(e) => setMorningTime(e.target.value)}
                      className="w-full bg-transparent border-0 p-0 text-sm font-mono text-white outline-none [color-scheme:dark]"
                    />
                  </div>
                  {notifPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={requestMorningPush}
                      className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                    >
                      <Bell size={14} strokeWidth={1.8} />
                      <span>Allow</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Role */}
              <div className="p-4 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">What you do</span>
                  <span className="text-[10px] font-mono text-white/40">Optional</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROLES.map((role) => {
                    const active = profileRole === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setProfileRole(active ? '' : role)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.04] text-white/70 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {role}
                      </button>
                    );
                  })}
                </div>
              </div>

              {step2Error && (
                <p className="text-xs text-white/75 text-center">{step2Error}</p>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              {!hasInitialUsername && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="h-12 px-4 rounded-2xl bg-white/[0.06] hover:bg-white/12 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft size={15} />
                  <span>Back</span>
                </button>
              )}
              <button
                type="submit"
                disabled={!canContinueStep2}
                className="flex-1 h-12 rounded-2xl bg-white hover:bg-white/90 text-black text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:bg-white/10 disabled:text-white/30 disabled:cursor-not-allowed"
              >
                {step2Saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <span>{skipStep3 ? 'Enter bokra' : 'Continue'}</span>
                    <ArrowRight size={16} strokeWidth={1.8} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: PICK STARTER HABITS (Zero Empty Home Screen!) */}
        {step === 3 && (
          <div className="flex-1 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-white">
                    Pick your first habits
                  </h1>
                  <p className="text-xs text-white/50 mt-1">
                    Start with a few daily anchors — edit or add more anytime
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-white/50 pt-1 shrink-0">
                  {selectedPresetIds.length} picked
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {curatedPresets.map(({ raw, localized }) => {
                  const selected = selectedPresetIds.includes(raw.id);
                  return (
                    <button
                      key={raw.id}
                      type="button"
                      onClick={() => togglePreset(raw.id)}
                      className={`p-3.5 rounded-[22px] border text-left flex flex-col justify-between gap-2.5 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white text-black border-white'
                          : 'bg-[#111113] text-white border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold leading-snug">
                          {localized.name}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-black border-black text-white'
                              : 'border-white/25 text-transparent'
                          }`}
                        >
                          <Check size={11} strokeWidth={2.6} />
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-mono ${
                          selected ? 'text-black/65' : 'text-white/40'
                        }`}
                      >
                        {localized.badgeText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="h-12 px-4 rounded-2xl bg-white/[0.06] hover:bg-white/12 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft size={15} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={finishing}
                  onClick={() => finishOnboarding(true)}
                  className="flex-1 h-12 rounded-2xl bg-white hover:bg-white/90 text-black text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {finishing ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <>
                      <span>
                        {selectedPresetIds.length > 0
                          ? `Add ${selectedPresetIds.length} & enter bokra`
                          : 'Enter bokra'}
                      </span>
                      <ArrowRight size={16} strokeWidth={1.8} />
                    </>
                  )}
                </button>
              </div>

              {selectedPresetIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => finishOnboarding(false)}
                  className="text-xs text-white/40 hover:text-white/75 py-1 transition-colors cursor-pointer"
                >
                  Skip habits and start blank
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
