// มินิเกมในโลก: หมากรุก (2 คนเครื่องเดียว / เล่นกับคอมพิวเตอร์) และโป๊กเกอร์ Texas Hold'em (ชิปเล่นๆ)
import * as C from './games/chess.js';
import * as P from './games/poker.js';
import { t as tr } from './i18n.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* โหมดส่วนตัว */ } };

// ================================================================ หมากรุก
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const CK = 'hope.chess';

export function chess(el) {
  let cfg = load(CK, null) || { mode: 'cpu', me: 'w', level: 2, moves: [], flip: false };
  let s, sans, sel = -1, promo = null, thinking = false, timer = 0;

  const rebuild = () => {
    s = C.fromFEN(); sans = [];
    for (const mv of cfg.moves) {
      const m = C.legal(s).find((x) => x.from === mv.from && x.to === mv.to && (x.promo || '') === (mv.promo || ''));
      if (!m) { cfg.moves = cfg.moves.slice(0, sans.length); break; }
      sans.push(C.san(s, m)); C.play(s, m);
    }
  };
  const save = () => keep(CK, cfg);
  const cpuSide = () => (cfg.mode === 'cpu' ? (cfg.me === 'w' ? 'b' : 'w') : null);
  const who = (c) => tr(c === 'w' ? 'ขาว' : 'ดำ');

  const box = h(`<div class="chess">
    <div class="row wrap">
      <select class="c-mode" aria-label="${tr('โหมด')}"><option value="cpu">${tr('เล่นกับคอมพิวเตอร์')}</option><option value="two">${tr('2 คน เครื่องเดียว')}</option></select>
      <select class="c-level" aria-label="${tr('ระดับ')}"><option value="1">${tr('ง่าย')}</option><option value="2">${tr('ปกติ')}</option><option value="3">${tr('ยาก')}</option></select>
      <select class="c-me" aria-label="${tr('ฝ่าย')}"><option value="w">${tr('เล่นฝ่ายขาว')}</option><option value="b">${tr('เล่นฝ่ายดำ')}</option></select>
    </div>
    <div class="c-status"></div>
    <div class="c-board" role="grid"></div>
    <div class="row wrap" style="justify-content:center">
      <button class="btn sm c-new">${tr('เกมใหม่')}</button><button class="btn ghost sm c-undo">${tr('ถอยหลัง')}</button><button class="btn ghost sm c-flip">${tr('หมุนกระดาน')}</button>
    </div>
    <div class="c-moves muted"></div></div>`);
  const $ = (q) => box.querySelector(q);
  const board = $('.c-board'), status = $('.c-status');
  $('.c-mode').value = cfg.mode; $('.c-level').value = cfg.level; $('.c-me').value = cfg.me;

  const newGame = () => { cfg.moves = []; sel = -1; promo = null; clearTimeout(timer); thinking = false; save(); rebuild(); draw(); cpuTurn(); };
  $('.c-mode').onchange = (e) => { cfg.mode = e.target.value; newGame(); };
  $('.c-level').onchange = (e) => { cfg.level = +e.target.value; save(); };
  $('.c-me').onchange = (e) => { cfg.me = e.target.value; cfg.flip = cfg.me === 'b'; newGame(); };
  $('.c-new').onclick = newGame;
  $('.c-flip').onclick = () => { cfg.flip = !cfg.flip; save(); draw(); };
  $('.c-undo').onclick = () => {
    if (thinking || !cfg.moves.length) return;
    cfg.moves.pop();
    if (cpuSide() && cfg.moves.length && cfg.moves.length % 2 !== (cfg.me === 'w' ? 0 : 1)) cfg.moves.pop();
    sel = -1; promo = null; save(); rebuild(); draw(); cpuTurn();
  };

  const doMove = (m) => {
    sans.push(C.san(s, m)); C.play(s, m);
    cfg.moves.push({ from: m.from, to: m.to, promo: m.promo || '' });
    sel = -1; promo = null; save(); draw(); cpuTurn();
  };

  function cpuTurn() {
    if (!cpuSide() || s.turn !== cpuSide() || C.status(s) !== 'playing') return;
    thinking = true; draw();
    timer = setTimeout(() => {
      if (!box.isConnected) { thinking = false; return; }
      const m = C.bestMove(s, cfg.level);
      thinking = false;
      if (m) doMove(m);
    }, 250);
  }

  const statusText = () => {
    const st = C.status(s), cpu = cpuSide();
    if (st === 'checkmate') {
      const winner = s.turn === 'w' ? 'b' : 'w';
      return cpu ? tr(winner === cfg.me ? 'รุกจน! คุณชนะ 🎉' : 'รุกจน · คอมพิวเตอร์ชนะ ลองใหม่นะ') : tr('รุกจน! {who} ชนะ', { who: who(winner) });
    }
    if (st === 'stalemate') return tr('อับ · เสมอ');
    if (st === 'draw50') return tr('เสมอ (ไม่มีการกินหรือเดินเบี้ย 50 ตา)');
    if (st === 'repetition') return tr('เสมอ (ตำแหน่งซ้ำ 3 ครั้ง)');
    if (st === 'material') return tr('เสมอ (หมากเหลือไม่พอรุกจน)');
    const check = C.inCheck(s) ? ' · ' + tr('รุก!') : '';
    if (thinking) return tr('คอมพิวเตอร์กำลังคิด…');
    if (cpu) return (s.turn === cfg.me ? tr('ตาของคุณ') : tr('ตาคอมพิวเตอร์')) + check;
    return tr('ตาของฝ่าย{who}', { who: who(s.turn) }) + check;
  };

  function draw() {
    const moves = C.status(s) === 'playing' ? C.legal(s) : [];
    const targets = new Set(moves.filter((m) => m.from === sel).map((m) => m.to));
    const last = cfg.moves[cfg.moves.length - 1];
    const checkSq = C.inCheck(s) ? C.kingSq(s, s.turn) : -1;
    const mine = (p) => p && (p === p.toUpperCase() ? 'w' : 'b') === s.turn && (!cpuSide() || s.turn === cfg.me);
    status.textContent = statusText();
    if (promo) {
      const pick = h(`<span class="c-promo"> ${tr('เลื่อนขั้นเป็น')} </span>`);
      for (const m of promo) {
        const b = h(`<button class="btn ghost sm">${GLYPH[m.promo.toLowerCase()]}&#xFE0E;</button>`);
        b.onclick = () => doMove(m);
        pick.append(b);
      }
      status.append(pick);
    }
    board.innerHTML = '';
    board.classList.toggle('flip', !!cfg.flip);
    for (let v = 0; v < 64; v++) {
      const i = cfg.flip ? 63 - v : v, p = s.b[i], r = Math.floor(i / 8), c = i % 8;
      const cell = h(`<button class="c-sq ${(r + c) % 2 ? 'dark' : 'light'}" aria-label="${C.name(i)}"></button>`);
      if (p) cell.append(h(`<span class="c-pc ${p === p.toUpperCase() ? 'w' : 'b'}">${GLYPH[p.toLowerCase()]}&#xFE0E;</span>`));
      if (i === sel) cell.classList.add('sel');
      if (targets.has(i)) cell.classList.add(p ? 'cap' : 'dot');
      if (last && (i === last.from || i === last.to)) cell.classList.add('last');
      if (i === checkSq) cell.classList.add('check');
      if ((cfg.flip ? v % 8 === 0 : c === 0)) cell.append(h(`<i class="c-rank">${8 - r}</i>`));
      if ((cfg.flip ? v >= 56 : r === 7)) cell.append(h(`<i class="c-file">${'abcdefgh'[c]}</i>`));
      cell.onclick = () => {
        if (thinking) return;
        if (targets.has(i)) {
          const opts = moves.filter((m) => m.from === sel && m.to === i);
          if (opts.length > 1) { promo = opts; draw(); return; }
          return doMove(opts[0]);
        }
        promo = null;
        sel = mine(p) && sel !== i ? i : -1;
        draw();
      };
      board.append(cell);
    }
    const list = [];
    for (let k = 0; k < sans.length; k += 2) list.push(`${k / 2 + 1}. ${sans[k]} ${sans[k + 1] || ''}`);
    $('.c-moves').textContent = list.join('   ');
    $('.c-level').disabled = $('.c-me').disabled = cfg.mode !== 'cpu';
  }

  rebuild();
  el.append(box);
  draw();
  cpuTurn();
}

// ================================================================ โป๊กเกอร์
const HANDS = {
  high: 'ไพ่สูง', pair: 'หนึ่งคู่', twopair: 'สองคู่', trips: 'ตอง', straight: 'สเตรท',
  flush: 'ฟลัช', fullhouse: 'ฟูลเฮาส์', quads: 'โฟร์การ์ด', straightflush: 'สเตรทฟลัช',
};
const ACTS = { sb: 'บลายด์เล็ก', bb: 'บลายด์ใหญ่', fold: 'หมอบ', check: 'เช็ก', call: 'ตาม', raise: 'เพิ่มเดิมพัน' };
const PK = 'hope.poker';
let table = null, botTimer = 0;

function freshTable() {
  const bots = ['มิโกะ', 'ทาโร่', 'ลูน่า'];
  return P.newTable([{ name: 'me' }, ...bots.map((n) => ({ name: n, bot: true }))], { chips: 1000, sb: 10, bb: 20 });
}

export function poker(el) {
  if (!table) {
    table = freshTable();
    const saved = load(PK, null);
    if (Array.isArray(saved?.chips) && saved.chips.length === table.players.length && saved.chips.every((n) => Number.isInteger(n) && n >= 0)) {
      saved.chips.forEach((n, i) => { table.players[i].chips = n; });
    }
  }
  const T = table;
  const box = h(`<div class="poker">
    <div class="pk-bots"></div>
    <div class="pk-center"><div class="pk-board"></div><div class="pk-pot"></div><div class="pk-msg"></div></div>
    <div class="pk-me"></div>
    <div class="pk-bar"></div>
    <p class="muted">${tr('ชิปเล่นๆ ไม่ใช่เงินจริง · ไม่มีการซื้อหรือแลกอะไรทั้งสิ้น')}</p></div>`);
  const $ = (q) => box.querySelector(q);
  const name = (p) => (p.bot ? tr(p.name) : tr('คุณ'));
  const card = (c, hidden) => (hidden ? '<span class="pk-card back"></span>'
    : `<span class="pk-card ${P.suit(c) === 1 || P.suit(c) === 2 ? 'red' : ''}">${P.label(c)}</span>`);
  const lastAct = (i) => { for (let k = T.log.length - 1; k >= 0; k--) if (T.log[k].who === i) return T.log[k]; return null; };

  const seat = (p, i) => {
    const show = !p.bot || (T.street === 'done' && T.result?.showdown && !p.folded);
    const la = lastAct(i);
    const tag = p.out ? tr('หมดชิป') : p.folded ? tr('หมอบ') : p.allin ? tr('ออลอิน') : la ? tr(ACTS[la.act]) : '';
    const won = T.result?.wins[i] ? `<b class="pk-won">+${T.result.wins[i]}</b>` : '';
    const handName = T.result?.showdown && T.result.hands[i] && !p.folded ? `<span class="muted">${tr(HANDS[T.result.hands[i].cat])}</span>` : '';
    return `<div class="pk-seat ${T.turn === i ? 'turn' : ''} ${p.folded || p.out ? 'dim' : ''}">
      <div class="row"><b class="grow">${esc(name(p))}${T.dealer === i ? ' <span class="pk-d">D</span>' : ''}</b><span>🪙 ${p.chips}</span></div>
      <div class="pk-cards">${p.cards.map((c) => card(c, !show)).join('')}</div>
      <div class="row"><span class="muted grow">${tag}</span>${p.bet ? `<span class="pk-bet">${p.bet}</span>` : ''}${won}</div>${handName}</div>`;
  };

  function draw() {
    if (!box.isConnected && box.parentNode !== el) return;
    $('.pk-bots').innerHTML = T.players.slice(1).map((p, k) => seat(p, k + 1)).join('');
    $('.pk-me').innerHTML = seat(T.players[0], 0);
    $('.pk-board').innerHTML = [0, 1, 2, 3, 4].map((k) => (T.board[k] !== undefined ? card(T.board[k]) : '<span class="pk-card slot"></span>')).join('');
    $('.pk-pot').textContent = T.street === 'idle' ? '' : tr('กองกลาง {n}', { n: P.pot(T) });
    const me = T.players[0], msg = $('.pk-msg'), bar = $('.pk-bar');
    bar.innerHTML = '';
    msg.textContent = '';
    if (me.cards.length && T.board.length >= 3 && !me.folded) msg.textContent = tr('มือคุณตอนนี้: {hand}', { hand: tr(HANDS[P.CATS[P.best([...me.cards, ...T.board])[0]]]) });

    if (T.street === 'idle' || T.street === 'done') {
      if (T.street === 'done') {
        const w = T.result.wins.map((n, i) => (n ? `${name(T.players[i])} +${n}` : '')).filter(Boolean).join(' · ');
        msg.textContent = tr('ผู้ชนะ: {w}', { w });
      }
      keep(PK, { chips: T.players.map((p) => p.chips) });
      if (P.gameOver(T)) {
        msg.textContent += ' · ' + tr(me.chips > 0 ? 'คุณกวาดทั้งโต๊ะ! 🏆' : 'ชิปหมดแล้ว เริ่มใหม่ได้เลย');
        const b = h(`<button class="btn">${tr('เริ่มโต๊ะใหม่ (ชิป 1000)')}</button>`);
        b.onclick = () => { table = freshTable(); el.innerHTML = ''; poker(el); };
        bar.append(b);
      } else {
        const b = h(`<button class="btn">${tr(T.street === 'idle' ? 'แจกไพ่' : 'ตาต่อไป')}</button>`);
        b.onclick = () => { P.startHand(T); draw(); loop(); };
        bar.append(b);
        if (T.street === 'idle') {
          const r = h(`<button class="btn ghost sm">${tr('รีเซ็ตชิป')}</button>`);
          r.onclick = () => { table = freshTable(); keep(PK, null); el.innerHTML = ''; poker(el); };
          bar.append(r);
        }
      }
      return;
    }
    if (T.turn !== 0) { msg.textContent = tr('{who} กำลังคิด…', { who: name(T.players[T.turn]) }); return; }
    const o = P.options(T);
    const fold = h(`<button class="btn ghost">${tr('หมอบ')}</button>`);
    const call = h(`<button class="btn">${o.check ? tr('เช็ก') : tr('ตาม {n}', { n: o.toCall })}</button>`);
    fold.onclick = () => go({ type: 'fold' });
    call.onclick = () => go({ type: o.check ? 'check' : 'call' });
    bar.append(fold, call);
    if (o.raise) {
      const pt = P.pot(T);
      const wrap = h(`<div class="pk-raise"><input type="range" min="${o.minTo}" max="${o.maxTo}" step="10" value="${o.minTo}" aria-label="${tr('ยอดเพิ่ม')}"><button class="btn">${tr('เพิ่มเป็น {n}', { n: o.minTo })}</button>
        <div class="row"><button class="btn ghost sm" data-k="0.5">½ ${tr('กอง')}</button><button class="btn ghost sm" data-k="1">${tr('เต็มกอง')}</button><button class="btn ghost sm" data-k="all">${tr('ออลอิน')}</button></div></div>`);
      const range = wrap.querySelector('input'), rb = wrap.querySelector('.pk-raise > .btn');
      const set = (v) => { v = Math.max(o.minTo, Math.min(o.maxTo, Math.round(v))); range.value = v; rb.textContent = v >= o.maxTo ? tr('ออลอิน {n}', { n: v }) : tr('เพิ่มเป็น {n}', { n: v }); rb.dataset.to = v; };
      range.oninput = () => set(+range.value);
      wrap.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => set(b.dataset.k === 'all' ? o.maxTo : T.currentBet + pt * +b.dataset.k));
      rb.onclick = () => go({ type: 'raise', to: +(rb.dataset.to || o.minTo) });
      set(o.minTo);
      bar.append(wrap);
    }
  }

  function go(a) { P.act(T, a); draw(); loop(); }
  function loop() {
    clearTimeout(botTimer);
    if (T.street === 'done' || T.street === 'idle' || T.turn <= 0) return;
    botTimer = setTimeout(() => {
      if (!box.isConnected) return; // ปิดแผงแล้ว: หยุดไว้ เปิดใหม่ค่อยเล่นต่อ
      P.act(T, P.botMove(T)); draw(); loop();
    }, 650);
  }

  el.append(box);
  draw();
  loop();
}
