import React from 'react';

interface YieldMaxLogoProps {
  className?: string;
}

export function YieldMaxLogo({ className = "h-8 w-8" }: YieldMaxLogoProps) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Subtle outer glowing/animated border */}
      <circle 
        cx="50" 
        cy="50" 
        r="44" 
        stroke="url(#ring-grad)" 
        strokeWidth="2" 
        strokeDasharray="4 3" 
        className="opacity-40" 
      />
      <circle 
        cx="50" 
        cy="50" 
        r="44" 
        stroke="url(#ring-grad)" 
        strokeWidth="1" 
        className="opacity-60" 
      />
      
      {/* Sleek dynamic geometric graph/trendline that forms a professional Chevron + Arrow */}
      {/* Segment 1: The foundation trend */}
      <path 
        d="M26 62 L42 46 L54 58 L76 34" 
        stroke="url(#arrow-grad-base)" 
        strokeWidth="9" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />
      
      {/* Segment 2: The high-growth breakout trend */}
      <path 
        d="M42 34 L62 14 L82 34" 
        stroke="url(#arrow-grad-high)" 
        strokeWidth="9" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />
      
      {/* Professional sharp arrowhead pointing up-right */}
      <path 
        d="M66 14 H82 V30" 
        stroke="url(#arrow-grad-high)" 
        strokeWidth="9" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />

      <defs>
        {/* Harmonious premium gradients representing high performance and growth */}
        <linearGradient id="ring-grad" x1="6" y1="50" x2="94" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EF4444" /> {/* red-500 */}
          <stop offset="55%" stopColor="#F59E0B" /> {/* amber-500 */}
          <stop offset="100%" stopColor="#10B981" /> {/* emerald-500 */}
        </linearGradient>
        
        <linearGradient id="arrow-grad-base" x1="26" y1="62" x2="76" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC2626" /> {/* red-600 */}
          <stop offset="100%" stopColor="#F59E0B" /> {/* amber-500 */}
        </linearGradient>
        
        <linearGradient id="arrow-grad-high" x1="42" y1="34" x2="82" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" /> {/* amber-500 */}
          <stop offset="100%" stopColor="#10B981" /> {/* emerald-500 */}
        </linearGradient>
      </defs>
    </svg>
  );
}
