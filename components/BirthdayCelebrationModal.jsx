'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Cake, Check, LockOpen, Plane, RotateCw, Sparkles, X } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1];
const BIRTHDAY_GOLD = '#E5C890';

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 19) % 88)}%`,
  size: i % 3 === 0 ? 4 : 2.5,
  delay: (i % 6) * 0.45,
  duration: 4.5 + (i % 4) * 1.1,
}));

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1];

export default function BirthdayCelebrationModal({
  isOpen,
  onClose,
  userName = 'Explorer',
  birthday = '', // YYYY-MM-DD
  sealedCapsule = null,
  alreadyClaimed = false,
  isWearingGold = false,
  stats = { habitsCount: 0, ticketsCount: 0 },
  onClaimPass,
  onToggleBirthdayGold,
}) {
  const [intention, setIntention] = useState('');
  const [justClaimed, setJustClaimed] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isHoveringCard, setIsHoveringCard] = useState(false);

  const cardRef = useRef(null);

  // Normalized pointer coords (-0.5 .. +0.5)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const smoothX = useSpring(pointerX, { stiffness: 220, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 220, damping: 22 });

  const tiltRotateX = useTransform(smoothY, [-0.5, 0.5], [16, -16]);
  const tiltRotateY = useTransform(smoothX, [-0.5, 0.5], [-18, 18]);

  // Moving metallic foil specular sheen position
  const sheenX = useTransform(smoothX, [-0.5, 0.5], ['0%', '100%']);
  const sheenY = useTransform(smoothY, [-0.5, 0.5], ['0%', '100%']);
  const sheenBg = useTransform(
    [sheenX, sheenY],
    ([x, y]) =>
      `radial-gradient(280px circle at ${x} ${y}, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.16) 32%, transparent 65%)`
  );

  // Dynamic shadow offset opposite tilt
  const shadowX = useTransform(smoothX, [-0.5, 0.5], [18, -18]);
  const shadowY = useTransform(smoothY, [-0.5, 0.5], [26, 6]);
  const dynamicShadow = useTransform(
    [shadowX, shadowY],
    ([sx, sy]) =>
      `${sx}px ${sy}px 44px rgba(0, 0, 0, 0.72), 0 0 36px rgba(229, 200, 144, 0.16)`
  );

  const handleCardPointerMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const nx = (clientX - rect.left) / rect.width - 0.5;
    const ny = (clientY - rect.top) / rect.height - 0.5;
    pointerX.set(Math.max(-0.5, Math.min(0.5, nx)));
    pointerY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handleCardPointerLeave = () => {
    setIsHoveringCard(false);
    pointerX.set(0);
    pointerY.set(0);
  };

  const firstName = useMemo(() => {
    const clean = String(userName || 'Explorer').trim();
    return clean.split(/\s+/)[0] || 'Explorer';
  }, [userName]);

  const { yearNow, age, prevCode, nextCode, dateLabel } = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    let computedAge = null;
    if (typeof birthday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
      const birthYear = Number(birthday.slice(0, 4));
      if (birthYear > 1920 && birthYear < y) {
        computedAge = y - birthYear;
      }
    }
    return {
      yearNow: y,
      age: computedAge,
      prevCode: computedAge ? `Y${computedAge - 1}` : 'PAST',
      nextCode: computedAge ? `Y${computedAge}` : `${y}`,
      dateLabel: now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    };
  }, [birthday]);

  const claimed = alreadyClaimed || justClaimed;

  const handleClaim = () => {
    const cleanNote = intention.trim() || `Chapter ${age || yearNow} — stay consistent.`;
    const ticket = {
      id: `BDAY-${yearNow}`,
      flightNumber: `BK-${age || yearNow}`,
      callsign: `BK-${age || yearNow}`,
      airline: 'bokra Birthday Edition',
      origin: prevCode,
      originCity: age ? `Year ${age - 1}` : 'Last Chapter',
      destination: nextCode,
      destCity: age ? `Chapter ${age}` : `Chapter ${yearNow}`,
      seat: '01A',
      date: dateLabel,
      totalDistance: 365,
      totalSeconds: 365 * 3600,
      focusedSeconds: 365 * 60,
      isBirthdayEdition: true,
      intention: cleanNote,
      completedAt: Date.now(),
    };
    setJustClaimed(true);
    onClaimPass?.(ticket, cleanNote);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="fixed inset-0 z-[100300] bg-black/90 backdrop-blur-xl overflow-y-auto antialiased text-white font-sans flex items-center justify-center p-4 sm:p-6"
        >
          {/* Subtle Champagne Glow */}
          <div
            className="pointer-events-none fixed inset-0"
            style={{
              background:
                'radial-gradient(55% 45% at 50% 25%, rgba(229,200,144,0.16) 0%, rgba(229,200,144,0.03) 45%, rgba(0,0,0,0) 75%)',
            }}
          />

          {/* Quiet Floating Champagne Light Motes */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden">
            {PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ y: '105vh', opacity: 0 }}
                animate={{ y: '-10vh', opacity: [0, 0.75, 0] }}
                transition={{
                  duration: p.duration,
                  delay: p.delay,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                style={{
                  left: p.left,
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.id % 2 === 0 ? BIRTHDAY_GOLD : '#FFFFFF',
                }}
                className="absolute rounded-full"
              />
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="relative z-10 w-full max-w-md rounded-[28px] bg-[#0B0B0D] border border-white/[0.12] p-5 sm:p-6 flex flex-col gap-5 shadow-[0_32px_90px_rgba(0,0,0,0.95)]"
          >
            {/* Top Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border mb-2.5"
                  style={{
                    backgroundColor: 'rgba(229,200,144,0.12)',
                    borderColor: 'rgba(229,200,144,0.3)',
                    color: BIRTHDAY_GOLD,
                  }}
                >
                  <Cake size={11} strokeWidth={2} />
                  <span>{age ? `CHAPTER ${age} · BIRTHDAY EDITION` : `BIRTHDAY EDITION · ${yearNow}`}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  Happy Birthday, {firstName}.
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Unsealed Promise from Past Self (if user sealed a Birthday Time Capsule earlier!) */}
            {sealedCapsule?.promise && (
              <div className="p-4 rounded-2xl bg-black/80 border border-[#E5C890]/30 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#E5C890]">
                  <span className="inline-flex items-center gap-1.5">
                    <LockOpen size={11} />
                    <span>UNSEALED PROMISE FROM YOUR PAST SELF</span>
                  </span>
                  {sealedCapsule.writtenAt && (
                    <span className="text-white/40">
                      {new Date(sealedCapsule.writtenAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                  &ldquo;{sealedCapsule.promise}&rdquo;
                </p>
              </div>
            )}

            {/* =============================================================== */}
            {/* TRUE 3D METALLIC FOIL FLIP BOARDING PASS                        */}
            {/* =============================================================== */}
            <div
              className="relative w-full select-none"
              style={{ perspective: '1100px' }}
            >
              <motion.div
                ref={cardRef}
                onMouseEnter={() => setIsHoveringCard(true)}
                onMouseMove={handleCardPointerMove}
                onMouseLeave={handleCardPointerLeave}
                onTouchMove={handleCardPointerMove}
                onTouchEnd={handleCardPointerLeave}
                onClick={() => setIsFlipped((f) => !f)}
                animate={
                  !isHoveringCard
                    ? {
                        rotateY: isFlipped ? [175, 185, 175] : [-6, 6, -6],
                        rotateX: [2.5, -2.5, 2.5],
                      }
                    : {
                        rotateY: isFlipped ? 180 : 0,
                      }
                }
                transition={
                  !isHoveringCard
                    ? {
                        rotateY: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
                        rotateX: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' },
                      }
                    : { type: 'spring', stiffness: 180, damping: 20 }
                }
                style={{
                  transformStyle: 'preserve-3d',
                  cursor: 'pointer',
                }}
                className="relative w-full"
              >
                {/* Inner Pointer-Tilt Wrapper */}
                <motion.div
                  style={{
                    rotateX: isHoveringCard ? tiltRotateX : 0,
                    rotateY: isHoveringCard ? tiltRotateY : 0,
                    transformStyle: 'preserve-3d',
                    boxShadow: dynamicShadow,
                  }}
                  className="relative w-full min-h-[196px] rounded-[22px]"
                >
                  {/* ---------------- FRONT FACE (CHAMPAGNE GOLD FOIL) ---------------- */}
                  <div
                    className="absolute inset-0 rounded-[22px] p-5 text-[#111113] flex flex-col justify-between overflow-hidden border border-[#FFF3D6]/60"
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transformStyle: 'preserve-3d',
                      background:
                        'linear-gradient(135deg, #F8E8C8 0%, #E5C890 48%, #CBA563 100%)',
                    }}
                  >
                    {/* Brushed metallic micro-grain lines */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-[0.14]"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(115deg, rgba(255,255,255,0.45) 0px, rgba(255,255,255,0.45) 1px, transparent 1px, transparent 6px)',
                      }}
                    />

                    {/* Reactive Specular Light Reflection */}
                    <motion.div
                      className="pointer-events-none absolute inset-0 mix-blend-overlay"
                      style={{ background: sheenBg }}
                    />

                    {/* Ambient Automated Diagonal Foil Sweep */}
                    <motion.div
                      animate={{ x: ['-130%', '230%'] }}
                      transition={{ duration: 4.8, repeat: Infinity, repeatDelay: 2.2, ease: EASE }}
                      className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-20 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                    />

                    {/* Top Row (Elevated in 3D Z-space) */}
                    <div
                      className="relative z-10 flex items-center justify-between text-[10px] font-mono font-bold text-black/65"
                      style={{ transform: 'translateZ(18px)' }}
                    >
                      <span>BOKRA AIR · FIRST CLASS</span>
                      <span className="inline-flex items-center gap-1">
                        <span>SEAT 01A</span>
                        <RotateCw size={10} className="opacity-60" />
                      </span>
                    </div>

                    {/* Center Route (Highest 3D Parallax Layer) */}
                    <div
                      className="relative z-10 flex items-center justify-between gap-3 my-2"
                      style={{ transform: 'translateZ(30px)' }}
                    >
                      <div>
                        <div className="text-3xl font-mono font-black tracking-tight leading-none drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]">
                          {prevCode}
                        </div>
                        <div className="text-[10px] font-semibold text-black/55 mt-1">
                          {age ? `Year ${age - 1}` : 'Previous'}
                        </div>
                      </div>

                      <div className="flex-1 flex items-center gap-2 px-1">
                        <div className="h-px flex-1 bg-black/30" />
                        <div className="w-7 h-7 rounded-full bg-black/10 border border-black/15 flex items-center justify-center">
                          <Plane size={14} strokeWidth={2.2} className="text-black" />
                        </div>
                        <div className="h-px flex-1 border-t border-dashed border-black/35" />
                      </div>

                      <div className="text-right">
                        <div className="text-3xl font-mono font-black tracking-tight leading-none drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]">
                          {nextCode}
                        </div>
                        <div className="text-[10px] font-semibold text-black/55 mt-1">
                          {age ? `Chapter ${age}` : `Chapter ${yearNow}`}
                        </div>
                      </div>
                    </div>

                    {/* Perforated Tear Line & Footer */}
                    <div
                      className="relative z-10 border-t border-dashed border-black/25 pt-3 flex items-center justify-between text-[11px] font-mono"
                      style={{ transform: 'translateZ(16px)' }}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="text-[9px] text-black/50 block">INTENTION</span>
                        <span className="font-bold text-black truncate block max-w-[195px]">
                          {intention.trim() || `Make Chapter ${age || yearNow} unforgettable`}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[9px] text-black/50 block">ISSUED</span>
                        <span className="font-bold text-black">{dateLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* ---------------- BACK FACE (MATTE OBSIDIAN & GOLD FOIL) ---------------- */}
                  <div
                    className="absolute inset-0 rounded-[22px] p-5 text-white flex flex-col justify-between overflow-hidden border border-[#E5C890]/40"
                    style={{
                      transform: 'rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transformStyle: 'preserve-3d',
                      background:
                        'linear-gradient(145deg, #161518 0%, #09090B 60%, #14120E 100%)',
                    }}
                  >
                    <motion.div
                      className="pointer-events-none absolute inset-0"
                      style={{ background: sheenBg, opacity: 0.35 }}
                    />

                    <div
                      className="relative z-10 flex items-center justify-between"
                      style={{ transform: 'translateZ(18px)' }}
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src="/logo-transparent.webp"
                          alt="bokra"
                          className="h-5 w-auto object-contain opacity-90"
                        />
                        <span className="text-[10px] font-mono tracking-wider text-[#E5C890]">
                          KEEPSAKE EDITION
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-white/45 inline-flex items-center gap-1">
                        <RotateCw size={10} /> Flip
                      </span>
                    </div>

                    <div
                      className="relative z-10 grid grid-cols-3 gap-2 py-2"
                      style={{ transform: 'translateZ(24px)' }}
                    >
                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                        <div className="text-[9px] font-mono text-white/40">PASSENGER</div>
                        <div className="text-xs font-bold text-white truncate mt-0.5">{firstName}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                        <div className="text-[9px] font-mono text-white/40">HABITS</div>
                        <div className="text-xs font-mono font-bold text-[#E5C890] mt-0.5">
                          {stats.habitsCount} active
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                        <div className="text-[9px] font-mono text-white/40">FLIGHTS</div>
                        <div className="text-xs font-mono font-bold text-[#E5C890] mt-0.5">
                          {stats.ticketsCount + (justClaimed ? 1 : 0)} total
                        </div>
                      </div>
                    </div>

                    {/* Gold Foil Barcode Strip */}
                    <div
                      className="relative z-10 flex items-end justify-between gap-3 pt-2 border-t border-white/[0.08]"
                      style={{ transform: 'translateZ(14px)' }}
                    >
                      <div className="flex items-stretch gap-[2px] h-6">
                        {BARCODE_WIDTHS.map((w, idx) => (
                          <span
                            key={idx}
                            style={{ width: `${w}px`, backgroundColor: BIRTHDAY_GOLD }}
                            className="h-full rounded-[1px] opacity-80"
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-mono text-white/45 shrink-0">
                        BK-{yearNow}-01A
                      </span>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </div>

            {/* Personal Year-Ahead Intention Input (before claiming) */}
            {!claimed && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="bday-intention" className="text-xs font-medium text-white/70">
                  Stamp one intention on your 3D pass
                </label>
                <input
                  id="bday-intention"
                  type="text"
                  maxLength={70}
                  value={intention}
                  onChange={(e) => setIntention(e.target.value)}
                  placeholder={`One promise for Chapter ${age || yearNow}...`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 focus:border-[#E5C890]/70 text-xs sm:text-sm text-white placeholder:text-white/30 outline-none transition-colors"
                />
              </div>
            )}

            {/* Bonus Gift 2: Exclusive Birthday Champagne Theme Toggle */}
            <button
              type="button"
              onClick={() => onToggleBirthdayGold?.(!isWearingGold)}
              className="w-full px-4 py-3 rounded-2xl bg-black border border-white/10 hover:border-white/20 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-6 h-6 rounded-full border border-white/25 shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: BIRTHDAY_GOLD }}
                >
                  {isWearingGold && <Check size={12} strokeWidth={3} className="text-black" />}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    Wear Champagne Gold accent today
                  </div>
                  <div className="text-[11px] text-white/45 truncate">
                    Limited birthday finish for your Mission Card
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.08] text-white/75 shrink-0">
                {isWearingGold ? 'Active' : 'Try on'}
              </span>
            </button>

            {/* Primary Claim Action */}
            <div className="flex flex-col gap-2">
              {claimed ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3.5 rounded-2xl bg-white text-black text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition-colors cursor-pointer"
                >
                  <Check size={16} strokeWidth={2.5} />
                  <span>Stamped in Boarding Pass Vault · Enter bokra</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClaim}
                  className="w-full py-3.5 rounded-2xl text-black text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 active:scale-[0.99] cursor-pointer"
                  style={{ backgroundColor: BIRTHDAY_GOLD }}
                >
                  <Sparkles size={15} strokeWidth={2.2} />
                  <span>Stamp Birthday Pass to Vault</span>
                </button>
              )}
              <div className="text-[11px] font-mono text-white/35 text-center">
                Tap card to flip 3D · {stats.habitsCount} active habits ·{' '}
                {stats.ticketsCount + (justClaimed ? 1 : 0)} passes
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
