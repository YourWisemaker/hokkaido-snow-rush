import { useEffect, useState } from 'react';
import { call } from '../audio/voice';
import type { Line, Mood, Topic } from '../config/yukiLines';
import { game } from '../state/game';
import cheer from './art/chibi-cheer.webp';
import smile from './art/chibi-smile.webp';
import worry from './art/chibi-worry.webp';
import { pick, quietTopic, runTopic } from './yukiTalk';

const FACES = { smile, cheer, worry };
const FACE: Record<Mood, keyof typeof FACES> = { hello: 'smile', happy: 'smile', sleepy: 'smile', excited: 'cheer', proud: 'cheer', surprised: 'worry', worried: 'worry' };
const URGENT = new Set<Topic>(['runFell', 'runLastFall', 'runHeart', 'runShield', 'runShieldGone', 'slideComing', 'slideGone', 'stormComing', 'stormGone', 'yetiComing', 'yetiGone', 'bearComing', 'bearGone', 'oniComing', 'oniGone', 'wolfComing', 'wolfGone', 'huriComing', 'huriGone', 'onnaComing', 'onnaGone', 'santaComing', 'runComboMax']); // these cut in on whatever she is saying
const REST = 2500, QUIET = 8000; // ms of silence after a line, and before she fills a long one

/** Chibi Yuki stands by during a run, a still drawing whose face fits her words, and says a few words when something happens. */
export function Buddy({ coarse }: { coarse: boolean }) {
  const [line, setLine] = useState<Line | null>(null), [mood, setMood] = useState<Mood>('hello');
  useEffect(() => {
    let was = game.get(), until = 0, timer = 0;
    const say = (topic: Topic) => {
      const next = pick(topic, coarse), hold = 1600 + next.en.length * 50;
      until = performance.now() + hold;
      setLine(next); setMood(next.mood); call(topic);
      clearTimeout(timer);
      timer = window.setTimeout(() => { setLine(null); setMood(game.get().avalanche + game.get().yeti + game.get().bear > 0 ? 'worried' : 'hello'); }, hold);
    };
    say(was.distance >= 40 ? 'runResume' : was.toGo ? 'raceStart' : 'runStart');
    const off = game.subscribe(() => {
      const now = game.get(), topic = runTopic(was, now), silent = performance.now() - until;
      was = now;
      if (topic && (URGENT.has(topic) || silent > REST)) say(topic);
      else if (silent > QUIET && now.avalanche + now.yeti + now.bear === 0 && !now.airborne) say(quietTopic(now.loc));
    });
    return () => { off(); clearTimeout(timer); };
  }, [coarse]);
  const face = FACE[mood];
  return (
    <div className="buddy">
      <p className="sr" role="status">{line && `Yuki: ${line.en}`}</p>
      <span className="chibi" aria-hidden="true">
        {(Object.keys(FACES) as (keyof typeof FACES)[]).map((k) => <img key={k} src={FACES[k]} alt="" className={k === face ? 'on' : undefined} />)}
      </span>
      {line && (
        <span key={line.en} className="bubble" aria-hidden="true">
          <span className="bubble-en">{line.en}</span>
          <span className="bubble-jp" lang="ja">{line.jp}</span>
        </span>
      )}
    </div>
  );
}
