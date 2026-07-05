import React from 'react';

/**
 * Reusable card component with consistent styling.
 * @param {object} props
 * @param {React.ReactNode} props.children - Card content.
 * @param {string} [props.className] - Additional Tailwind classes.
 */
export default function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-5 ${className}`}>{children}</div>
  );
}
