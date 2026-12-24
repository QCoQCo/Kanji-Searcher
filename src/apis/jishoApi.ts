import axios from 'axios';
import type { JishoApiResponse, KanjiApiResponse } from '../types/kanji';

// 개발 환경에서는 Vite 프록시(Jisho)·kanjiapi.dev 직접 호출, 프로덕션에서는 Netlify Functions 사용
const isDevelopment = import.meta.env.DEV;

// 응답이 멈췄을 때 스피너가 계속 돌지 않도록 시간 제한 지정
const REQUEST_TIMEOUT_MS = 15000;

// 서버가 "없는 한자"라고 응답한 경우 (네트워크·서버 오류와 구분)
export const isNotFoundError = (error: unknown): boolean =>
    axios.isAxiosError(error) && error.response?.status === 404;

// Jisho의 한 페이지는 검색어에 따라 10개(한자·가나·로마자) 또는 20개(영어)
// 첫 페이지가 그 단위로 꽉 찼을 때만 다음 페이지가 있을 수 있음
const JISHO_PAGE_UNIT = 10;
export const isFullFirstPage = (count: number): boolean =>
    count > 0 && count % JISHO_PAGE_UNIT === 0;

const getWordSearchUrl = (keyword: string, page: number) => {
    const params = `keyword=${encodeURIComponent(keyword)}${page > 1 ? `&page=${page}` : ''}`;
    return isDevelopment
        ? `/jisho-api/search/words?${params}`
        : `/.netlify/functions/jisho-search?${params}`;
};

const getKanjiInfoUrl = (kanji: string) => {
    const encoded = encodeURIComponent(kanji);
    return isDevelopment
        ? `https://kanjiapi.dev/v1/kanji/${encoded}`
        : `/.netlify/functions/kanji-info?kanji=${encoded}`;
};

// Jisho 단어 검색 캐시 (진행 중인 요청도 공유, 오래된 것부터 제거)
const MAX_WORD_SEARCH_CACHE = 100;
const wordSearchCache = new Map<string, Promise<JishoApiResponse>>();

// Jisho 단어 검색 (한자·가나·영어 키워드 모두 가능, page는 1부터)
export const searchWords = (keyword: string, page = 1): Promise<JishoApiResponse> => {
    const cacheKey = `${page}:${keyword}`;
    const cached = wordSearchCache.get(cacheKey);
    if (cached) {
        return cached;
    }

    const request = axios
        .get<JishoApiResponse>(getWordSearchUrl(keyword, page), { timeout: REQUEST_TIMEOUT_MS })
        .then((response) => response.data)
        .catch((error) => {
            // 실패한 요청은 캐시에서 제거해 다음에 재시도할 수 있게 함
            wordSearchCache.delete(cacheKey);
            console.error('API call failed:', error);
            throw error;
        });

    wordSearchCache.set(cacheKey, request);
    if (wordSearchCache.size > MAX_WORD_SEARCH_CACHE) {
        const oldest = wordSearchCache.keys().next().value;
        if (oldest !== undefined) wordSearchCache.delete(oldest);
    }
    return request;
};

// 한자 정보 캐시 (한 번 조회한 한자는 재요청하지 않음, 진행 중인 요청도 공유)
const kanjiInfoCache = new Map<string, Promise<KanjiApiResponse>>();

export const fetchKanjiInfo = (kanji: string): Promise<KanjiApiResponse> => {
    const cached = kanjiInfoCache.get(kanji);
    if (cached) {
        return cached;
    }

    const request = axios
        .get<KanjiApiResponse>(getKanjiInfoUrl(kanji), { timeout: REQUEST_TIMEOUT_MS })
        .then((response) => response.data)
        .catch((error) => {
            // 실패한 요청은 캐시에서 제거해 다음에 재시도할 수 있게 함
            kanjiInfoCache.delete(kanji);
            if (!isNotFoundError(error)) {
                console.error(`Error fetching kanji info for ${kanji}:`, error);
            }
            throw error;
        });

    kanjiInfoCache.set(kanji, request);
    return request;
};
