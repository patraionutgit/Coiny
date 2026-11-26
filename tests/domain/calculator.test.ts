import { displayExpression, evaluate, hasOperation, pressKey, type KeypadKey } from '@/domain/calculator';

const type = (keys: string, start = '') =>
  [...keys].reduce((expr, k) => pressKey(expr, k as KeypadKey), start);

describe('pressKey', () => {
  it('builds numbers with a comma decimal', () => {
    expect(type('45,50')).toBe('45,50');
  });

  it('allows at most 2 decimals per operand', () => {
    expect(type('1,234')).toBe('1,23');
    expect(type('1,23+4,567')).toBe('1,23+4,56');
  });

  it('replaces a leading zero with the next digit', () => {
    expect(type('05')).toBe('5');
    expect(type('7+05')).toBe('7+5');
  });

  it('prefixes a lone comma with 0 and allows one comma per operand', () => {
    expect(type(',5')).toBe('0,5');
    expect(type('1,2,3')).toBe('1,23');
    expect(type('1,2+,5')).toBe('1,2+0,5');
  });

  it('does not repeat operators or start with one', () => {
    expect(type('+')).toBe('');
    expect(type('5+−')).toBe('5+');
    expect(type('5××2')).toBe('5×2');
  });

  it('does not accept an operator right after a comma', () => {
    expect(type('5,+')).toBe('5,');
  });

  it('backspace removes the last character', () => {
    expect(type('45,5⌫')).toBe('45,');
    expect(pressKey('', '⌫')).toBe('');
  });

  it('limits the integer part to 9 digits', () => {
    expect(type('12345678901')).toBe('123456789');
  });
});

describe('evaluate', () => {
  it.each([
    ['', 0],
    ['45,50', 4550],
    ['45,50+18', 6350],
    ['100−40,5', 5950],
    ['12,5×3', 3750],
    ['100÷3', 3333],
    ['2÷3', 67],
    ['10+5×2', 3000],
    ['5−10', -500],
    ['0,05×0,5', 3],
  ])('%s = %i bani', (expr, bani) => {
    expect(evaluate(expr)).toBe(bani);
  });

  it('ignores a trailing operator', () => {
    expect(evaluate('45+')).toBe(4500);
  });

  it('ignores division by zero', () => {
    expect(evaluate('45÷0')).toBe(4500);
    expect(evaluate('45÷0+5')).toBe(5000);
  });

  it('reads a trailing comma as no decimals', () => {
    expect(evaluate('45,')).toBe(4500);
    expect(evaluate('45,5')).toBe(4550);
  });
});

describe('hasOperation / displayExpression', () => {
  it('detects a complete operation', () => {
    expect(hasOperation('45,50')).toBe(false);
    expect(hasOperation('45+')).toBe(false);
    expect(hasOperation('45+1')).toBe(true);
  });

  it('spaces operators for display', () => {
    expect(displayExpression('45,50+18')).toBe('45,50 + 18');
  });
});
