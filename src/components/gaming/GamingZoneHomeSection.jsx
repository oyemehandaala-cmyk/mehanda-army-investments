import React from 'react';
import { ArrowRight, Award, Flame, Gamepad2, ShieldCheck, Trophy } from 'lucide-react';

const PREVIEW_GAMES = [
  { name: 'Neon Snake Arena', tag: 'Arcade', maxPts: '20 pts', color: 'from-emerald-500/20 to-blue-600/20 border-emerald-500/30' },
  { name: 'Strategic Tic Tac Toe', tag: 'Strategy', maxPts: '15 pts', color: 'from-blue-500/20 to-indigo-600/20 border-blue-500/30' },
  { name: '2048 Vault Fusion', tag: 'Puzzle', maxPts: '25 pts', color: 'from-orange-500/20 to-amber-600/20 border-orange-500/30' },
  { name: 'Memory Card Match', tag: 'Brain', maxPts: '20 pts', color: 'from-indigo-500/20 to-emerald-600/20 border-indigo-500/30' },
  { name: 'Brick Breaker Blitz', tag: 'Action', maxPts: '20 pts', color: 'from-amber-500/20 to-orange-600/20 border-amber-500/30' },
  { name: '2D Turbo Highway', tag: 'Racing', maxPts: '25 pts', color: 'from-rose-500/20 to-orange-600/20 border-rose-500/30' },
];

export default function GamingZoneHomeSection({ setCurrentView }) {
  return (
    <section id="gaming-zone" className="relative overflow-hidden bg-[#081525] py-16 sm:py-20 text-white">
      <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-orange-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-0 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/15 px-3.5 py-1.5 text-xs font-bold text-orange-300">
              <Gamepad2 size={15} />
              <span>Mehanda Army Investments Gaming Zone 🎮</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
              Play 6 Skill Games, Grow Your <span className="text-orange-400">Mehanda Gaming Score</span> &amp; Lead the Board
            </h2>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Experience our built-in arcade &amp; strategy hub. Earn server-verified Gaming Points, complete daily challenges, unlock badges, and climb from Bronze to Diamond Player — 100% free skill entertainment with zero betting or cash entry.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="rounded-2xl border border-slate-700/70 bg-[#10243B]/80 p-3">
                <Trophy size={18} className="text-orange-400 mb-1" />
                <p className="text-sm font-black text-white">300–900</p>
                <p className="text-[11px] text-slate-400">Gaming Score</p>
              </div>
              <div className="rounded-2xl border border-slate-700/70 bg-[#10243B]/80 p-3">
                <Flame size={18} className="text-emerald-400 mb-1" />
                <p className="text-sm font-black text-white">6 Games</p>
                <p className="text-[11px] text-slate-400">Touch &amp; Desktop</p>
              </div>
              <div className="rounded-2xl border border-slate-700/70 bg-[#10243B]/80 p-3">
                <Award size={18} className="text-blue-400 mb-1" />
                <p className="text-sm font-black text-white">8+ Badges</p>
                <p className="text-[11px] text-slate-400">Daily Streaks</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCurrentView('gaming-zone')}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 px-6 py-3.5 text-sm font-black text-slate-950 shadow-xl shadow-orange-500/20 transition hover:scale-[1.02] active:scale-95 cursor-pointer"
              >
                <span>Enter Gaming Zone 🎮</span>
                <ArrowRight size={16} />
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck size={14} className="text-emerald-400" />
                Skill-only score • Not a credit score
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {PREVIEW_GAMES.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => setCurrentView('gaming-zone')}
                className={`group rounded-2xl border bg-gradient-to-br p-4 text-left transition hover:-translate-y-1 hover:shadow-xl cursor-pointer ${g.color}`}
              >
                <span className="inline-block rounded-md bg-slate-950/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  {g.tag}
                </span>
                <h3 className="mt-3 text-sm font-black text-white group-hover:text-orange-300 transition">{g.name}</h3>
                <p className="mt-1 text-xs font-semibold text-emerald-300">Up to {g.maxPts}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
