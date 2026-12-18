export interface EvalResult {
  ok: boolean;
  value: number;
  error?: string;
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.replace(/\s+/g, '');
  while (i < s.length) {
    const ch = s[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i;
      while (j < s.length && ((s[j] >= '0' && s[j] <= '9') || s[j] === '.')) j++;
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) throw new Error(`Invalid number near "${s.slice(i, j)}"`);
      tokens.push({ type: 'num', value: num });
      i = j;
    } else if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      let j = i;
      while (
        j < s.length &&
        ((s[j] >= 'a' && s[j] <= 'z') || (s[j] >= 'A' && s[j] <= 'Z') || (s[j] >= '0' && s[j] <= '9') || s[j] === '_')
      ) {
        j++;
      }
      tokens.push({ type: 'id', value: s.slice(i, j).toLowerCase() });
      i = j;
    } else if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
    } else if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
    } else {
      throw new Error(`Unsupported symbol "${ch}"`);
    }
  }
  return tokens;
}

const MATH_FUNCS: Record<string, (v: number) => number> = {
  sin: (v) => Math.sin(v),
  cos: (v) => Math.cos(v),
  tan: (v) => Math.tan(v),
  asin: (v) => Math.asin(v),
  acos: (v) => Math.acos(v),
  atan: (v) => Math.atan(v),
  sqrt: (v) => Math.sqrt(v),
  abs: (v) => Math.abs(v),
  log: (v) => Math.log10(v),
  ln: (v) => Math.log(v),
  exp: (v) => Math.exp(v),
  floor: (v) => Math.floor(v),
  ceil: (v) => Math.ceil(v),
};

export function evaluateMathExpression(
  expr: string,
  vars: Record<string, number> = {}
): EvalResult {
  try {
    const cleaned = expr.trim();
    if (!cleaned) return { ok: false, value: NaN, error: 'Empty expression' };
    const tokens = tokenize(cleaned);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): number => {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parsePower();
      while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
        const op = consume().value;
        const right = parsePower();
        if (op === '/' && Math.abs(right) < 1e-12) {
          throw new Error('Division by zero');
        }
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };

    const parsePower = (): number => {
      const base = parseUnary();
      if (peek()?.type === 'op' && peek()!.value === '^') {
        consume();
        const exp = parsePower();
        return Math.pow(base, exp);
      }
      return base;
    };

    const parseUnary = (): number => {
      if (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePrimary();
    };

    const parsePrimary = (): number => {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');
      if (tok.type === 'num') {
        consume();
        return tok.value;
      }
      if (tok.type === 'paren' && tok.value === '(') {
        consume();
        const inner = parseExpr();
        const closing = consume();
        if (!closing || closing.type !== 'paren' || closing.value !== ')') {
          throw new Error('Missing closing parenthesis');
        }
        return inner;
      }
      if (tok.type === 'id') {
        consume();
        const name = tok.value;
        if (peek()?.type === 'paren' && peek()!.value === '(') {
          consume();
          const arg = parseExpr();
          const closing = consume();
          if (!closing || closing.type !== 'paren' || closing.value !== ')') {
            throw new Error(`Missing ')' after ${name}(`);
          }
          const fn = MATH_FUNCS[name];
          if (!fn) throw new Error(`Unknown function "${name}"`);
          return fn(arg);
        }
        if (name === 'pi') return Math.PI;
        if (name === 'e') return Math.E;
        if (Object.prototype.hasOwnProperty.call(vars, name)) {
          return vars[name];
        }
        throw new Error(`Unknown variable "${name}"`);
      }
      throw new Error('Invalid syntax');
    };

    const val = parseExpr();
    if (pos < tokens.length) throw new Error('Unexpected trailing input');
    if (!Number.isFinite(val)) return { ok: false, value: NaN, error: 'Non-finite result' };
    return { ok: true, value: val };
  } catch (err) {
    return {
      ok: false,
      value: NaN,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

export interface PlotPoint {
  x: number;
  y: number;
}

export function sampleFunctionSeries(
  expr: string,
  xMin: number,
  xMax: number,
  steps = 60,
  extraVars: Record<string, number> = {}
): PlotPoint[] {
  const pts: PlotPoint[] = [];
  const count = Math.max(4, steps);
  for (let i = 0; i <= count; i++) {
    const x = xMin + (i / count) * (xMax - xMin);
    const res = evaluateMathExpression(expr, { ...extraVars, x });
    if (res.ok && Math.abs(res.value) < 1e4) {
      pts.push({ x, y: res.value });
    }
  }
  return pts;
}

export function numericalDerivative(
  expr: string,
  x: number,
  h = 1e-4,
  extraVars: Record<string, number> = {}
): number | null {
  const fPlus = evaluateMathExpression(expr, { ...extraVars, x: x + h });
  const fMinus = evaluateMathExpression(expr, { ...extraVars, x: x - h });
  if (!fPlus.ok || !fMinus.ok) return null;
  return (fPlus.value - fMinus.value) / (2 * h);
}

export function simpsonIntegral(
  expr: string,
  a: number,
  b: number,
  segments = 40,
  extraVars: Record<string, number> = {}
): number | null {
  const n = segments % 2 === 0 ? segments : segments + 1;
  const h = (b - a) / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const x = a + i * h;
    const res = evaluateMathExpression(expr, { ...extraVars, x });
    if (!res.ok) return null;
    const coeff = i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2;
    sum += coeff * res.value;
  }
  return (h / 3) * sum;
}

export function vectorDot(a: [number, number, number], b: [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vectorCross(
  a: [number, number, number],
  b: [number, number, number]
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vectorMag(v: [number, number, number]): number {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

export function determinant3x3(m: [number[], number[], number[]]): number {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
}

export interface MissionAssessmentResult {
  accuracyPct: number;
  formulaScore: number;
  strategyScore: number;
  executionScore: number;
  overallGrade: 'S' | 'A' | 'B' | 'C';
  feedbackSummary: string;
}

export function evaluateMissionAssessment({
  correct,
  attempts,
  elapsedSec,
  difficulty,
}: {
  correct: boolean;
  attempts: number;
  elapsedSec: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}): MissionAssessmentResult {
  if (!correct) {
    return {
      accuracyPct: 0,
      formulaScore: 40,
      strategyScore: 45,
      executionScore: 35,
      overallGrade: 'C',
      feedbackSummary:
        'Check your variable substitution and formula units, adjust the live 3D controls to inspect the behavior, and retry.',
    };
  }

  const safeAttempts = Math.max(1, attempts);
  const accuracyPct = Math.max(55, Math.round(100 - (safeAttempts - 1) * 15));
  const diffBonus = difficulty === 'advanced' ? 6 : difficulty === 'intermediate' ? 3 : 0;
  const speedBonus = elapsedSec <= 25 ? 10 : elapsedSec <= 60 ? 5 : 0;

  const formulaScore = Math.min(100, accuracyPct + diffBonus);
  const strategyScore = Math.min(100, Math.round((accuracyPct + 92) / 2) + diffBonus);
  const executionScore = Math.min(100, Math.round(accuracyPct * 0.9 + speedBonus));
  const avg = (accuracyPct + formulaScore + strategyScore + executionScore) / 4;
  const overallGrade: 'S' | 'A' | 'B' | 'C' =
    avg >= 93 ? 'S' : avg >= 82 ? 'A' : avg >= 70 ? 'B' : 'C';

  const feedbackSummary =
    safeAttempts === 1
      ? `First-try mastery (${elapsedSec}s). Formula selection, variable handling, and 3D execution are spot-on.`
      : `Solved in ${safeAttempts} attempts (${elapsedSec}s). Review the step-by-step derivation below to sharpen speed.`;

  return {
    accuracyPct,
    formulaScore,
    strategyScore,
    executionScore,
    overallGrade,
    feedbackSummary,
  };
}
