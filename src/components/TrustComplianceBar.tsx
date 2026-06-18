import React from 'react';
import { Star } from 'lucide-react';

const BADGES = [
  { id: 'sipc', label: 'SIPC', detail: 'Member' },
  { id: 'sec', label: 'SEC', detail: 'Registered' },
  { id: 'finra', label: 'FINRA', detail: 'Compliant' },
  { id: 'fdic', label: 'FDIC', detail: 'Cash Program' },
  { id: 'ncua', label: 'NCUA', detail: 'Insured Standards' },
] as const;

interface TrustComplianceBarProps {
  variant?: 'footer' | 'inline';
  showTrustpilot?: boolean;
  className?: string;
}

export default function TrustComplianceBar({
  variant = 'footer',
  showTrustpilot = true,
  className = '',
}: TrustComplianceBarProps) {
  const isFooter = variant === 'footer';

  return (
    <div
      className={`select-none ${isFooter ? 'border-t border-slate-200/80 bg-slate-50/95' : ''} ${className}`}
      aria-label="Regulatory and trust certifications"
    >
      <div
        className={`flex flex-wrap items-center justify-center gap-2 sm:gap-3 ${
          isFooter ? 'px-4 py-2.5' : 'py-1'
        }`}
      >
        {BADGES.map((badge) => (
          <div
            key={badge.id}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white shadow-sm"
            title={`${badge.label} ${badge.detail}`}
          >
            <span className="text-[9px] font-black tracking-wider text-slate-800 uppercase font-mono">{badge.label}</span>
            <span className="text-[8px] text-slate-400 font-semibold uppercase hidden sm:inline">{badge.detail}</span>
          </div>
        ))}
        {showTrustpilot && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50/80 shadow-sm">
            <span className="text-[9px] font-black text-emerald-800 uppercase tracking-wide">Trustpilot</span>
            <span className="flex items-center gap-0.5 text-emerald-600">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-2.5 w-2.5 fill-emerald-500 text-emerald-500" />
              ))}
            </span>
            <span className="text-[9px] font-bold text-emerald-800 font-mono">4.8</span>
          </div>
        )}
      </div>
      {isFooter && (
        <p className="text-center text-[9px] text-slate-400 font-mono pb-2 px-4 leading-relaxed">
          SEC Registered Reg T partner · <span className="text-slate-600 font-semibold"><tslatrade className="com"></tslatrade></span>
        </p>
      )}
    </div>
  );
}

export const LANDING_TESTIMONIALS = [
  {
    name: 'Sarah K.',
    location: 'Austin, TX',
    photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=face',
    quote:
      'Our AI trader helped me turn a $5,000 position into over $15,000 in just 11 weeks. The accuracy is unreal.',
    stars: 5,
  },
  {
    name: 'Michael R.',
    location: 'Chicago, IL',
    photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=face',
    quote:
      'Finally, a tool that actually makes money instead of taking it. 300%+ gains on multiple trades this quarter.',
    stars: 5,
  },
  {
    name: 'Priya M.',
    location: 'San Jose, CA',
    photo: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=200&h=200&fit=crop&crop=face',
    quote:
      'The dashboard is clean, funding was straightforward, and I always know where my TSLA position stands.',
    stars: 5,
  },
  {
    name: 'James T.',
    location: 'Miami, FL',
    photo: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop&crop=face',
    quote:
      'Transparent performance tracking and fast support. I moved a six-figure portfolio here without friction.',
    stars: 5,
  },
] as const;
