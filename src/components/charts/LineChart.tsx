interface LineDataPoint {
  label: string;
  value: number;
}

interface LineChartProps {
  data: LineDataPoint[];
  width?: number;
  height?: number;
  color?: string;
  fillColor?: string;
  showDots?: boolean;
  formatValue?: (v: number) => string;
}

export function LineChart({
  data,
  width = 400,
  height = 180,
  color = '#0d9488',
  fillColor = 'rgba(13,148,136,0.08)',
  showDots = false,
  formatValue,
}: LineChartProps) {
  if (data.length === 0) return null;

  const pad = { left: 48, right: 16, top: 16, bottom: 32 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;

  const values = data.map(d => d.value);
  const minV = Math.min(0, ...values);
  const maxV = Math.max(...values);
  const range = maxV - minV || 1;

  const xScale = (i: number) => pad.left + (i / Math.max(data.length - 1, 1)) * w;
  const yScale = (v: number) => pad.top + h - ((v - minV) / range) * h;

  const points = data.map((d, i) => `${xScale(i)},${yScale(d.value)}`).join(' ');

  const areaPath =
    `M ${xScale(0)},${yScale(0)} ` +
    data.map((d, i) => `L ${xScale(i)},${yScale(d.value)}`).join(' ') +
    ` L ${xScale(data.length - 1)},${yScale(0)} Z`;

  const yTicks = 4;
  const yTickStep = range / yTicks;

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet">
      {/* Y-axis grid lines */}
      {Array.from({ length: yTicks + 1 }, (_, i) => {
        const v = minV + i * yTickStep;
        const y = yScale(v);
        return (
          <g key={i}>
            <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#f1f5f9" strokeWidth="1" />
            <text x={pad.left - 6} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="Inter, system-ui, sans-serif">
              {formatValue ? formatValue(v) : Math.round(v)}
            </text>
          </g>
        );
      })}

      {/* Area fill */}
      <path d={areaPath} fill={fillColor} />

      {/* Line */}
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

      {/* Dots */}
      {showDots &&
        data.map((d, i) => (
          <circle key={i} cx={xScale(i)} cy={yScale(d.value)} r="3" fill={color} />
        ))}

      {/* X-axis labels */}
      {data.map((d, i) => {
        const show = data.length <= 12 || i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0;
        if (!show) return null;
        return (
          <text key={i} x={xScale(i)} y={height - 4} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="Inter, system-ui, sans-serif">
            {d.label}
          </text>
        );
      })}
    </svg>
  );
}
