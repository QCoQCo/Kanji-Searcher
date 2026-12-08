import React, { useRef, useState } from 'react';
import { SearchContext } from './SearchContext';
import type { SearchAction } from './SearchContext';
import { useBreadcrumb } from '../hooks/useBreadcrumb';
import { useJLPTFilter } from '../hooks/useJLPTFilter';
import { useSearch } from '../hooks/useSearch';
import { useSearchHistory } from '../hooks/useSearchHistory';

// 검색 상태를 페이지 위에서 보관해, 다른 페이지에 다녀와도 유지되게 함 (새로고침하면 초기화)
export const SearchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [query, setQuery] = useState('');
    const jlptFilter = useJLPTFilter();
    const searchHistory = useSearchHistory();
    const breadcrumb = useBreadcrumb();
    const search = useSearch((completedQuery, source) => {
        if (source === 'manual') {
            searchHistory.addToHistory(completedQuery);
            breadcrumb.addBreadcrumbItem(completedQuery, 'manual');
        }
    });
    const lastActionRef = useRef<SearchAction | null>(null);
    const scrollYRef = useRef(0);

    return (
        <SearchContext.Provider
            value={{
                query,
                setQuery,
                jlptFilter,
                searchHistory,
                breadcrumb,
                search,
                lastActionRef,
                scrollYRef,
            }}
        >
            {children}
        </SearchContext.Provider>
    );
};
