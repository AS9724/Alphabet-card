import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { GameProvider } from '@/contexts/GameContext';
import { GameState } from '@/lib/gameTypes';
import { onlineAvailable } from '@/lib/online/config';
import { disconnect, findOpponent, MatchGoneError, OnlineMatch, RoomFullError, savedRoom, Search } from '@/lib/online/match';
import Game from './Game';

type Screen =
  | { name: 'choose' }
  | { name: 'waiting'; word: string | null }
  | { name: 'resuming' }
  | { name: 'playing'; match: OnlineMatch; game: number; state: GameState };

const cleanWord = (word: string) => word.trim().slice(0, 20);

export default function Online() {
  const [, setLocation] = useLocation();
  const params = useParams<{ word?: string }>();
  const [word, setWord] = useState(() => cleanWord(params.word ? safeDecode(params.word) : ''));
  const [screen, setScreen] = useState<Screen>({ name: 'choose' });
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const search = useRef<Search | null>(null);
  const match = useRef<OnlineMatch | null>(null);

  const stop = useCallback(() => {
    search.current?.cancel();
    match.current?.leave();
    search.current = match.current = null;
  }, []);

  useEffect(() => () => {
    stop();
    // Give the goodbye messages a moment before closing the connection
    setTimeout(() => {
      if (!location.href.includes('/online')) void disconnect();
    }, 1500);
  }, [stop]);

  const start = (chosen: string | null, resume: string | null = null) => {
    setError('');
    setCopied(false);
    setScreen(resume ? { name: 'resuming' } : { name: 'waiting', word: chosen });
    search.current = findOpponent(chosen, resume, found => {
      match.current = found;
      let game = 0;
      found.onStart = state => {
        game++;
        setScreen({ name: 'playing', match: found, game, state });
      };
    }, reason => {
      setScreen({ name: 'choose' });
      setError(reason instanceof RoomFullError
        ? 'この合言葉は、ほかの2人が対戦中です。別の合言葉にしてください。'
        : reason instanceof MatchGoneError
          ? 'さきほどの対戦は終わっています。'
          : 'サーバーにつながりませんでした。通信を確認して、もう一度お試しください。');
    });
  };

  // After a reload: straight back into the match
  useEffect(() => {
    const room = onlineAvailable ? savedRoom() : null;
    if (room) start(null, room);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const back = () => {
    stop();
    setScreen({ name: 'choose' });
  };

  if (screen.name === 'playing') {
    return (
      <GameProvider key={screen.game} initial={screen.state}>
        <Game match={screen.match} onExit={back} />
      </GameProvider>
    );
  }

  const invite = async (chosen: string) => {
    const url = new URL(location.href);
    const path = `/online/${encodeURIComponent(chosen)}`;
    if (url.hash) url.hash = path;
    else url.pathname = path;
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
    } catch {
      window.prompt('このURLを友だちに送ってください', url.href);
    }
  };

  return (
    <div className="lobby">
      <header className="top-bar">
        <button className="top-btn" onClick={() => setLocation('/')}>← 戻る</button>
        <h1>ネット対戦</h1>
        <span className="lobby-spacer" />
      </header>

      {!onlineAvailable ? (
        <main className="lobby-body"><p>ネット対戦は準備中です。</p></main>
      ) : screen.name === 'resuming' ? (
        <main className="lobby-body"><p>対戦に戻っています…</p></main>
      ) : screen.name === 'waiting' ? (
        <main className="lobby-body lobby-waiting" aria-live="polite">
          <img src={`${import.meta.env.BASE_URL}uni.webp`} alt="" />
          <h2>{screen.word === null ? '相手を探しています' : '相手を待っています'}</h2>
          {screen.word === null ? (
            <p>同じように探している人がいれば、自動で始まります。見つからないときは、AIと対戦できます。</p>
          ) : (
            <>
              <p>友だちに、この合言葉を伝えてください。</p>
              <p className="lobby-word">{screen.word}</p>
              <button className="lobby-btn lobby-btn--main" onClick={() => invite(screen.word!)}>
                {copied ? 'コピーしました' : '招待リンクをコピー'}
              </button>
            </>
          )}
          {screen.word === null && (
            <button className="lobby-btn" onClick={() => { stop(); setLocation('/game'); }}>AIと対戦する</button>
          )}
          <button className="lobby-btn" onClick={back}>やめる</button>
        </main>
      ) : (
        <main className="lobby-body">
          {error && <p className="lobby-error" role="alert">{error}</p>}
          <form className="lobby-panel" onSubmit={e => { e.preventDefault(); if (cleanWord(word).length > 1) start(cleanWord(word)); }}>
            <h2>友だちと対戦</h2>
            <p>2人で同じ合言葉を入れると始まります。</p>
            <label htmlFor="word">合言葉（2〜20文字）</label>
            <input id="word" value={word} maxLength={20} autoComplete="off" onChange={e => setWord(e.target.value)} />
            <button className="lobby-btn lobby-btn--main" disabled={cleanWord(word).length < 2}>この合言葉で対戦</button>
          </form>
          <section className="lobby-panel">
            <h2>だれかと対戦</h2>
            <p>いま相手を探している人と、自動で組みます。</p>
            <button className="lobby-btn lobby-btn--main" onClick={() => start(null)}>相手を探す</button>
          </section>
        </main>
      )}
    </div>
  );
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
