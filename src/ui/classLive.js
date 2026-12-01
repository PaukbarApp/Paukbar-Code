import { useState, useEffect, useRef, useMemo } from 'preact/hooks';

// Website: while the app is open you are "online" in your class (presence on the private channel
// class:<id>), see who else is, and get duel invites. The presence key is random per app start,
// so no user ids are shared.
export function useClassLive(server, account, name, look = null) {
  const [classId, setClassId] = useState(null);
  const [online, setOnline] = useState([]);
  const [invite, setInvite] = useState(null);
  const [round, setRound] = useState(0);
  const key = useMemo(() => Math.random().toString(36).slice(2, 10), []);
  const ch = useRef(null);
  const nameRef = useRef(name);
  nameRef.current = name;
  const lookRef = useRef(look);
  lookRef.current = look;
  const lookKey = JSON.stringify(look || {});
  useEffect(() => {
    if (!server || !account) return undefined;
    let gone = false;
    server.classOverview().then(o => { if (!gone) setClassId(o?.class?.id || null); }).catch(() => {});
    return () => { gone = true; };
  }, [server, account, round]);
  useEffect(() => {
    setOnline([]);
    if (!server || !classId) return undefined;
    let c;
    try {
      c = server.channel(`class:${classId}`, {
        key, meta: { name: nameRef.current || 'Ohne Namen', look: lookRef.current },
        onPresence: list => setOnline(list.filter(p => p.key !== key)),
        onMessage: m => { if (m?.t === 'invite' && m.to === key && m.duelId) setInvite({ duelId: m.duelId, from: String(m.from || 'Jemand').slice(0, 40), label: String(m.label || '').slice(0, 60) }); },
      });
    } catch { return undefined; }
    ch.current = c;
    return () => { c.leave(); ch.current = null; };
  }, [server, classId]);
  // A new name or look only updates my presence (leaving and re-joining the same topic is fragile).
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } ch.current?.track?.({ name: name || 'Ohne Namen', look: lookRef.current }); }, [name, lookKey]);
  return {
    classId, online, invite, key,
    refresh: () => setRound(r => r + 1),
    sendInvite: (to, duelId, from, label) => ch.current?.send({ t: 'invite', to, duelId, from, label }),
    dismiss: () => setInvite(null),
  };
}
