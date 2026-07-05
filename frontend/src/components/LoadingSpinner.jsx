import React from 'react';

/**
 * Simple loading spinner with optional message.
 * Uses Tailwind utilities for animation and theming.
 */
export default function LoadingSpinner({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-8">
      <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-cyan-950 text-cyan-400 mb-4 animate-pulse">
        <div className="absolute inset-0 rounded-full border-4 border-t-cyan-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
        <div className="h-4 w-4 rounded-full bg-cyan-400 animate-pulse" />
      </div>
      <p className="text-slate-400 text-sm leading-relaxed">{message}</p>
    </div>
  );
}
