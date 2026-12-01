import { useState, useRef, useEffect, useMemo } from 'preact/hooks';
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
import { Tour } from './ui/Tour.js';
import { PlannerTab } from './ui/PlannerTab.js';
import { ZettelTab } from './ui/ZettelTab.js';
import { Flashcards } from './ui/Flashcards.js';
import { Probeklausur, Formelsammlung, Lerntimer } from './ui/Tools.js';
import { KlasseView } from './ui/Klasse.js';
import { getTopic } from './content/catalog.js';
import { StationSheet } from './ui/StationSheet.js';
import * as A from './state/actions.js';
import { todayKey } from './logic/dates.js';

export function App({ store, initialState, caps }) {
  const [state, setState] = useState(initialState);
  const [tab, setTab] = useState('learn');
  const [overlay, setOverlay] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [kiCtx, setKiCtx] = useState(null);
  const [chat, setChat] = useState([]);
  const ref = useRef(state);
  const today = todayKey();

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
      goTab: id => { setOverlay(null); setSheet(null); setTab(id); scrollTo(0, 0); },
      openSheet: render => setSheet(() => render),
      closeSheet: () => setSheet(null),
      openOverlay: o => { setSheet(null); setOverlay(o); },
      closeOverlay: () => setOverlay(null),
      toast: msg => { clearTimeout(toastTimer); setToastMsg(msg); toastTimer = setTimeout(() => setToastMsg(null), 2600); },
    };
    a.startQuiz = topicId => { const key = `${topicId}-${Date.now()}`; a.openOverlay({ render: () => html`<${Quiz} topicId=${topicId} key=${key} />` }); };
    a.openZettel = topicId => a.openOverlay({ render: () => html`<${SheetView} topicId=${topicId} key=${topicId} />` });
    a.openStation = topicId => a.openSheet(() => html`<${StationSheet} topicId=${topicId} />`);
    a.openCards = topicId => { const key = `fc-${topicId}-${Date.now()}`; a.openOverlay({ render: () => html`<${Flashcards} topicId=${topicId} key=${key} />` }); };
    a.openMistakes = () => {
      const items = Object.values(ref.current.mistakes || {}).filter(m => getTopic(m.topicId)?.topic.quiz[m.qi]).sort((x, y) => y.count - x.count).slice(0, 12).map(({ topicId, qi }) => ({ topicId, qi }));
      const key = `mi-${Date.now()}`;
      a.openOverlay({ render: () => html`<${Quiz} items=${items} key=${key} />` });
    };
    a.openExam = () => { const key = `pk-${Date.now()}`; a.openOverlay({ render: () => html`<${Probeklausur} key=${key} />` }); };
    a.openFormeln = id => a.openOverlay({ render: () => html`<${Formelsammlung} subjectId=${id} key=${id} />` });
    a.openKlasse = () => a.openOverlay({ render: () => html`<${KlasseView} key="klasse" />` });
    a.openTimer = () => a.openOverlay({ render: () => html`<${Lerntimer} key="timer" />` });
    a.openKlausur = () => a.openOverlay({ render: () => html`<${KlausurTraining} key="kt" />` });
    a.openPaywall = (reason, onDone) => a.openSheet(() => html`<${Paywall} reason=${reason} onDone=${onDone} />`);
    a.openKi = ctx => { setKiCtx(ctx || null); a.goTab('ki'); };
    return a;
  }, [store]);

  const ctx = { ...api, state, today, caps, store, tab, overlay, kiCtx, setKiCtx, chat, setChat };

  if (!state.profile.onboarded) {
    return html`<${AppCtx.Provider} value=${ctx}><${Onboarding} onDone=${p => api.dispatch(A.completeOnboarding, p)} /><//>`;
  }
  const page = {
    learn: html`<${LearnTab} />`,
    planner: html`<${PlannerTab} />`,
    market: html`<${ZettelTab} />`,
    ki: html`<${KiTab} />`,
    profile: html`<${ProfileTab} />`,
  }[tab];
  return html`<${AppCtx.Provider} value=${ctx}>
    <div class="app">
      <${Header} />
      <main>${page}</main>
    </div>
    <${TabBar} tab=${tab} onTab=${api.goTab} hasKi=${!!caps.sample} />
    ${overlay?.render?.()}
    ${sheet?.()}
    ${!state.tourDone && tab === 'learn' && !overlay && html`<${Tour} hasKi=${!!caps.sample} onDone=${() => api.dispatch(A.finishTour)} />`}
    ${toastMsg && html`<div class="toast" role="status">${toastMsg}</div>`}
  <//>`;
}
