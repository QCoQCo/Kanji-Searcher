import React, { useState } from 'react';
import './KanjiList.css';
import KanjiDetailModal from './KanjiDetailModal';
import KanjiStrokeImage from './KanjiStrokeImage';
import type { KanjiData } from '../types/kanji';

// 읽기·의미가 없는 한자도 있음 (예: 畑은 음독 없음)
const renderReadings = (readings: string[]) =>
    readings.length > 0 ? <span lang='ja'>{readings.join(', ')}</span> : '없음';

interface KanjiListProps {
    results: KanjiData[];
}

const KanjiList: React.FC<KanjiListProps> = ({ results }) => {
    const [detailKanji, setDetailKanji] = useState<KanjiData | null>(null);

    if (results.length === 0) return <div>검색 결과가 없습니다.</div>;
    return (
        <div className='kanji-list'>
            {results.map((kanji) => {
                return (
                    // 필터로 목록이 바뀌어도 이미지 실패 상태가 다른 한자로 옮겨가지 않도록 한자를 key로 사용
                    <div key={kanji.kanji} className='kanji-card'>
                        <div className='kanji-info'>
                            <h2 lang='ja'>{kanji.kanji}</h2>
                            <div className='stroke-gif'>
                                <KanjiStrokeImage kanji={kanji.kanji} />
                            </div>
                            <div className='kanji-readings on'>
                                음독: {renderReadings(kanji.readings.on)}
                            </div>
                            <div className='kanji-readings kun'>
                                훈독: {renderReadings(kanji.readings.kun)}
                            </div>
                            <div className='kanji-meanings'>의미: {kanji.meanings.join(', ') || '없음'}</div>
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
                <KanjiDetailModal kanji={detailKanji} onClose={() => setDetailKanji(null)} />
            )}
        </div>
    );
};

export default KanjiList;
