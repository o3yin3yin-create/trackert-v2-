'use client';

import React, { useEffect, useRef } from 'react';

const LOGICAL_W = 320;
const LOGICAL_H = 316;
const CX = LOGICAL_W / 2;
const CY = LOGICAL_H / 2;

const COLS = 29; // odd -> exact 180° point symmetry around MID_C = 14
const ROWS = 49; // odd -> exact 180° point symmetry around MID_R = 24
const MID_C = Math.floor(COLS / 2);
const MID_R = Math.floor(ROWS / 2);
const PITCH = 5.4;
const GRID_W = (COLS - 1) * PITCH;
const GRID_H = (ROWS - 1) * PITCH;
const OX = CX - GRID_W / 2;
const OY = CY - GRID_H / 2;

const MAX_CAPACITY_MINUTES = 60;
const FLIP_DURATION_MS = 740;

const idx = (c, r) => r * COLS + c;

// Frame F ("Open Floating Plates") chamfer-funnel dot-matrix profile:
// Tapered geometric funnel -> clean vertical upper wall -> subtle 45° top bevel
// Guaranteed monotonic <= 1-col step from neck so 0 grains ever get trapped on walls!
const HW_BY_DIST = new Int8Array(MID_R + 1);
const MASK = new Uint8Array(COLS * ROWS);
let TOP_CAPACITY = 0;

(() => {
  HW_BY_DIST[0] = 0; // single precision aperture at waist
  for (let d = 1; d <= MID_R; d++) {
    const norm = d / MID_R;
    let raw;
    if (norm < 0.65) {
      raw = Math.round((norm / 0.65) * 12);
    } else if (norm < 0.9) {
      raw = 12;
    } else {
      raw = Math.round(12 - ((norm - 0.9) / 0.1) * 2.5);
    }
    raw = Math.min(raw, HW_BY_DIST[d - 1] + 1);
    HW_BY_DIST[d] = Math.max(0, Math.min(MID_C, raw));
  }

  for (let r = 0; r < ROWS; r++) {
    const hw = HW_BY_DIST[Math.abs(r - MID_R)];
    for (let c = 0; c < COLS; c++) {
      if (Math.abs(c - MID_C) <= hw) {
        MASK[idx(c, r)] = 1;
        if (r < MID_R) TOP_CAPACITY++;
      }
    }
  }
})();

const NEIGHBORS = [
  [-1, -1], [0, -1], [1, -1],
  [-1,  0],          [1,  0],
  [-1,  1], [0,  1], [1,  1],
];

function grainsForMinutes(minutes) {
  const mins = Math.max(1, Number(minutes) || 25);
  // Proportional sand volume: 10m ~22%, 25m ~43%, 30m ~50%, 60m ~92% of upper chamber
  const frac = 0.08 + 0.84 * Math.min(1, mins / MAX_CAPACITY_MINUTES);
  return Math.max(22, Math.round(TOP_CAPACITY * frac));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export default function DotMatrixSandglass({
  initialSeconds = 25 * 60,
  remainingSeconds = 25 * 60,
  isRunning = false,
  flipSignal = 0,
  onFlipComplete,
  className = '',
}) {
  const canvasRef = useRef(null);
  const onFlipCompleteRef = useRef(onFlipComplete);
  onFlipCompleteRef.current = onFlipComplete;

  const lastFlipSignalRef = useRef(flipSignal);
  const lastInitialSecRef = useRef(initialSeconds);
  const lastRemainingPropRef = useRef(remainingSeconds);

  const simRef = useRef(null);
  if (!simRef.current) {
    simRef.current = {
      grid: new Uint8Array(COLS * ROWS),
      rollEnergy: new Uint8Array(COLS * ROWS),
      totalGrains: 0,
      initialSeconds: Math.max(1, initialSeconds),
      remainingSeconds: Math.max(0, Math.min(initialSeconds, remainingSeconds)),
      isRunning,
      smoothRemaining: Math.max(0, Math.min(initialSeconds, remainingSeconds)),
      flipActive: false,
      flipStart: 0,
      postFlipTicks: 0,
      parity: 0,
      initialized: false,
    };
  }

  // Helper: fill top & bottom chambers according to a given (initialSec, remainingSec) split
  const seedChambers = (sim, initSec, remSec) => {
    sim.grid.fill(0);
    sim.rollEnergy.fill(0);

    const total = grainsForMinutes(initSec / 60);
    sim.totalGrains = total;
    const clampedRem = Math.max(0, Math.min(initSec, remSec));
    const topTarget = initSec > 0 ? Math.round(total * (clampedRem / initSec)) : 0;
    const botTarget = Math.max(0, total - topTarget);

    // Fill top chamber from neck upward (balanced symmetric fill)
    let placedTop = 0;
    for (let r = MID_R - 1; r >= 0 && placedTop < topTarget; r--) {
      const cols = [];
      for (let c = 0; c < COLS; c++) {
        if (MASK[idx(c, r)]) cols.push(c);
      }
      if (placedTop + cols.length > topTarget) {
        cols.sort((a, b) => (Math.abs(a - MID_C) + (Math.random() - 0.5) * 3) - (Math.abs(b - MID_C) + (Math.random() - 0.5) * 3));
      }
      for (const c of cols) {
        if (placedTop >= topTarget) break;
        sim.grid[idx(c, r)] = 1;
        placedTop++;
      }
    }

    // Fill bottom chamber organically if reopening mid-session
    if (botTarget > 0) {
      let placedBot = 0;
      for (let r = ROWS - 1; r > MID_R && placedBot < botTarget; r--) {
        const cols = [];
        for (let c = 0; c < COLS; c++) {
          if (MASK[idx(c, r)]) cols.push(c);
        }
        cols.sort((a, b) => (Math.abs(a - MID_C) + (Math.random() - 0.5) * 4) - (Math.abs(b - MID_C) + (Math.random() - 0.5) * 4));
        for (const c of cols) {
          if (placedBot >= botTarget) break;
          sim.grid[idx(c, r)] = 1;
          placedBot++;
        }
      }
    }
  };

  // Sync props into simulation ref
  useEffect(() => {
    const sim = simRef.current;
    const safeInit = Math.max(1, initialSeconds);
    const safeRem = Math.max(0, Math.min(safeInit, remainingSeconds));

    const prevInit = lastInitialSecRef.current;
    const prevRem = lastRemainingPropRef.current;

    sim.initialSeconds = safeInit;
    sim.remainingSeconds = safeRem;
    sim.isRunning = isRunning;

    // Reseed when initializing for the first time, when duration preset changes,
    // or when remaining time jumps abruptly (e.g. external reset, NOT normal 1s tick or flip)
    const initChanged = safeInit !== prevInit;
    const bigExternalJump = !sim.flipActive && Math.abs(safeRem - prevRem) > 3 && !isRunning;

    if (!sim.initialized || initChanged || bigExternalJump) {
      sim.initialized = true;
      sim.smoothRemaining = safeRem;
      seedChambers(sim, safeInit, safeRem);
    } else if (Math.abs(sim.smoothRemaining - safeRem) > 1.8) {
      sim.smoothRemaining = safeRem;
    }

    lastInitialSecRef.current = safeInit;
    lastRemainingPropRef.current = safeRem;
  }, [initialSeconds, remainingSeconds, isRunning]);

  // Trigger real rotated-gravity 180° physical flip when flipSignal increments
  useEffect(() => {
    if (flipSignal !== lastFlipSignalRef.current) {
      lastFlipSignalRef.current = flipSignal;
      const sim = simRef.current;
      if (!sim.flipActive) {
        sim.flipActive = true;
        sim.flipStart = performance.now();
      }
    }
  }, [flipSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Render at slightly elevated pixel density so scaling up in Zen Mode stays razor-sharp
    const dpr = Math.min((window.devicePixelRatio || 1) * 1.4, 3.5);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    const sim = simRef.current;
    if (!sim.initialized) {
      sim.initialized = true;
      seedChambers(sim, sim.initialSeconds, sim.remainingSeconds);
    }

    const moveGrain = (a, b, energy) => {
      sim.grid[b] = sim.grid[a];
      sim.grid[a] = 0;
      sim.rollEnergy[b] = energy !== undefined ? energy : sim.rollEnergy[a];
      sim.rollEnergy[a] = 0;
    };

    const countTopGrains = () => {
      let n = 0;
      for (let r = 0; r < MID_R; r++) {
        const base = r * COLS;
        for (let c = 0; c < COLS; c++) {
          if (sim.grid[base + c] > 0) n++;
        }
      }
      return n;
    };

    // Exact 180° point-symmetric grid mirror when flip completes -> 0px visual jump!
    const commit180Flip = () => {
      const nextGrid = new Uint8Array(COLS * ROWS);
      const nextEnergy = new Uint8Array(COLS * ROWS);
      for (let r = 0; r < ROWS; r++) {
        const mr = ROWS - 1 - r;
        for (let c = 0; c < COLS; c++) {
          const v = sim.grid[idx(c, r)];
          if (v > 0) {
            const mc = COLS - 1 - c;
            nextGrid[idx(mc, mr)] = v;
            nextEnergy[idx(mc, mr)] = 2 + Math.floor(Math.random() * 2);
          }
        }
      }
      sim.grid = nextGrid;
      sim.rollEnergy = nextEnergy;
      sim.postFlipTicks = 55;

      const topNow = countTopGrains();
      let newRemaining = sim.initialSeconds;
      if (sim.totalGrains > 0) {
        if (topNow >= sim.totalGrains) newRemaining = sim.initialSeconds;
        else if (topNow <= 0) newRemaining = 0;
        else newRemaining = Math.max(1, Math.round((topNow / sim.totalGrains) * sim.initialSeconds));
      }
      sim.remainingSeconds = newRemaining;
      sim.smoothRemaining = newRemaining;
      lastRemainingPropRef.current = newRemaining;

      if (onFlipCompleteRef.current) {
        onFlipCompleteRef.current(newRemaining);
      }
    };

    // Rotated-gravity cellular automata step during 0° -> 180° flip
    const stepRotatedGravity = (rot) => {
      const gx = Math.sin(rot);
      const gy = Math.cos(rot);
      const scored = [];
      for (let i = 0; i < NEIGHBORS.length; i++) {
        const [dc, dr] = NEIGHBORS[i];
        const dot = (dc * gx + dr * gy) / Math.hypot(dc, dr);
        if (dot > 0.36) scored.push({ dc, dr, dot });
      }
      scored.sort((a, b) => b.dot - a.dot);
      if (!scored.length) return;

      const rStart = gy >= 0 ? ROWS - 1 : 0;
      const rEnd = gy >= 0 ? -1 : ROWS;
      const rStep = gy >= 0 ? -1 : 1;

      const cStart = gx >= 0 ? COLS - 1 : 0;
      const cEnd = gx >= 0 ? -1 : COLS;
      const cStep = gx >= 0 ? -1 : 1;

      const neckIdx = idx(MID_C, MID_R);

      for (let r = rStart; r !== rEnd; r += rStep) {
        for (let c = cStart; c !== cEnd; c += cStep) {
          const i = idx(c, r);
          if (sim.grid[i] === 0 || Math.random() < 0.14) continue;

          const candidates = scored.length >= 3 && Math.abs(scored[1].dot - scored[2].dot) < 0.15 && Math.random() < 0.5
            ? [scored[0], scored[2], scored[1], ...scored.slice(3)]
            : scored;

          for (let k = 0; k < candidates.length; k++) {
            const nc = c + candidates[k].dc;
            const nr = r + candidates[k].dr;
            if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
            const ni = idx(nc, nr);
            if (ni === neckIdx) continue;
            if ((r < MID_R && nr >= MID_R) || (r > MID_R && nr <= MID_R)) continue;
            if (MASK[ni] && sim.grid[ni] === 0) {
              moveGrain(i, ni, 2);
              break;
            }
          }
        }
      }
    };

    // Normal upright physics: balanced center-outward top drain (0 leftovers) + organic bottom dune
    const stepUprightPhysics = (allowNeckRelease) => {
      sim.parity ^= 1;

      if (allowNeckRelease && sim.grid[idx(MID_C, MID_R)] === 0) {
        const above = idx(MID_C, MID_R - 1);
        if (sim.grid[above] > 0) {
          moveGrain(above, idx(MID_C, MID_R), 1 + Math.floor(Math.random() * 3));
        }
      }

      // Bottom chamber — organic rolling dune
      for (let r = ROWS - 2; r >= MID_R; r--) {
        for (let sc = 0; sc < COLS; sc++) {
          const c = sim.parity ? sc : (COLS - 1 - sc);
          const i = idx(c, r);
          if (sim.grid[i] === 0) continue;

          const down = idx(c, r + 1);
          if (MASK[down] && sim.grid[down] === 0) {
            if (r > MID_R + 1 && r < ROWS - 4 && Math.random() < 0.04) {
              const jDir = Math.random() < 0.5 ? -1 : 1;
              const diag = idx(c + jDir, r + 1);
              if (c + jDir >= 0 && c + jDir < COLS && MASK[diag] && sim.grid[diag] === 0) {
                moveGrain(i, diag, sim.rollEnergy[i]);
                continue;
              }
            }
            moveGrain(i, down, sim.rollEnergy[i]);
            continue;
          }

          const dir = Math.random() < 0.5 ? 1 : -1;
          const energy = sim.rollEnergy[i];

          const tryDiag = (dc) => {
            const nc = c + dc;
            if (nc < 0 || nc >= COLS) return false;
            const ni = idx(nc, r + 1);
            if (MASK[ni] && sim.grid[ni] === 0) {
              moveGrain(i, ni, energy);
              return true;
            }
            return false;
          };

          if (Math.random() < 0.88 && (tryDiag(dir) || tryDiag(-dir))) continue;

          const tryRoll = (dc, dist, prob) => {
            const nc = c + dc * dist;
            if (nc < 0 || nc >= COLS) return false;
            for (let s = 1; s < dist; s++) {
              const side = idx(c + dc * s, r);
              if (!MASK[side] || sim.grid[side] !== 0) return false;
            }
            const land = idx(nc, r + 1);
            if (MASK[land] && sim.grid[land] === 0 && Math.random() < prob) {
              moveGrain(i, land, Math.max(0, energy - 1));
              return true;
            }
            return false;
          };

          if (tryRoll(dir, 2, 0.52) || tryRoll(-dir, 2, 0.52)) continue;
          if (energy > 0 && (tryRoll(dir, 3, 0.34) || tryRoll(-dir, 3, 0.34))) continue;

          if (energy > 1 && Math.random() < 0.35) {
            const sideC = c + dir;
            if (sideC >= 0 && sideC < COLS) {
              const si = idx(sideC, r);
              if (MASK[si] && sim.grid[si] === 0) {
                moveGrain(i, si, energy - 1);
              }
            }
          }
        }
      }

      // Top chamber — symmetric center-outward drain sweep (zero leftovers!)
      for (let r = MID_R - 1; r >= 0; r--) {
        const rowFlip = Math.random() < 0.5 ? 1 : -1;
        for (let step = 0; step < COLS; step++) {
          const offset = step === 0 ? 0 : (Math.ceil(step / 2) * (step % 2 === 1 ? rowFlip : -rowFlip));
          const c = MID_C + offset;
          if (c < 0 || c >= COLS) continue;
          const i = idx(c, r);
          if (sim.grid[i] === 0) continue;

          if (r === MID_R - 1) {
            if (c !== MID_C) {
              const inward = c < MID_C ? 1 : -1;
              const target = idx(c + inward, r);
              if (MASK[target] && sim.grid[target] === 0 && Math.random() < 0.72) {
                moveGrain(i, target, 0);
              }
            }
            continue;
          }

          const down = idx(c, r + 1);
          if (MASK[down] && sim.grid[down] === 0) {
            moveGrain(i, down, sim.rollEnergy[i]);
            continue;
          }

          const towardCenter = c < MID_C ? 1 : (c > MID_C ? -1 : (Math.random() < 0.5 ? 1 : -1));
          const d1 = Math.random() < 0.75 ? towardCenter : -towardCenter;
          const tryTop = (dc) => {
            const nc = c + dc;
            if (nc < 0 || nc >= COLS) return false;
            const ni = idx(nc, r + 1);
            if (MASK[ni] && sim.grid[ni] === 0) {
              moveGrain(i, ni, Math.max(0, sim.rollEnergy[i] - 1));
              return true;
            }
            return false;
          };

          if (tryTop(d1) || tryTop(-d1)) continue;

          if (sim.postFlipTicks > 0) {
            const d2 = Math.random() < 0.5 ? 1 : -1;
            const nc2 = c + d2 * 2;
            if (nc2 >= 0 && nc2 < COLS) {
              const s1 = idx(c + d2, r);
              const l2 = idx(nc2, r + 1);
              if (MASK[s1] && sim.grid[s1] === 0 && MASK[l2] && sim.grid[l2] === 0 && Math.random() < 0.55) {
                moveGrain(i, l2, 0);
                continue;
              }
            }
          }

          if (c !== MID_C) {
            const inIdx = idx(c + towardCenter, r);
            if (MASK[inIdx] && sim.grid[inIdx] === 0) {
              const onWall = !MASK[down];
              if (Math.random() < (onWall ? 0.65 : 0.22)) {
                moveGrain(i, inIdx, 0);
              }
            }
          }
        }
      }
    };

    let rafId = 0;
    let lastTime = performance.now();
    let physicsAccum = 0;

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth sub-second remaining tracker so drops feel fluid between 1s parent ticks
      if (sim.isRunning && !sim.flipActive) {
        sim.smoothRemaining = Math.max(0, sim.smoothRemaining - dt);
        // Gently pull toward authoritative prop if drifting
        if (Math.abs(sim.smoothRemaining - sim.remainingSeconds) > 1.2) {
          sim.smoothRemaining = sim.remainingSeconds;
        }
      } else if (!sim.flipActive) {
        sim.smoothRemaining = sim.remainingSeconds;
      }

      let rot = 0;
      if (sim.flipActive) {
        const t = (now - sim.flipStart) / FLIP_DURATION_MS;
        if (t >= 1) {
          sim.flipActive = false;
          rot = 0;
          commit180Flip();
        } else {
          rot = easeInOutCubic(Math.max(0, t)) * Math.PI;
        }
      }

      if (sim.flipActive) {
        physicsAccum += dt;
        const flipStepDt = 1 / 120;
        let guard = 0;
        while (physicsAccum >= flipStepDt && guard < 4) {
          physicsAccum -= flipStepDt;
          guard++;
          stepRotatedGravity(rot);
        }
      } else {
        const expectedTop = sim.remainingSeconds <= 0
          ? 0
          : Math.round(sim.totalGrains * (sim.smoothRemaining / Math.max(1, sim.initialSeconds)));

        physicsAccum += dt;
        const stepDt = sim.postFlipTicks > 0 ? (1 / 75) : (1 / 46);
        let guard = 0;
        while (physicsAccum >= stepDt && guard < 5) {
          physicsAccum -= stepDt;
          guard++;
          if (sim.postFlipTicks > 0) sim.postFlipTicks--;
          const topNow = countTopGrains();
          // Also allow immediate first-grain drop right after hitting Start so it feels instantly alive
          const justStarted = sim.isRunning && topNow === sim.totalGrains && sim.smoothRemaining < sim.initialSeconds - 0.15;
          const shouldRelease = (sim.isRunning && (topNow > expectedTop || justStarted)) || (sim.remainingSeconds <= 0 && topNow > 0);
          stepUprightPhysics(shouldRelease);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      ctx.save();
      if (rot !== 0) {
        ctx.translate(CX, CY);
        ctx.rotate(rot);
        ctx.translate(-CX, -CY);
      }

      // =====================================================================
      // PURE FLOATING DOT-MATRIX (No top/bottom bars — breathes in pure black)
      // =====================================================================
      // Subtle precision waist alignment ticks (brighten cleanly while running)
      ctx.strokeStyle = sim.isRunning && !sim.flipActive ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(CX - 18, CY);
      ctx.lineTo(CX - 10, CY);
      ctx.moveTo(CX + 10, CY);
      ctx.lineTo(CX + 18, CY);
      ctx.stroke();

      // =====================================================================
      // UNIFORM PURE-WHITE DOT-MATRIX SAND
      // =====================================================================
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const i = idx(c, r);
          if (!MASK[i]) continue;
          const x = OX + c * PITCH;
          const y = OY + r * PITCH;

          ctx.beginPath();
          if (sim.grid[i] > 0) {
            ctx.arc(x, y, 1.92, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
          } else {
            ctx.arc(x, y, 0.9, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          }
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{
        width: `${LOGICAL_W}px`,
        height: `${LOGICAL_H}px`,
      }}
    >
      <canvas
        ref={canvasRef}
        width={LOGICAL_W}
        height={LOGICAL_H}
        className="w-full h-full block"
        aria-label="Dot-matrix sandglass timer"
      />
    </div>
  );
}
