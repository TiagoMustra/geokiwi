import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import { getDailyGuestClient } from '../auth/client.js';
import { loadDailyRecord } from '../auth/remote.js';
import { readDailyGuest, startDailyGuest } from './guest-session.js';

async function getTodayChallenge(client) {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await client.from('daily_challenges').select('challenge_date')
    .eq('challenge_date', today).maybeSingle();
  // Older deployments can lack the Daily tables during the frontend rollout.
  if (error && error.code !== 'PGRST205') throw error;
  return data?.challenge_date ?? null;
}

async function callDaily(client, body) {
  const { data, error } = await client.functions.invoke('daily-game', { body });
  if (error) {
    const response = error.context;
    if (response?.status === 404) return { status: 'unavailable' };
    throw error;
  }
  return data;
}

async function readCatalogue(client) {
  const catalogue = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client.from('daily_entities')
      .select('id,kind,names,aliases,roles:attributes->roles,country_ids:attributes->country_ids').order('id').range(offset, offset + 499);
    if (error) throw error;
    catalogue.push(...data);
    if (data.length < 500) return catalogue;
  }
}

export function useDailyGame() {
  const { client, user, daily, refreshProfile } = useAccount();
  const userId = user?.id;
  const [previousBest, setPreviousBest] = useState(null);
  const [state, setState] = useState(null);
  const [catalogue, setCatalogue] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [status, setStatus] = useState('loading');
  const [issue, setIssue] = useState(null);
  const [reload, setReload] = useState(0);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const activeClient = useRef(null);
  const startingGuest = useRef(false);
  const [releasedDate, setReleasedDate] = useState(null);
  const [guestBusy, setGuestBusy] = useState(false);

  useEffect(() => {
    const ticket = ++generation.current;
    const request = new AbortController();
    setPreviousBest(null);
    activeClient.current = null;
    setReleasedDate(null);
    if (!client) {
      setStatus('unavailable');
      return;
    }
    setStatus('loading');
    setState(null);
    setFeedback(null);
    setIssue(null);
    setBusy(false);
    sending.current = false;
    const load = async () => {
      try {
        let gameClient = client;
        let playerId = userId;
        if (!userId) {
          const guestClient = getDailyGuestClient();
          const guest = guestClient && await readDailyGuest(guestClient.auth);
          if (generation.current !== ticket) return;
          if (guest) {
            gameClient = guestClient;
            playerId = guest.id;
          } else {
            const date = await getTodayChallenge(client);
            if (generation.current !== ticket) return;
            setReleasedDate(date);
            setStatus(date ? 'guest' : 'unavailable');
            return;
          }
        }
        const reply = await callDaily(gameClient, { action: 'state' });
        if (generation.current !== ticket) return;
        if (reply.status !== 'ok' || !reply.state) {
          setStatus('unavailable');
          return;
        }
        activeClient.current = gameClient;
        setState(reply.state);
        setStatus('ready');
        void loadDailyRecord(gameClient, playerId, request.signal, reply.state.date)
          .then(record => {
            if (generation.current === ticket) setPreviousBest({ date: reply.state.date, score: record?.total_points ?? 0 });
          })
          .catch(() => { /* An unknown record cannot be stamped. */ });
        try {
          const entities = await readCatalogue(gameClient);
          if (generation.current === ticket) setCatalogue(entities);
        } catch {
          if (generation.current === ticket) setCatalogue([]);
        }
      } catch {
        if (generation.current === ticket) setStatus('error');
      }
    };
    void load();
    return () => { generation.current++; request.abort(); };
  }, [client, userId, reload]);

  async function playAsGuest() {
    if (status !== 'guest' || startingGuest.current || userId) return false;
    const guestClient = getDailyGuestClient();
    if (!guestClient) return false;
    const ticket = generation.current;
    startingGuest.current = true;
    setGuestBusy(true);
    setIssue(null);
    try {
      await startDailyGuest(guestClient.auth);
      if (generation.current !== ticket) return false;
      setReload(value => value + 1);
      return true;
    } catch (error) {
      if (generation.current === ticket) setIssue(error.code === 'anonymous_provider_disabled' ? 'guest_disabled' : 'guest_error');
      return false;
    } finally {
      startingGuest.current = false;
      if (generation.current === ticket) setGuestBusy(false);
    }
  }

  async function submit(text) {
    if (!activeClient.current || !state || state.total !== null || feedback || sending.current || state.closed) return;
    const position = state.answers.length + 1;
    const ticket = generation.current;
    sending.current = true;
    setBusy(true);
    setIssue(null);
    try {
      const reply = await callDaily(activeClient.current, { action: 'answer', date: state.date, position, text });
      if (generation.current !== ticket) return;
      if (reply.status === 'ok') {
        setState(reply.state);
        setFeedback(reply.feedback);
        if (userId && reply.state.total !== null) void refreshProfile();
      } else if (reply.status === 'out_of_order' || reply.status === 'closed') {
        setReload(value => value + 1);
      } else {
        setIssue(reply.status);
      }
    } catch {
      if (generation.current === ticket) setIssue('error');
    } finally {
      if (generation.current === ticket) {
        sending.current = false;
        setBusy(false);
      }
    }
  }

  const newRecord = state?.total != null && previousBest?.date === state.date && state.total > previousBest.score;
  return { state, newRecord, catalogue, feedback, issue, busy, status, daily, submit,
    releasedDate, hasAccount: Boolean(userId), playAsGuest, guestBusy,
    advance: () => { setFeedback(null); setIssue(null); },
    reload: () => setReload(value => value + 1),
  };
}
