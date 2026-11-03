import React, { useEffect, useRef } from 'react';
import './KanjiDetailModal.css';
import type { KanjiData } from '../types/kanji';

interface KanjiDetailModalProps {
    kanji: KanjiData;
    gifUrl: string | null;
    onClose: () => void;
}

// KANJIDIC 기준 학년 값: 1~6 초등학교, 8 중학교 이상(상용 한자), 9·10 인명용 한자
function formatGrade(grade: number): string {
    if (grade <= 6) return `초등학교 ${grade}학년`;
    if (grade === 8) return '중학교 이상 (상용 한자)';
    return '인명용 한자';
}

const KanjiDetailModal: React.FC<KanjiDetailModalProps> = ({ kanji, gifUrl, onClose }) => {
    const dialogRef = useRef<HTMLDialogElement>(null);

    // showModal()이 포커스 가두기·Esc 닫기·닫은 뒤 포커스 복귀를 처리함
    useEffect(() => {
        dialogRef.current?.showModal();
    }, []);

    // close 이벤트는 비동기로 오므로 기다리지 않고 바로 알림 (닫자마자 다시 열어도 무시되지 않도록)
    // Esc로 닫을 때는 브라우저가 dialog를 닫고 onClose 이벤트로 알려줌
    const close = () => {
        dialogRef.current?.close();
        onClose();
    };

    // 값이 있는 항목만 표시
    const rows: { label: string; value: string }[] = [
        { label: '음독', value: kanji.readings.on.join(', ') },
        { label: '훈독', value: kanji.readings.kun.join(', ') },
        { label: '이름 읽기', value: kanji.readings.name.join(', ') },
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
        <dialog
            ref={dialogRef}
            className='kanji-detail-modal'
            aria-labelledby='kanji-detail-title'
            onClose={onClose}
            // 패널이 dialog를 꽉 채우므로 dialog 자체가 클릭되면 바깥(배경)을 누른 것
            onClick={(e) => {
                if (e.target === e.currentTarget) close();
            }}
        >
            <div className='kanji-detail-panel'>
                <div className='kanji-detail-header'>
                    <h2 id='kanji-detail-title'>{kanji.kanji}</h2>
                    <button
                        type='button'
                        className='kanji-detail-close'
                        onClick={close}
                        aria-label='닫기'
                    >
                        ✕
                    </button>
                </div>

                {/* 내용이 길면 이 영역만 스크롤 (키보드로도 스크롤 가능하도록 tabIndex) */}
                <div className='kanji-detail-body' tabIndex={0}>
                    {gifUrl && (
                        <img
                            className='kanji-detail-gif'
                            src={gifUrl}
                            alt={`${kanji.kanji} 획순`}
                            width={150}
                            height={150}
                        />
                    )}
                    <dl className='kanji-detail-list'>
                        {rows.map((row) => (
                            <div key={row.label} className='kanji-detail-row'>
                                <dt>{row.label}</dt>
                                <dd>{row.value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
        </dialog>
    );
};

export default KanjiDetailModal;
