import React, { useEffect, useRef } from 'react';
import { Chart } from 'chart.js/auto';

/**
 * ChartCard – a reusable card component that renders a Chart.js chart.
 *
 * Props:
 *   - title: string – title displayed above the chart.
 *   - type: string – chart type (e.g., 'bar', 'line', 'pie').
 *   - data: object – Chart.js data object.
 *   - options: object (optional) – Chart.js options.
 */
export default function ChartCard({ title, type, data, options = {} }) {
  const canvasRef = useRef(null);
  const chartInstance = useRef(null);

  useEffect(() => {
    if (canvasRef.current) {
      // Cleanup previous chart if exists
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }
      chartInstance.current = new Chart(canvasRef.current, {
        type,
        data,
        options,
      });
    }
    // Cleanup on unmount
    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }
    };
  }, [type, data, options]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 shadow-md">
      {title && <h3 className="mb-3 text-lg font-semibold text-slate-200">{title}</h3>}
      <canvas ref={canvasRef} />
    </div>
  );
}
