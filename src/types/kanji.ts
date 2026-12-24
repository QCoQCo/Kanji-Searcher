export type JLPTLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5';

export interface KanjiData {
    kanji: string;
    readings: {
        kun: string[];
        on: string[];
        name: string[];
    };
    meanings: string[];
    jlpt: JLPTLevel | null;
    stroke_count: number;
    grade: number | null;
    frequency: number | null; // 신문(마이니치) 사용 빈도 순위
    heisig: string | null;
}

// Jisho API 응답 타입들
export interface JapaneseReading {
    word?: string;
    reading: string;
}

export interface Sense {
    english_definitions: string[];
    parts_of_speech?: string[];
    tags?: string[];
    info?: string[];
}

export interface WordData {
    japanese: JapaneseReading[];
    senses: Sense[];
    jlpt?: string[];
    tags?: string[];
}

export interface JishoApiResponse {
    data: WordData[];
    meta?: {
        status: number;
    };
}

// kanjiapi.dev /v1/kanji/{char} 응답 (사용하는 필드만)
export interface KanjiApiResponse {
    kanji: string;
    kun_readings?: string[];
    on_readings?: string[];
    name_readings?: string[];
    meanings?: string[];
    jlpt?: number | null;
    stroke_count?: number;
    grade?: number | null;
    freq_mainichi_shinbun?: number | null;
    heisig_en?: string | null;
}

// 검색 소스 타입
export type SearchSource = 'manual' | 'word-click' | 'kanji-click';

// 브레드크럼 아이템 타입
// 단어 목록의 페이지 정보
export interface WordPaging {
    query: string;
    page: number; // 지금까지 불러온 마지막 페이지
    pageSize: number; // 첫 페이지의 단어 수 (이보다 적게 온 페이지가 마지막)
    hasMore: boolean;
}

export interface BreadcrumbItem {
    id: string;
    label: string;
    query: string;
    type: SearchSource;
    word?: WordData; // 단어 클릭으로 생긴 항목이면 클릭한 단어 (돌아갈 때 선택 단어 복원용)
    wordResults?: WordData[]; // 단어 클릭 당시 화면의 단어 목록 (돌아갈 때 목록 복원용)
    wordPaging?: WordPaging | null; // 그 목록의 페이지 정보 ("더 보기"를 이어서 할 수 있도록)
    timestamp: number;
}
