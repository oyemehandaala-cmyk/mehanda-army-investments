import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Trophy } from 'lucide-react';

const W = 320;
const H = 380;
const LANES = [42, 114, 186, 258];

export default function CarRacingGame({ onGameComplete, submitting }) {
  const [score, setScore] = useState(0);
  const [speedLevel, setSpeedLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const canvasRef = useRef(null);
  const stateRef = useRef({
    lane: 1,
    obstacles: [],
    pickups: [],
    roadOffset: 0,
    score: 0,
    moves: 0,
    tick: 0,
  });
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const steer = useCallback((delta) => {
    if (paused || gameOver) return;
    stateRef.current.lane = Math.max(0, Math.min(3, stateRef.current.lane + delta));
    stateRef.current.moves += 1;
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
    };
    setScore(0);
    setSpeedLevel(1);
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
      const speed = 3.2 + Math.min(5, lvl * 0.55);
      s.roadOffset = (s.roadOffset + speed * 1.4) % 40;

      if (s.tick % Math.max(22, 44 - lvl * 3) === 0) {
        const lane = Math.floor(Math.random() * 4);
        const colors = ['#EF4444', '#F97316', '#3B82F6', '#A855F7'];
        s.obstacles.push({ lane, y: -55, color: colors[lane % colors.length] });
      }
      if (s.tick % 95 === 0) {
        const lane = Math.floor(Math.random() * 4);
        s.pickups.push({ lane, y: -40 });
      }

      s.obstacles.forEach((o) => { o.y += speed; });
      s.pickups.forEach((p) => { p.y += speed; });

      // Score ticks
      if (s.tick % 4 === 0) {
        s.score += 3;
        setScore(s.score);
        setSpeedLevel(lvl);
      }

      const carY = H - 72;
      for (const o of s.obstacles) {
        if (o.lane === s.lane && o.y + 44 > carY && o.y < carY + 46) {
          setGameOver(true);
        }
      }
      s.pickups = s.pickups.filter((p) => {
        if (p.lane === s.lane && p.y + 24 > carY && p.y < carY + 46) {
          s.score += 50;
          setScore(s.score);
          return false;
        }
        return p.y < H + 40;
      });
      s.obstacles = s.obstacles.filter((o) => o.y < H + 60);

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#071222';
        ctx.fillRect(0, 0, W, H);
        // Lane dividers
        ctx.strokeStyle = 'rgba(148,163,184,0.3)';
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

        // Pickups (Golden Nitro)
        for (const p of s.pickups) {
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.arc(LANES[p.lane] + 10, p.y + 12, 10, 0, Math.PI * 2);
          ctx.fill();
        }

        // Traffic cars
        for (const o of s.obstacles) {
          ctx.fillStyle = o.color;
          ctx.fillRect(LANES[o.lane] - 6, o.y, 32, 46);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(LANES[o.lane] - 2, o.y + 28, 24, 10);
        }

        // Player car
        const px = LANES[s.lane] - 6;
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(px, carY, 32, 48);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(px + 4, carY + 8, 24, 12);
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameOver, paused]);

  const handleSubmit = () => {
    if (submittedRef.current || submitting) return;
    submittedRef.current = true;
    onGameComplete?.({
      rawScore: stateRef.current.score,
      won: stateRef.current.score >= 500,
      durationMs: Math.max(3500, Date.now() - startTimeRef.current),
      movesCount: stateRef.current.moves,
      telemetry: { peakSpeedLevel: speedLevel },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Distance Score</p>
            <p className="text-2xl font-black text-emerald-400">{score}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gear</p>
            <p className="text-lg font-extrabold text-orange-400">Lv.{speedLevel}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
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
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050D1A]/88 p-5 text-center backdrop-blur-sm">
            {gameOver ? (
              <>
                <Trophy size={32} className="mb-2 text-orange-400" />
                <h4 className="text-lg font-black text-white">Race Finished!</h4>
                <p className="mt-1 text-xs text-slate-300">
                  Score: <strong className="text-emerald-400">{score}</strong> · Gear Lv.{speedLevel}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    disabled={submitting || submittedRef.current}
                    onClick={handleSubmit}
                    className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Verifying...' : submittedRef.current ? 'Saved' : 'Save Verified Score'}
                  </button>
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-white cursor-pointer"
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
