import React, { useState } from 'react';
import './KanjiList.css';
import KanjiDetailModal from './KanjiDetailModal';
import type { KanjiData } from '../types/kanji';

function getKanjiStrokeGifUrl(kanji: string) {
    if (!kanji || kanji.length !== 1) return null;
    const codepoint = kanji.codePointAt(0)?.toString(16);
    return codepoint
        ? `https://raw.githubusercontent.com/mistval/kanji_images/master/gifs/${codepoint}.gif`
        : null;
}

interface KanjiListProps {
    results: KanjiData[];
}

const KanjiList: React.FC<KanjiListProps> = ({ results }) => {
    const [detailKanji, setDetailKanji] = useState<KanjiData | null>(null);

    if (results.length === 0) return <div>검색 결과가 없습니다.</div>;
    return (
        <div className='kanji-list'>
            {results.map((kanji, idx) => {
                const gifUrl = getKanjiStrokeGifUrl(kanji.kanji);
                return (
                    <div key={idx} className='kanji-card'>
                        <div className='kanji-info'>
                            <h2 lang='ja'>{kanji.kanji}</h2>
                            <div className='stroke-gif'>
                                {gifUrl && (
                                    <img
                                        src={gifUrl}
                                        alt={`${kanji.kanji} 획순`}
                                        width={150}
                                        height={150}
                                    />
                                )}
                            </div>
                            <div className='kanji-readings on'>
                                음독: <span lang='ja'>{kanji.readings.on.join(', ')}</span>
                            </div>
                            <div className='kanji-readings kun'>
                                훈독: <span lang='ja'>{kanji.readings.kun.join(', ')}</span>
                            </div>
                            <div className='kanji-meanings'>의미: {kanji.meanings.join(', ')}</div>
                            <div className='kanji-jlpt'>JLPT: {kanji.jlpt ?? '정보 없음'}</div>
                            <div className='kanji-stroke-count'>획수: {kanji.stroke_count}</div>
                        </div>
                        <button
                            type='button'
                            className='kanji-detail-btn'
                            onClick={() => setDetailKanji(kanji)}
                            aria-label={`${kanji.kanji} 자세히 보기`}
                        >
                            자세히 보기
                        </button>
                    </div>
                );
            })}
            {detailKanji && (
                <KanjiDetailModal
                    kanji={detailKanji}
                    gifUrl={getKanjiStrokeGifUrl(detailKanji.kanji)}
                    onClose={() => setDetailKanji(null)}
                />
            )}
        </div>
    );
};

export default KanjiList;
