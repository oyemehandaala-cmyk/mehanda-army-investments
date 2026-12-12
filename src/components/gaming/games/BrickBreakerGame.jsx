import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { playGamingSound } from '../../../lib/gamingAudio';

const W = 340;
const H = 360;
const PADDLE_W = 74;
const PADDLE_H = 12;
const BALL_R = 7;

function createBricks() {
  const rows = 5;
  const cols = 7;
  const bricks = [];
  const colors = ['#F59E0B', '#F97316', '#3B82F6', '#10B981', '#6366F1'];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      bricks.push({
        x: 14 + c * 45,
        y: 24 + r * 22,
        w: 40,
        h: 15,
        hp: r === 0 ? 2 : 1,
        alive: true,
        color: colors[r % colors.length],
        pts: (rows - r) * 15,
      });
    }
  }
  return bricks;
}

export default function BrickBreakerGame({ onGameComplete, submitting, bestScore = 0, lastResult = null }) {
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef(null);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const stateRef = useRef({
    paddleX: (W - PADDLE_W) / 2,
    ballX: W / 2,
    ballY: H - 45,
    vx: 2.9,
    vy: -3.3,
    bricks: createBricks(),
    score: 0,
    lives: 3,
    hits: 0,
    leftPressed: false,
    rightPressed: false,
  });
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const restart = useCallback(() => {
    stateRef.current = {
      paddleX: (W - PADDLE_W) / 2,
      ballX: W / 2,
      ballY: H - 45,
      vx: 2.9,
      vy: -3.3,
      bricks: createBricks(),
      score: 0,
      lives: 3,
      hits: 0,
      leftPressed: false,
      rightPressed: false,
    };
    setScore(0);
    setLives(3);
    setPaused(false);
    setGameOver(false);
    setWon(false);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  useEffect(() => {
    const down = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.leftPressed = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.rightPressed = true;
    };
    const up = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.leftPressed = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.rightPressed = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (paused || gameOver) return undefined;
    let rafId;
    const render = () => {
      const s = stateRef.current;
      if (s.leftPressed) s.paddleX = Math.max(0, s.paddleX - 5.6);
      if (s.rightPressed) s.paddleX = Math.min(W - PADDLE_W, s.paddleX + 5.6);

      s.ballX += s.vx;
      s.ballY += s.vy;

      if (s.ballX - BALL_R < 0 || s.ballX + BALL_R > W) {
        s.vx = -s.vx;
        playGamingSound('hit', mutedRef.current);
      }
      if (s.ballY - BALL_R < 0) {
        s.vy = -s.vy;
        playGamingSound('hit', mutedRef.current);
      }

      if (
        s.ballY + BALL_R >= H - 22 &&
        s.ballY + BALL_R <= H - 8 &&
        s.ballX >= s.paddleX &&
        s.ballX <= s.paddleX + PADDLE_W &&
        s.vy > 0
      ) {
        const hitNorm = ((s.ballX - (s.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2)) * 3.8;
        s.vx = hitNorm || s.vx;
        s.vy = -Math.abs(s.vy);
        s.hits += 1;
        playGamingSound('hit', mutedRef.current);
      }

      for (const b of s.bricks) {
        if (!b.alive) continue;
        if (s.ballX + BALL_R > b.x && s.ballX - BALL_R < b.x + b.w && s.ballY + BALL_R > b.y && s.ballY - BALL_R < b.y + b.h) {
          b.hp -= 1;
          if (b.hp <= 0) b.alive = false;
          s.vy = -s.vy;
          s.score += b.pts;
          s.hits += 1;
          setScore(s.score);
          playGamingSound(b.alive ? 'hit' : 'eat', mutedRef.current);
          break;
        }
      }

      if (s.bricks.every((b) => !b.alive)) {
        playGamingSound('win', mutedRef.current);
        setWon(true);
        setGameOver(true);
      }

      if (s.ballY - BALL_R > H) {
        s.lives -= 1;
        setLives(s.lives);
        playGamingSound('gameover', mutedRef.current);
        if (s.lives <= 0) {
          setGameOver(true);
        } else {
          s.ballX = W / 2;
          s.ballY = H - 45;
          s.vx = 2.9;
          s.vy = -3.3;
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#050D1A';
        ctx.fillRect(0, 0, W, H);
        for (const b of s.bricks) {
          if (!b.alive) continue;
          ctx.fillStyle = b.hp > 1 ? '#E2E8F0' : b.color;
          ctx.fillRect(b.x, b.y, b.w, b.h);
          if (b.hp > 1) {
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
          }
        }
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(s.paddleX, H - 20, PADDLE_W, PADDLE_H);
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, BALL_R, 0, Math.PI * 2);
        ctx.fillStyle = '#FBBF24';
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameOver, paused]);

  const movePaddlePointer = (clientX) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || paused || gameOver) return;
    const relX = ((clientX - rect.left) / rect.width) * W;
    stateRef.current.paddleX = Math.max(0, Math.min(W - PADDLE_W, relX - PADDLE_W / 2));
  };

  useEffect(() => {
    if (gameOver && !submittedRef.current && !submitting) {
      submittedRef.current = true;
      onGameComplete?.({
        rawScore: stateRef.current.score,
        won,
        durationMs: Math.max(3500, Date.now() - startTimeRef.current),
        movesCount: stateRef.current.hits,
        telemetry: { livesRemaining: stateRef.current.lives, cleared: won },
      });
    }
  }, [gameOver, onGameComplete, submitting, won]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score</p>
            <p className="text-2xl font-black text-orange-400">{score}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best</p>
            <p className="text-base font-extrabold text-blue-300">{Math.max(bestScore, score)}</p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lives</p>
            <p className="text-base font-extrabold text-emerald-400">{'❤️'.repeat(Math.max(0, lives)) || '0'}</p>
          </div>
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

      <div className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-2xl border-2 border-blue-500/30 bg-[#050D1A] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => movePaddlePointer(e.clientX)}
          onTouchMove={(e) => movePaddlePointer(e.touches[0].clientX)}
          className="block w-full touch-none"
        />

        {(paused || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050D1A]/90 p-5 text-center backdrop-blur-sm">
            {gameOver ? (
              <>
                <Trophy size={32} className="mb-2 text-orange-400" />
                <h4 className="text-lg font-black text-white">{won ? 'All Bricks Cleared!' : 'Game Over!'}</h4>
                <p className="mt-1 text-xs text-slate-300">Verified Score: <strong className="text-emerald-400">{score}</strong></p>
                <div className="mt-2 rounded-xl border border-slate-700/80 bg-[#0B192E] px-3 py-1.5 text-[11px] font-bold">
                  {submitting ? (
                    <span className="text-blue-300">Verifying round &amp; crediting points...</span>
                  ) : lastResult?.gameId === 'brick-breaker' ? (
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
              <button type="button" onClick={() => setPaused(false)} className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">
                Resume Brick Breaker
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto flex w-60 items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Paddle Left"
          onPointerDown={() => { stateRef.current.leftPressed = true; }}
          onPointerUp={() => { stateRef.current.leftPressed = false; }}
          onPointerLeave={() => { stateRef.current.leftPressed = false; }}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-blue-600 cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Paddle Right"
          onPointerDown={() => { stateRef.current.rightPressed = true; }}
          onPointerUp={() => { stateRef.current.rightPressed = false; }}
          onPointerLeave={() => { stateRef.current.rightPressed = false; }}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-700 bg-[#0D1E38] text-white active:bg-blue-600 cursor-pointer"
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
