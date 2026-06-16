interface BarGroup {
  label: string;
  values: number[];
  colors: string[];
}

interface BarChartProps {
  data: BarGroup[];
  width?: number;
  height?: number;
  seriesLabels?: string[];
  formatValue?: (v: number) => string;
}

export function BarChart({ data, width = 400, height = 220, seriesLabels, formatValue }: BarChartProps) {
  if (data.length === 0) return null;

  const pad = { left: 52, right: 16, top: 16, bottom: 40 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;

  const seriesCount = data[0]?.values.length ?? 1;
  const allValues = data.flatMap(d => d.values);
  const maxV = Math.max(...allValues, 1);

  const groupWidth = w / data.length;
  const barPad = groupWidth * 0.15;
  const barWidth = (groupWidth - barPad * 2) / seriesCount;

  const yScale = (v: number) => pad.top + h - (v / maxV) * h;

  const yTicks = 4;
  const yTickStep = maxV / yTicks;

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet">
      {/* Grid lines */}
      {Array.from({ length: yTicks + 1 }, (_, i) => {
        const v = i * yTickStep;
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

      {/* Bars */}
      {data.map((group, gi) => {
        const groupX = pad.left + gi * groupWidth + barPad;
        return (
          <g key={gi}>
            {group.values.map((val, si) => {
              const x = groupX + si * barWidth;
              const barH = Math.max(0, (val / maxV) * h);
              const y = pad.top + h - barH;
              return (
                <rect
                  key={si}
                  x={x}
                  y={y}
                  width={barWidth - 2}
                  height={barH}
                  fill={group.colors[si] ?? '#0d9488'}
                  rx="3"
                  className="transition-opacity hover:opacity-80"
                />
              );
            })}
            <text
              x={pad.left + gi * groupWidth + groupWidth / 2}
              y={height - 8}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="10"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {group.label}
            </text>
          </g>
        );
      })}

      {/* Legend */}
      {seriesLabels && (
        <g>
          {seriesLabels.map((label, i) => (
            <g key={i} transform={`translate(${pad.left + i * 90}, ${height - 4})`}>
              <rect x="0" y="-10" width="10" height="10" fill={data[0]?.colors[i] ?? '#0d9488'} rx="2" />
              <text x="14" y="-1" fill="#64748b" fontSize="10" fontFamily="Inter, system-ui, sans-serif">{label}</text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
