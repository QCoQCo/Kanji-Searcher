import type { JLPTLevel } from '../types/kanji';

/**
 * Jisho/로컬 데이터의 JLPT 태그('jlpt-n5')를 앱에서 쓰는 레벨('N5')로 변환
 * 알 수 없는 형식이면 null
 */
export function normalizeJLPT(tag: string): JLPTLevel | null {
    const match = /^(?:jlpt-)?n([1-5])$/i.exec(tag.trim());
    return match ? (`N${match[1]}` as JLPTLevel) : null;
}

/**
 * JLPT 필터 통과 여부: 태그 중 하나라도 켜진 레벨에 포함되면 통과
 * JLPT 정보가 없는 단어·한자는 걸러낼 기준이 없으므로 항상 통과
 */
export function passesJLPTFilter(tags: string[] | undefined, levels: string[]): boolean {
    const tagLevels = (tags ?? [])
        .map(normalizeJLPT)
        .filter((level): level is JLPTLevel => level !== null);
    return tagLevels.length === 0 || tagLevels.some((level) => levels.includes(level));
}

/**
 * 화면 표시용 JLPT 라벨 ('jlpt-n5' → 'N5', 알 수 없는 형식은 원문 그대로)
 */
export function formatJLPT(tag: string): string {
    return normalizeJLPT(tag) ?? tag;
}
