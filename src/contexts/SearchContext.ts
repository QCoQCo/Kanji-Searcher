import { createContext, useContext } from 'react';
import type { RefObject } from 'react';
import type { useBreadcrumb } from '../hooks/useBreadcrumb';
import type { useJLPTFilter } from '../hooks/useJLPTFilter';
import type { useSearch } from '../hooks/useSearch';
import type { useSearchHistory } from '../hooks/useSearchHistory';
import type { BreadcrumbItem, WordData } from '../types/kanji';

// "다시 시도" 버튼이 다시 실행할 마지막 검색 동작
export type SearchAction =
    | { type: 'manual'; term: string }
    | { type: 'word'; word: WordData; kanji: string }
    | { type: 'breadcrumb'; item: BreadcrumbItem };

export interface SearchContextValue {
    query: string;
    setQuery: (query: string) => void;
    jlptFilter: ReturnType<typeof useJLPTFilter>;
    searchHistory: ReturnType<typeof useSearchHistory>;
    breadcrumb: ReturnType<typeof useBreadcrumb>;
    search: ReturnType<typeof useSearch>;
    lastActionRef: RefObject<SearchAction | null>;
    scrollYRef: RefObject<number>; // 다른 페이지에 다녀왔을 때 돌아갈 스크롤 위치
}

export const SearchContext = createContext<SearchContextValue | null>(null);

export function useSearchContext(): SearchContextValue {
    const value = useContext(SearchContext);
    if (!value) {
        throw new Error('useSearchContext는 SearchProvider 안에서 사용해야 합니다.');
    }
    return value;
}
