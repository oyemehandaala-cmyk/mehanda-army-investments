import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { playGamingSound } from '../../../lib/gamingAudio';

function createEmptyGrid() {
  return Array.from({ length: 4 }, () => Array(4).fill(0));
}

function addRandomTile(grid) {
  const empty = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return grid;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.88 ? 2 : 4;
  return next;
}

function initGrid() {
  return addRandomTile(addRandomTile(createEmptyGrid()));
}

function slideRowLeft(row) {
  const filtered = row.filter((v) => v !== 0);
  let gained = 0;
  for (let i = 0; i < filtered.length - 1; i += 1) {
    if (filtered[i] === filtered[i + 1]) {
      filtered[i] *= 2;
      gained += filtered[i];
      filtered[i + 1] = 0;
    }
  }
  const merged = filtered.filter((v) => v !== 0);
  while (merged.length < 4) merged.push(0);
  return { row: merged, gained };
}

function rotateGrid(grid, times = 1) {
  let g = grid.map((r) => [...r]);
  for (let t = 0; t < times; t += 1) {
    const next = createEmptyGrid();
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        next[c][3 - r] = g[r][c];
      }
    }
    g = next;
  }
  return g;
}

function canMoveAny(grid) {
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (grid[r][c] === 0) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

const TILE_STYLES = {
  0: 'bg-[#0C192E] text-transparent border-slate-800/80',
  2: 'bg-slate-800 text-slate-100 border-slate-600',
  4: 'bg-blue-950 text-blue-200 border-blue-700/60',
  8: 'bg-blue-700 text-white border-blue-400/50',
  16: 'bg-indigo-600 text-white border-indigo-400/50',
  32: 'bg-emerald-600 text-white border-emerald-400/50',
  64: 'bg-teal-500 text-slate-950 border-teal-300',
  128: 'bg-amber-500 text-slate-950 border-amber-300',
  256: 'bg-orange-500 text-slate-950 border-orange-300',
  512: 'bg-orange-600 text-white border-orange-300',
  1024: 'bg-yellow-400 text-slate-950 border-yellow-200',
  2048: 'bg-gradient-to-br from-amber-300 via-orange-400 to-emerald-400 text-slate-950 border-white',
};

export default function Game2048({ onGameComplete, submitting, bestScore = 0, lastResult = null }) {
  const [grid, setGrid] = useState(initGrid);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [muted, setMuted] = useState(false);
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);
  const touchStartRef = useRef(null);

  const highestTile = Math.max(...grid.flat());

  const restart = useCallback(() => {
    setGrid(initGrid());
    setScore(0);
    setMoves(0);
    setPaused(false);
    setGameOver(false);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  const move = useCallback((direction) => {
    if (paused || gameOver) return;
    const rot = direction === 'left' ? 0 : direction === 'down' ? 1 : direction === 'right' ? 2 : 3;
    const rotated = rotateGrid(grid, rot);
    let moved = false;
    let totalGain = 0;

    const slid = rotated.map((row) => {
      const res = slideRowLeft(row);
      if (res.row.some((v, idx) => v !== row[idx])) moved = true;
      totalGain += res.gained;
      return res.row;
    });

    if (!moved) return;
    playGamingSound(totalGain >= 32 ? 'bonus' : totalGain > 0 ? 'merge' : 'eat', muted);
    const restored = rotateGrid(slid, (4 - rot) % 4);
    const withNew = addRandomTile(restored);
    setGrid(withNew);
    setScore((s) => s + totalGain);
    setMoves((m) => m + 1);
    if (!canMoveAny(withNew)) {
      playGamingSound('gameover', muted);
      setGameOver(true);
    }
  }, [gameOver, grid, muted, paused]);

  useEffect(() => {
    const onKey = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move('left');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move('right');
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move('up');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move('down');
    };
    window.addEventListener('keydown', onKey, { passive: false });
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  useEffect(() => {
    if (gameOver && !submittedRef.current && !submitting) {
      submittedRef.current = true;
      onGameComplete?.({
        rawScore: score,
        won: highestTile >= 512,
        durationMs: Math.max(4000, Date.now() - startTimeRef.current),
        movesCount: Math.max(1, moves),
        telemetry: { highestTile },
      });
    }
  }, [gameOver, highestTile, moves, onGameComplete, score, submitting]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score</p>
            <p className="text-2xl font-black text-orange-400">{score}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best</p>
            <p className="text-base font-extrabold text-amber-300">{Math.max(bestScore, score)}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Peak</p>
            <p className="text-base font-extrabold text-emerald-400">{highestTile}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {moves >= 5 && !gameOver && (
            <button
              type="button"
              onClick={() => setGameOver(true)}
              className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
            >
              Finish &amp; Claim
            </button>
          )}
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

      <div
        className="relative mx-auto aspect-square w-full max-w-[340px] select-none touch-none rounded-2xl border-2 border-amber-500/30 bg-[#050D1A] p-2.5 shadow-2xl"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current || gameOver || paused) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
          else move(dy > 0 ? 'down' : 'up');
          touchStartRef.current = null;
        }}
      >
        <div className="grid h-full w-full grid-cols-4 gap-2">
          {grid.flat().map((val, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-center rounded-xl border text-lg sm:text-xl font-black transition-all duration-150 ${
                TILE_STYLES[val] || 'bg-amber-400 text-slate-950 border-white'
              }`}
            >
              {val > 0 ? val : ''}
            </div>
          ))}
        </div>

        {(paused || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-[#050D1A]/90 p-5 text-center backdrop-blur-sm">
            {gameOver ? (
              <>
                <Trophy size={32} className="mb-2 text-orange-400" />
                <h4 className="text-lg font-black text-white">Round Finished!</h4>
                <p className="mt-1 text-xs text-slate-300">
                  Score: <span className="font-bold text-orange-300">{score}</span> · Max Tile {highestTile}
                </p>
                <div className="mt-2 rounded-xl border border-slate-700/80 bg-[#0B192E] px-3 py-1.5 text-[11px] font-bold">
                  {submitting ? (
                    <span className="text-blue-300">Verifying round &amp; crediting points...</span>
                  ) : lastResult?.gameId === '2048' ? (
                    <span className="text-emerald-400">✓ Verified! +{lastResult.pointsAwarded} pts</span>
                  ) : null}
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Resume Puzzle
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto grid w-44 grid-cols-3 gap-1.5">
        <div />
        <button type="button" aria-label="Slide Up" onClick={() => move('up')} className="flex h-10 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white cursor-pointer">
          <ArrowUp size={16} />
        </button>
        <div />
        <button type="button" aria-label="Slide Left" onClick={() => move('left')} className="flex h-10 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white cursor-pointer">
          <ArrowLeft size={16} />
        </button>
        <button type="button" aria-label="Slide Down" onClick={() => move('down')} className="flex h-10 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white cursor-pointer">
          <ArrowDown size={16} />
        </button>
        <button type="button" aria-label="Slide Right" onClick={() => move('right')} className="flex h-10 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white cursor-pointer">
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
