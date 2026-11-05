import { useState, useEffect } from 'react';
import { hasKanji, isOnlyKanji } from '../utils/kanjiExtractor';
import { readStorageArray, writeStorage, removeStorage, subscribeStorage } from '../utils/storage';

export interface SearchHistoryItem {
    query: string;
    timestamp: number;
    frequency: number;
    isFavorite: boolean;
    type: 'kanji' | 'word' | 'mixed';
}

const STORAGE_KEY = 'kanjiSearchHistory';
const MAX_HISTORY_ITEMS = 50;

// 검색어를 분석해 기록 타입 판정
const getSearchType = (query: string): SearchHistoryItem['type'] =>
    isOnlyKanji(query) ? 'kanji' : hasKanji(query) ? 'mixed' : 'word';

// 저장소·가져오기 파일의 기록 항목을 검증하고 누락된 필드는 기본값으로 채움 (query/timestamp가 없으면 null)
const normalizeHistoryItem = (item: unknown): SearchHistoryItem | null => {
    if (typeof item !== 'object' || item === null) return null;
    if (!('query' in item) || typeof item.query !== 'string') return null;
    if (!('timestamp' in item) || typeof item.timestamp !== 'number') return null;

    const frequency =
        'frequency' in item && typeof item.frequency === 'number' ? item.frequency : 1;

    const isFavorite =
        'isFavorite' in item && typeof item.isFavorite === 'boolean' ? item.isFavorite : false;

    // type이 없거나 잘못됐으면 query를 분석해서 자동 판정
    const type =
        'type' in item &&
        typeof item.type === 'string' &&
        ['kanji', 'word', 'mixed'].includes(item.type)
            ? (item.type as SearchHistoryItem['type'])
            : getSearchType(item.query);

    return { query: item.query, timestamp: item.timestamp, frequency, isFavorite, type };
};

const readHistory = () => readStorageArray(STORAGE_KEY, normalizeHistoryItem);

// 최신순 목록을 개수 제한에 맞춤: 즐겨찾기는 모두 남기고 오래된 일반 기록부터 제거
// (즐겨찾기만으로 제한을 채워도 방금 검색한 일반 기록 1개는 남김)
const trimHistory = (items: SearchHistoryItem[]): SearchHistoryItem[] => {
    const favoriteCount = items.filter((item) => item.isFavorite).length;
    let remaining = Math.max(MAX_HISTORY_ITEMS - favoriteCount, 1);
    return items.filter((item) => {
        if (item.isFavorite) return true;
        remaining -= 1;
        return remaining >= 0;
    });
};

const sortByRecent = (items: SearchHistoryItem[]): SearchHistoryItem[] =>
    [...items].sort((a, b) => b.timestamp - a.timestamp);

// 같은 검색어는 하나로 합침: 최근 시각, 많은 횟수, 즐겨찾기(어느 쪽이든 켜져 있으면 유지)
const mergeHistory = (
    current: SearchHistoryItem[],
    imported: SearchHistoryItem[]
): SearchHistoryItem[] => {
    const merged = new Map<string, SearchHistoryItem>();
    for (const item of [...current, ...imported]) {
        const existing = merged.get(item.query);
        merged.set(
            item.query,
            existing
                ? {
                      ...existing,
                      timestamp: Math.max(existing.timestamp, item.timestamp),
                      frequency: Math.max(existing.frequency, item.frequency),
                      isFavorite: existing.isFavorite || item.isFavorite,
                  }
                : item
        );
    }
    return Array.from(merged.values());
};

export const useSearchHistory = () => {
    // 지연 초기화로 첫 렌더부터 저장된 기록 사용
    const [history, setHistory] = useState<SearchHistoryItem[]>(readHistory);

    // 다른 탭의 변경을 반영 (오래된 목록으로 덮어쓰지 않도록)
    useEffect(() => subscribeStorage(STORAGE_KEY, () => setHistory(readHistory())), []);

    // 기록이 바뀔 때마다 저장 (state updater 안에서 부수효과를 일으키지 않도록 effect로 분리)
    useEffect(() => {
        if (history.length > 0) {
            writeStorage(STORAGE_KEY, history);
        } else {
            removeStorage(STORAGE_KEY);
        }
    }, [history]);

    const addToHistory = (query: string) => {
        setHistory((prev) => {
            const existingItem = prev.find((item) => item.query === query);
            const filtered = prev.filter((item) => item.query !== query);

            const newItem: SearchHistoryItem = {
                query,
                timestamp: Date.now(),
                frequency: existingItem ? existingItem.frequency + 1 : 1,
                isFavorite: existingItem ? existingItem.isFavorite : false,
                type: getSearchType(query),
            };

            return trimHistory([newItem, ...filtered]);
        });
    };

    const clearHistory = () => {
        setHistory([]);
    };

    const toggleFavorite = (query: string) => {
        setHistory((prev) =>
            prev.map((item) =>
                item.query === query ? { ...item, isFavorite: !item.isFavorite } : item
            )
        );
    };

    const getFrequentItems = () => {
        return [...history].sort((a, b) => b.frequency - a.frequency).slice(0, 10);
    };

    const getFavorites = () => {
        return history.filter((item) => item.isFavorite);
    };

    const removeFromHistory = (query: string) => {
        setHistory((prev) => prev.filter((item) => item.query !== query));
    };

    // JSON 내보내기/가져오기 기능
    const exportHistoryToJSON = () => {
        const exportData = {
            version: '1.0',
            timestamp: Date.now(),
            history: history,
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `kanji-search-history-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const validateAndCleanImportData = (
        data: unknown
    ): { isValid: boolean; cleanedHistory?: SearchHistoryItem[] } => {
        if (!data || typeof data !== 'object') return { isValid: false };
        if (!('history' in data) || !Array.isArray(data.history)) return { isValid: false };

        const cleanedHistory = data.history
            .map(normalizeHistoryItem)
            .filter((item): item is SearchHistoryItem => item !== null);

        return { isValid: cleanedHistory.length > 0, cleanedHistory };
    };

    const importHistoryFromJSON = (
        file: File,
        mergeMode: 'replace' | 'merge' = 'merge'
    ): Promise<boolean> => {
        return new Promise((resolve) => {
            const reader = new FileReader();

            reader.onload = (e) => {
                try {
                    const importData = JSON.parse(e.target?.result as string);

                    const { isValid, cleanedHistory } = validateAndCleanImportData(importData);

                    if (!isValid || !cleanedHistory) {
                        alert('유효하지 않은 검색 기록 파일입니다.');
                        resolve(false);
                        return;
                    }

                    const importedHistory: SearchHistoryItem[] = cleanedHistory;

                    setHistory((prev) =>
                        trimHistory(
                            sortByRecent(
                                mergeMode === 'replace'
                                    ? mergeHistory([], importedHistory)
                                    : mergeHistory(prev, importedHistory)
                            )
                        )
                    );

                    resolve(true);
                } catch {
                    alert('파일을 읽는 중 오류가 발생했습니다.');
                    resolve(false);
                }
            };

            reader.onerror = () => {
                alert('파일을 읽는 중 오류가 발생했습니다.');
                resolve(false);
            };

            reader.readAsText(file);
        });
    };

    return {
        history,
        addToHistory,
        clearHistory,
        toggleFavorite,
        getFrequentItems,
        getFavorites,
        removeFromHistory,
        exportHistoryToJSON,
        importHistoryFromJSON,
    };
};
