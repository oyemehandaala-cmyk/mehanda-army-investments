import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { playGamingSound } from '../../../lib/gamingAudio';

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(board) {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every(Boolean)) return { winner: 'DRAW', line: [] };
  return null;
}

function minimax(board, isMaximizing, depth) {
  const outcome = checkWinner(board);
  if (outcome?.winner === 'O') return 10 - depth;
  if (outcome?.winner === 'X') return depth - 10;
  if (outcome?.winner === 'DRAW') return 0;

  let best = isMaximizing ? -Infinity : Infinity;
  for (let i = 0; i < 9; i += 1) {
    if (board[i]) continue;
    board[i] = isMaximizing ? 'O' : 'X';
    const score = minimax(board, !isMaximizing, depth + 1);
    board[i] = null;
    best = isMaximizing ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function chooseAiMove(board, difficulty) {
  const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (empty.length === 0) return -1;

  if (difficulty === 'easy' && Math.random() < 0.65) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  // Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'O';
    if (checkWinner(copy)?.winner === 'O') return idx;
  }
  // Block X win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'X';
    if (checkWinner(copy)?.winner === 'X') return idx;
  }
  if (difficulty === 'pro') {
    let bestScore = -Infinity;
    let bestMoves = [];
    for (const idx of empty) {
      const copy = [...board];
      copy[idx] = 'O';
      const val = minimax(copy, false, 0);
      if (val > bestScore) {
        bestScore = val;
        bestMoves = [idx];
      } else if (val === bestScore) {
        bestMoves.push(idx);
      }
    }
    if (bestMoves.length > 0) return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }
  if (difficulty === 'medium' && Math.random() < 0.35) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  if (!board[4]) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !board[i]);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[0];
}

export default function TicTacToeGame({ onGameComplete, submitting, lastResult = null }) {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [difficulty, setDifficulty] = useState('medium');
  const [paused, setPaused] = useState(false);
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState(null);
  const [tally, setTally] = useState({ wins: 0, draws: 0, losses: 0 });
  const [muted, setMuted] = useState(false);
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const restart = useCallback(() => {
    setBoard(Array(9).fill(null));
    setMoves(0);
    setResult(null);
    setPaused(false);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  const handleCellClick = useCallback((idx) => {
    if (paused || result || board[idx]) return;
    const afterPlayer = [...board];
    afterPlayer[idx] = 'X';
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    playGamingSound('eat', muted);

    const playerOutcome = checkWinner(afterPlayer);
    if (playerOutcome) {
      setBoard(afterPlayer);
      setResult(playerOutcome);
      setTally((t) => ({
        ...t,
        wins: t.wins + (playerOutcome.winner === 'X' ? 1 : 0),
        draws: t.draws + (playerOutcome.winner === 'DRAW' ? 1 : 0),
      }));
      playGamingSound(playerOutcome.winner === 'X' ? 'win' : 'gameover', muted);
      return;
    }

    const aiIdx = chooseAiMove(afterPlayer, difficulty);
    if (aiIdx >= 0) {
      afterPlayer[aiIdx] = 'O';
    }
    setBoard(afterPlayer);
    const aiOutcome = checkWinner(afterPlayer);
    if (aiOutcome) {
      setResult(aiOutcome);
      setTally((t) => ({
        ...t,
        draws: t.draws + (aiOutcome.winner === 'DRAW' ? 1 : 0),
        losses: t.losses + (aiOutcome.winner === 'O' ? 1 : 0),
      }));
      playGamingSound(aiOutcome.winner === 'O' ? 'gameover' : 'bonus', muted);
    }
  }, [board, difficulty, moves, muted, paused, result]);

  useEffect(() => {
    const onKey = (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 9) {
        e.preventDefault();
        handleCellClick(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCellClick]);

  const roundScore = !result
    ? 0
    : result.winner === 'X'
      ? difficulty === 'pro' ? 220 : difficulty === 'medium' ? 150 : 100
      : result.winner === 'DRAW'
        ? difficulty === 'pro' ? 85 : 55
        : 20;

  useEffect(() => {
    if (result && !submittedRef.current && !submitting) {
      submittedRef.current = true;
      onGameComplete?.({
        rawScore: roundScore,
        won: result.winner === 'X',
        durationMs: Math.max(2200, Date.now() - startTimeRef.current),
        movesCount: moves,
        telemetry: { outcome: result.winner, difficulty },
      });
    }
  }, [difficulty, moves, onGameComplete, result, roundScore, submitting]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-1.5">
          {['easy', 'medium', 'pro'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setDifficulty(lvl);
                restart();
              }}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase transition cursor-pointer ${
                difficulty === lvl
                  ? 'bg-orange-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-800/70 text-slate-300 hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            onClick={() => setMuted((m) => !m)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button
            type="button"
            onClick={() => !result && setPaused((p) => !p)}
            disabled={Boolean(result)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-40 cursor-pointer"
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

      <div className="relative mx-auto w-full max-w-[330px] rounded-2xl border border-blue-500/30 bg-[#061020] p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
          <span>W: <strong className="text-emerald-400">{tally.wins}</strong></span>
          <span>D: <strong className="text-blue-300">{tally.draws}</strong></span>
          <span>L: <strong className="text-orange-400">{tally.losses}</strong></span>
          <span>Moves: <strong className="text-white">{moves}</strong></span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {board.map((cell, idx) => {
            const isWinCell = result?.line?.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCellClick(idx)}
                disabled={Boolean(cell) || Boolean(result) || paused}
                aria-label={`Square ${idx + 1}${cell ? ` ${cell}` : ''}`}
                className={`flex aspect-square items-center justify-center rounded-xl border text-3xl font-black transition-all cursor-pointer ${
                  isWinCell
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-lg scale-[1.03]'
                    : cell === 'X'
                      ? 'border-emerald-500/40 bg-[#0C2138] text-emerald-400'
                      : cell === 'O'
                        ? 'border-orange-500/40 bg-[#1B1932] text-orange-400'
                        : 'border-slate-700/80 bg-[#0B192E] text-slate-500 hover:border-blue-400/60 hover:bg-[#102442]'
                }`}
              >
                {cell || <span className="text-[10px] font-semibold opacity-30">{idx + 1}</span>}
              </button>
            );
          })}
        </div>

        {(paused || result) && (
          <div className="mt-4 rounded-xl border border-slate-700/80 bg-[#0B172B] p-4 text-center">
            {result ? (
              <>
                <div className="flex items-center justify-center gap-2">
                  <Trophy size={20} className={result.winner === 'X' ? 'text-emerald-400' : 'text-orange-400'} />
                  <h4 className="text-sm font-black text-white">
                    {result.winner === 'X'
                      ? 'Victory! You beat the Tactical AI'
                      : result.winner === 'DRAW'
                        ? 'Stalemate Draw!'
                        : 'AI Won This Round'}
                  </h4>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Match Score: <span className="font-bold text-orange-300">{roundScore}</span>
                </p>
                <div className="mt-2 text-[11px] font-bold">
                  {submitting ? (
                    <span className="text-blue-300">Verifying match &amp; crediting points...</span>
                  ) : lastResult?.gameId === 'tic-tac-toe' ? (
                    <span className="text-emerald-400">✓ Verified! +{lastResult.pointsAwarded} pts</span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    New Round
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Resume Match
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
