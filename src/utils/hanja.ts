import type { HanjaTable } from '../apis/hanjaData';
import { isOnlyKanji } from './kanjiExtractor';

export interface WordHanja {
    text: string; // 단어의 한국 한자음 (重複 → 중복)
    detail?: string; // 음이 여러 개인 글자가 있을 때만: 글자별 전체 음 (行 행/항)
}

// 한 단어에 표기가 여러 개 적힌 데이터를 나누는 기호 (예: "丸い; 円い")
const FORM_SEPARATOR = /[;,、]/;

// 뜻에 따라 음이 바뀌어 글자만으로는 알 수 없는 단어. 표기 전체가 같을 때만 쓰고 아래 규칙은 적용하지 않음
const WORD_EXCEPTIONS = new Map([
    ['音楽', '음악'],
    ['楽器', '악기'],
    ['楽譜', '악보'],
    ['便所', '변소'],
    ['大便', '대변'],
    ['小便', '소변'],
    ['容易', '용이'],
    ['安易', '안이'],
    ['簡易', '간이'],
    ['率直', '솔직'],
    ['軽率', '경솔'],
    ['統率', '통솔'],
    ['計画', '계획'],
    ['企画', '기획'],
    ['区画', '구획'],
    ['復活', '부활'],
    ['復興', '부흥'],
    ['変更', '변경'],
    ['省略', '생략'],
    ['一切', '일체'],
    ['敗北', '패배'],
    ['降伏', '항복'],
    ['標識', '표지'],
    ['句読点', '구두점'],
    ['自転車', '자전거'],
    ['滑稽', '골계'],
    ['台風', '태풍'],
]);

// 한글 음절의 초성·중성·종성 번호 (유니코드 배열 순서)
const HANGUL_BASE = 0xac00;
const INITIAL = { nieun: 2, digeut: 3, rieul: 5, ieung: 11, jieut: 12 };
const FINAL = { none: 0, nieun: 4 };
const I_Y_VOWELS = new Set([2, 3, 6, 7, 12, 17, 20]); // ㅑ ㅒ ㅕ ㅖ ㅛ ㅠ ㅣ

const decompose = (syllable: string): [number, number, number] => {
    const code = syllable.charCodeAt(0) - HANGUL_BASE;
    return [Math.floor(code / 588), Math.floor((code % 588) / 28), code % 28];
};

const compose = (initial: number, vowel: number, final: number): string =>
    String.fromCharCode(HANGUL_BASE + initial * 588 + vowel * 28 + final);

// 두음법칙: 려 → 여, 녀 → 여, 락 → 낙
const applyInitialSoundRule = (syllable: string): string => {
    const [initial, vowel, final] = decompose(syllable);
    const beforeIY = I_Y_VOWELS.has(vowel);
    if (beforeIY && (initial === INITIAL.rieul || initial === INITIAL.nieun)) {
        return compose(INITIAL.ieung, vowel, final);
    }
    if (initial === INITIAL.rieul) return compose(INITIAL.nieun, vowel, final);
    return syllable;
};

// 한 표기의 한자와 본음 → 실제로 읽는 음
const applySoundRules = (kanji: string[], readings: string[], startsWithKanji: boolean): string => {
    // 한자가 하나뿐이면 글자 자체의 음이므로 본음 유지 (力 력, 流れる 류)
    if (kanji.length < 2) return readings.join('');

    return readings
        .map((reading, i) => {
            if (kanji[i] === '不' && i + 1 < readings.length) {
                const [nextInitial] = decompose(readings[i + 1]);
                return nextInitial === INITIAL.digeut || nextInitial === INITIAL.jieut
                    ? '부' // 不足 부족
                    : reading;
            }
            // ～料, さ来年처럼 한자 앞에 다른 글자가 있으면 단어 첫머리가 아님
            if (i === 0) return startsWithKanji ? applyInitialSoundRule(reading) : reading;
            if (reading === '률' || reading === '렬') {
                const final = decompose(readings[i - 1])[2];
                // 모음·ㄴ 받침 뒤: 比率 비율, 分裂 분열
                if (final === FINAL.none || final === FINAL.nieun) {
                    return applyInitialSoundRule(reading);
                }
            }
            return reading;
        })
        .join('');
};

/**
 * 단어 표기를 한국 한자음으로 변환
 * 한자가 없거나, 음을 모르는 한자가 하나라도 있으면 null (일부만 보여 주면 잘못 알게 됨)
 */
export function getWordHanja(word: string | undefined, table: HanjaTable): WordHanja | null {
    if (!word) return null;

    const forms: string[] = [];
    const multiReadings = new Map<string, string>();

    for (const rawForm of word.split(FORM_SEPARATOR)) {
        const form = rawForm.trim();
        const kanji: string[] = [];
        const readings: string[] = []; // 글자별 대표 음(본음)

        for (const char of form) {
            if (!isOnlyKanji(char)) continue;
            if (char === '々' && readings.length > 0) {
                kanji.push(char);
                readings.push(readings[readings.length - 1]); // 人々 → 인인
                continue;
            }
            const charReadings = table[char];
            if (!charReadings) return null;
            kanji.push(char);
            readings.push(charReadings[0]);
            if (charReadings.length > 1) multiReadings.set(char, charReadings.join('/'));
        }
        if (kanji.length === 0) continue;

        const text =
            WORD_EXCEPTIONS.get(form) ??
            applySoundRules(kanji, readings, form.startsWith(kanji[0]));
        if (!forms.includes(text)) forms.push(text);
    }

    if (forms.length === 0) return null;

    const detail = [...multiReadings].map(([char, readings]) => `${char} ${readings}`).join(', ');
    return { text: forms.join(' / '), detail: detail || undefined };
}
