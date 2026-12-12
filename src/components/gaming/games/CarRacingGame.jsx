import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Shield, Trophy, Volume2, VolumeX } from 'lucide-react';
import { playGamingSound } from '../../../lib/gamingAudio';

const W = 320;
const H = 380;
const LANES = [42, 114, 186, 258];

export default function CarRacingGame({ onGameComplete, submitting, bestScore = 0, lastResult = null }) {
  const [score, setScore] = useState(0);
  const [speedLevel, setSpeedLevel] = useState(1);
  const [hasShield, setHasShield] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef(null);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const stateRef = useRef({
    lane: 1,
    obstacles: [],
    pickups: [],
    roadOffset: 0,
    score: 0,
    moves: 0,
    tick: 0,
    shield: false,
  });
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const steer = useCallback((delta) => {
    if (paused || gameOver) return;
    const prev = stateRef.current.lane;
    const next = Math.max(0, Math.min(3, prev + delta));
    if (next !== prev) {
      stateRef.current.lane = next;
      stateRef.current.moves += 1;
    }
  }, [gameOver, paused]);

  const restart = useCallback(() => {
    stateRef.current = {
      lane: 1,
      obstacles: [],
      pickups: [],
      roadOffset: 0,
      score: 0,
      moves: 0,
      tick: 0,
      shield: false,
    };
    setScore(0);
    setSpeedLevel(1);
    setHasShield(false);
    setPaused(false);
    setGameOver(false);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        steer(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        steer(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [steer]);

  useEffect(() => {
    if (paused || gameOver) return undefined;
    let rafId;
    const render = () => {
      const s = stateRef.current;
      s.tick += 1;
      const lvl = 1 + Math.floor(s.score / 300);
      const speed = 3.2 + Math.min(5.2, lvl * 0.55);
      s.roadOffset = (s.roadOffset + speed * 1.4) % 40;

      if (s.tick % Math.max(22, 44 - lvl * 3) === 0) {
        const lane = Math.floor(Math.random() * 4);
        const colors = ['#EF4444', '#F97316', '#3B82F6', '#A855F7'];
        s.obstacles.push({ lane, y: -55, color: colors[lane % colors.length], h: Math.random() < 0.25 ? 58 : 46 });
      }
      if (s.tick % 95 === 0) {
        const lane = Math.floor(Math.random() * 4);
        s.pickups.push({ lane, y: -40 });
      }

      s.obstacles.forEach((o) => { o.y += speed; });
      s.pickups.forEach((p) => { p.y += speed; });

      if (s.tick % 4 === 0) {
        s.score += 3;
        setScore(s.score);
        setSpeedLevel(lvl);
      }

      const carY = H - 72;
      s.obstacles = s.obstacles.filter((o) => {
        const hit = o.lane === s.lane && o.y + o.h > carY && o.y < carY + 46;
        if (hit) {
          if (s.shield) {
            s.shield = false;
            setHasShield(false);
            s.score += 25;
            setScore(s.score);
            playGamingSound('hit', mutedRef.current);
            return false;
          }
          playGamingSound('gameover', mutedRef.current);
          setGameOver(true);
        }
        return o.y < H + 65;
      });

      s.pickups = s.pickups.filter((p) => {
        if (p.lane === s.lane && p.y + 24 > carY && p.y < carY + 46) {
          s.score += 50;
          s.shield = true;
          setHasShield(true);
          setScore(s.score);
          playGamingSound('bonus', mutedRef.current);
          return false;
        }
        return p.y < H + 40;
      });

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#071222';
        ctx.fillRect(0, 0, W, H);
        // Highway shoulders
        ctx.fillStyle = '#0B1D36';
        ctx.fillRect(0, 0, 12, H);
        ctx.fillRect(W - 12, 0, 12, H);

        ctx.strokeStyle = 'rgba(148,163,184,0.32)';
        ctx.lineWidth = 2;
        ctx.setLineDash([18, 22]);
        ctx.lineDashOffset = -s.roadOffset;
        for (const x of [88, 160, 232]) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Shield/Nitro Pickups
        for (const p of s.pickups) {
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.arc(LANES[p.lane] + 10, p.y + 12, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ECFDF5';
          ctx.fillRect(LANES[p.lane] + 8, p.y + 6, 4, 12);
          ctx.fillRect(LANES[p.lane] + 4, p.y + 10, 12, 4);
        }

        // Traffic cars
        for (const o of s.obstacles) {
          const ox = LANES[o.lane] - 6;
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(ox - 2, o.y + 6, 36, 9);
          ctx.fillRect(ox - 2, o.y + o.h - 14, 36, 9);
          ctx.fillStyle = o.color;
          ctx.fillRect(ox, o.y, 32, o.h);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(ox + 4, o.y + o.h - 18, 24, 10);
        }

        // Player race car
        const px = LANES[s.lane] - 6;
        if (s.shield) {
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 3;
          ctx.strokeRect(px - 5, carY - 5, 42, 58);
        }
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(px - 2, carY + 6, 36, 10);
        ctx.fillRect(px - 2, carY + 32, 36, 10);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(px, carY, 32, 48);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(px + 4, carY + 10, 24, 12);
        // Headlight beams
        ctx.fillStyle = 'rgba(253,224,71,0.3)';
        ctx.fillRect(px + 3, carY - 14, 7, 14);
        ctx.fillRect(px + 22, carY - 14, 7, 14);
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameOver, paused]);

  useEffect(() => {
    if (gameOver && !submittedRef.current && !submitting) {
      submittedRef.current = true;
      onGameComplete?.({
        rawScore: stateRef.current.score,
        won: stateRef.current.score >= 500,
        durationMs: Math.max(3500, Date.now() - startTimeRef.current),
        movesCount: stateRef.current.moves,
        telemetry: { peakSpeedLevel: speedLevel },
      });
    }
  }, [gameOver, onGameComplete, speedLevel, submitting]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score</p>
            <p className="text-2xl font-black text-emerald-400">{score}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best</p>
            <p className="text-base font-extrabold text-amber-300">{Math.max(bestScore, score)}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gear</p>
            <p className="text-base font-extrabold text-orange-400">Lv.{speedLevel}</p>
          </div>
          {hasShield && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-black text-emerald-300">
              <Shield size={11} /> Shield
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={muted ? 'Unmute' : 'Mute'}
            onClick={() => setMuted((m) => !m)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 cursor-pointer"
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button
            type="button"
            onClick={() => !gameOver && setPaused((p) => !p)}
            disabled={gameOver}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-1 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-300 cursor-pointer"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border-2 border-orange-500/30 bg-[#071222] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = e.clientX - rect.left;
            steer(relX < rect.width / 2 ? -1 : 1);
          }}
          className="block w-full cursor-pointer"
        />

        {(paused || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050D1A]/90 p-5 text-center backdrop-blur-sm">
            {gameOver ? (
              <>
                <Trophy size={32} className="mb-2 text-orange-400" />
                <h4 className="text-lg font-black text-white">Race Finished!</h4>
                <p className="mt-1 text-xs text-slate-300">
                  Score: <strong className="text-emerald-400">{score}</strong> · Gear Lv.{speedLevel}
                </p>
                <div className="mt-2 rounded-xl border border-slate-700/80 bg-[#0B192E] px-3 py-1.5 text-[11px] font-bold">
                  {submitting ? (
                    <span className="text-blue-300">Verifying race &amp; crediting points...</span>
                  ) : lastResult?.gameId === 'car-racing' ? (
                    <span className="text-emerald-400">✓ Verified! +{lastResult.pointsAwarded} pts</span>
                  ) : null}
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
                  >
                    Race Again
                  </button>
                </div>
              </>
            ) : (
              <button type="button" onClick={() => setPaused(false)} className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">
                Resume Race
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto flex w-60 items-center justify-center gap-4">
        <button type="button" aria-label="Steer Left" onClick={() => steer(-1)} className="flex h-12 flex-1 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-orange-500 cursor-pointer">
          <ArrowLeft size={20} />
        </button>
        <button type="button" aria-label="Steer Right" onClick={() => steer(1)} className="flex h-12 flex-1 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-orange-500 cursor-pointer">
          <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
}
