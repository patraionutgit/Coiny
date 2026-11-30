import { Check, ChevronRight, LayoutGrid, Pencil, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { CategoryRow } from '@/db/schema';
import { t } from '@/i18n';
import type { CategoryNode } from '@/repositories/categories';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

/** Finds a category (top level or sub) and its parent in a tree. */
export function findCategory(tree: readonly CategoryNode[], id: string | null) {
  if (!id) return null;
  for (const node of tree) {
    if (node.id === id) return { category: node as CategoryRow, parent: null };
    const sub = node.children.find((c) => c.id === id);
    if (sub) return { category: sub, parent: node as CategoryRow };
  }
  return null;
}

/** Label parts in the style "🍜 Mâncare › Prânz". */
export function categoryLabel(tree: readonly CategoryNode[], id: string | null) {
  const found = findCategory(tree, id);
  if (!found) return null;
  const { category, parent } = found;
  const top = parent ?? category;
  return {
    emoji: top.emoji,
    tint: top.tint,
    color: top.color,
    text: parent ? `${parent.name} › ${category.name}` : category.name,
  };
}

type FieldProps = { tree: readonly CategoryNode[]; value: string | null; open: boolean; onPress: () => void };

/**
 * Field row: icon tile + "Category" label + value or a "choose a category" placeholder + chevron.
 * Accent ring while the picker is open.
 */
export function CategoryField({ tree, value, open, onPress }: FieldProps) {
  const { colors, tileColor } = useTheme();
  const label = categoryLabel(tree, value);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${t('add.category')}: ${label?.text ?? t('add.chooseCategory')}`}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: 56,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        borderWidth: open ? 2 : 1,
        borderColor: open ? colors.accent : colors.borderStrong,
      }}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          backgroundColor: label ? tileColor(label.tint, label.color) : colors.surfaceMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {label ? (
          <Text style={{ fontSize: 19 }}>{label.emoji}</Text>
        ) : (
          <LayoutGrid size={18} color={colors.textMuted} strokeWidth={2} />
        )}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
          {t('add.category')}
        </Text>
        <Text
          variant="bodyStrong"
          weight={label ? '600' : '400'}
          color={label ? 'text' : 'textMuted'}
          numberOfLines={1}>
          {label?.text ?? t('add.chooseCategory')}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
    </Pressable>
  );
}

type PickerProps = {
  tree: readonly CategoryNode[];
  value: string | null;
  onChoose: (id: string) => void;
  onClose: () => void;
  onEdit: () => void;
};

/** Two-column picker: top-level categories on the left, subcategories ("parent only" first) on the right. */
export function CategoryPicker({ tree, value, onChoose, onClose, onEdit }: PickerProps) {
  const { colors } = useTheme();
  const selected = findCategory(tree, value);
  const [activeId, setActiveId] = useState<string | null>(
    (selected?.parent ?? selected?.category)?.id ?? tree.find((c) => c.children.length > 0)?.id ?? null,
  );
  const active = tree.find((c) => c.id === activeId) ?? null;

  return (
    <View
      testID="category-picker"
      style={{
        flex: 1,
        borderRadius: radius.card,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.borderStrong,
      }}>
      <View
        style={{
          height: 48,
          backgroundColor: colors.dark,
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: spacing.lg,
          paddingRight: 4,
        }}>
        <Text variant="sectionTitle" color="onDark" style={{ flex: 1 }} accessibilityRole="header">
          {t('add.category')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('add.editCategories')}
          onPress={onEdit}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Pencil size={18} color="#FFFFFF" strokeWidth={2} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('add.closeCategories')}
          onPress={onClose}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <X size={20} color="#FFFFFF" strokeWidth={2} />
        </Pressable>
      </View>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <ScrollView
          style={{ width: '54%', flexGrow: 0, borderRightWidth: 1, borderRightColor: colors.border }}>
          {tree.map((c) => {
            const isActive = c.id === activeId;
            const hasSubs = c.children.length > 0;
            return (
              <Pressable
                key={c.id}
                testID={`cat-${c.name}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => (hasSubs ? setActiveId(c.id) : onChoose(c.id))}
                style={{
                  height: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingLeft: 14,
                  paddingRight: 10,
                  backgroundColor: isActive ? colors.accentSoft : colors.surface,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.surfaceMuted,
                }}>
                <Text style={{ fontSize: 17 }}>{c.emoji}</Text>
                <Text
                  variant="bodyMedium"
                  weight={isActive ? '600' : '500'}
                  color={isActive ? 'accentStrong' : 'text'}
                  numberOfLines={1}
                  style={{ flex: 1 }}>
                  {c.name}
                </Text>
                {hasSubs ? (
                  <ChevronRight
                    size={16}
                    strokeWidth={2}
                    color={isActive ? colors.accentStrong : colors.text}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView style={{ flex: 1 }}>
          {active && active.children.length > 0
            ? [{ id: active.id, name: t('add.onlyParent', { name: active.name }) }, ...active.children].map(
                (s) => {
                  const isChosen = s.id === value;
                  return (
                    <Pressable
                      key={s.id}
                      testID={`sub-${s.name}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isChosen }}
                      onPress={() => onChoose(s.id)}
                      style={{
                        height: 48,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 14,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.surfaceMuted,
                      }}>
                      <Text
                        variant="bodyMedium"
                        weight={isChosen ? '600' : '500'}
                        color={isChosen ? 'accentStrong' : s.id === active.id ? 'textSubtle' : 'text'}
                        numberOfLines={1}
                        style={{ flex: 1 }}>
                        {s.name}
                      </Text>
                      {isChosen ? <Check size={16} strokeWidth={2.5} color={colors.accentStrong} /> : null}
                    </Pressable>
                  );
                },
              )
            : null}
        </ScrollView>
      </View>
    </View>
  );
}
