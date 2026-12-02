import type { TrendDay } from '../lib/types';

export function TrendChart({ data }: { data: TrendDay[] }) {
  const values = data.length ? data : Array.from({ length: 7 }, (_, i) => ({ day: String(i), total: 0, succeeded: 0, failed: 0 }));
  const max = Math.max(...values.map(x => x.total), 4);
  const chartTop = 28, chartBottom = 212, chartLeft = 35, chartRight = 684;
  const step = (chartRight - chartLeft) / Math.max(1, values.length - 1);
  const y = (value: number) => chartBottom - (value / max) * (chartBottom - chartTop);
  const points = values.map((value, i) => `${chartLeft + step * i},${y(value.total)}`).join(' ');
  const successPoints = values.map((value, i) => `${chartLeft + step * i},${y(value.succeeded)}`).join(' ');
  const area = `M ${points.replaceAll(' ', ' L ')} L ${chartRight},${chartBottom} L ${chartLeft},${chartBottom} Z`;
  return <div className="chart-wrap"><svg viewBox="0 0 720 270" className="trend-chart" role="img" aria-label="Deployments over the last seven days">
    <defs><linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4d6bff" stopOpacity="0.15"/><stop offset="100%" stopColor="#4d6bff" stopOpacity="0"/></linearGradient></defs>
    {[0, .25, .5, .75, 1].map(fraction => <g key={fraction}><line x1={chartLeft} y1={y(max * fraction)} x2={chartRight} y2={y(max * fraction)} stroke="#e9edf4" strokeDasharray="4 6" /><text x="27" y={y(max * fraction) + 4} textAnchor="end" fill="#9da9b7" fontSize="11">{Math.round(max * fraction)}</text></g>)}
    <path d={area} fill="url(#area-fill)"/><polyline points={points} fill="none" stroke="#4968f3" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
    <polyline points={successPoints} fill="none" stroke="#22ad87" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="6 7" />
    {values.map((value, i) => <g key={value.day}>
      <circle cx={chartLeft + step * i} cy={y(value.total)} r="4.5" fill="white" stroke="#4968f3" strokeWidth="2.5"/>
      <text x={chartLeft + step * i} y="253" textAnchor="middle" fontSize="11" fill="#8c99aa">{value.day.includes('-') ? new Date(`${value.day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }) : value.day}</text>
    </g>)}
  </svg></div>;
}
