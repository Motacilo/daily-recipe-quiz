import correctUrl from '../../assets/image/クイズ正解1.mp3';
import incorrectUrl from '../../assets/image/クイズ不正解1.mp3';
import buttonUrl from '../../assets/image/決定ボタンを押す3.mp3';

/** correct: 正解 / incorrect: 不正解（おしいも含む） / button: ボタンを押したとき（回答の送信は除く） */
export type SoundKind = 'correct' | 'incorrect' | 'button';

const URLS: Record<SoundKind, string> = {
  correct: correctUrl,
  incorrect: incorrectUrl,
  button: buttonUrl,
};

const cache = new Map<SoundKind, HTMLAudioElement>();

/** 効果音を鳴らす。続けて押したときは、最初から鳴らし直す。再生できない環境では何もしない。 */
export function playSound(kind: SoundKind): void {
  try {
    let audio = cache.get(kind);
    if (!audio) {
      audio = new Audio(URLS[kind]);
      cache.set(kind, audio);
    }
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // 自動再生の制限などで鳴らせなくても、ゲームは続ける
    });
  } catch {
    // Audio が使えない環境
  }
}
