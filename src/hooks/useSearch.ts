import { useState, useCallback, useEffect, useRef } from 'react';
import { searchWords, fetchKanjiInfo, isNotFoundError, isFullFirstPage } from '../apis/jishoApi';
import { isKanji } from '../utils/kanjiExtractor';
import type {
    KanjiData,
    KanjiApiResponse,
    WordData,
    WordPaging,
    SearchSource,
    JLPTLevel,
} from '../types/kanji';

// 긴 문장을 붙여넣어도 요청이 과하게 나가지 않도록 한 번에 조회할 한자 수 제한
export const MAX_KANJI_LOOKUP = 20;

// all: 보여줄 결과를 전혀 받지 못함, words: 단어 검색 실패, kanji: 일부 한자 조회 실패
export type SearchError = 'all' | 'words' | 'kanji';

interface SearchState {
    kanjiResults: KanjiData[];
    wordResults: WordData[];
    loading: boolean;
    selectedWord: WordData | null;
    searchSource: SearchSource;
    hasSearched: boolean; // 검색을 한 번이라도 완료했는지 (첫 화면 안내 표시용)
    searchError: SearchError | null;
    skippedKanjiCount: number; // 제한을 넘어 조회하지 않은 한자 수
    wordPaging: WordPaging | null; // 단어 목록의 페이지 정보 (단어 검색이 실패하면 null)
    loadingMore: boolean;
    loadMoreFailed: boolean;
}

interface SearchOptions {
    // true면 완료 콜백(검색 기록·브레드크럼 추가)을 호출하지 않음 (브레드크럼으로 되돌아갈 때)
    silent?: boolean;
}

interface UseSearchReturn extends SearchState {
    // 결과가 화면에 반영됐으면 true (모두 실패했거나 더 최신 검색에 밀렸으면 false)
    handleSearch: (query: string, source?: SearchSource, options?: SearchOptions) => Promise<boolean>;
    handleWordClick: (
        wordObj: WordData,
        extractedKanji: string,
        restoreWordResults?: WordData[],
        restoreWordPaging?: WordPaging | null
    ) => Promise<boolean>;
    handleManualSearch: (query?: string, options?: SearchOptions) => void;
    loadMoreWords: () => Promise<void>;
}

function parseKanjiApiResponse(data: KanjiApiResponse): KanjiData {
    return {
        kanji: data.kanji,
        readings: {
            kun: data.kun_readings || [],
            on: data.on_readings || [],
            name: data.name_readings || [],
        },
        meanings: data.meanings || [],
        jlpt: data.jlpt ? (`N${data.jlpt}` as JLPTLevel) : null,
        stroke_count: data.stroke_count || 0,
        grade: data.grade ?? null,
        frequency: data.freq_mainichi_shinbun ?? null,
        heisig: data.heisig_en ?? null,
    };
}

export function useSearch(
    onSearchComplete?: (query: string, source: SearchSource) => void
): UseSearchReturn {
    const [state, setState] = useState<SearchState>({
        kanjiResults: [],
        wordResults: [],
        loading: false,
        selectedWord: null,
        searchSource: 'manual',
        hasSearched: false,
        searchError: null,
        skippedKanjiCount: 0,
        wordPaging: null,
        loadingMore: false,
        loadMoreFailed: false,
    });

    // 가장 최근 검색 요청 번호 (늦게 도착한 이전 검색 결과가 최신 결과를 덮어쓰지 않도록)
    const latestRequestIdRef = useRef(0);

    // 완료 콜백은 부모가 매 렌더 새로 만들어 넘기므로 ref로 최신 값만 유지 (의존성에서 제외)
    const onSearchCompleteRef = useRef(onSearchComplete);
    useEffect(() => {
        onSearchCompleteRef.current = onSearchComplete;
    });

    const handleSearch = useCallback(
        async (query: string, source: SearchSource = 'manual', options: SearchOptions = {}) => {
            if (!query.trim()) return false;

            const requestId = ++latestRequestIdRef.current;
            const isStale = () => requestId !== latestRequestIdRef.current;

            // 진행 중이던 "더 보기"는 새 검색에 밀려 버려지므로 상태도 초기화
            setState((prev) => ({
                ...prev,
                loading: true,
                searchSource: source,
                loadingMore: false,
                loadMoreFailed: false,
            }));

            // 단어 검색 (word-click이 아닌 경우에만)
            const searchesWords = source !== 'word-click';
            let wordResults: WordData[] = [];
            let wordsFailed = false;
            if (searchesWords) {
                try {
                    const data = await searchWords(query);
                    wordResults = data.data || [];
                } catch (error) {
                    console.error('Error searching words:', error);
                    wordsFailed = true;
                }
            }

            // 한자 검색 (중복 글자 제거 후 병렬 요청, 입력 순서 유지)
            // 필터는 화면에서 적용하므로 조회한 한자를 모두 보관
            const kanjiChars = Array.from(new Set(Array.from(query).filter(isKanji)));
            const kanjiOutcomes = await Promise.all(
                kanjiChars.slice(0, MAX_KANJI_LOOKUP).map(async (ch): Promise<KanjiData | 'not-found' | 'failed'> => {
                    try {
                        return parseKanjiApiResponse(await fetchKanjiInfo(ch));
                    } catch (error) {
                        return isNotFoundError(error) ? 'not-found' : 'failed';
                    }
                })
            );

            if (isStale()) return false;

            const kanjiResults = kanjiOutcomes.filter(
                (outcome): outcome is KanjiData => typeof outcome !== 'string'
            );
            const kanjiFailed = kanjiOutcomes.includes('failed');
            const allFailed = searchesWords
                ? wordsFailed && kanjiResults.length === 0
                : kanjiOutcomes.every((outcome) => outcome === 'failed');

            let searchError: SearchError | null = null;
            if (allFailed) searchError = 'all';
            else if (wordsFailed) searchError = 'words';
            else if (kanjiFailed) searchError = 'kanji';

            setState((prev) => ({
                ...prev,
                kanjiResults,
                wordResults: searchesWords ? wordResults : prev.wordResults,
                wordPaging: searchesWords
                    ? wordsFailed
                        ? null
                        : {
                              query,
                              page: 1,
                              pageSize: wordResults.length,
                              hasMore: isFullFirstPage(wordResults.length),
                          }
                    : prev.wordPaging,
                loading: false,
                hasSearched: true,
                searchError,
                skippedKanjiCount: Math.max(kanjiChars.length - MAX_KANJI_LOOKUP, 0),
            }));

            // 모두 실패한 검색은 기록에 남기지 않음
            if (allFailed) return false;

            if (!options.silent) {
                onSearchCompleteRef.current?.(query, source);
            }
            return true;
        },
        []
    );

    const handleWordClick = useCallback(
        (
            wordObj: WordData,
            extractedKanji: string,
            restoreWordResults?: WordData[],
            restoreWordPaging?: WordPaging | null
        ) => {
            setState((prev) => ({
                ...prev,
                selectedWord: wordObj,
                // 브레드크럼으로 돌아갈 때는 클릭 당시의 단어 목록·페이지를 복원 (word-click 검색은 목록을 새로 가져오지 않음)
                wordResults: restoreWordResults ?? prev.wordResults,
                wordPaging: restoreWordResults ? (restoreWordPaging ?? null) : prev.wordPaging,
            }));
            return handleSearch(extractedKanji, 'word-click');
        },
        [handleSearch]
    );

    const handleManualSearch = useCallback(
        (query?: string, options?: SearchOptions) => {
            const term = query?.trim();
            if (term) {
                setState((prev) => ({ ...prev, selectedWord: null }));
                handleSearch(term, 'manual', options);
            }
        },
        [handleSearch]
    );

    // 단어 목록의 다음 페이지를 이어 붙임
    // 렌더 전에 연달아 호출돼도 같은 페이지를 두 번 붙이지 않도록 ref로도 막음
    const loadingMoreRef = useRef(false);
    const { wordPaging } = state;
    const loadMoreWords = useCallback(async () => {
        if (!wordPaging?.hasMore || loadingMoreRef.current) return;
        loadingMoreRef.current = true;

        // 그사이 새 검색이 시작되면 이 결과는 버림
        const requestId = latestRequestIdRef.current;
        const isStale = () => requestId !== latestRequestIdRef.current;
        const nextPage = wordPaging.page + 1;

        setState((prev) => ({ ...prev, loadingMore: true, loadMoreFailed: false }));
        try {
            const data = await searchWords(wordPaging.query, nextPage);
            if (isStale()) return;
            const moreWords = data.data || [];
            setState((prev) => ({
                ...prev,
                wordResults: [...prev.wordResults, ...moreWords],
                wordPaging: {
                    ...wordPaging,
                    page: nextPage,
                    hasMore: moreWords.length >= wordPaging.pageSize,
                },
                loadingMore: false,
            }));
        } catch {
            if (isStale()) return;
            setState((prev) => ({ ...prev, loadingMore: false, loadMoreFailed: true }));
        } finally {
            loadingMoreRef.current = false;
        }
    }, [wordPaging]);

    return {
        ...state,
        handleSearch,
        handleWordClick,
        handleManualSearch,
        loadMoreWords,
    };
}
