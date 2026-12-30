/**
 * Lightweight lyrics romanizer & optional translator.
 * - Deterministic offline conversion for Japanese Hiragana/Katakana and Korean Hangul.
 * - Optional online transliteration/translation for Kanji, Hanzi, Cyrillic, etc.
 */

const HIRA_DIGRAPHS = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
};

const HIRA_MAP = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゔ: 'vu',
};

const HANGUL_L = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const HANGUL_V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const HANGUL_T = ['', 'k', 'k', 'ks', 'n', 'nj', 'nh', 't', 'l', 'lk', 'lm', 'lb', 'ls', 'lt', 'lp', 'lh', 'm', 'p', 'ps', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 'h'];

function katakanaToHiragana(text) {
  return text.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function romanizeTextLocal(input) {
  const src = katakanaToHiragana(String(input || ''));
  let out = '';
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const code = src.charCodeAt(i);

    // Hangul syllables
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = code - 0xac00;
      const l = Math.floor(idx / 588);
      const v = Math.floor((idx % 588) / 28);
      const t = idx % 28;
      out += `${HANGUL_L[l] || ''}${HANGUL_V[v] || ''}${HANGUL_T[t] || ''}`;
      continue;
    }

    // Small tsu gemination
    if (ch === 'っ' && i + 1 < src.length) {
      const pair = src.slice(i + 1, i + 3);
      const nextRom = HIRA_DIGRAPHS[pair] || HIRA_MAP[src[i + 1]] || '';
      if (nextRom && /^[a-z]/i.test(nextRom)) {
        out += nextRom[0];
        continue;
      }
    }

    // Prolonged sound mark
    if (ch === 'ー') {
      const last = out[out.length - 1];
      if (last && 'aeiou'.includes(last)) out += last;
      continue;
    }

    const pair = src.slice(i, i + 2);
    if (HIRA_DIGRAPHS[pair]) {
      out += HIRA_DIGRAPHS[pair];
      i += 1;
      continue;
    }

    if (HIRA_MAP[ch]) {
      out += HIRA_MAP[ch];
      continue;
    }

    out += ch;
  }
  return out;
}

export function needsRomanization(text) {
  return /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f]/.test(
    String(text || '')
  );
}

export async function romanizeAndTranslateLines(lines, targetLang = 'id') {
  const cleanLines = (Array.isArray(lines) ? lines : []).map((l) => String(l || '').trim());
  const localRoman = cleanLines.map((line) => (needsRomanization(line) ? romanizeTextLocal(line) : ''));

  const uniqueTexts = Array.from(new Set(cleanLines.filter(Boolean))).slice(0, 80);
  if (uniqueTexts.length === 0) {
    return { romanized: localRoman, translated: cleanLines.map(() => '') };
  }

  const tl = targetLang === 'en' ? 'en' : 'id';
  const transMap = new Map();
  const romMap = new Map();

  // Deduplicated fast parallel lookup for exact per-line transliteration & translation
  const CONCURRENCY = 6;
  for (let i = 0; i < uniqueTexts.length; i += CONCURRENCY) {
    const slice = uniqueTexts.slice(i, i + CONCURRENCY);
    await Promise.all(
      slice.map(async (text) => {
        try {
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
            tl
          )}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
          const res = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(5000),
          });
          if (!res.ok) return;
          const data = await res.json();
          const segs = Array.isArray(data?.[0]) ? data[0] : [];
          const tr = segs
            .map((s) => (typeof s?.[0] === 'string' ? s[0] : ''))
            .join('')
            .trim();
          const rm = segs
            .map((s) => (typeof s?.[3] === 'string' ? s[3] : ''))
            .filter(Boolean)
            .join(' ')
            .trim();
          if (tr && tr.toLowerCase() !== text.toLowerCase()) {
            transMap.set(text, tr);
          }
          if (rm && needsRomanization(text)) {
            romMap.set(text, rm);
          }
        } catch {
          // Keep offline romanizer fallback gracefully
        }
      })
    );
  }

  const romanized = cleanLines.map((line, idx) => romMap.get(line) || localRoman[idx]);
  const translated = cleanLines.map((line) => transMap.get(line) || '');
  return { romanized, translated };
}
