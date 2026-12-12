import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Cpu, Flame, Gem, Pause, Play, Rocket, RotateCcw, Shield, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { playGamingSound } from '../../../lib/gamingAudio';

const DECK_ICONS = [
  { key: 'trophy', Icon: Trophy, color: 'text-orange-400' },
  { key: 'gem', Icon: Gem, color: 'text-blue-400' },
  { key: 'shield', Icon: Shield, color: 'text-emerald-400' },
  { key: 'zap', Icon: Zap, color: 'text-amber-400' },
  { key: 'flame', Icon: Flame, color: 'text-rose-400' },
  { key: 'rocket', Icon: Rocket, color: 'text-cyan-400' },
  { key: 'cpu', Icon: Cpu, color: 'text-indigo-400' },
  { key: 'award', Icon: Award, color: 'text-teal-400' },
];

function buildShuffledDeck() {
  const pairs = [...DECK_ICONS, ...DECK_ICONS].map((item, idx) => ({
    uid: `${item.key}-${idx}`,
    ...item,
  }));
  for (let i = pairs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs;
}

export default function MemoryMatchGame({ onGameComplete, submitting, bestScore = 0, lastResult = null }) {
  const [cards, setCards] = useState(buildShuffledDeck);
  const [flipped, setFlipped] = useState([]);
  const [matchedKeys, setMatchedKeys] = useState([]);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboBonus, setComboBonus] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [muted, setMuted] = useState(false);

  const lockRef = useRef(false);
  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const completed = matchedKeys.length === DECK_ICONS.length;
  const score = Math.max(40, Math.round(620 - moves * 14 - elapsedSec * 2 + comboBonus));

  useEffect(() => {
    if (paused || completed) return undefined;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [completed, paused]);

  const restart = useCallback(() => {
    setCards(buildShuffledDeck());
    setFlipped([]);
    setMatchedKeys([]);
    setMoves(0);
    setCombo(0);
    setComboBonus(0);
    setPaused(false);
    setElapsedSec(0);
    lockRef.current = false;
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  const handleCardTap = (idx) => {
    if (paused || completed || lockRef.current) return;
    const card = cards[idx];
    if (!card || flipped.includes(idx) || matchedKeys.includes(card.key)) return;

    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      lockRef.current = true;
      const [firstIdx, secondIdx] = nextFlipped;
      if (cards[firstIdx].key === cards[secondIdx].key) {
        const nextMatchedCount = matchedKeys.length + 1;
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        if (nextCombo >= 2) setComboBonus((b) => b + nextCombo * 12);
        playGamingSound(nextMatchedCount === DECK_ICONS.length ? 'win' : 'match', muted);
        setMatchedKeys((prev) => [...prev, cards[firstIdx].key]);
        setFlipped([]);
        lockRef.current = false;
      } else {
        setCombo(0);
        playGamingSound('hit', muted);
        window.setTimeout(() => {
          setFlipped([]);
          lockRef.current = false;
        }, 600);
      }
    }
  };

  useEffect(() => {
    if (completed && !submittedRef.current && !submitting) {
      submittedRef.current = true;
      onGameComplete?.({
        rawScore: score,
        won: true,
        durationMs: Math.max(3200, Date.now() - startTimeRef.current),
        movesCount: moves,
        telemetry: { pairsMatched: matchedKeys.length, elapsedSec, comboBonus },
      });
    }
  }, [comboBonus, completed, elapsedSec, matchedKeys.length, moves, onGameComplete, score, submitting]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/25 bg-[#0A172B] px-4 py-3">
        <div className="flex items-center gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pairs</p>
            <p className="text-xl font-black text-emerald-400">{matchedKeys.length}/{DECK_ICONS.length}</p>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Flips</p>
            <p className="text-base font-extrabold text-white">{moves}</p>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best</p>
            <p className="text-base font-extrabold text-amber-300">{Math.max(bestScore, completed ? score : 0)}</p>
          </div>
          {combo >= 2 && (
            <span className="rounded-lg bg-orange-500/20 px-2 py-0.5 text-[10px] font-black text-orange-300">
              {combo}x Combo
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
            onClick={() => !completed && setPaused((p) => !p)}
            disabled={completed}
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

      <div className="relative mx-auto w-full max-w-[350px] rounded-2xl border border-indigo-500/30 bg-[#050D1A] p-3 shadow-2xl">
        <div className="grid grid-cols-4 gap-2.5">
          {cards.map((card, idx) => {
            const isMatched = matchedKeys.includes(card.key);
            const isOpen = isMatched || flipped.includes(idx);
            const IconComp = card.Icon;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardTap(idx)}
                disabled={paused || isOpen}
                aria-label={`Memory card ${idx + 1}`}
                className={`flex aspect-square items-center justify-center rounded-xl border transition-all duration-200 cursor-pointer ${
                  isMatched
                    ? 'border-emerald-400/60 bg-emerald-500/15 scale-[0.97]'
                    : isOpen
                      ? 'border-blue-400 bg-[#112442] scale-[1.02]'
                      : 'border-slate-700/80 bg-gradient-to-br from-[#0F203D] to-[#081326] hover:border-orange-400/60'
                }`}
              >
                {isOpen ? (
                  <IconComp size={24} className={card.color} />
                ) : (
                  <Sparkles size={16} className="text-slate-600" />
                )}
              </button>
            );
          })}
        </div>

        {(paused || completed) && (
          <div className="mt-4 rounded-xl border border-slate-700/80 bg-[#0A1629] p-4 text-center">
            {completed ? (
              <>
                <Trophy size={28} className="mx-auto mb-1 text-emerald-400" />
                <h4 className="text-sm font-black text-white">All Pairs Matched!</h4>
                <p className="mt-1 text-xs text-slate-300">
                  Final Score: <strong className="text-emerald-400">{score}</strong> in {moves} flips ({elapsedSec}s)
                </p>
                <div className="mt-2 text-[11px] font-bold">
                  {submitting ? (
                    <span className="text-blue-300">Verifying round &amp; crediting points...</span>
                  ) : lastResult?.gameId === 'memory-match' ? (
                    <span className="text-emerald-400">✓ Verified! +{lastResult.pointsAwarded} pts</span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={restart}
                    className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2 text-xs font-black text-slate-950 cursor-pointer"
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
                Resume Memory Match
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
