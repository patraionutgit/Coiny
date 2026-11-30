import { fireEvent, render, screen } from '@testing-library/react-native';

import { CategoryPicker } from '@/features/add/CategoryPicker';
import { Keypad } from '@/features/add/Keypad';
import type { CategoryNode } from '@/repositories/categories';
import { AmountText } from '@/ui/AmountText';

jest.mock('expo-haptics', () => ({ selectionAsync: () => Promise.resolve() }));

const cat = (id: string, name: string, children: CategoryNode['children'] = []): CategoryNode => ({
  id,
  name,
  emoji: '🍜',
  kind: 'expense',
  parentId: null,
  tint: '#FFF1DC',
  color: '#F79009',
  sortOrder: 0,
  archived: false,
  createdAt: '',
  updatedAt: '',
  deletedAt: null,
  children,
});

const sub = (id: string, name: string, parentId: string) => ({ ...cat(id, name), parentId });

const tree = [
  cat('food', 'Mâncare', [sub('lunch', 'Prânz', 'food'), sub('dinner', 'Cină', 'food')]),
  cat('pets', 'Animale'),
];

describe('Keypad', () => {
  it('sends key presses, including operators', async () => {
    const onPress = jest.fn();
    await render(<Keypad onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('key-4'));
    await fireEvent.press(screen.getByTestId('key-+'));
    await fireEvent.press(screen.getByLabelText('Șterge ultima cifră'));
    expect(onPress.mock.calls.map((c) => c[0])).toEqual(['4', '+', '⌫']);
  });

  it('has no operators in digits-only mode', async () => {
    await render(<Keypad onPress={jest.fn()} withOperators={false} />);
    expect(screen.queryByTestId('key-+')).toBeNull();
    expect(screen.getByTestId('key-0')).toBeTruthy();
  });
});

describe('CategoryPicker', () => {
  const setup = async (value: string | null = null) => {
    const onChoose = jest.fn();
    await render(
      <CategoryPicker tree={tree} value={value} onChoose={onChoose} onClose={jest.fn()} onEdit={jest.fn()} />,
    );
    return onChoose;
  };

  it('opens on the first category with subcategories and chooses a subcategory', async () => {
    const onChoose = await setup();
    expect(screen.getByText('Doar Mâncare')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sub-Prânz'));
    expect(onChoose).toHaveBeenCalledWith('lunch');
  });

  it('the parent-only option chooses the parent only', async () => {
    const onChoose = await setup();
    await fireEvent.press(screen.getByText('Doar Mâncare'));
    expect(onChoose).toHaveBeenCalledWith('food');
  });

  it('a category without subcategories is chosen immediately', async () => {
    const onChoose = await setup();
    await fireEvent.press(screen.getByTestId('cat-Animale'));
    expect(onChoose).toHaveBeenCalledWith('pets');
  });

  it('marks the current choice', async () => {
    await setup('dinner');
    expect(screen.getByTestId('sub-Cină').props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('AmountText', () => {
  it('formats and colours by sign', async () => {
    await render(<AmountText amount={-4550} />);
    expect(screen.getByText('−45,50 lei')).toBeTruthy();
    expect(screen.getByLabelText('minus 45 de lei și 50 de bani')).toBeTruthy();
  });

  it('shows a plus for incomes', async () => {
    await render(<AmountText amount={3520000} />);
    expect(screen.getByText('+35.200 lei')).toBeTruthy();
  });
});
