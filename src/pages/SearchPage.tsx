import React, { useRef, useState } from 'react';
import JLPTFilter from '../components/JLPTFilter';
import KanjiList from '../components/KanjiList';
import WordList from '../components/WordList';
import SearchHistory from '../components/SearchHistory';
import VirtualKeyboard from '../components/VirtualKeyboard';
import Breadcrumb from '../components/Breadcrumb';
import RelatedWords from '../components/RelatedWords';
import { useJLPTFilter } from '../hooks/useJLPTFilter';
import { useSearchHistory } from '../hooks/useSearchHistory';
import { useVirtualKeyboard } from '../hooks/useVirtualKeyboard';
import { useBreadcrumb } from '../hooks/useBreadcrumb';
import { useSearch } from '../hooks/useSearch';
import type { SearchError } from '../hooks/useSearch';
import { passesJLPTFilter } from '../utils/jlpt';
import type { BreadcrumbItem, WordData } from '../types/kanji';
import './SearchPage.css';

const SEARCH_ERROR_MESSAGES: Record<SearchError, string> = {
    all: '검색에 실패했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.',
    words: '단어 검색에 실패해 일부 결과만 표시합니다.',
    kanji: '일부 한자 정보를 불러오지 못했습니다.',
};

const SearchPage: React.FC = () => {
    const [query, setQuery] = useState('');
    const { selectedLevels, onLevelChange, getActiveLevels } = useJLPTFilter();
    const {
        history,
        addToHistory,
        clearHistory,
        toggleFavorite,
        getFrequentItems,
        getFavorites,
        removeFromHistory,
        exportHistoryToJSON,
        importHistoryFromJSON,
    } = useSearchHistory();
    const keyboard = useVirtualKeyboard();
    const breadcrumb = useBreadcrumb();

    const {
        kanjiResults,
        wordResults,
        loading,
        selectedWord,
        searchSource,
        hasSearched,
        searchError,
        handleSearch,
        handleWordClick,
        handleManualSearch,
    } = useSearch((query, source) => {
        if (source === 'manual') {
            addToHistory(query);
            breadcrumb.addBreadcrumbItem(query, 'manual');
        }
    });

    // "다시 시도" 버튼이 다시 실행할 마지막 검색 동작
    const lastActionRef = useRef<(() => void) | null>(null);

    // 필터는 표시할 때 적용 (체크를 바꾸면 재요청 없이 바로 반영)
    const activeLevels = getActiveLevels();
    const visibleKanji = kanjiResults.filter((kanji) =>
        passesJLPTFilter(kanji.jlpt ? [kanji.jlpt] : undefined, activeLevels)
    );
    const visibleWords = wordResults.filter((word) => passesJLPTFilter(word.jlpt, activeLevels));
    const hiddenCounts = [
        { label: '한자', count: kanjiResults.length - visibleKanji.length },
        { label: '단어', count: wordResults.length - visibleWords.length },
    ].filter(({ count }) => count > 0);

    // Word card 클릭 핸들러
    const handleWordClickWrapper = (wordObj: WordData, extractedKanji: string) => {
        lastActionRef.current = () => handleWordClickWrapper(wordObj, extractedKanji);
        setQuery(extractedKanji);

        handleWordClick(wordObj, extractedKanji).then((succeeded) => {
            if (!succeeded) return; // 실패한 검색은 경로에 남기지 않음

            const isKanjiClick = Array.from(extractedKanji).length === 1; // 확장 영역 한자(서로게이트 쌍) 대응
            breadcrumb.addBreadcrumbItem(
                extractedKanji,
                isKanjiClick ? 'kanji-click' : 'word-click',
                wordObj,
                wordResults // 돌아왔을 때 같은 단어 목록을 보여주기 위해 함께 저장
            );
        });

        // 한자 결과로 스크롤 (검색 완료 후)
        setTimeout(() => {
            const kanjiSection = document.querySelector('.kanji-list');
            if (kanjiSection) {
                kanjiSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 500);
    };

    // 새로운 manual 검색 시 선택된 word 초기화
    const handleManualSearchWrapper = (q?: string) => {
        const term = q || query;
        lastActionRef.current = () => handleManualSearchWrapper(term);
        handleManualSearch(term);
    };

    // 검색 기록 클릭: 검색창에도 해당 검색어를 채운 뒤 검색
    const handleHistorySelect = (term: string) => {
        setQuery(term);
        handleManualSearchWrapper(term);
    };

    // 브레드크럼 네비게이션 핸들러
    const handleBreadcrumbClick = (item: BreadcrumbItem) => {
        lastActionRef.current = () => handleBreadcrumbClick(item);
        const navigatedItem = breadcrumb.navigateToBreadcrumbItem(item);
        setQuery(navigatedItem.query);

        if (navigatedItem.type === 'word-click' || navigatedItem.type === 'kanji-click') {
            if (navigatedItem.word) {
                // 당시 클릭한 단어를 선택 단어로 복원 (다른 단어의 배너가 남지 않도록)
                handleWordClick(navigatedItem.word, navigatedItem.query, navigatedItem.wordResults);
            } else {
                handleSearch(navigatedItem.query, 'word-click');
            }
        } else {
            // 되돌아가는 것이므로 검색 기록 횟수를 늘리지 않음
            handleManualSearch(navigatedItem.query, { silent: true });
        }
    };

    const handleKeyboardInput = () => {
        const fullText = keyboard.getFullText();
        setQuery(fullText);
    };

    // 키보드를 열 때 현재 검색어를 넘겨서 이어서 편집 (빈 키보드 텍스트로 검색어가 지워지지 않게)
    const handleKeyboardToggle = () => {
        if (!keyboard.isVisible) {
            keyboard.setText(query);
        }
        keyboard.toggleKeyboard();
    };

    // 키보드 입력이 변경될 때마다 query 업데이트 (getFullText는 키보드 텍스트가 바뀔 때만 새로 만들어짐)
    const { isVisible: isKeyboardVisible, getFullText } = keyboard;
    React.useEffect(() => {
        if (isKeyboardVisible) {
            setQuery(getFullText());
        }
    }, [isKeyboardVisible, getFullText]);

    return (
        <div className='search-page'>
            <div className='search-bar'>
                <input
                    type='text'
                    lang='ja'
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder='Search for a kanji or word'
                    onKeyDown={(e) => {
                        // 입력기 조합 중 Enter는 변환 확정용 (Safari는 keyCode 229로만 구분됨)
                        const isComposing = e.nativeEvent.isComposing || e.keyCode === 229;
                        if (e.key === 'Enter' && !isComposing) handleManualSearchWrapper();
                    }}
                />
                <button className='search-btn' onClick={() => handleManualSearchWrapper()}>
                    Search
                </button>
                <button
                    className={`keyboard-toggle-btn ${keyboard.isVisible ? 'active' : ''}`}
                    onClick={handleKeyboardToggle}
                >
                    🗾 일본어 키보드
                </button>
            </div>
            <JLPTFilter selectedLevels={selectedLevels} onLevelChange={onLevelChange} />
            <SearchHistory
                history={history}
                onSelect={handleHistorySelect}
                onClear={clearHistory}
                onToggleFavorite={toggleFavorite}
                getFrequentItems={getFrequentItems}
                getFavorites={getFavorites}
                onRemove={removeFromHistory}
                onExport={exportHistoryToJSON}
                onImport={importHistoryFromJSON}
            />
            <Breadcrumb
                items={breadcrumb.breadcrumbItems}
                onItemClick={handleBreadcrumbClick}
                onClear={breadcrumb.clearBreadcrumb}
            />
            {loading ? (
                <div className='loading-container'>
                    <div className='loading-spinner'></div>
                    <div className='loading-text'>
                        {searchSource === 'word-click'
                            ? '한자 정보를 분석하는 중...'
                            : '검색 중...'}
                    </div>
                </div>
            ) : (
                <>
                    {searchError && (
                        <div className='search-error' role='alert'>
                            <p>{SEARCH_ERROR_MESSAGES[searchError]}</p>
                            <button
                                type='button'
                                className='search-retry-btn'
                                onClick={() => lastActionRef.current?.()}
                            >
                                다시 시도
                            </button>
                        </div>
                    )}

                    {searchSource === 'word-click' && selectedWord && (
                        <div className='selected-word-banner'>
                            📖 선택한 단어:{' '}
                            <strong lang='ja'>
                                {selectedWord.japanese?.[0]?.word ||
                                    selectedWord.japanese?.[0]?.reading}
                            </strong>
                            의 한자 분석 결과
                        </div>
                    )}

                    {hiddenCounts.length > 0 && (
                        <p className='jlpt-hidden-notice' role='status'>
                            JLPT 필터로{' '}
                            {hiddenCounts.map(({ label, count }) => `${label} ${count}개`).join(', ')}
                            를 숨겼습니다.
                        </p>
                    )}

                    {kanjiResults.length > 0 && (
                        <div className='results-section'>
                            {visibleKanji.length > 0 && (
                                <>
                                    <div className='section-header'>
                                        <h2>🔸 한자 상세 정보</h2>
                                        <span className='result-count'>
                                            {visibleKanji.length}개 한자
                                        </span>
                                    </div>
                                    <KanjiList results={visibleKanji} />
                                </>
                            )}
                            {/* 숨겨진 한자도 넘겨서 필터를 바꿔도 다시 요청하지 않게 함 */}
                            <RelatedWords
                                currentKanji={kanjiResults.map((k) => k.kanji)}
                                onWordClick={handleWordClickWrapper}
                                currentJLPTLevels={activeLevels}
                            />
                        </div>
                    )}

                    {visibleWords.length > 0 && (
                        <div className='results-section'>
                            <div className='section-header'>
                                <h2>📚 관련 단어</h2>
                                <span className='result-count'>{visibleWords.length}개 단어</span>
                            </div>
                            <WordList
                                results={visibleWords}
                                onWordClick={handleWordClickWrapper}
                                selectedWord={selectedWord}
                            />
                        </div>
                    )}

                    {kanjiResults.length === 0 &&
                        wordResults.length === 0 &&
                        !searchError &&
                        (hasSearched ? (
                            <div className='no-results'>
                                <div className='no-results-icon'>🔍</div>
                                <h3>검색 결과가 없습니다</h3>
                                <p>다른 키워드로 검색해보세요</p>
                            </div>
                        ) : (
                            <div className='no-results'>
                                <div className='no-results-icon'>🈁</div>
                                <h3>한자나 단어를 검색해보세요</h3>
                                <p>예: 水, 日本語, たべる, water</p>
                            </div>
                        ))}
                </>
            )}

            <VirtualKeyboard
                isVisible={keyboard.isVisible}
                inputBuffer={keyboard.inputBuffer}
                convertedText={keyboard.convertedText}
                activeKey={keyboard.activeKey}
                onKeyPress={keyboard.addToBuffer}
                onBackspace={keyboard.backspace}
                onClear={keyboard.clear}
                onSpace={keyboard.space}
                onClose={() => {
                    handleKeyboardInput();
                    keyboard.hideKeyboard();
                }}
            />
        </div>
    );
};

export default SearchPage;
