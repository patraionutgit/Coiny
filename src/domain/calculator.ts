/**
 * Keypad calculator. The expression is the text the user typed, e.g. "45,50+18".
 * Operators: + − × ÷ (real minus sign U+2212). Decimal separator: comma.
 * Evaluation is left to right (no precedence), in integer bani.
 */
import type { Bani } from './money';

export const OPERATORS = ['+', '−', '×', '÷'] as const;
export type Operator = (typeof OPERATORS)[number];
export type KeypadKey = Operator | ',' | '⌫' | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

/** Longest integer part per operand (999.999.999 lei keeps every sum a safe integer). */
const MAX_INT_DIGITS = 9;

const isOperator = (c: string | undefined): c is Operator =>
  c !== undefined && (OPERATORS as readonly string[]).includes(c);

/** The operand currently being typed (text after the last operator). */
function lastOperand(expr: string): string {
  let i = expr.length - 1;
  while (i >= 0 && !isOperator(expr[i])) i--;
  return expr.slice(i + 1);
}

/** Applies one key press to the expression, enforcing the input rules. Invalid presses are ignored. */
export function pressKey(expr: string, key: KeypadKey): string {
  if (key === '⌫') return expr.slice(0, -1);

  const last = expr[expr.length - 1];
  const operand = lastOperand(expr);

  if (isOperator(key)) {
    // Not first, never twice in a row, never right after a comma.
    if (expr === '' || isOperator(last) || last === ',') return expr;
    return expr + key;
  }

  if (key === ',') {
    if (operand.includes(',')) return expr;
    return expr + (operand === '' ? '0,' : ',');
  }

  // Digit.
  const [intPart = '', fraction] = operand.split(',');
  if (fraction !== undefined) {
    return fraction.length >= 2 ? expr : expr + key;
  }
  if (intPart === '0') return expr.slice(0, -1) + key; // leading zero is replaced
  if (intPart.length >= MAX_INT_DIGITS) return expr;
  return expr + key;
}

export function hasOperation(expr: string): boolean {
  // An operator followed by at least one digit.
  return /[+−×÷]\d/.test(expr);
}

function operandToBani(text: string): Bani {
  const [intPart = '0', fraction = ''] = text.split(',');
  return Number(intPart || '0') * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}

/** Integer division rounded half away from zero. */
function divRound(numerator: number, denominator: number): number {
  const q = Math.abs(numerator) / Math.abs(denominator);
  const rounded = Math.floor(q + 0.5);
  return Math.sign(numerator) * Math.sign(denominator) * rounded;
}

/**
 * Evaluates the expression left to right in bani, rounding half-up to the bani after each
 * multiplication/division. A trailing operator is ignored; division by zero leaves the
 * left value unchanged. Empty input evaluates to 0.
 */
export function evaluate(expr: string): Bani {
  const tokens = expr.match(/[+−×÷]|[0-9,]+/g) ?? [];
  let value: Bani | null = null;
  let op: Operator | null = null;
  for (const token of tokens) {
    if (isOperator(token)) {
      op = token;
      continue;
    }
    const n = operandToBani(token);
    if (value === null) value = n;
    else if (op === '+') value += n;
    else if (op === '−') value -= n;
    else if (op === '×') value = divRound(value * n, 100);
    else if (op === '÷') value = n === 0 ? value : divRound(value * 100, n);
    op = null;
  }
  return value ?? 0;
}

/**
 * Text for the amount display: "45,50" stays as typed; operators get spaces. Kept separate
 * from formatting so the user sees exactly what they typed.
 */
export function displayExpression(expr: string): string {
  return expr.replace(/([+−×÷])/g, ' $1 ');
}
