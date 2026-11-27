import { GripVertical } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { Text } from './Text';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';

/** Row height plus gap: rows have a fixed height so the drop position is index = offset / ROW. */
const ROW_HEIGHT = 56;
const GAP = 8;
const ROW = ROW_HEIGHT + GAP;

export type ReorderItem = { id: string; label: string; left?: ReactNode };

/** Where a row dragged from `from` by `dy` points lands, within the list. */
export function dropIndex(from: number, dy: number, count: number): number {
  return Math.max(0, Math.min(count - 1, from + Math.round(dy / ROW)));
}

/** Moves `ids[from]` to position `to`. */
export function moveItem<T>(ids: readonly T[], from: number, to: number): T[] {
  const next = [...ids];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}

type Drag = { index: number; dy: number } | null;

function Row({
  item,
  index,
  offset,
  dragging,
  dy,
  onStart,
  onMove,
  onDrop,
}: {
  item: ReorderItem;
  index: number;
  offset: number;
  dragging: boolean;
  dy: number;
  onStart: (index: number) => void;
  onMove: (dy: number) => void;
  onDrop: (dy: number) => void;
}) {
  const { colors } = useTheme();
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onActivate: () => onStart(index),
    onUpdate: (e) => onMove(e.translationY),
    onDeactivate: (e) => onDrop(e.translationY),
  });
  return (
    <View
      style={{
        height: ROW_HEIGHT,
        marginBottom: GAP,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingLeft: spacing.md,
        borderRadius: radius.md,
        backgroundColor: dragging ? colors.accentSoft : colors.surface,
        borderWidth: 1,
        borderColor: dragging ? colors.accent : colors.border,
        transform: [{ translateY: dragging ? dy : offset }],
        zIndex: dragging ? 10 : 0,
        elevation: dragging ? 6 : 0,
      }}>
      {item.left}
      <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
        {item.label}
      </Text>
      <GestureDetector gesture={pan}>
        <View
          accessibilityLabel={item.label}
          style={{ width: 52, height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' }}>
          <GripVertical size={22} color={colors.textMuted} strokeWidth={2} />
        </View>
      </GestureDetector>
    </View>
  );
}

/**
 * Drag-to-reorder list: hold the ⋮⋮ handle and drag a row up or down; the others make room.
 * `onReorder` gets the new order of ids when the row is dropped.
 */
export function ReorderList({
  items,
  onReorder,
}: {
  items: readonly ReorderItem[];
  onReorder: (ids: string[]) => void;
}) {
  const [drag, setDrag] = useState<Drag>(null);
  const target = drag ? dropIndex(drag.index, drag.dy, items.length) : -1;

  // Rows between the dragged row and its target shift by one slot to make room.
  const offsetOf = (i: number) => {
    if (!drag || i === drag.index) return 0;
    if (drag.index < target && i > drag.index && i <= target) return -ROW;
    if (drag.index > target && i < drag.index && i >= target) return ROW;
    return 0;
  };

  return (
    <View>
      {items.map((item, i) => (
        <Row
          key={item.id}
          item={item}
          index={i}
          offset={offsetOf(i)}
          dragging={drag?.index === i}
          dy={drag?.index === i ? drag.dy : 0}
          onStart={(index) => setDrag({ index, dy: 0 })}
          onMove={(dy) => setDrag((d) => (d ? { ...d, dy } : d))}
          onDrop={(dy) => {
            const from = drag?.index ?? i;
            const to = dropIndex(from, dy, items.length);
            setDrag(null);
            if (to !== from)
              onReorder(
                moveItem(
                  items.map((x) => x.id),
                  from,
                  to,
                ),
              );
          }}
        />
      ))}
    </View>
  );
}
