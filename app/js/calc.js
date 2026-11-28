// เครื่องคิดเลขแบบปลอดภัย (ไม่ใช้ eval): + - × ÷ ^ วงเล็บ % (เปอร์เซ็นต์) sqrt π
const FN = { sqrt: Math.sqrt, sin: (x) => Math.sin(x * Math.PI / 180), cos: (x) => Math.cos(x * Math.PI / 180), tan: (x) => Math.tan(x * Math.PI / 180), log: Math.log10, ln: Math.log };
const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3, 'neg': 2.5 }; // -2^2 = -(2^2)

export function tokenize(src) {
  const s = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '').replace(/π/g, 'pi');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const num = s.slice(i, j);
      if ((num.match(/\./g) || []).length > 1) throw new Error('ตัวเลขผิดรูป');
      out.push({ t: 'num', v: parseFloat(num) }); i = j; continue;
    }
    if (/[a-z]/i.test(c)) {
      let j = i; while (j < s.length && /[a-z]/i.test(s[j])) j++;
      const w = s.slice(i, j).toLowerCase();
      if (w === 'pi') out.push({ t: 'num', v: Math.PI });
      else if (w === 'e') out.push({ t: 'num', v: Math.E });
      else if (FN[w]) out.push({ t: 'fn', v: w });
      else throw new Error('ไม่รู้จัก ' + w);
      i = j; continue;
    }
    if ('+-*/%^()'.includes(c)) { out.push({ t: c === '(' || c === ')' ? c : 'op', v: c }); i++; continue; }
    throw new Error('ไม่รู้จักเครื่องหมาย ' + c);
  }
  return out;
}

export function evaluate(src) {
  const toks = tokenize(src);
  if (!toks.length) return 0;
  const out = [], ops = [];
  let prev = null;
  const apply = () => {
    const op = ops.pop();
    if (op.t === 'fn') { out.push(FN[op.v](need(1)[0])); return; }
    if (op.v === 'neg') { out.push(-need(1)[0]); return; }
    const [a, b] = need(2);
    out.push(op.v === '+' ? a + b : op.v === '-' ? a - b : op.v === '*' ? a * b : op.v === '/' ? a / b : op.v === '%' ? a % b : a ** b);
  };
  const need = (n) => { if (out.length < n) throw new Error('สูตรไม่ครบ'); return out.splice(-n); };
  for (let tk of toks) {
    if (tk.t === 'op' && tk.v === '%') { // เปอร์เซ็นต์: 50% = 0.5
      if (!prev || !(prev.t === 'num' || prev.t === ')')) throw new Error('ใส่ % หลังตัวเลข');
      out.push(need(1)[0] / 100);
      continue;
    }
    if (tk.t === 'num') {
      if (prev && (prev.t === 'num' || prev.t === ')')) throw new Error('ขาดเครื่องหมาย');
      out.push(tk.v);
    } else if (tk.t === 'fn' || tk.t === '(') {
      if (prev && (prev.t === 'num' || prev.t === ')')) ops.push({ t: 'op', v: '*' }); // 2(3) = 2×3
      ops.push(tk);
    } else if (tk.t === ')') {
      while (ops.length && ops.at(-1).t !== '(') apply();
      if (!ops.length) throw new Error('วงเล็บไม่ครบ');
      ops.pop();
      if (ops.length && ops.at(-1).t === 'fn') apply();
    } else {
      let v = tk.v;
      const unary = !prev || prev.t === 'op' || prev.t === '(' || prev.t === 'fn';
      if (unary) {
        if (v === '+') { prev = tk; continue; }
        if (v === '-') v = 'neg'; else throw new Error('สูตรไม่ครบ');
      }
      const right = v === '^' || v === 'neg';
      while (!unary && ops.length && ops.at(-1).t === 'op') {
        const top = ops.at(-1).v;
        if (PREC[top] > PREC[v] || (PREC[top] === PREC[v] && !right)) apply(); else break;
      }
      ops.push({ t: 'op', v });
      tk = { t: 'op', v };
    }
    prev = tk;
  }
  while (ops.length) {
    if (ops.at(-1).t === '(') throw new Error('วงเล็บไม่ครบ');
    apply();
  }
  if (out.length !== 1) throw new Error('สูตรไม่ครบ');
  const r = out[0];
  if (!Number.isFinite(r)) throw new Error('หารด้วยศูนย์หรือค่าเกินขอบเขต');
  return r;
}

export function format(n) {
  if (Math.abs(n) >= 1e15 || (Math.abs(n) < 1e-9 && n !== 0)) return n.toExponential(6);
  const r = Math.round(n * 1e10) / 1e10;
  return r.toLocaleString('en-US', { maximumFractionDigits: 10 });
}
