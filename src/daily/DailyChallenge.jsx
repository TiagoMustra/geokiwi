import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useDailyGame } from './useDailyGame.js';
import DailyQuizView from './DailyQuizView.jsx';

export default function DailyChallenge({ onSceneChange, onFeedback, onRanking, retro, moving }) {
  const { locale } = useLocale();
  const { client } = useAccount();
  const game = useDailyGame();
  const { state, feedback } = game;
  const date = state?.date ?? game.releasedDate;
  const [publishedDay, setPublishedDay] = useState(null);
  const sounded = useRef(null);

  useEffect(() => {
    if (!feedback || sounded.current === feedback) return;
    sounded.current = feedback;
    onFeedback?.(feedback.correct);
  }, [feedback, onFeedback]);

  useEffect(() => {
    if (!client || !date) return;
    const request = new AbortController();
    void client.from('daily_challenges')
      .select('challenge_date', { count: 'exact', head: true })
      .lte('challenge_date', date)
      .abortSignal(request.signal)
      .then(({ count, error }) => {
        if (!request.signal.aborted && !error && count > 0) setPublishedDay({ date, number: count });
      });
    return () => request.abort();
  }, [client, date]);

  useEffect(() => {
    if (!state) return;
    onSceneChange?.({
      date: state.date,
      points: state.answers.map(answer => answer.correct ? answer.points : 0),
      complete: state.total != null,
      outcome: feedback ? {
        position: feedback.position,
        points: feedback.correct ? feedback.points : 0,
        name: feedback.names?.[locale] || feedback.names?.en || feedback.names?.pt || feedback.submitted || '',
      } : null,
    });
  }, [state, feedback, locale, onSceneChange]);

  const dayNumber = date && publishedDay?.date === date ? publishedDay.number : null;
  return <DailyQuizView game={game} locale={locale} retro={retro} moving={moving} dayNumber={dayNumber} onRanking={onRanking} />;
}
