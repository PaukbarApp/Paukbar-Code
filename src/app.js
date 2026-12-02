import { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'preact/hooks';
import { Fragment } from 'preact';
import { html } from './ui/html.js';
import { AppCtx } from './ui/context.js';
import { Header } from './ui/Header.js';
import { TabBar } from './ui/TabBar.js';
import { Onboarding } from './ui/Onboarding.js';
import { LearnTab } from './ui/LearnTab.js';
import { Placeholder } from './ui/Placeholder.js';
import { Quiz } from './ui/Quiz.js';
import { SheetView } from './ui/SheetView.js';
import { Paywall } from './ui/Paywall.js';
import { KiTab } from './ui/KiTab.js';
import { ProfileTab } from './ui/ProfileTab.js';
import { KlausurTraining } from './ui/KlausurTraining.js';
import { MatheProbeView } from './ui/MatheProbe.js';
import { Tour } from './ui/Tour.js';
import { PlannerTab } from './ui/PlannerTab.js';
import { ZettelTab } from './ui/ZettelTab.js';
import { Flashcards } from './ui/Flashcards.js';
import { Probeklausur, Formelsammlung, Lerntimer } from './ui/Tools.js';
import { KlasseView } from './ui/Klasse.js';
import { getTopic } from './content/catalog.js';
import { ThemaView } from './ui/ThemaView.js';
import { RandomExamSheet, NotfallView } from './ui/Insights.js';
import { KlasseTab } from './ui/KlasseTab.js';
import { DuelView } from './ui/Duel.js';
import { useClassLive } from './ui/classLive.js';
import { ownLook, cleanLook } from './logic/pass.js';
import * as A from './state/actions.js';
import { todayKey } from './logic/dates.js';
import { checkForUpdate } from './logic/update.js';
import { practiceSet } from './logic/practice.js';
import { Privacy } from './ui/Privacy.js';

export function App({ store, initialState, caps, server = null, account: initialAccount = null }) {
  const [state, setState] = useState(initialState);
  const [tab, setTab] = useState('learn');
  const [overlays, setOverlays] = useState([]);
  const overlay = overlays.at(-1) || null;
  const [sheet, setSheet] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [kiCtx, setKiCtx] = useState(null);
  const [chat, setChat] = useState([]);
  const ref = useRef(state);
  const today = todayKey();
  const [timer, setTimer] = useState({ mode: 'focus', endAt: null, left: 25 * 60 });

  // Back gesture / back button on the standalone website closes the top layer (sheet, then overlay).
  const layers = overlays.length + (sheet ? 1 : 0);
  const hist = useRef({ pushed: 0, ignore: 0 });
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  const overlaysRef = useRef(overlays);
  overlaysRef.current = overlays;
  const topLevel = typeof window !== 'undefined' && window.top === window;
  useLayoutEffect(() => {
    if (!topLevel) return;
    const h = hist.current;
    if (layers > h.pushed) { for (let i = h.pushed; i < layers; i++) history.pushState({ paukbar: i + 1 }, ''); h.pushed = layers; }
    else if (layers < h.pushed) { const n = h.pushed - layers; h.pushed = layers; h.ignore += 1; history.go(-n); }
  }, [layers]);
  useEffect(() => {
    if (!topLevel) return;
    const onPop = () => {
      const h = hist.current;
      if (h.ignore > 0) { h.ignore -= 1; return; }
      if (h.pushed === 0) return;
      // An overlay may stop the back gesture (a running duel asks "Aufgeben?" first): stay, re-add the step.
      if (!sheetRef.current && overlaysRef.current.at(-1)?.guard?.current?.()) { history.pushState({ paukbar: h.pushed }, ''); return; }
      h.pushed -= 1;
      if (sheetRef.current) setSheet(null); else setOverlays(st => st.slice(0, -1));
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const flush = () => store.flush();
    addEventListener('pagehide', flush);
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onVis); };
  }, [store]);

  const api = useMemo(() => {
    const dispatch = (fn, ...args) => {
      const next = fn(ref.current, ...args);
      ref.current = next;
      setState(next);
      store.save(next);
      return next;
    };
    let toastTimer;
    const a = {
      dispatch,
      getState: () => ref.current,
      goTab: id => { setOverlays([]); setSheet(null); setTab(id); scrollTo(0, 0); },
      openSheet: render => setSheet(() => render),
      closeSheet: () => setSheet(null),
      openOverlay: o => { setSheet(null); setOverlays(st => [...st, { ...o, oid: Math.random().toString(36).slice(2) }]); },
      closeOverlay: () => setOverlays(st => st.slice(0, -1)),
      toast: msg => { clearTimeout(toastTimer); setToastMsg(msg); toastTimer = setTimeout(() => setToastMsg(null), 2600); },
    };
    a.startQuiz = topicId => { const key = `${topicId}-${Date.now()}`; a.openOverlay({ render: () => html`<${Quiz} topicId=${topicId} key=${key} />` }); };
    a.openZettel = topicId => a.openOverlay({ render: () => html`<${SheetView} topicId=${topicId} key=${topicId} />` });
    a.openStation = topicId => a.openOverlay({ render: () => html`<${ThemaView} topicId=${topicId} key=${topicId} />` });
    a.openCards = topicId => { const key = `fc-${topicId}-${Date.now()}`; a.openOverlay({ render: () => html`<${Flashcards} topicId=${topicId} key=${key} />` }); };
    a.openMistakes = onlyTopic => {
      const items = Object.values(ref.current.mistakes || {}).filter(m => (!onlyTopic || m.topicId === onlyTopic) && getTopic(m.topicId)?.topic.quiz[m.qi]).sort((x, y) => y.count - x.count).slice(0, 12).map(({ topicId, qi }) => ({ topicId, qi }));
      const key = `mi-${Date.now()}`;
      a.openOverlay({ render: () => html`<${Quiz} items=${items} key=${key} />` });
    };
    a.openPractice = topicId => { const key = `pr-${topicId}-${Date.now()}`; const items = practiceSet(topicId, 8); a.openOverlay({ render: () => html`<${Quiz} items=${items} title="Mehr üben" kind="random" key=${key} />` }); };
    a.openExam = (preset, max) => { const key = `pk-${Date.now()}`; a.openOverlay({ render: () => html`<${Probeklausur} preset=${preset} max=${max} key=${key} />` }); };
    a.openRandom = () => a.openSheet(() => html`<${RandomExamSheet} />`);
    a.openNotfall = (entry, subjectId) => a.openOverlay({ render: () => html`<${NotfallView} entry=${entry} subjectId=${subjectId} key=${`nf-${entry?.id || subjectId || ''}`} />` });
    a.openFormeln = (topicIds, label) => a.openOverlay({ render: () => html`<${Formelsammlung} topicIds=${topicIds} label=${label} key=${`fo-${[].concat(topicIds).join()}`} />` });
    a.openKlasse = () => a.openOverlay({ render: () => html`<${KlasseView} key="klasse" />` });
    a.openTimer = () => a.openOverlay({ render: () => html`<${Lerntimer} key="timer" />` });
    a.openMatheProbe = () => { const key = `mp-${Date.now()}`; a.openOverlay({ render: () => html`<${MatheProbeView} key=${key} />` }); };
    a.openKlausur = () => a.openOverlay({ render: () => html`<${KlausurTraining} key="kt" />` });
    a.openPaywall = (reason, onDone) => a.openSheet(() => html`<${Paywall} reason=${reason} onDone=${onDone} />`);
    a.openKi = ctx => { setKiCtx(ctx || null); a.goTab('ki'); };
    a.openDuel = (opts = {}) => {
      const key = `duel-${opts.join || ''}-${Date.now()}`;
      const guard = { current: null };
      a.openOverlay({ guard, render: () => html`<${DuelView} join=${opts.join || null} opponent=${opts.opponent || null} guard=${guard} key=${key} />` });
    };
    a.openPrivacy = () => a.openOverlay({ render: () => html`<${Privacy} onClose=${a.closeOverlay} key="privacy" />` });
    return a;
  }, [store]);

  // Website with accounts: who is signed in, and whether saving to the server works.
  const [account, setAccount] = useState(initialAccount);
  const [syncStatus, setSyncStatus] = useState(store.syncStatus || 'ok');
  useEffect(() => {
    if (!server) return;
    const off = store.onStatus?.(setSyncStatus);
    const retry = () => store.flush();
    addEventListener('online', retry);
    return () => { off?.(); removeEventListener('online', retry); };
  }, []);

  // Admin: number of Börse entries waiting for a decision (dot at the Profil tab); checked on every tab change.
  const isAdmin = !!(server && account?.isAdmin);
  const [adminOpen, setAdminOpen] = useState(0);
  useEffect(() => {
    if (!isAdmin) { setAdminOpen(0); return undefined; }
    let alive = true;
    server.adminOpenCount().then(n => alive && setAdminOpen(n)).catch(() => {});
    return () => { alive = false; };
  }, [isAdmin, tab]);

  // Website: who of my class is online, duel invites, and duel links (#duel=<id>).
  const classLive = useClassLive(server, account, state.profile.name, ownLook(state));
  // Keep only unlocked looks stored (after reset, restore or the other device's state).
  useEffect(() => { if (cleanLook(state) !== state) api.dispatch(cleanLook); }, [state]);
  useEffect(() => {
    if (!server) return undefined;
    const openLink = () => {
      const m = location.hash.match(/^#duel=([A-Za-z0-9-]{1,64})$/);
      if (!m) return;
      history.replaceState(history.state, '', location.pathname + location.search);
      api.openDuel({ join: m[1] });
    };
    openLink();
    addEventListener('hashchange', openLink);
    return () => removeEventListener('hashchange', openLink);
  }, []);

  // Website: look for a newer version on start and whenever the app comes back to the front.
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    const mine = document.querySelector('meta[name="paukbar-build"]')?.content;
    if (!mine || window.top !== window) return;
    let last = 0;
    const check = async () => {
      if (document.hidden || Date.now() - last < 10 * 60000) return;
      last = Date.now();
      if (await checkForUpdate(fetch, location.href.split('#')[0], mine)) setUpdate(true);
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  // Lerntimer runs at app level so it keeps going when its window is closed.
  useEffect(() => {
    if (!timer.endAt) return;
    const t = setTimeout(() => {
      if (timer.mode === 'focus') { api.dispatch(A.logMinutes, todayKey(), 25); api.toast('25 Minuten geschafft! Zeit für eine Pause.'); setTimer({ mode: 'break', endAt: null, left: 5 * 60 }); }
      else { api.toast('Pause vorbei, weiter geht’s!'); setTimer({ mode: 'focus', endAt: null, left: 25 * 60 }); }
    }, Math.max(0, timer.endAt - Date.now()));
    return () => clearTimeout(t);
  }, [timer]);

  const ctx = { ...api, state, today, caps, store, tab, overlay, kiCtx, setKiCtx, chat, setChat, timer, setTimer, server, account, setAccount, syncStatus, classLive, adminOpen, setAdminOpen };

  if (!state.profile.onboarded) {
    return html`<${AppCtx.Provider} value=${ctx}><${Onboarding} onDone=${p => api.dispatch(A.completeOnboarding, p)} /><//>`;
  }
  const page = {
    learn: html`<${LearnTab} />`,
    planner: html`<${PlannerTab} />`,
    klasse: html`<${KlasseTab} />`,
    market: html`<${ZettelTab} />`,
    ki: html`<${KiTab} />`,
    profile: html`<${ProfileTab} />`,
  }[tab];
  return html`<${AppCtx.Provider} value=${ctx}>
    <div class="app">
      <${Header} />
      <main>${page}</main>
    </div>
    <${TabBar} tab=${tab} onTab=${api.goTab} hasKi=${!!caps.sample} dots=${{ profile: adminOpen > 0 }} />
    ${overlays.map(o => html`<${Fragment} key=${o.oid}>${o.render()}<//>`)}
    ${sheet?.()}
    ${!state.tourDone && tab === 'learn' && !overlay && html`<${Tour} hasKi=${!!caps.sample} onDone=${() => api.dispatch(A.finishTour)} />`}
    ${toastMsg && html`<div class="toast" role="status">${toastMsg}</div>`}
    ${server && classLive.invite && html`<div class="invite-bar" role="alert">
      <span>⚔️ <b>${classLive.invite.from}</b> fordert dich heraus${classLive.invite.label ? ` (${classLive.invite.label})` : ''}</span>
      <div><button class="btn small marker" onClick=${() => { const id = classLive.invite.duelId; classLive.dismiss(); api.openDuel({ join: id }); }}>Annehmen</button>
      <button class="btn small ghost" onClick=${classLive.dismiss}>Später</button></div>
    </div>`}
    ${server && syncStatus === 'offline' && html`<div class="sync-bar" role="status">Offline – wird später gespeichert</div>`}
    ${server && syncStatus === 'conflict' && html`<div class="overlay" role="dialog" aria-label="Welchen Stand behalten?"><div class="overlay-inner">
      <h1 style="margin-top:8px">Welchen Stand behalten?</h1>
      <p>Auf einem anderen Gerät wurde inzwischen auch gelernt. Welcher Stand soll bleiben? Der andere wird ersetzt.</p>
      <div class="choice-grid">
        <button class="choice" onClick=${() => store.resolve('local')}><span>Diesen Stand<small>von diesem Gerät</small></span></button>
        <button class="choice" onClick=${async () => { try { const s = await store.resolve('remote'); api.dispatch(A.replaceState, s); } catch { api.toast('Keine Verbindung. Versuch es gleich nochmal.'); } }}><span>Stand vom anderen Gerät<small>aus deinem Konto</small></span></button>
      </div>
    </div></div>`}
    ${update && html`<div class="update-bar" role="status"><span>Neue Version von Paukbar ist da.</span><button class="btn small marker" onClick=${() => location.reload()}>Aktualisieren</button></div>`}
  <//>`;
}
