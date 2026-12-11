import React from 'react';
import { Info, ShieldAlert, TrendingUp } from 'lucide-react';

const LEVELS = [
  { name: 'Bronze Player', min: 300, max: 449, color: '#F97316', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  { name: 'Silver Player', min: 450, max: 599, color: '#94A3B8', badge: 'bg-slate-400/15 text-slate-200 border-slate-400/30' },
  { name: 'Gold Player', min: 600, max: 719, color: '#FBBF24', badge: 'bg-amber-400/15 text-amber-300 border-amber-400/30' },
  { name: 'Platinum Player', min: 720, max: 819, color: '#38BDF8', badge: 'bg-sky-400/15 text-sky-300 border-sky-400/30' },
  { name: 'Diamond Player', min: 820, max: 900, color: '#10B981', badge: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30' },
];

export default function MehandaGamingScoreCard({
  score = 350,
  levelName = 'Bronze Player',
  gamesPlayed = 0,
  gamesWon = 0,
  currentStreak = 0,
  badgesCount = 0,
}) {
  const clamped = Math.max(300, Math.min(900, Number(score) || 350));
  const pct = (clamped - 300) / 600; // 0 .. 1
  const levelInfo = LEVELS.find((l) => l.name === levelName) || LEVELS[0];

  // Semi-circle arc geometry
  const radius = 84;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - pct);

  const winRate = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

  return (
    <div className="rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#0A172C] via-[#0F213E] to-[#081325] p-5 sm:p-6 text-white shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-300">
            <TrendingUp size={13} className="text-emerald-400" />
            Mehanda Gaming Score
          </span>
          <p className="text-xs text-slate-400 mt-0.5">Range: 300 – 900 (Verified Gameplay Index)</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-extrabold ${levelInfo.badge}`}>
          {levelInfo.name}
        </span>
      </div>

      {/* Semi-circular gauge */}
      <div className="relative mx-auto mt-4 flex flex-col items-center">
        <svg viewBox="0 0 210 120" className="w-56 sm:w-64 overflow-visible" aria-label={`Mehanda Gaming Score ${clamped} out of 900`}>
          <defs>
            <linearGradient id="maiScoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F97316" />
              <stop offset="50%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <path
            d="M 21 105 A 84 84 0 0 1 189 105"
            fill="none"
            stroke="rgba(148,163,184,0.18)"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M 21 105 A 84 84 0 0 1 189 105"
            fill="none"
            stroke="url(#maiScoreGrad)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-700"
          />
          <text x="18" y="118" className="fill-slate-400 text-[10px] font-bold">300</text>
          <text x="96" y="16" className="fill-slate-400 text-[10px] font-bold">600</text>
          <text x="176" y="118" className="fill-slate-400 text-[10px] font-bold">900</text>
        </svg>
        <div className="-mt-12 text-center">
          <div className="text-4xl sm:text-5xl font-black tracking-tight text-white">{clamped}</div>
          <p className="text-[11px] font-semibold text-emerald-400">
            {clamped >= 750 ? 'Elite Skill Rating' : clamped >= 600 ? 'Strong Consistency' : 'Growing Challenger'}
          </p>
        </div>
      </div>

      {/* Transparent Factor Breakdown */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="rounded-xl border border-slate-700/60 bg-[#081325]/80 p-2.5">
          <p className="text-[10px] text-slate-400 font-semibold">Win Rate</p>
          <p className="text-sm font-black text-emerald-400">{winRate}%</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-[#081325]/80 p-2.5">
          <p className="text-[10px] text-slate-400 font-semibold">Verified Games</p>
          <p className="text-sm font-black text-blue-400">{gamesPlayed}</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-[#081325]/80 p-2.5">
          <p className="text-[10px] text-slate-400 font-semibold">Daily Streak</p>
          <p className="text-sm font-black text-orange-400">{currentStreak}d</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-[#081325]/80 p-2.5">
          <p className="text-[10px] text-slate-400 font-semibold">Badges</p>
          <p className="text-sm font-black text-amber-300">{badgesCount}</p>
        </div>
      </div>

      {/* Level Progression Legend */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {LEVELS.map((lvl) => (
          <span
            key={lvl.name}
            className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
              lvl.name === levelInfo.name
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-400'
            }`}
          >
            {lvl.name.replace(' Player', '')}: {lvl.min}-{lvl.max}
          </span>
        ))}
      </div>

      {/* Mandatory Non-Credit Disclaimer */}
      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-amber-400" />
        <p>
          <strong>Gaming Performance Only:</strong> Mehanda Gaming Score is NOT a CIBIL score or credit score. It is solely for Gaming Zone ranks, badges, and entertainment, and is never used for loan eligibility or financial decisions.
        </p>
      </div>
    </div>
  );
}
