import React, { useState, useEffect } from 'react';
import './RelatedWords.css';
import { searchWords } from '../apis/jishoApi';
import { extractKanjiFromWordObject } from '../utils/kanjiExtractor';
import { formatJLPT, passesJLPTFilter } from '../utils/jlpt';
import { getWordKey } from '../utils/word';
import type { WordData } from '../types/kanji';

const MAX_KANJI_TO_SEARCH = 3;
const MAX_RECOMMENDATIONS = 8;

interface RelatedWordsProps {
    currentKanji: string[];
    onWordClick: (wordObj: WordData, extractedKanji: string) => void;
    currentJLPTLevels: string[];
}

const RelatedWords: React.FC<RelatedWordsProps> = ({
    currentKanji,
    onWordClick,
    currentJLPTLevels,
}) => {
    const [words, setWords] = useState<WordData[]>([]);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [retryCount, setRetryCount] = useState(0);
    const [activeTab, setActiveTab] = useState<'kanji' | 'jlpt'>('kanji');

    // 부모가 렌더마다 새 배열을 넘겨도 내용이 같으면 재요청하지 않도록 원시값 키로 비교
    const kanjiKey = currentKanji.join('');

    useEffect(() => {
        if (!kanjiKey) return;

        let cancelled = false;
        const kanjiList = Array.from(kanjiKey).slice(0, MAX_KANJI_TO_SEARCH);

        const fetchRelatedWords = async () => {
            setLoading(true);
            setFailed(false);

            // 각 한자로 병렬 검색하여 관련 단어 수집 (실패한 요청은 null)
            const results = await Promise.all(
                kanjiList.map(async (kanji) => {
                    try {
                        const data = await searchWords(kanji);
                        return (data.data || []) as WordData[];
                    } catch (error) {
                        console.error(`Error fetching related words for ${kanji}:`, error);
                        return null;
                    }
                })
            );

            // 더 최신 요청이 시작됐으면 이 결과는 버림
            if (cancelled) return;

            const uniqueWords = new Map<string, WordData>();
            for (const word of results.flatMap((result) => result ?? [])) {
                if (extractKanjiFromWordObject(word).length === 0) continue;
                uniqueWords.set(getWordKey(word), word);
            }

            setWords(Array.from(uniqueWords.values()));
            // 일부만 실패해도 보여줄 단어가 있으면 그대로 표시
            setFailed(uniqueWords.size === 0 && results.includes(null));
            setLoading(false);
        };

        fetchRelatedWords();

        return () => {
            cancelled = true;
        };
    }, [kanjiKey, retryCount]);

    const handleWordClick = (word: WordData) => {
        if (!word) return;

        try {
            const extractedKanji = extractKanjiFromWordObject(word);
            if (extractedKanji && extractedKanji.length > 0) {
                onWordClick(word, extractedKanji);
            }
        } catch (error) {
            console.error('Error handling related word click:', error);
        }
    };

    if (currentKanji.length === 0) return null;

    // 필터는 표시할 때 적용 (체크를 바꿔도 재요청하지 않음)
    const filteredWords = words.filter((word) => passesJLPTFilter(word.jlpt, currentJLPTLevels));
    const tabWords =
        activeTab === 'jlpt' ? filteredWords.filter((word) => word.jlpt?.length) : filteredWords;
    const visibleWords = tabWords.slice(0, MAX_RECOMMENDATIONS);

    const getEmptyMessage = () => {
        if (words.length === 0) return '관련 단어를 찾을 수 없습니다';
        if (filteredWords.length === 0) return '선택한 JLPT 레벨에 맞는 단어가 없습니다';
        return 'JLPT 레벨 정보가 있는 관련 단어가 없습니다';
    };

    return (
        <div className='related-words-container'>
            <div className='related-words-header'>
                <h3>💡 추천 단어</h3>
                <div className='related-words-tabs'>
                    <button
                        className={`tab-btn ${activeTab === 'kanji' ? 'active' : ''}`}
                        onClick={() => setActiveTab('kanji')}
                    >
                        🔸 한자 기반
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'jlpt' ? 'active' : ''}`}
                        onClick={() => setActiveTab('jlpt')}
                    >
                        📊 JLPT 레벨
                    </button>
                </div>
            </div>

            {loading ? (
                <div className='related-words-loading'>
                    <div className='mini-spinner'></div>
                    <span>관련 단어 검색 중...</span>
                </div>
            ) : failed ? (
                <div className='no-recommendations' role='alert'>
                    <p>추천 단어를 불러오지 못했습니다</p>
                    <button
                        type='button'
                        className='search-retry-btn'
                        onClick={() => setRetryCount((count) => count + 1)}
                    >
                        다시 시도
                    </button>
                </div>
            ) : (
                <div className='related-words-content'>
                    {activeTab === 'kanji' ? (
                        <p className='recommendation-desc'>
                            현재 한자 <strong lang='ja'>{currentKanji.join(', ')}</strong>와 관련된
                            단어들
                        </p>
                    ) : (
                        <>
                            <p className='recommendation-desc'>
                                현재 JLPT 레벨에서 학습하면 좋은 단어들
                            </p>
                            <div className='jlpt-stats'>
                                {currentJLPTLevels.map((level) => (
                                    <span
                                        key={level}
                                        className={`jlpt-badge jlpt-${level.toLowerCase()}`}
                                    >
                                        {level}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}

                    {visibleWords.length > 0 ? (
                        <div className='recommendation-grid'>
                            {visibleWords.map((word) => (
                                <button
                                    key={getWordKey(word)}
                                    className='recommendation-card'
                                    onClick={() => handleWordClick(word)}
                                >
                                    <div className='rec-word' lang='ja'>
                                        {word.japanese?.[0]?.word ||
                                            word.japanese?.[0]?.reading ||
                                            '읽기 없음'}
                                    </div>
                                    <div className='rec-reading' lang='ja'>
                                        {word.japanese?.[0]?.reading || '읽기 없음'}
                                    </div>
                                    <div className='rec-meaning'>
                                        {word.senses
                                            ?.flatMap((sense) => sense.english_definitions || [])
                                            .filter(Boolean)
                                            .slice(0, 2)
                                            .join(', ') || '의미 없음'}
                                    </div>
                                    {word.jlpt?.[0] && (
                                        <span className='rec-jlpt'>{formatJLPT(word.jlpt[0])}</span>
                                    )}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className='no-recommendations'>
                            <div className='no-rec-icon'>🤔</div>
                            <p>{getEmptyMessage()}</p>
                            <small>다른 한자나 단어로 검색해보세요</small>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default RelatedWords;
