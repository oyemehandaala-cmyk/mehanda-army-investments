import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { playGamingSound } from '../../../lib/gamingAudio';

const GRID_SIZE = 16;
const INITIAL_SNAKE = [
  { x: 8, y: 8 },
  { x: 7, y: 8 },
  { x: 6, y: 8 },
];
const INITIAL_DIR = { x: 1, y: 0 };

function randomFood(snake) {
  const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
  const free = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0, golden: false };
  const picked = free[Math.floor(Math.random() * free.length)];
  return { ...picked, golden: Math.random() < 0.24 };
}

export default function SnakeGame({ onGameComplete, submitting, bestScore = 0, lastResult = null }) {
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [dir, setDir] = useState(INITIAL_DIR);
  const [food, setFood] = useState(() => randomFood(INITIAL_SNAKE));
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [muted, setMuted] = useState(false);

  const dirRef = useRef(INITIAL_DIR);
  const nextDirRef = useRef(INITIAL_DIR);
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);
  const touchStartRef = useRef(null);

  const speedMultiplier = (1 + Math.min(1, Math.floor(score / 40) * 0.12)).toFixed(1);

  const changeDirection = useCallback((nx, ny) => {
    const cur = dirRef.current;
    if (cur.x + nx === 0 && cur.y + ny === 0) return;
    nextDirRef.current = { x: nx, y: ny };
    setDir({ x: nx, y: ny });
    setMoves((m) => m + 1);
  }, []);

  const restart = useCallback(() => {
    setSnake(INITIAL_SNAKE);
    setDir(INITIAL_DIR);
    dirRef.current = INITIAL_DIR;
    nextDirRef.current = INITIAL_DIR;
    setFood(randomFood(INITIAL_SNAKE));
    setScore(0);
    setMoves(0);
    setPaused(false);
    setGameOver(false);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        if (!gameOver) setPaused((p) => !p);
        return;
      }
      if (gameOver || paused) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') changeDirection(0, -1);
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') changeDirection(0, 1);
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') changeDirection(-1, 0);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') changeDirection(1, 0);
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [changeDirection, gameOver, paused]);

  useEffect(() => {
    if (paused || gameOver) return undefined;
    const speedMs = Math.max(82, 165 - Math.floor(score / 25) * 8);
    const timer = window.setInterval(() => {
      setSnake((prev) => {
        const activeDir = nextDirRef.current;
        dirRef.current = activeDir;
        const head = { x: prev[0].x + activeDir.x, y: prev[0].y + activeDir.y };

        const hitWall = head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE;
        const ate = head.x === food.x && head.y === food.y;
        const bodyToCheck = ate ? prev : prev.slice(0, -1);
        const hitSelf = bodyToCheck.some((seg) => seg.x === head.x && seg.y === head.y);

        if (hitWall || hitSelf) {
          playGamingSound('gameover', muted);
          setGameOver(true);
          return prev;
        }

        const nextSnake = ate ? [head, ...prev] : [head, ...prev.slice(0, -1)];
        if (ate) {
          const pts = food.golden ? 20 : 10;
          playGamingSound(food.golden ? 'bonus' : 'eat', muted);
          setScore((s) => s + pts);
          setFood(randomFood(nextSnake));
        }
        return nextSnake;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [food, gameOver, muted, paused, score]);

  const submitNow = useCallback(() => {
    if (submittedRef.current || submitting) return;
    submittedRef.current = true;
    onGameComplete?.({
      rawScore: score,
      won: score >= 100,
      durationMs: Math.max(3000, Date.now() - startTimeRef.current),
      movesCount: moves,
      telemetry: { snakeLength: snake.length },
    });
  }, [moves, onGameComplete, score, snake.length, submitting]);

  // Auto-submit verified score once when round finishes
  useEffect(() => {
    if (gameOver && !submittedRef.current) {
      submitNow();
    }
  }, [gameOver, submitNow]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score</p>
            <p className="text-2xl font-black text-emerald-400">{score}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best</p>
            <p className="text-base font-extrabold text-orange-300">{Math.max(bestScore, score)}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Speed</p>
            <p className="text-base font-extrabold text-blue-300">{speedMultiplier}x</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
            onClick={() => setMuted((m) => !m)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button
            type="button"
            onClick={() => !gameOver && setPaused((p) => !p)}
            disabled={gameOver}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-1 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500/25 cursor-pointer"
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">Restart</span>
          </button>
        </div>
      </div>

      <div
        className="relative mx-auto aspect-square w-full max-w-[360px] select-none touch-none rounded-2xl border-2 border-blue-500/30 bg-[#050D1A] p-2 shadow-2xl"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current || gameOver || paused) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) changeDirection(dx > 0 ? 1 : -1, 0);
          else changeDirection(0, dy > 0 ? 1 : -1);
          touchStartRef.current = null;
        }}
      >
        <div
          className="grid h-full w-full gap-0.5"
          style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
            const x = idx % GRID_SIZE;
            const y = Math.floor(idx / GRID_SIZE);
            const snakeIdx = snake.findIndex((s) => s.x === x && s.y === y);
            const isHead = snakeIdx === 0;
            const isBody = snakeIdx > 0;
            const isFood = food.x === x && food.y === y;
            return (
              <div
                key={idx}
                className={`relative rounded-[4px] transition-colors ${
                  isHead
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                    : isBody
                      ? 'bg-emerald-600/90'
                      : isFood
                        ? food.golden
                          ? 'bg-orange-400 rounded-full animate-pulse shadow-[0_0_12px_rgba(251,146,60,0.95)]'
                          : 'bg-blue-400 rounded-full shadow-[0_0_8px_rgba(96,165,250,0.85)]'
                        : 'bg-[#0C1B33]/60'
                }`}
              >
                {isHead && (
                  <span className="absolute inset-0 flex items-center justify-center gap-0.5">
                    <span className="h-1 w-1 rounded-full bg-slate-950" />
                    <span className="h-1 w-1 rounded-full bg-slate-950" />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {(paused || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-[#050D1A]/90 p-5 text-center backdrop-blur-sm">
            {gameOver ? (
              <>
                <Trophy size={34} className="mb-2 text-orange-400" />
                <h4 className="text-lg font-black text-white">Game Over!</h4>
                <p className="mt-1 text-xs text-slate-300">
                  Final Score: <span className="font-bold text-emerald-400">{score}</span> · Length {snake.length}
                </p>
                <div className="mt-3 rounded-xl border border-slate-700/80 bg-[#0B192E] px-3.5 py-2 text-[11px]">
                  {submitting ? (
                    <span className="text-blue-300 font-bold">Verifying round &amp; crediting points...</span>
                  ) : lastResult?.gameId === 'snake' ? (
                    <span className="text-emerald-300 font-bold">
                      ✓ Verified! +{lastResult.pointsAwarded} pts · Score {lastResult.gamingScore}
                    </span>
                  ) : (
                    <span className="text-slate-300">Score submitted</span>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-base font-black text-white">Game Paused</p>
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="mt-3 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                >
                  Resume Game
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Mobile Touch D-Pad */}
      <div className="mx-auto grid w-44 grid-cols-3 gap-1.5 sm:w-48">
        <div />
        <button
          type="button"
          aria-label="Move Up"
          onClick={() => !paused && !gameOver && changeDirection(0, -1)}
          className="flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-emerald-600 cursor-pointer"
        >
          <ArrowUp size={18} />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Left"
          onClick={() => !paused && !gameOver && changeDirection(-1, 0)}
          className="flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-emerald-600 cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Move Down"
          onClick={() => !paused && !gameOver && changeDirection(0, 1)}
          className="flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-emerald-600 cursor-pointer"
        >
          <ArrowDown size={18} />
        </button>
        <button
          type="button"
          aria-label="Move Right"
          onClick={() => !paused && !gameOver && changeDirection(1, 0)}
          className="flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-emerald-600 cursor-pointer"
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
