import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import UniToy from '@/components/UniToy';
import { GameProvider } from '@/contexts/GameContext';
import { GameState } from '@/lib/gameTypes';
import { onlineAvailable } from '@/lib/online/config';
import { disconnect, findOpponent, MatchGoneError, RoomFullError, savedRoom, Search } from '@/lib/online/match';
import { BotMatch } from '@/lib/online/bot';
import { cleanName, isBlocked, loadName, MAX_NAME, saveName } from '@/lib/online/names';
import { loadRanking, RankingRow, recordWin } from '@/lib/online/ranking';
import type { Match } from '@/lib/online/view';
import Game from './Game';

/** A random search that finds nobody by then goes on against a bot */
const BOT_AFTER_MS = 15_000;

type Screen =
  | { name: 'choose' }
  | { name: 'waiting'; word: string | null }
  | { name: 'resuming' }
  | { name: 'ranking' }
  | { name: 'playing'; match: Match; ranked: boolean; game: number; state: GameState };

const cleanWord = (word: string) => word.trim().slice(0, 20);

export default function Online() {
  const [, setLocation] = useLocation();
  const params = useParams<{ word?: string }>();
  const [word, setWord] = useState(() => cleanWord(params.word ? safeDecode(params.word) : ''));
  const [screen, setScreen] = useState<Screen>({ name: 'choose' });
  const [player, setPlayer] = useState(loadName);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const search = useRef<Search | null>(null);
  const match = useRef<Match | null>(null);
  const botTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stop = useCallback(() => {
    clearTimeout(botTimer.current);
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
    const accept = (found: Match) => {
      match.current = found;
      let game = 0;
      found.onStart = state => {
        clearTimeout(botTimer.current);
        game++;
        setScreen({ name: 'playing', match: found, ranked: chosen === null && !resume, game, state });
      };
    };
    search.current = findOpponent(chosen, resume, accept, reason => {
      clearTimeout(botTimer.current);
      setScreen({ name: 'choose' });
      setError(reason instanceof RoomFullError
        ? 'この合言葉は、ほかの2人が対戦中です。別の合言葉にしてください。'
        : reason instanceof MatchGoneError
          ? 'さきほどの対戦は終わっています。'
          : 'サーバーにつながりませんでした。通信を確認して、もう一度お試しください。');
    });
    if (chosen === null && !resume) {
      const playBot = () => {
        stop();
        const bot = new BotMatch();
        accept(bot);
        bot.begin();
      };
      // Someone found at the last moment gets a little longer to start
      botTimer.current = setTimeout(() => {
        if (match.current) botTimer.current = setTimeout(playBot, 4000);
        else playBot();
      }, BOT_AFTER_MS);
    }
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
        <Game match={screen.match} onExit={back} onWin={screen.ranked ? recordWin : undefined} />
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
      ) : screen.name === 'ranking' ? (
        <Ranking onClose={() => setScreen({ name: 'choose' })} />
      ) : screen.name === 'resuming' ? (
        <main className="lobby-body"><p>対戦に戻っています…</p></main>
      ) : screen.name === 'waiting' ? (
        <main className="lobby-body lobby-waiting">
          <h2 role="status">{screen.word === null ? '相手を探しています' : '相手を待っています'}</h2>
          {screen.word === null ? (
            <p>見つかると、自動で始まります。</p>
          ) : (
            <>
              <p>友だちに、この合言葉を伝えてください。</p>
              <p className="lobby-word">{screen.word}</p>
              <button className="lobby-btn lobby-btn--main" onClick={() => invite(screen.word!)}>
                {copied ? 'コピーしました' : '招待リンクをコピー'}
              </button>
            </>
          )}
          <UniToy />
          <button className="lobby-btn" onClick={back}>やめる</button>
        </main>
      ) : (
        <main className="lobby-body">
          {error && <p className="lobby-error" role="alert">{error}</p>}
          <section className="lobby-panel">
            <label htmlFor="player">あなたの名前（{MAX_NAME}文字まで）</label>
            <input
              id="player"
              value={player}
              maxLength={16}
              autoComplete="off"
              placeholder="空欄なら自動で付きます"
              aria-describedby="player-note"
              onChange={e => {
                setPlayer(e.target.value);
                const name = cleanName(e.target.value);
                saveName(isBlocked(name) ? '' : name);
              }}
              onBlur={() => setPlayer(cleanName(player))}
            />
            <p id="player-note" className={isBlocked(cleanName(player)) ? 'lobby-error' : 'lobby-note'}>
              {isBlocked(cleanName(player))
                ? 'この名前は使えません。別の名前にしてください。'
                : '対戦相手とランキングに表示されます。本名は入れないでください。'}
            </p>
          </section>
          <form className="lobby-panel" onSubmit={e => { e.preventDefault(); if (cleanWord(word).length > 1) start(cleanWord(word)); }}>
            <h2>友だちと対戦</h2>
            <p>2人で同じ合言葉を入れると始まります。</p>
            <label htmlFor="word">合言葉（2〜20文字）</label>
            <input id="word" value={word} maxLength={20} autoComplete="off" onChange={e => setWord(e.target.value)} />
            <button className="lobby-btn lobby-btn--main" disabled={cleanWord(word).length < 2}>この合言葉で対戦</button>
          </form>
          <section className="lobby-panel">
            <h2>だれかと対戦</h2>
            <p>相手を自動で決めて、すぐに始めます。</p>
            <button className="lobby-btn lobby-btn--main" onClick={() => start(null)}>相手を探す</button>
          </section>
          <button className="lobby-btn" onClick={() => setScreen({ name: 'ranking' })}>ランキングを見る</button>
        </main>
      )}
    </div>
  );
}

function Ranking({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<RankingRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadRanking().then(setRows, () => setFailed(true));
  }, []);

  return (
    <main className="lobby-body">
      <div>
        <h2>ランキング</h2>
        <p>「だれかと対戦」で勝った回数です。上位50人まで出ます。</p>
      </div>
      {failed ? <p className="lobby-error" role="alert">ランキングを読み込めませんでした。少し待ってから、もう一度お試しください。</p>
        : !rows ? <p role="status">読み込んでいます…</p>
          : rows.length === 0 ? <p>まだ記録がありません。最初の1勝をねらってみましょう。</p>
            : (
              <ol className="ranking">
                {rows.map(row => (
                  <li key={row.id} className={row.mine ? 'ranking-mine' : ''}>
                    <span className="ranking-no">{row.rank}</span>
                    <span className="ranking-name">{row.name}{row.mine && <small>あなた</small>}</span>
                    <span className="ranking-wins">{row.wins}勝</span>
                  </li>
                ))}
              </ol>
            )}
      <button className="lobby-btn" onClick={onClose}>対戦の画面に戻る</button>
    </main>
  );
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
