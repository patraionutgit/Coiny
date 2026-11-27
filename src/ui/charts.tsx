import { useEffect } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { useTheme } from './theme';
import { fontFamily } from './tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Thin rounded progress bar. `value` is 0..1 (capped). */
export function ProgressBar({
  value,
  color,
  height = 6,
  style,
}: {
  value: number;
  color: string;
  height?: number;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[{ height, borderRadius: height, backgroundColor: colors.border, overflow: 'hidden' }, style]}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

type Segment = { value: number; color: string };

function DonutSegment({
  r,
  cx,
  stroke,
  length,
  offset,
  color,
}: {
  r: number;
  cx: number;
  stroke: number;
  length: number;
  offset: number;
  color: string;
}) {
  const circumference = 2 * Math.PI * r;
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(length, { duration: 450 });
  }, [length, shown]);
  const props = useAnimatedProps(() => ({
    strokeDasharray: [shown.value, circumference],
  }));
  return (
    <AnimatedCircle
      cx={cx}
      cy={cx}
      r={r}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeDashoffset={-offset}
      animatedProps={props}
      transform={`rotate(-90 ${cx} ${cx})`}
    />
  );
}

/** Donut with gaps between segments and no labels on the ring (content goes in the centre). */
export function Donut({
  segments,
  size = 180,
  stroke = 22,
  gap = 3,
  children,
}: {
  segments: Segment[];
  size?: number;
  stroke?: number;
  gap?: number;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const circumference = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const visible = segments.filter((s) => s.value > 0);
  const gapLen = visible.length > 1 ? gap : 0;
  let offset = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={cx} cy={cx} r={r} fill="none" stroke={colors.border} strokeWidth={stroke} />
        {total > 0
          ? visible.map((s, i) => {
              const length = Math.max(0, (s.value / total) * circumference - gapLen);
              const el = (
                <DonutSegment
                  key={i}
                  r={r}
                  cx={cx}
                  stroke={stroke}
                  length={length}
                  offset={offset}
                  color={s.color}
                />
              );
              offset += length + gapLen;
              return el;
            })
          : null}
      </Svg>
      {children}
    </View>
  );
}

/**
 * Smooth path through points (Catmull-Rom → cubic Bézier). Control points are clamped to
 * each segment's vertical range, so the curve never overshoots (a flat 0 stretch followed by
 * a rise does not dip below zero).
 */
function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  const first = points[0]!;
  let d = `M ${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const lo = Math.min(p1.y, p2.y);
    const hi = Math.max(p1.y, p2.y);
    const clamp = (y: number) => Math.min(hi, Math.max(lo, y));
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clamp(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clamp(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Area chart: smooth line, gradient fill in `color`, highlighted last point, month labels. */
export function AreaChart({
  values,
  labels,
  color,
  width,
  height = 150,
}: {
  values: number[];
  labels: string[];
  color: string;
  width: number;
  height?: number;
}) {
  const { colors } = useTheme();
  const padX = 14;
  const padTop = 14;
  const labelH = 22;
  const chartH = height - labelH - padTop;
  const max = Math.max(1, ...values) * 1.15;
  const step = values.length > 1 ? (width - padX * 2) / (values.length - 1) : 0;
  const points = values.map((v, i) => ({ x: padX + i * step, y: padTop + chartH - (v / max) * chartH }));
  const line = smoothPath(points);
  const last = points[points.length - 1];
  const area = last ? `${line} L ${last.x} ${padTop + chartH} L ${padX} ${padTop + chartH} Z` : '';
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.28} />
          <Stop offset="1" stopColor={color} stopOpacity={0.02} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill="url(#area)" />
      <Path d={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      {last ? (
        <>
          <Path
            d={`M ${last.x} ${last.y} L ${last.x} ${padTop + chartH}`}
            stroke={color}
            strokeWidth={1.5}
            strokeDasharray="3 4"
          />
          <Circle cx={last.x} cy={last.y} r={6} fill={colors.surface} stroke={color} strokeWidth={3} />
        </>
      ) : null}
      {labels.map((label, i) => (
        <SvgText
          key={label + i}
          x={padX + i * step}
          y={height - 4}
          fontSize={11}
          fontFamily={i === labels.length - 1 ? fontFamily['700'] : fontFamily['400']}
          fill={i === labels.length - 1 ? colors.text : colors.textMuted}
          textAnchor="middle">
          {label}
        </SvgText>
      ))}
    </Svg>
  );
}

/** Small bar chart (last months); the last bar uses the accent colour. */
export function MiniBars({
  values,
  width = 120,
  height = 44,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  const { colors } = useTheme();
  const max = Math.max(1, ...values);
  const gap = 6;
  const barW = (width - gap * (values.length - 1)) / Math.max(1, values.length);
  return (
    <View style={{ width, height, flexDirection: 'row', alignItems: 'flex-end', gap }}>
      {values.map((v, i) => (
        <View
          key={i}
          style={{
            width: barW,
            height: Math.max(4, (v / max) * height),
            borderRadius: 4,
            backgroundColor: i === values.length - 1 ? colors.accent : colors.accentSoft2,
          }}
        />
      ))}
    </View>
  );
}

/** Tiny trend line (net worth card). */
export function Sparkline({
  values,
  color,
  width = 90,
  height = 32,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
}) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const pts = values.map((v, i) => ({ x: i * step, y: height - 3 - ((v - min) / span) * (height - 6) }));
  const last = pts[pts.length - 1];
  return (
    <Svg width={width} height={height}>
      <Path d={smoothPath(pts)} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {last ? <Circle cx={last.x - 2} cy={last.y} r={3.5} fill={color} /> : null}
    </Svg>
  );
}
