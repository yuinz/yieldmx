import React from 'react';

interface YieldMaxLogoProps {
  className?: string;
}

export function YieldMaxLogo({ className = "h-8 w-8" }: YieldMaxLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Outer ring */}
      <circle cx="20" cy="20" r="17.5" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />

      {/* Rising trend line: bottom-left → mid-dip → breakout up-right */}
      <polyline
        points="7,28 13,17 19,22 29,10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Arrowhead at top-right tip */}
      <polyline
        points="23,8 29,10 27,16"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
