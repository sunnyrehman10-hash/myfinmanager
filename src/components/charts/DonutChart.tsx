interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutSegment[];
  size?: number;
  centerLabel?: string;
  centerValue?: string;
}

export function DonutChart({ data, size = 200, centerLabel, centerValue }: DonutChartProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  if (total === 0) {
    return (
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={size * 0.35} fill="none" stroke="#e2e8f0" strokeWidth={size * 0.13} />
        {centerValue && (
          <text x={size / 2} y={size / 2 - 8} textAnchor="middle" fill="#1e293b" fontSize={size * 0.1} fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
            {centerValue}
          </text>
        )}
        {centerLabel && (
          <text x={size / 2} y={size / 2 + 14} textAnchor="middle" fill="#94a3b8" fontSize={size * 0.07} fontFamily="Inter, system-ui, sans-serif">
            {centerLabel}
          </text>
        )}
      </svg>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.38;
  const innerR = size * 0.25;
  const gap = 0.025;

  let cumAngle = -Math.PI / 2;

  const segments = data
    .filter(d => d.value > 0)
    .map(d => {
      const fraction = d.value / total;
      const startAngle = cumAngle + gap / 2;
      const endAngle = cumAngle + fraction * 2 * Math.PI - gap / 2;
      cumAngle += fraction * 2 * Math.PI;

      const x1 = cx + outerR * Math.cos(startAngle);
      const y1 = cy + outerR * Math.sin(startAngle);
      const x2 = cx + outerR * Math.cos(endAngle);
      const y2 = cy + outerR * Math.sin(endAngle);
      const ix1 = cx + innerR * Math.cos(endAngle);
      const iy1 = cy + innerR * Math.sin(endAngle);
      const ix2 = cx + innerR * Math.cos(startAngle);
      const iy2 = cy + innerR * Math.sin(startAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

      const path = [
        `M ${x1} ${y1}`,
        `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${ix1} ${iy1}`,
        `A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2}`,
        'Z',
      ].join(' ');

      return { ...d, path };
    });

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {segments.map((s, i) => (
        <path key={i} d={s.path} fill={s.color} className="transition-opacity hover:opacity-80" />
      ))}
      {centerValue && (
        <text x={cx} y={cy - 8} textAnchor="middle" fill="#1e293b" fontSize={size * 0.1} fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
          {centerValue}
        </text>
      )}
      {centerLabel && (
        <text x={cx} y={cy + 14} textAnchor="middle" fill="#94a3b8" fontSize={size * 0.07} fontFamily="Inter, system-ui, sans-serif">
          {centerLabel}
        </text>
      )}
    </svg>
  );
}
