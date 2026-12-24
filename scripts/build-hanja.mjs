// 단어 데이터(public/data/jlpt-n1~n5.json)에 나오는 한자와 상용한자의 한국 한자음 표를 만든다.
//
// 데이터: 유니코드 Unihan DB (Unicode License v3)
//   https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip  (Unicode 18.0.0으로 작성·확인)
//   받아서 압축을 푼 폴더를 인자로 넘긴다. Unihan 파일은 저장소에 넣지 않는다.
//   만든 표를 배포할 때는 public/data/LICENSE-UNICODE.txt를 함께 둔다 (https://www.unicode.org/license.txt 원문).
//
// 사용법: node scripts/build-hanja.mjs <Unihan 폴더> [--dry-run]
//   --dry-run: public/data/hanja-ko.json을 쓰지 않고 결과만 출력
//
// 음 순서 규칙은 docs/kanji-searcher-plan.md 2-2·2-3 참고.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'public/data/hanja-ko.json');
const LEVELS = ['n1', 'n2', 'n3', 'n4', 'n5'];

// ③ 첫 음 대응표: ①·②로도 첫 음이 틀리는 글자만 지정
const FIRST_READING_OVERRIDES = {
    車: '차', // 거·차 모두 Unihan 순서로는 거가 먼저 (自動車 → 자동거)
    滑: '활', // 골·활 모두 E 표시가 없어 정렬로 해결되지 않음 (円滑 → 원골)
    // 단어 데이터 밖의 상용한자
    亀: '귀', // 구는 일부 지명 등에만 쓰임 (거북 귀)
    咽: '인', // 咽喉 인후. 열은 嗚咽 오열
    嚇: '혁', // 성낼 혁. 하는 웃음소리
    串: '관', // 꿸 관. 곶은 한국 지명에만 쓰임
};

// 2-2 조회 순서 3단계: 신자체 → 정자 다음으로 볼 이체자 필드
const FALLBACK_VARIANT_FIELDS = [
    'kTraditionalVariant',
    'kSemanticVariant',
    'kZVariant',
    'kSpecializedSemanticVariant',
];

// Unihan에 이체자 연결이 없거나 한국 음이 없는 글자로만 연결된 상용한자 → 한국에서 쓰는 글자
// 다른 방법으로 못 찾았을 때만 사용하고, 음은 Unihan에서 가져옴
const KOREAN_FORMS = {
    尚: '尙',
    既: '旣',
    閲: '閱',
    舗: '舖',
    舎: '舍',
    闘: '鬪',
};

// 확인용 샘플: 한자 → 기대하는 첫 음 (계획서 2-5)
const SAMPLES = {
    膜: '막', 幕: '막', 重: '중', 複: '복', 補: '보', 普: '보', 住: '주', 往: '왕', 単: '단', 気: '기',
    行: '행', 数: '수', 便: '편', 楽: '락',
    体: '체', 予: '예', 台: '대', 円: '원', 欠: '결', 証: '증', 灯: '등', 医: '의', 糸: '사', 弁: '변', 画: '화',
    殺: '살', 類: '류', 朗: '랑', 酪: '락', 虜: '로', 寧: '녕', 異: '이',
    車: '차', 滑: '활', 亀: '귀', 咽: '인', 嚇: '혁', 串: '관',
    熊: '웅', 藤: '등', 仙: '선', 岡: '강', 奈: '내', 蚕: '잠', 錬: '련',
    尚: '상', 既: '기', 閲: '열', 舗: '포', 舎: '사', 闘: '투',
};

const [unihanDir, ...flags] = process.argv.slice(2);
if (!unihanDir) {
    console.error('사용법: node scripts/build-hanja.mjs <Unihan 폴더> [--dry-run]');
    process.exit(1);
}
const dryRun = flags.includes('--dry-run');

const fromCodePoint = (u) => String.fromCodePoint(parseInt(u.slice(2), 16));

// 호환용 한자: 한국 두음법칙 음 등을 따로 담으려고 만든 코드 (類 → 類 = 유). 정자로 보지 않음
const isCompatibilityIdeograph = (ch) => {
    const cp = ch.codePointAt(0);
    return (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x2f800 && cp <= 0x2fa1f);
};

// Unihan 파일 한 줄: "U+5E55<TAB>kHangul<TAB>막:0E"
const readUnihan = (file, fields) => {
    const result = new Map();
    for (const line of fs.readFileSync(path.join(unihanDir, file), 'utf8').split('\n')) {
        if (!line.startsWith('U+')) continue;
        const [code, field, value] = line.split('\t');
        if (!fields.includes(field)) continue;
        const ch = fromCodePoint(code);
        if (!result.has(ch)) result.set(ch, {});
        result.get(ch)[field] = value;
    }
    return result;
};

// "낙:0 락:0E" → [{ hangul: '낙', edu: false }, { hangul: '락', edu: true }]
const hangulMap = new Map();
for (const [ch, { kHangul }] of readUnihan('Unihan_Readings.txt', ['kHangul'])) {
    hangulMap.set(
        ch,
        kHangul.split(' ').map((entry) => {
            const [hangul, source] = entry.split(':');
            return { hangul, edu: source.includes('E') };
        }),
    );
}

// 이체자 값: "U+55AE U+5355<kMatthews" → ['單', '单']
const variantMap = new Map();
for (const [ch, fields] of readUnihan('Unihan_Variants.txt', [
    'kJapaneseOldVariant',
    ...FALLBACK_VARIANT_FIELDS,
])) {
    const parsed = {};
    for (const [field, value] of Object.entries(fields)) {
        parsed[field] = value.split(' ').map((v) => fromCodePoint(v.split('<')[0]));
    }
    variantMap.set(ch, parsed);
}

// 한글 음절의 [초성, 중성, 종성] 번호
const decompose = (syllable) => {
    const code = syllable.charCodeAt(0) - 0xac00;
    return [Math.floor(code / 588), Math.floor((code % 588) / 28), code % 28];
};
const INITIAL_NIEUN = 2;
const INITIAL_RIEUL = 5;
const INITIAL_IEUNG = 11;

// ㅑ ㅒ ㅕ ㅖ ㅛ ㅠ ㅣ: 두음법칙에서 ㄹ·ㄴ이 ㅇ이 되는 모음
const I_Y_VOWELS = new Set([2, 3, 6, 7, 12, 17, 20]);

// form이 base에 두음법칙을 적용한 음인지
//   ㄹ → ㄴ (ㅣ·y 계열이 아닌 모음 앞): 락 → 낙, 로 → 노
//   ㄹ·ㄴ → ㅇ (ㅣ·y 계열 모음 앞): 려 → 여, 녀 → 여
// 모음 조건이 없으면 楽의 악을 낙의 두음법칙 음으로 잘못 봄
const isDueumFormOf = (form, base) => {
    const [fi, fm, ff] = decompose(form);
    const [bi, bm, bf] = decompose(base);
    if (fm !== bm || ff !== bf) return false;
    const iy = I_Y_VOWELS.has(fm);
    if (bi === INITIAL_RIEUL) return iy ? fi === INITIAL_IEUNG : fi === INITIAL_NIEUN;
    if (bi === INITIAL_NIEUN) return iy && fi === INITIAL_IEUNG;
    return false;
};

// ① E 출처 우선 정렬. E 여부가 같으면 두음법칙 적용 전 음(본음)을 앞에 둠 (朗 낭/랑 → 랑, 酪 낙/락 → 락)
// 나머지는 원래 순서 유지
const sortByEdu = (readings) => {
    const rank = (r) => {
        const isDueum = readings.some(
            (other) => other !== r && other.edu === r.edu && isDueumFormOf(r.hangul, other.hangul),
        );
        return (r.edu ? 0 : 2) + (isDueum ? 1 : 0);
    };
    return [...readings].sort((a, b) => rank(a) - rank(b));
};

// 같은 음은 하나로 합침 (어느 쪽이든 E면 E)
const mergeReadings = (lists) => {
    const merged = new Map();
    for (const list of lists) {
        for (const r of list) {
            const prev = merged.get(r.hangul);
            merged.set(r.hangul, { hangul: r.hangul, edu: r.edu || (prev?.edu ?? false) });
        }
    }
    return [...merged.values()];
};

// 정자(호환용 한자 제외) 중 한국 음이 있는 것
const getOldForms = (ch) =>
    (variantMap.get(ch)?.kJapaneseOldVariant ?? []).filter(
        (v) => !isCompatibilityIdeograph(v) && hangulMap.has(v),
    );

// 한 글자의 음 목록과 찾은 방법
const lookup = (ch) => {
    const own = hangulMap.get(ch);
    const oldForms = getOldForms(ch);

    if (own && oldForms.length > 0) {
        // ② 정자 음 우선: 둘 다 있는 음 → 정자에만 있는 음 → 자기 음에만 있는 음
        const oldReadings = mergeReadings(oldForms.map((v) => hangulMap.get(v)));
        const ownSet = new Set(own.map((r) => r.hangul));
        const oldSet = new Set(oldReadings.map((r) => r.hangul));
        const shared = mergeReadings([own, oldReadings]).filter(
            (r) => ownSet.has(r.hangul) && oldSet.has(r.hangul),
        );
        const oldOnly = oldReadings.filter((r) => !ownSet.has(r.hangul));
        const ownOnly = own.filter((r) => !oldSet.has(r.hangul));
        return {
            readings: [...sortByEdu(shared), ...sortByEdu(oldOnly), ...sortByEdu(ownOnly)],
            method: 'own+old',
            own,
            oldForms,
        };
    }
    if (own) return { readings: sortByEdu(own), method: 'own' };
    if (oldForms.length > 0) {
        return {
            readings: sortByEdu(mergeReadings(oldForms.map((v) => hangulMap.get(v)))),
            method: 'kJapaneseOldVariant',
        };
    }
    for (const field of FALLBACK_VARIANT_FIELDS) {
        const target = (variantMap.get(ch)?.[field] ?? []).find(
            (v) => !isCompatibilityIdeograph(v) && hangulMap.has(v),
        );
        if (target) return { readings: sortByEdu(hangulMap.get(target)), method: field, target };
    }
    const koreanForm = KOREAN_FORMS[ch];
    if (koreanForm && hangulMap.has(koreanForm)) {
        return { readings: sortByEdu(hangulMap.get(koreanForm)), method: 'KOREAN_FORMS' };
    }
    return null;
};

// ③ 대응표 적용
const applyOverride = (ch, readings) => {
    const first = FIRST_READING_OVERRIDES[ch];
    if (!first) return readings;
    const found = readings.find((r) => r.hangul === first);
    if (!found) throw new Error(`대응표의 ${ch} → ${first}가 Unihan 음 목록에 없음`);
    return [found, ...readings.filter((r) => r !== found)];
};

// 단어 데이터의 한자 목록 (등장 순서, 々 제외)
const HAN = /\p{Script=Han}/u;
const kanjiList = [];
const seen = new Set();
for (const level of LEVELS) {
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, `public/data/jlpt-${level}.json`), 'utf8'));
    for (const word of words) {
        for (const jp of word.japanese) {
            for (const ch of jp.word ?? '') {
                if (HAN.test(ch) && ch !== '々' && !seen.has(ch)) {
                    seen.add(ch);
                    kanjiList.push(ch);
                }
            }
        }
    }
}
const wordKanjiCount = kanjiList.length;

// 검색에서는 단어 데이터 밖의 한자도 나오므로 상용한자를 더함
// 값이 연도(2010)면 상용한자, "U+XXXX"면 다른 상용한자의 이체자라 제외
for (const [ch, { kJoyoKanji }] of readUnihan('Unihan_OtherMappings.txt', ['kJoyoKanji'])) {
    if (/^\d{4}$/.test(kJoyoKanji.trim()) && !seen.has(ch)) {
        seen.add(ch);
        kanjiList.push(ch);
    }
}

const table = {};
const methodCount = {};
const missing = [];
const ruleTwoRows = [];
for (const ch of kanjiList) {
    const found = lookup(ch);
    if (!found) {
        missing.push(ch);
        continue;
    }
    methodCount[found.method] = (methodCount[found.method] ?? 0) + 1;
    const readings = applyOverride(ch, found.readings);
    table[ch] = readings.map((r) => r.hangul);
    if (found.method === 'own+old') {
        const before = sortByEdu(found.own).map((r) => r.hangul);
        ruleTwoRows.push({
            ch,
            oldForms: found.oldForms.join(''),
            before: before.join('/'),
            after: table[ch].join('/'),
            changed: before[0] !== table[ch][0],
        });
    }
}

// 결과 출력
const covered = kanjiList.length - missing.length;
console.log(`대상: 단어 데이터 ${wordKanjiCount}자 + 그 밖의 상용한자 ${kanjiList.length - wordKanjiCount}자`);
console.log(`커버리지: ${kanjiList.length}자 중 ${covered}자 (${((covered / kanjiList.length) * 100).toFixed(1)}%)`);
console.log('찾은 방법:', methodCount);
console.log(`못 찾은 글자 (${missing.length}): ${missing.join('')}`);
console.log(`음이 여러 개인 글자: ${Object.values(table).filter((r) => r.length > 1).length}`);

console.log(`\n② 정자가 있는 신자체 (${ruleTwoRows.length}자) — 자기 음(① 정렬 후) → 최종 음`);
const changedRows = ruleTwoRows.filter((r) => r.changed);
const sameRows = ruleTwoRows.filter((r) => !r.changed);
console.log(`  첫 음이 바뀐 글자 (${changedRows.length}):`);
for (const r of changedRows) console.log(`    ${r.ch}(정자 ${r.oldForms}) ${r.before} → ${r.after}`);
console.log(`  첫 음 그대로 (${sameRows.length}): ${sameRows.map((r) => `${r.ch}:${r.after}`).join('  ')}`);

console.log('\n③ 대응표:', Object.entries(FIRST_READING_OVERRIDES).map(([k, v]) => `${k} → ${v}`).join(', '));

const failures = Object.entries(SAMPLES).filter(([ch, expected]) => table[ch]?.[0] !== expected);
console.log(
    `\n샘플 ${Object.keys(SAMPLES).length}자: ${failures.length === 0 ? '모두 일치' : `불일치 ${failures.length}자`}`,
);
for (const [ch, expected] of failures) {
    console.log(`  ${ch}: 기대 ${expected}, 결과 ${table[ch]?.join('/') ?? '없음'}`);
}

if (failures.length > 0) process.exit(1);

if (dryRun) {
    console.log('\n--dry-run: 파일을 쓰지 않음');
} else {
    // 한 줄에 한 글자씩 써서 변경 내역을 보기 쉽게 함
    const body = Object.entries(table)
        .map(([ch, readings]) => `  ${JSON.stringify(ch)}: ${JSON.stringify(readings)}`)
        .join(',\n');
    fs.writeFileSync(OUTPUT, `{\n${body}\n}\n`);
    console.log(`\n${path.relative(ROOT, OUTPUT)} 작성 (${Object.keys(table).length}자)`);
}
