import React from 'react';
import DetailModal from './DetailModal';
import { useWordBank } from '../hooks/useWordBank';
import { formatJLPT } from '../utils/jlpt';
import type { WordData } from '../types/kanji';
import './WordDetailModal.css';

interface WordDetailModalProps {
    word: WordData;
    onClose: () => void;
}

const WordDetailModal: React.FC<WordDetailModalProps> = ({ word, onClose }) => {
    const { isSaved, toggleWord } = useWordBank();
    const saved = isSaved(word);

    const first = word.japanese?.[0];
    const forms = [
        ...new Set(
            (word.japanese ?? []).map((jp) =>
                jp.word && jp.reading ? `${jp.word} (${jp.reading})` : jp.word || jp.reading
            )
        ),
    ].filter(Boolean);
    const jlpt = [...new Set((word.jlpt ?? []).map(formatJLPT))].join(', ');

    return (
        <DetailModal title={first?.word || first?.reading || '읽기 없음'} onClose={onClose}>
            <button
                type='button'
                className={`word-detail-save ${saved ? 'saved' : ''}`}
                onClick={() => toggleWord(word)}
                aria-pressed={saved}
            >
                {saved ? '★ 단어장에 저장됨' : '☆ 단어장에 저장'}
            </button>

            <dl className='detail-list'>
                {forms.length > 0 && (
                    <div className='detail-row'>
                        <dt>표기·읽기</dt>
                        <dd lang='ja'>{forms.join(', ')}</dd>
                    </div>
                )}
                {jlpt && (
                    <div className='detail-row'>
                        <dt>JLPT</dt>
                        <dd>{jlpt}</dd>
                    </div>
                )}
                <div className='detail-row'>
                    <dt>뜻</dt>
                    <dd>
                        <ol className='word-detail-senses'>
                            {(word.senses ?? []).map((sense, idx) => (
                                <li key={idx}>
                                    <div>{(sense.english_definitions ?? []).join(', ')}</div>
                                    {/* 품사·태그·참고 정보는 있을 때만 표시 */}
                                    {[sense.parts_of_speech, sense.tags, sense.info].map(
                                        (notes, noteIdx) =>
                                            notes && notes.length > 0 ? (
                                                <div key={noteIdx} className='word-detail-note'>
                                                    {notes.join(', ')}
                                                </div>
                                            ) : null
                                    )}
                                </li>
                            ))}
                        </ol>
                    </dd>
                </div>
            </dl>
        </DetailModal>
    );
};

export default WordDetailModal;
