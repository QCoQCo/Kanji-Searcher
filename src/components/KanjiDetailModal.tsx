import React from 'react';
import DetailModal from './DetailModal';
import KanjiStrokeImage from './KanjiStrokeImage';
import type { KanjiData } from '../types/kanji';

interface KanjiDetailModalProps {
    kanji: KanjiData;
    onClose: () => void;
}

// KANJIDIC 기준 학년 값: 1~6 초등학교, 8 중학교 이상(상용 한자), 9·10 인명용 한자
function formatGrade(grade: number): string {
    if (grade <= 6) return `초등학교 ${grade}학년`;
    if (grade === 8) return '중학교 이상 (상용 한자)';
    return '인명용 한자';
}

const KanjiDetailModal: React.FC<KanjiDetailModalProps> = ({ kanji, onClose }) => {
    // 값이 있는 항목만 표시
    const rows: { label: string; value: string; lang?: string }[] = [
        { label: '음독', value: kanji.readings.on.join(', '), lang: 'ja' },
        { label: '훈독', value: kanji.readings.kun.join(', '), lang: 'ja' },
        { label: '이름 읽기', value: kanji.readings.name.join(', '), lang: 'ja' },
        { label: '의미', value: kanji.meanings.join(', ') },
        { label: 'JLPT', value: kanji.jlpt ?? '' },
        { label: '학년', value: kanji.grade !== null ? formatGrade(kanji.grade) : '' },
        { label: '획수', value: kanji.stroke_count ? String(kanji.stroke_count) : '' },
        {
            label: '사용 빈도',
            value: kanji.frequency !== null ? `신문 사용 빈도 ${kanji.frequency}위` : '',
        },
        { label: 'Heisig', value: kanji.heisig ?? '' },
    ].filter((row) => row.value);

    return (
        <DetailModal title={kanji.kanji} onClose={onClose}>
            <KanjiStrokeImage kanji={kanji.kanji} className='detail-gif' />
            <dl className='detail-list'>
                {rows.map((row) => (
                    <div key={row.label} className='detail-row'>
                        <dt>{row.label}</dt>
                        <dd lang={row.lang}>{row.value}</dd>
                    </div>
                ))}
            </dl>
        </DetailModal>
    );
};

export default KanjiDetailModal;
