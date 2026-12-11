import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy } from 'lucide-react';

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
  return { ...picked, golden: Math.random() < 0.22 };
}

export default function SnakeGame({ onGameComplete, submitting }) {
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [dir, setDir] = useState(INITIAL_DIR);
  const [food, setFood] = useState(() => randomFood(INITIAL_SNAKE));
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const dirRef = useRef(INITIAL_DIR);
  const nextDirRef = useRef(INITIAL_DIR);
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);
  const touchStartRef = useRef(null);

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
    const speedMs = Math.max(85, 165 - Math.floor(score / 25) * 8);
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
          setGameOver(true);
          return prev;
        }

        const nextSnake = ate ? [head, ...prev] : [head, ...prev.slice(0, -1)];
        if (ate) {
          const pts = food.golden ? 20 : 10;
          setScore((s) => s + pts);
          setFood(randomFood(nextSnake));
        }
        return nextSnake;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [food, gameOver, paused, score]);

  const handleSubmit = () => {
    if (submittedRef.current || submitting) return;
    submittedRef.current = true;
    onGameComplete?.({
      rawScore: score,
      won: score >= 100,
      durationMs: Math.max(3000, Date.now() - startTimeRef.current),
      movesCount: moves,
      telemetry: { snakeLength: snake.length },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score</p>
            <p className="text-2xl font-black text-emerald-400">{score}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Length</p>
            <p className="text-lg font-extrabold text-white">{snake.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => !gameOver && setPaused((p) => !p)}
            disabled={gameOver}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500/25 cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Restart</span>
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
                className={`rounded-[3px] transition-colors ${
                  isHead
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                    : isBody
                      ? 'bg-emerald-600/90'
                      : isFood
                        ? food.golden
                          ? 'bg-orange-400 animate-pulse shadow-[0_0_10px_rgba(251,146,60,0.9)]'
                          : 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]'
                        : 'bg-[#0C1B33]/60'
                }`}
              />
            );
          })}
        </div>

        {(paused || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-[#050D1A]/88 p-5 text-center backdrop-blur-sm">
            {gameOver ? (
              <>
                <Trophy size={34} className="mb-2 text-orange-400" />
                <h4 className="text-lg font-black text-white">Game Over!</h4>
                <p className="mt-1 text-xs text-slate-300">
                  Final Score: <span className="font-bold text-emerald-400">{score}</span> · Length {snake.length}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    disabled={submitting || submittedRef.current}
                    onClick={handleSubmit}
                    className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-black text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Verifying...' : submittedRef.current ? 'Score Saved' : 'Save Verified Score'}
                  </button>
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 cursor-pointer"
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
