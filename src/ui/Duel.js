import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './html.js';
import { useApp } from './context.js';
import { Mascot } from './Mascot.js';
import { Confirm } from './Sheet.js';
import { IconX } from './icons.js';
import { Rich, plain } from './Rich.js';
import { QuestionView, isRight } from './Quiz.js';
import { subjectsForProfile, getTopic } from '../content/catalog.js';
import { buildDuel, nextExamTopics, duelPlayable, duelQuestion, DUEL_COUNTS } from '../logic/duel.js';
import { createDuelGame, DUEL_TIMING } from '../logic/duelGame.js';
import * as A from '../state/actions.js';
import { Avatar } from './Avatar.js';
import { ownLook } from '../logic/pass.js';

// Live quiz duel against a classmate (website only): setup → lobby → questions → result.
const LEVELS = [['leicht', 'Leicht'], ['mittel', 'Mittel'], ['schwer', 'Schwer']];
const LEVEL_NAME = Object.fromEntries(LEVELS);
const PROBLEM = {
  not_your_class: ['Nur für die Klasse', 'Dieses Duell ist nur für die Klasse – tritt erst mit dem Klassen-Code bei.'],
  duel_taken: ['Schon besetzt', 'Da ist schon jemand anders eingestiegen. Fordere selbst jemanden heraus!'],
  duel_over: ['Schon vorbei', 'Dieses Duell ist schon vorbei oder wurde abgebrochen.'],
  update: ['Bitte erst aktualisieren', 'Dein Gegner hat eine neuere Version von Paukbar. Lade die App neu, dann klappt das Duell.'],
  offline: ['Keine Verbindung', 'Für ein Duell brauchst du Internet. Versuch es gleich nochmal.'],
  server: ['Das hat nicht geklappt', 'Versuch es gleich nochmal.'],
};
const CREATE_ERR = { no_class: 'Tritt erst einer Klasse bei.', offline: 'Keine Verbindung. Versuch es gleich nochmal.' };

const buildId = () => (typeof document !== 'undefined' && document.querySelector('meta[name="paukbar-build"]')?.content) || null;
const timing = () => (typeof window !== 'undefined' && window.__PAUKBAR_TEST__?.duelTiming) || DUEL_TIMING;
const summary = s => [s.label, s.count && `${s.count} Fragen`, LEVEL_NAME[s.level]].filter(Boolean).join(' · ');

function Shell({ title = 'Quiz-Duell', onClose, children, closeLabel = 'Schließen' }) {
  return html`<div class="overlay" role="dialog" aria-label="Quiz-Duell"><div class="overlay-inner duel">
    <div class="ov-head">${onClose && html`<button class="icon-btn" aria-label=${closeLabel} onClick=${onClose}><${IconX} /></button>`}<h1>${title}</h1></div>
    ${children}
  </div></div>`;
}

export function DuelView({ join = null, opponent = null, guard = null }) {
  const app = useApp();
  const [duel, setDuel] = useState(null);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    if (!join) return;
    app.server.joinDuel(join).then(d => {
      if (duelPlayable(d, buildId()) === 'ok') return setDuel(d);
      setProblem('update');
      app.server.cancelDuel(d.id).catch(() => {}); // free the seat again
    }).catch(e => setProblem(PROBLEM[e?.code] ? e.code : 'server'));
  }, []);
  if (problem) {
    const [h, p] = PROBLEM[problem];
    return html`<${Shell} onClose=${app.closeOverlay}><div class="empty"><${Mascot} mood="encourage" /><h2>${h}</h2><p>${p}</p>
      ${problem === 'update' && html`<button class="btn primary" onClick=${() => location.reload()}>Jetzt aktualisieren</button>`}
      ${problem === 'not_your_class' && html`<button class="btn primary" onClick=${() => app.goTab('klasse')}>Zur Klasse</button>`}
    </div><//>`;
  }
  if (duel) return html`<${DuelGame} duel=${duel} invited=${opponent} guard=${guard} />`;
  if (join) return html`<${Shell} onClose=${app.closeOverlay}><p class="entry-meta">Duell wird geöffnet …</p><//>`;
  return html`<${DuelSetup} opponent=${opponent} onCreated=${setDuel} />`;
}

function DuelSetup({ opponent, onCreated }) {
  const app = useApp();
  const { state, today } = app;
  const subjects = subjectsForProfile(state.profile).filter(s => s.topics.length);
  const exam = nextExamTopics(state, today);
  const [scope, setScope] = useState(exam ? 'exam' : 'subject');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || null);
  const subject = subjects.find(s => s.id === subjectId) || subjects[0];
  const [topicId, setTopicId] = useState(subject?.topics[0]?.id || null);
  const [count, setCount] = useState(10);
  const [level, setLevel] = useState('mittel');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pickSubject = id => { setSubjectId(id); setTopicId(subjects.find(s => s.id === id)?.topics[0]?.id || null); };
  const create = async () => {
    setErr('');
    const id = scope === 'topic' ? topicId : scope === 'subject' ? subject?.id : null;
    const { settings, questions } = buildDuel(app.getState(), today, { scope, id, count, level, build: buildId() });
    if (!questions.length) return setErr('Dazu gibt es keine passenden Fragen. Wähl etwas anderes oder eine andere Schwierigkeit.');
    setBusy(true);
    try {
      const duelId = await app.server.createDuel({ settings, questions });
      const d = await app.server.duelState(duelId);
      if (questions.length < count) app.toast(`Nur ${questions.length} passende Fragen – das Duell hat ${questions.length}.`);
      if (opponent) app.classLive?.sendInvite(opponent.key, duelId, state.profile.name, settings.label);
      onCreated(d);
    } catch (e) { setErr(CREATE_ERR[e?.code] || 'Das hat nicht geklappt. Versuch es gleich nochmal.'); setBusy(false); }
  };
  return html`<${Shell} title=${opponent ? `Duell gegen ${opponent.name}` : 'Neues Duell'} onClose=${app.closeOverlay}>
    <p class="up-label">Worum geht’s?</p>
    <div class="seg" role="group" aria-label="Inhalt">
      <button aria-pressed=${scope === 'topic'} onClick=${() => setScope('topic')}>Thema</button>
      <button aria-pressed=${scope === 'subject'} onClick=${() => setScope('subject')}>Fach</button>
      <button aria-pressed=${scope === 'exam'} disabled=${!exam} onClick=${() => setScope('exam')}>Nächste Arbeit</button>
    </div>
    ${scope === 'exam' && exam && html`<p class="entry-meta duel-hint">Fragen aus „${exam.entry.title}“ (${exam.topicIds.length} ${exam.topicIds.length === 1 ? 'Thema' : 'Themen'}).</p>`}
    ${!exam && html`<p class="entry-meta duel-hint">„Nächste Arbeit“ geht, sobald im Planer eine Klausur mit Themen steht.</p>`}
    ${scope !== 'exam' && html`<div class="chips-wrap duel-chips" role="group" aria-label="Fach">${subjects.map(s => html`<button class="checkchip" aria-pressed=${s.id === subject?.id} onClick=${() => pickSubject(s.id)}>${s.short}</button>`)}</div>`}
    ${scope === 'topic' && subject && html`<div class="field"><label for="duel-topic">Thema</label>
      <select id="duel-topic" value=${topicId} onChange=${e => setTopicId(e.target.value)}>${subject.topics.map(t => html`<option value=${t.id}>${plain(t.title)}</option>`)}</select></div>`}
    <p class="up-label">Länge</p>
    <div class="seg" role="group" aria-label="Länge">${DUEL_COUNTS.map(n => html`<button aria-pressed=${count === n} onClick=${() => setCount(n)}>${n} Fragen</button>`)}</div>
    <p class="up-label">Schwierigkeit</p>
    <div class="seg" role="group" aria-label="Schwierigkeit">${LEVELS.map(([k, l]) => html`<button aria-pressed=${level === k} onClick=${() => setLevel(k)}>${l}</button>`)}</div>
    <p class="entry-meta duel-hint">20 Sekunden pro Frage. Richtig = 100 Punkte + bis zu 50 fürs Tempo.</p>
    ${err && html`<p class="login-err" role="alert">${err}</p>`}
    <div class="q-spacer"></div>
    <button class="btn primary block" disabled=${busy || (scope !== 'exam' && !subject) || (scope === 'exam' && !exam)} onClick=${create}>Duell erstellen</button>
  <//>`;
}

function Score({ v }) {
  const app = useApp();
  const t = v.duel.totals || { me: 0, them: 0 };
  return html`<div class="duel-score" aria-label=${`Du ${t.me} Punkte, ${v.themName || 'Gegner'} ${t.them} Punkte`}>
    <div class="me"><${Avatar} look=${ownLook(app.state)} size=${36} /><div><span>Du</span><b>${t.me}</b></div></div><span class="vs">vs</span>
    <div class="them"><div><span>${v.themName || 'Gegner'}${v.themOnline ? '' : ' ⚠'}</span><b>${t.them}</b></div><${Avatar} look=${v.themLook} size=${36} /></div>
  </div>`;
}

function DuelGame({ duel, invited, guard }) {
  const app = useApp();
  const T = timing();
  const game = useRef(null);
  const [v, setV] = useState(null);
  const [sel, setSel] = useState(null);
  const [picked, setPicked] = useState([]);
  const rewarded = useRef(false);
  useEffect(() => {
    let live = true;
    const g = createDuelGame({ server: app.server, duel, name: app.getState().profile.name, look: ownLook(app.getState()), timing: T, onChange: x => { if (live) setV(x); } });
    game.current = g;
    setV(g.view());
    return () => { live = false; if (g.view().phase !== 'done') g.quit().finally(() => g.dispose()); else g.dispose(); };
  }, []);
  useEffect(() => { setSel(null); setPicked([]); }, [v?.idx]);
  // Result: XP for right answers, wrong ones go to the Fehler-Training (like any quiz).
  useEffect(() => {
    if (v?.phase !== 'done' || v.duel.status !== 'done' || rewarded.current) return;
    rewarded.current = true;
    const mine = v.duel.answers.filter(a => a.who === 'me');
    const right = mine.filter(a => a.correct).length;
    if (right) app.dispatch(A.rewardXp, app.today, right * 10);
    v.duel.questions.forEach((q, i) => { const a = mine.find(x => x.idx === i); if (a && !a.correct && getTopic(q.topicId)) app.dispatch(A.recordMistake, q.topicId, q.qi, app.today); });
  }, [v?.phase]);
  if (!v) return null;
  const g = game.current;
  const them = v.themName || 'Dein Gegner';
  const giveUp = () => app.openSheet(() => html`<${Confirm} title="Aufgeben?" text=${`Dann gewinnt ${them}.`} yes="Ja, aufgeben" no="Weiterspielen" onYes=${() => { app.closeSheet(); g.quit(); }} onClose=${app.closeSheet} />`);
  // Back gesture while playing: ask first (lobby and result close normally).
  if (guard) guard.current = () => { const ph = game.current?.view().phase; if (ph !== 'question' && ph !== 'reveal') return false; giveUp(); return true; };

  if (v.phase === 'lobby') {
    const host = v.duel.role === 'host';
    const ready = host && v.themOnline && v.duel.guestName;
    const link = `${location.origin}${location.pathname}#duel=${v.duel.id}`;
    const shareLink = async () => {
      const text = `⚔️ Quiz-Duell in Paukbar (${v.duel.settings.label || 'Quiz'}) – mach mit: ${link}`;
      try {
        if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); app.toast('Link kopiert – schick ihn in eure Klassen-Gruppe'); }
      } catch { /* closed the share sheet */ }
    };
    const invite = p => { app.classLive?.sendInvite(p.key, v.duel.id, app.state.profile.name, v.duel.settings.label); app.toast(`Einladung an ${p.name} geschickt`); };
    const others = (app.classLive?.online || []);
    return html`<${Shell} title="Quiz-Duell" onClose=${app.closeOverlay} closeLabel="Duell abbrechen">
      <div class="card duel-lobby">
        <p class="kicker">${summary(v.duel.settings)}</p>
        ${ready ? html`<h2>${v.duel.guestName} ist da!</h2><p class="entry-meta">Bereit? Ihr bekommt dieselben Fragen zur selben Zeit.</p>`
          : host ? html`<h2>Warte auf Gegner …</h2><p class="entry-meta">${invited ? `Einladung an ${invited.name} geschickt. ` : ''}Lade jemanden aus deiner Klasse ein oder teile den Link.</p>`
          : html`<h2>Warte, bis ${v.duel.hostName} startet …</h2><p class="entry-meta">Gleich geht’s los.</p>`}
        ${!v.live && html`<p class="login-err">Die Live-Verbindung klappt gerade nicht. Prüf dein Internet.</p>`}
      </div>
      ${host && !ready && html`<button class="btn line block" onClick=${shareLink}>Link teilen</button>
        <div class="card"><h2>Online jetzt</h2>
          ${others.length ? others.map(p => html`<div class="online-row"><${Avatar} look=${p.look} size=${34} /><b>${p.name}</b><button class="btn small line" onClick=${() => invite(p)}>Einladen</button></div>`)
            : html`<p class="entry-meta">Gerade ist niemand sonst aus der Klasse online. Teil einfach den Link.</p>`}
        </div>`}
      <div class="q-spacer"></div>
      ${host && html`<button class="btn primary block" disabled=${!ready} onClick=${() => g.start()}>Duell starten</button>`}
      <button class="btn ghost block" onClick=${app.closeOverlay}>${host ? 'Abbrechen' : 'Verlassen'}</button>
    <//>`;
  }

  if (v.phase === 'done') return html`<${DuelResult} v=${v} />`;

  const q = duelQuestion(v.duel, v.idx);
  if (typeof window !== 'undefined' && window.__PAUKBAR_TEST__) window.__PAUKBAR_TEST__.duelQ = { idx: v.idx, phase: v.phase, q };
  if (!q) return html`<${Shell} onClose=${giveUp} closeLabel="Aufgeben"><p class="entry-meta">Lädt …</p><//>`;
  const n = v.duel.questions.length;
  const topic = getTopic(v.duel.questions[v.idx].topicId)?.topic;
  const reveal = v.phase === 'reveal';
  const waiting = !reveal && v.answeredMe;
  const ans = who => v.duel.answers.find(a => a.idx === v.idx && a.who === who);
  const pickOne = k => { if (waiting || reveal) return; setSel(k); g.answer(isRight(q, k, [])); };
  const pickOrder = p => { if (waiting || reveal) return; setPicked(p); if (p.length === q.items.length) g.answer(isRight(q, null, p)); };
  const mine = ans('me'), theirs = ans('them');
  return html`<${Shell} title=${`Frage ${v.idx + 1}/${n}`} onClose=${giveUp} closeLabel="Aufgeben">
    <${Score} v=${v} />
    <div class=${`duel-timer ${v.answeredMe || reveal ? 'stop' : ''}`} aria-hidden="true"><i key=${`t${v.idx}`} style=${`animation-duration:${T.answerMs}ms`}></i></div>
    ${topic && html`<p class="kicker" style="text-align:left">${plain(topic.title)}</p>`}
    <fieldset class="duel-q" disabled=${waiting}>
      <${QuestionView} q=${q} sel=${sel} setSel=${pickOne} picked=${picked} setPicked=${pickOrder} checked=${reveal ? { ok: !!v.mine?.correct } : null} seed=${v.idx + 11} />
    </fieldset>
    ${waiting && html`<p class="duel-wait" role="status">${v.answeredThem ? `${them} hat auch geantwortet …` : `Warte auf ${them} …`}</p>`}
    ${!waiting && !reveal && v.answeredThem && html`<p class="duel-wait" role="status">⚡ ${them} hat schon geantwortet!</p>`}
    ${reveal && html`<div class=${`feedback ${v.mine?.correct ? 'ok' : 'bad'}`} role="status">
      <${Mascot} mood=${v.mine?.correct ? 'happy' : 'encourage'} />
      <div>
        <h3>${v.mine?.correct ? `Richtig! +${mine?.points ?? ''}` : v.mine?.timeUp ? 'Zeit um!' : 'Nicht ganz.'}</h3>
        <p><b>${them}:</b> ${theirs ? (theirs.correct ? `richtig, +${theirs.points}` : 'falsch') : 'keine Antwort'}</p>
        ${!v.mine?.correct && q.type === 'mc' && html`<p><b>Richtig ist:</b> <${Rich} inline text=${q.options[q.answer]} /></p>`}
        ${!v.mine?.correct && q.type === 'tf' && html`<p><b>Die Aussage ist ${q.answer ? 'richtig' : 'falsch'}.</b></p>`}
        ${!v.mine?.correct && q.type === 'order' && html`<ol>${q.items.map(it => html`<li><${Rich} inline text=${it} /></li>`)}</ol>`}
        <${Rich} text=${q.explain} />
      </div>
    </div>`}
    ${v.error === 'offline' && html`<p class="login-err" role="alert">Keine Verbindung – deine Antwort kam evtl. nicht an.</p>`}
  <//>`;
}

function DuelResult({ v }) {
  const app = useApp();
  const d = v.duel;
  const them = v.themName || (d.role === 'host' ? d.guestName : d.hostName) || 'Dein Gegner';
  if (d.status !== 'done') {
    const text = d.endedReason === 'expired' ? 'Das Duell ist abgelaufen (15 Minuten ohne Ende).' : v.quit ? 'Du hast das Duell abgebrochen.' : `${them} hat das Duell abgebrochen.`;
    return html`<${Shell} onClose=${app.closeOverlay}><div class="empty"><${Mascot} mood="encourage" /><h2>Duell abgebrochen</h2><p>${text}</p>
      <button class="btn primary" onClick=${app.closeOverlay}>Fertig</button></div><//>`;
  }
  const t = d.totals;
  const title = d.result === 'win' ? 'Du gewinnst!' : d.result === 'tie' ? 'Unentschieden!' : t.them - t.me < 100 ? 'Knapp verloren' : `${them} gewinnt`;
  const sub = d.endedReason === 'forfeit' ? (d.result === 'win' ? `${them} hat aufgegeben.` : 'Du hast aufgegeben.')
    : d.endedReason === 'gone' ? `${them} war nicht mehr da – gewertet nach Punkten.`
    : d.result === 'win' ? 'Stark! Schneller und richtiger.' : d.result === 'tie' ? 'Gleich viele Punkte – Revanche?' : 'Schau dir unten die Lösungen an.';
  const mine = d.answers.filter(a => a.who === 'me');
  const right = mine.filter(a => a.correct).length;
  return html`<div class="overlay" role="dialog" aria-label="Quiz-Duell"><div class="overlay-inner duel">
    <div class="duel-result">
      <${Mascot} mood=${d.result === 'loss' ? 'encourage' : 'happy'} />
      <h1>${title}</h1>
      <p class="entry-meta">${sub}</p>
      <div class="duel-final"><span>Du</span><b>${t.me}</b><i>:</i><b>${t.them}</b><span>${them}</span></div>
      ${right > 0 && html`<span class="xp-gain">+${right * 10} XP</span>`}
    </div>
    <div class="card duel-review"><h2>Alle Fragen</h2>
      ${d.questions.map((qq, i) => {
        const q = duelQuestion(d, i);
        if (!q || i > d.curIdx) return null; // only the questions that were asked
        const a = d.answers.find(x => x.idx === i && x.who === 'me');
        const b = d.answers.find(x => x.idx === i && x.who === 'them');
        return html`<details class="duel-qrow"><summary><span class=${a?.correct ? 'ok-text' : 'bad-text'}>${a?.correct ? '✓' : '✗'}</span> Frage ${i + 1}<span class="entry-meta">${a?.correct ? `+${a.points}` : '0'} · ${them} ${b?.correct ? `+${b.points}` : '0'}</span></summary>
          <${Rich} text=${q.q} />
          ${q.type === 'mc' && html`<p><b>Richtig:</b> <${Rich} inline text=${q.options[q.answer]} /></p>`}
          ${q.type === 'tf' && html`<p><b>Die Aussage ist ${q.answer ? 'richtig' : 'falsch'}.</b></p>`}
          ${q.type === 'order' && html`<ol>${q.items.map(it => html`<li><${Rich} inline text=${it} /></li>`)}</ol>`}
          <${Rich} text=${q.explain} />
        </details>`;
      })}
    </div>
    <div class="sheet-actions">
      <button class="btn primary block" onClick=${app.closeOverlay}>Fertig</button>
      <button class="btn line block" onClick=${() => { app.closeOverlay(); app.openDuel({}); }}>Neues Duell</button>
    </div>
  </div></div>`;
}
