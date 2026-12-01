// Runs one live duel for one player. The host drives the questions over the duel channel:
//   host: q(idx) → both answer (a) → host: r(idx) → … → end.  bye = someone gave up.
// The database is the truth: every reveal and the result are read back with duelState, and the
// guest re-reads it when messages go missing (watchdog). The opponent leaving the channel for
// goneMs ends the duel by points.
export const DUEL_TIMING = { answerMs: 20000, revealMs: 3500, graceMs: 1500, goneMs: 30000, watchMs: 6000 };

const over = st => st?.status === 'done' || st?.status === 'cancelled';

export function createDuelGame({ server, duel, name = '', look = null, timing = {}, onChange = () => {}, now = () => Date.now() }) {
  const T = { ...DUEL_TIMING, ...timing };
  const id = duel.id;
  const host = duel.role === 'host';
  const timers = {};
  const asked = new Set();
  const revealed = new Set();
  let disposed = false, starting = false, finishing = false;
  let submitting = Promise.resolve();
  let ch = null;
  let v = {
    phase: over(duel) ? 'done' : 'lobby', duel, idx: -1, qStart: 0, answeredMe: false, answeredThem: false, mine: null,
    themOnline: false, themName: (host ? duel.guestName : duel.hostName) || '', themLook: null, live: true, error: null,
  };

  const set = patch => { if (disposed) return; v = { ...v, ...patch }; onChange(v); };
  const clear = k => { clearTimeout(timers[k]); delete timers[k]; };
  const clearAll = () => { for (const k of Object.keys(timers)) if (k !== 'gone') clear(k); };
  const arm = (k, ms, fn) => { clear(k); timers[k] = setTimeout(() => { delete timers[k]; if (!disposed) fn(); }, ms); };
  const send = msg => { try { ch?.send(msg); } catch { /* the watchdog and the server state cover lost messages */ } };
  const fresh = async () => { try { return await server.duelState(id); } catch { return null; } };

  const toDone = async (st, extra = {}) => {
    clearAll(); clear('gone');
    st = st || (await fresh()) || { ...v.duel, status: v.duel.status === 'lobby' ? 'cancelled' : v.duel.status };
    set({ phase: 'done', duel: st, ...extra });
  };

  const showQuestion = i => {
    if (asked.has(i) || finishing) return;
    asked.add(i);
    clearAll();
    set({ phase: 'question', idx: i, qStart: now(), answeredMe: false, answeredThem: false, mine: null });
    if (!v.themOnline && !timers.gone) arm('gone', T.goneMs, () => finish('gone')); // started just as they left
    arm('answer', T.answerMs, () => answer(false, true));
    if (host) arm('host', T.answerMs + T.graceMs, () => reveal(i));
    else arm('watch', T.answerMs + T.revealMs + T.watchMs, resync);
  };

  // Host only: show the solution once per question, then move on.
  const reveal = async i => {
    if (revealed.has(i) || finishing) return;
    revealed.add(i);
    clear('host'); clear('answer');
    await submitting;
    const st = (await fresh()) || v.duel;
    if (over(st)) return toDone(st);
    send({ t: 'r', idx: i });
    set({ phase: 'reveal', idx: i, duel: st, ...(v.answeredMe ? {} : { answeredMe: true, mine: { correct: false, timeUp: true } }) });
    arm('next', T.revealMs, () => advance(i));
  };

  const advance = async i => {
    if (i + 1 >= v.duel.questions.length) return finish('normal');
    try { await server.setQuestion(id, i + 1); }
    catch (e) { if (e?.code === 'duel_over') return toDone(); arm('next', T.watchMs, () => advance(i)); return; }
    send({ t: 'q', idx: i + 1 });
    showQuestion(i + 1);
  };

  const finish = async reason => {
    if (finishing) return;
    finishing = true;
    clearAll(); clear('gone');
    let st = null;
    try { st = await server.finishDuel(id, reason); } catch { st = await fresh(); }
    send({ t: 'end' });
    await toDone(st);
  };

  // Guest: the host showed the solution.
  const showReveal = async i => {
    clear('watch'); clear('answer');
    const st = (await fresh()) || v.duel;
    if (over(st)) return toDone(st);
    const mine = v.idx === i && v.answeredMe ? v.mine : { correct: false, timeUp: true };
    set({ phase: 'reveal', idx: i, duel: st, answeredMe: true, mine });
    arm('watch', T.revealMs + T.watchMs, resync);
  };

  // Guest watchdog: read the duel again (lost message, phone was asleep).
  const resync = async () => {
    const st = await fresh();
    if (!st) return arm('watch', T.watchMs, resync);
    if (over(st)) return toDone(st);
    if (st.status === 'running' && st.curIdx > v.idx) return showQuestion(st.curIdx);
    if (st.status === 'running' && st.curIdx === v.idx && v.phase === 'lobby') return showQuestion(st.curIdx);
    arm('watch', T.watchMs, resync);
  };

  const answer = (correct, timeUp = false) => {
    if (v.phase !== 'question' || v.answeredMe) return;
    const i = v.idx;
    const ms = now() - v.qStart;
    set({ answeredMe: true, mine: { correct: !!correct, timeUp } });
    clear('answer');
    submitting = (async () => {
      try {
        const r = await server.submitAnswer(id, i, !!correct, ms);
        send({ t: 'a', idx: i });
        if (host && r.count >= 2) reveal(i);
      } catch (e) {
        if (e?.code === 'duel_over') toDone();
        else if (e?.code === 'offline') set({ error: 'offline' });
      }
    })();
    return submitting;
  };

  const onMessage = m => {
    if (disposed || !m) return;
    if (m.t === 'q' && !host) showQuestion(m.idx);
    else if (m.t === 'a' && m.idx === v.idx) { set({ answeredThem: true }); if (host && v.answeredMe) submitting.then(() => reveal(m.idx)); }
    else if (m.t === 'r' && !host) showReveal(m.idx);
    else if (m.t === 'bye' && v.phase === 'lobby') {
      // The guest left the lobby: the seat is free again, keep waiting (the host closing it ends it).
      fresh().then(st => { if (!st || disposed) return; if (over(st)) toDone(st); else set({ duel: st, themName: st.guestName || '' }); });
    } else if (m.t === 'end' || m.t === 'bye') toDone();
  };

  const onPresence = list => {
    if (disposed) return;
    const other = list.find(p => p.key !== duel.role);
    set({ themOnline: !!other, themName: other?.name || v.themName, themLook: other?.look || v.themLook });
    if (other) clear('gone');
    else if ((v.phase === 'question' || v.phase === 'reveal') && !timers.gone) arm('gone', T.goneMs, () => finish('gone'));
    if (v.phase === 'lobby' && host) fresh().then(st => { if (st && !disposed) { if (over(st)) toDone(st); else set({ duel: st, themName: st.guestName || v.themName }); } });
  };

  try {
    ch = server.channel(`duel:${id}`, {
      key: duel.role, meta: { name, look }, onMessage, onPresence,
      onStatus: st => set({ live: st === 'SUBSCRIBED' || (st !== 'CHANNEL_ERROR' && st !== 'TIMED_OUT' && v.live) }),
    });
  } catch { v = { ...v, live: false }; }

  if (!host && !over(duel)) {
    if (duel.status === 'running' && duel.curIdx >= 0) setTimeout(() => showQuestion(duel.curIdx), 0);
    else arm('watch', T.watchMs, resync);
  }

  return {
    view: () => v,
    async start() {
      if (!host || v.phase !== 'lobby' || starting) return;
      starting = true;
      try { await server.startDuel(id); }
      catch (e) { starting = false; if (e?.code === 'duel_over') return toDone(); set({ error: e?.code || 'server' }); return; }
      send({ t: 'q', idx: 0 });
      showQuestion(0);
    },
    answer,
    async quit() {
      if (v.phase === 'done') return;
      finishing = true;
      clearAll(); clear('gone');
      try { await server.cancelDuel(id); } catch { /* the 15-minute cleanup ends it anyway */ }
      send({ t: 'bye' });
      const st = await fresh();
      set({ phase: 'done', duel: st || { ...v.duel, status: 'cancelled' }, quit: true });
    },
    dispose() {
      disposed = true;
      for (const k of Object.keys(timers)) clear(k);
      try { ch?.leave(); } catch { /* already gone */ }
    },
  };
}
