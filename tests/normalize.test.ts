import { describe, expect, it } from 'vitest';
import { looseKey, normalize } from '../src/core/normalize';

describe('normalize', () => {
  it('カタカナをひらがなにそろえる', () => {
    expect(normalize('カレーライス')).toBe('かれーらいす');
  });
  it('全角英数と半角カナをそろえる', () => {
    expect(normalize('ＡＢＣ')).toBe('abc');
    expect(normalize('ﾗｰﾒﾝ')).toBe('らーめん');
    expect(normalize('ｶﾞﾊﾟｵ')).toBe('がぱお');
  });
  it('長音のいろいろな書き方を「ー」にそろえる', () => {
    expect(normalize('ラ-メン')).toBe('らーめん');
    expect(normalize('ラ―メン')).toBe('らーめん');
    expect(normalize('ﾗｰﾒﾝ')).toBe('らーめん');
  });
  it('空白と区切り記号を取り除く', () => {
    expect(normalize(' ビーフ・シチュー ')).toBe('びーふしちゅー');
    expect(normalize('お 好み 焼き')).toBe('お好み焼き');
    expect(normalize('　')).toBe('');
  });
});

describe('looseKey', () => {
  it('長音の有無と小書き文字の違いを吸収する', () => {
    expect(looseKey('チャーハン')).toBe(looseKey('ちやはん'));
    expect(looseKey('ビーフシチュー')).toBe(looseKey('びふしちゆ'));
  });
  it('違う言葉は区別する', () => {
    expect(looseKey('ラーメン')).not.toBe(looseKey('うどん'));
  });
});
