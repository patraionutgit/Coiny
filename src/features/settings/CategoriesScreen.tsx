import { router } from 'expo-router';
import { ArrowLeft, ArrowUpDown, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import type { CategoryKind, CategoryRow } from '@/db/schema';
import { t } from '@/i18n';
import { DISTINCT_COLORS, nearestSlot, tintOf } from '@/domain/colors';
import {
  createCategory,
  ensureDistinctCategoryColors,
  listCategoryTree,
  removeCategory,
  reorderCategories,
  updateCategory,
} from '@/repositories/categories';
import { Card } from '@/ui/Card';
import { FormField } from '@/ui/FormField';
import { IconButton } from '@/ui/IconButton';
import { ReorderList } from '@/ui/ReorderList';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

const PALETTE: { tint: string; color: string }[] = DISTINCT_COLORS.map((color) => ({
  color,
  tint: tintOf(color),
}));

type Editing = { category?: CategoryRow; parent?: CategoryRow; kind: CategoryKind };

function CategorySheet({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const { category, parent, kind } = editing;
  const [name, setName] = useState(category?.name ?? '');
  const [emoji, setEmoji] = useState(category?.emoji ?? parent?.emoji ?? '📦');
  const [paletteIndex, setPaletteIndex] = useState(() => {
    const current = category?.color ?? parent?.color;
    if (current) return nearestSlot(current);
    // A new main category starts on a colour no other category of its kind uses.
    const used = new Set(listCategoryTree(db, kind).map((c) => nearestSlot(c.color)));
    return Math.max(
      0,
      PALETTE.findIndex((_, i) => !used.has(i)),
    );
  });
  const isSub = !!(parent ?? category?.parentId);

  const save = () => {
    if (!name.trim()) return;
    const colorsPick = PALETTE[paletteIndex] ?? PALETTE[0]!;
    if (category) {
      updateCategory(db, category.id, { name: name.trim(), emoji, ...(isSub ? {} : colorsPick) });
      if (!isSub) ensureDistinctCategoryColors(db, category.id);
    } else {
      const id = createCategory(db, {
        kind,
        name: name.trim(),
        emoji,
        parentId: parent?.id ?? null,
        sortOrder: 999,
        ...(parent ? { tint: parent.tint, color: parent.color } : colorsPick),
      });
      if (!parent) ensureDistinctCategoryColors(db, id);
    }
    onClose();
  };

  const remove = () => {
    if (!category) return;
    const result = removeCategory(db, category.id);
    toast({ message: result === 'archived' ? t('categories.archived') : t('categories.deleted') });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={
        category
          ? t('categories.edit')
          : parent
            ? t('categories.subOf', { name: parent.name })
            : t('categories.add')
      }>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ width: 90 }}>
          <FormField
            label={t('categories.emoji')}
            value={emoji}
            onChangeText={(v) => setEmoji([...v].slice(-2).join(''))}
          />
        </View>
        <View style={{ flex: 1 }}>
          <FormField
            label={t('categories.name')}
            value={name}
            onChangeText={setName}
            maxLength={30}
            autoFocus={!category}
          />
        </View>
      </View>
      {!isSub ? (
        <View style={{ gap: 6 }}>
          <Text variant="captionMedium" color="textSubtle">
            {t('categories.color')}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {PALETTE.map((p, i) => (
              <Pressable
                key={p.color}
                accessibilityRole="radio"
                accessibilityState={{ checked: i === paletteIndex }}
                accessibilityLabel={p.color}
                onPress={() => setPaletteIndex(i)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: p.color,
                  borderWidth: i === paletteIndex ? 3 : 0,
                  borderColor: colors.text,
                }}
              />
            ))}
          </View>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={save}
        style={{
          height: 50,
          borderRadius: radius.md,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text variant="bodyStrong" color="onAccent">
          {t('categories.save')}
        </Text>
      </Pressable>
      {category ? (
        <Pressable
          accessibilityRole="button"
          onPress={remove}
          style={{ alignItems: 'center', padding: spacing.sm }}>
          <Text variant="bodyStrong" color="expenseText">
            {t('categories.remove')}
          </Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

/** Manage categories: expense/income tabs, subcategories inline, add/edit/archive, drag to reorder. */
export function CategoriesScreen() {
  const { colors, tileColor } = useTheme();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [editing, setEditing] = useState<Editing | null>(null);
  const tree = useDbQuery((d) => listCategoryTree(d, kind));

  const [reordering, setReordering] = useState(false);

  return (
    <Screen
      header={
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          <IconButton
            icon={ArrowLeft}
            variant="plain"
            label={t('category.back')}
            onPress={() => router.back()}
          />
          <Text variant="screenTitle" accessibilityRole="header" style={{ flex: 1 }}>
            {t('categories.title')}
          </Text>
          {reordering ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setReordering(false)}
              style={{
                minHeight: 44,
                paddingHorizontal: spacing.lg,
                borderRadius: radius.pill,
                backgroundColor: colors.accent,
                justifyContent: 'center',
              }}>
              <Text variant="bodyStrong" color="onAccent">
                {t('categories.reorderDone')}
              </Text>
            </Pressable>
          ) : (
            <>
              <IconButton
                icon={ArrowUpDown}
                label={t('categories.reorder')}
                onPress={() => setReordering(true)}
              />
              <IconButton icon={Plus} label={t('categories.add')} onPress={() => setEditing({ kind })} />
            </>
          )}
        </View>
      }>
      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          value={kind}
          onChange={setKind}
          segments={[
            { value: 'expense', label: t('summary.expenses') },
            { value: 'income', label: t('summary.income') },
          ]}
        />
        {reordering ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="caption" color="textMuted">
              {t('categories.reorderHint')}
            </Text>
            <ReorderList
              items={tree.map((c) => ({
                id: c.id,
                label: c.name,
                left: (
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: radius.tile,
                      backgroundColor: tileColor(c.tint, c.color),
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ fontSize: 18 }}>{c.emoji}</Text>
                  </View>
                ),
              }))}
              onReorder={(ids) => reorderCategories(db, ids)}
            />
          </View>
        ) : null}
        {reordering
          ? null
          : tree.map((c) => (
              <Card key={c.id} style={{ gap: spacing.xs, paddingVertical: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('categories.edit')}: ${c.name}`}
                    onPress={() => setEditing({ category: c, kind })}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      minHeight: 48,
                    }}>
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: radius.tile,
                        backgroundColor: tileColor(c.tint, c.color),
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text style={{ fontSize: 19 }}>{c.emoji}</Text>
                    </View>
                    <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </Pressable>
                </View>
                {c.children.map((sub) => (
                  <Pressable
                    key={sub.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('categories.edit')}: ${sub.name}`}
                    onPress={() => setEditing({ category: sub, parent: c, kind })}
                    style={{ minHeight: 40, justifyContent: 'center', paddingLeft: 52 }}>
                    <Text variant="bodyMedium" color="textBody">
                      {sub.name}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setEditing({ parent: c, kind })}
                  style={{
                    minHeight: 40,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingLeft: 52,
                  }}>
                  <Plus size={14} color={colors.accent} strokeWidth={2.2} />
                  <Text variant="captionMedium" weight="600" color="accent">
                    {t('categories.addSub')}
                  </Text>
                </Pressable>
              </Card>
            ))}
      </View>
      {editing ? <CategorySheet editing={editing} onClose={() => setEditing(null)} /> : null}
    </Screen>
  );
}
