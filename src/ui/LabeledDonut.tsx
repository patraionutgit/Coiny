import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Polyline, Text as SvgText } from 'react-native-svg';

import { useTheme } from './theme';
import { fontFamily } from './tokens';

export type LabeledSegment = { value: number; color: string; label: string; percent: number };

const HEIGHT = 320;
const RADIUS = 88;
const STROKE = 26;
/** Slices smaller than this get no label (they are in the list under the chart). */
const MIN_LABEL_PERCENT = 3;
/** Minimum vertical distance between two labels on the same side. */
const LABEL_GAP = 34;

type Placed = {
  key: number;
  color: string;
  label: string;
  percent: number;
  ring: [number, number];
  elbow: [number, number];
  y: number;
  side: 'left' | 'right';
};

/** Arc of the ring between two angles (radians, 0 = top, clockwise). */
function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const p = (a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const [x1, y1] = p(start);
  const [x2, y2] = p(end);
  const large = end - start > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

/** Spreads label rows apart (same side), keeping them inside the chart. */
function spread(items: Placed[]) {
  items.sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1]!;
    if (items[i]!.y - prev.y < LABEL_GAP) items[i]!.y = prev.y + LABEL_GAP;
  }
  const overflow = (items.at(-1)?.y ?? 0) - (HEIGHT - 20);
  if (overflow > 0) for (const it of items) it.y -= overflow;
  for (let i = items.length - 2; i >= 0; i--) {
    if (items[i + 1]!.y - items[i]!.y < LABEL_GAP) items[i]!.y = items[i + 1]!.y - LABEL_GAP;
  }
}

/**
 * Pie chart with a leader line from each slice to its label (e.g. "🍜 Mâncare" and the bold
 * percentage), like the old app; the total goes in the middle.
 */
export function LabeledDonut({ segments, children }: { segments: LabeledSegment[]; children?: ReactNode }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const cx = width / 2;
  const cy = HEIGHT / 2;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const visible = segments.filter((s) => s.value > 0);

  const arcs: { d: string; color: string }[] = [];
  const placed: Placed[] = [];
  if (width > 0 && total > 0) {
    let angle = 0;
    const gap = visible.length > 1 ? 0.025 : 0;
    visible.forEach((s, i) => {
      const sweep = (s.value / total) * Math.PI * 2;
      const end = angle + sweep;
      const d =
        visible.length === 1
          ? `${arcPath(cx, cy, RADIUS, 0, Math.PI)} ${arcPath(cx, cy, RADIUS, Math.PI, Math.PI * 2 - 0.001).replace('M', 'L')}`
          : arcPath(cx, cy, RADIUS, angle + gap / 2, Math.max(angle + gap / 2, end - gap / 2));
      arcs.push({ d, color: s.color });
      const mid = angle + sweep / 2;
      const outer = RADIUS + STROKE / 2;
      const at = (r: number): [number, number] => [cx + r * Math.sin(mid), cy - r * Math.cos(mid)];
      const elbow = at(outer + 10);
      if (s.percent >= MIN_LABEL_PERCENT)
        placed.push({
          key: i,
          color: s.color,
          label: s.label,
          percent: s.percent,
          ring: at(outer + 2),
          elbow,
          y: elbow[1],
          side: Math.sin(mid) >= 0 ? 'right' : 'left',
        });
      angle = end;
    });
    spread(placed.filter((p) => p.side === 'right'));
    spread(placed.filter((p) => p.side === 'left'));
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT, width: '100%' }}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {arcs.map((a, i) => (
            <Path key={i} d={a.d} stroke={a.color} strokeWidth={STROKE} fill="none" />
          ))}
          {placed.map((p) => {
            const right = p.side === 'right';
            // Labels sit in a column beside the ring, so they never cover it.
            const outer = RADIUS + STROKE / 2;
            const endX = right ? cx + outer + 14 : cx - outer - 14;
            const textX = right ? endX + 4 : endX - 4;
            const space = right ? width - textX - 2 : textX - 2;
            const chars = Math.max(4, Math.floor(space / 6.6));
            const label = p.label.length > chars ? `${p.label.slice(0, chars - 1)}…` : p.label;
            const anchor = right ? 'start' : 'end';
            const line = [p.ring, p.elbow, [endX, p.y]].map(([x, y]) => `${x},${y}`).join(' ');
            return (
              <G key={p.key}>
                <Polyline points={line} stroke={p.color} strokeWidth={1.5} fill="none" />
                <SvgText
                  x={textX}
                  y={p.y - 3}
                  fill={colors.text}
                  fontSize={16}
                  fontFamily={fontFamily['600']}
                  textAnchor={anchor}>
                  {label}
                </SvgText>
                <SvgText
                  x={textX}
                  y={p.y + 14}
                  fill={colors.text}
                  fontSize={13}
                  fontFamily={fontFamily['800']}
                  fontWeight="800"
                  textAnchor={anchor}>
                  {`${p.percent}%`}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      ) : null}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: cx - RADIUS + STROKE / 2,
          top: cy - RADIUS + STROKE / 2,
          width: (RADIUS - STROKE / 2) * 2,
          height: (RADIUS - STROKE / 2) * 2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {children}
      </View>
    </View>
  );
}
