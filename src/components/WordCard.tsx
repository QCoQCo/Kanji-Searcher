import React, { useState } from 'react';
import type { WordData } from '../types/kanji';
import { formatJLPT } from '../utils/jlpt';
import { handleActivationKey } from '../utils/a11y';
import { getWordHanja } from '../utils/hanja';
import { useHanjaTable } from '../hooks/useHanjaTable';
import './WordCard.css';

export type CardDisplayMode = 'full' | 'flashcard';
export type CardFront = 'word' | 'meaning';

interface WordCardProps {
    word: WordData;
    mode: CardDisplayMode;
    front: CardFront;
    isSaved: boolean;
    onToggleSave: () => void;
}

const formatPartOfSpeech = (partsOfSpeech?: string[]) => {
    if (!partsOfSpeech || partsOfSpeech.length === 0) return '';
    return partsOfSpeech.map((pos) => pos.replace(/-/g, ' ')).join(', ');
};

const WordCard: React.FC<WordCardProps> = ({ word, mode, front, isSaved, onToggleSave }) => {
    const [revealed, setRevealed] = useState(false);
    const { table: hanjaTable } = useHanjaTable();

    const isFlashcard = mode === 'flashcard';
    const showAll = !isFlashcard || revealed;
    const showJapanese = showAll || front === 'word';
    const showMeanings = showAll || front === 'meaning';

    const handleCardClick = () => {
        if (isFlashcard) {
            setRevealed((prev) => !prev);
        }
    };

    const handleSaveClick = (e: React.MouseEvent) => {
        e.stopPropagation(); // 플래시카드 뒤집힘 방지
        onToggleSave();
    };

    return (
        <div
            className={`vocab-card ${isFlashcard ? 'flashcard' : ''}`}
            onClick={handleCardClick}
            // 플래시카드는 키보드(Tab → Enter/Space)로도 뒤집기 가능, 뒤집힘 상태를 aria-pressed로 알림
            role={isFlashcard ? 'button' : undefined}
            tabIndex={isFlashcard ? 0 : undefined}
            aria-pressed={isFlashcard ? revealed : undefined}
            onKeyDown={isFlashcard ? (e) => handleActivationKey(e, handleCardClick) : undefined}
        >
            <button
                onClick={handleSaveClick}
                className={`card-save-button ${isSaved ? 'saved' : ''}`}
                aria-label={isSaved ? 'Remove from word bank' : 'Save to word bank'}
            >
                {isSaved ? '★' : '☆'}
            </button>

            {showJapanese && (
                <div className='japanese-text' lang='ja'>
                    {word.japanese.map((jp, index) => {
                        // 단어 앞면에서는 읽기도 가림 (한자 읽기 연습) — 가나 전용 단어는 읽기가 곧 표기이므로 표시
                        const hideReading =
                            isFlashcard && !revealed && front === 'word' && !!jp.word;
                        // 한국 한자음은 음독 힌트가 되므로 답이 공개된 상태에서만 표시
                        const hanja =
                            showAll && hanjaTable ? getWordHanja(jp.word, hanjaTable) : null;
                        return (
                            <div key={index} className='japanese-item'>
                                {jp.word && <span className='japanese-word'>{jp.word}</span>}
                                {!hideReading && (
                                    <span className='japanese-reading'>{jp.reading}</span>
                                )}
                                {hanja && (
                                    <span className='word-hanja' lang='ko' title={hanja.detail}>
                                        {hanja.text}
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {showMeanings && (
                <div className='word-meanings'>
                    {word.senses.map((sense, index) => (
                        <div key={index} className='sense-group'>
                            <div className='definitions'>
                                {sense.english_definitions.map((def, defIndex) => (
                                    <span key={defIndex} className='definition'>
                                        {defIndex > 0 && ', '}
                                        {def}
                                    </span>
                                ))}
                            </div>
                            {showAll &&
                                sense.parts_of_speech &&
                                sense.parts_of_speech.length > 0 && (
                                    <div className='part-of-speech'>
                                        ({formatPartOfSpeech(sense.parts_of_speech)})
                                    </div>
                                )}
                            {showAll && sense.tags && sense.tags.length > 0 && (
                                <div className='word-tags'>
                                    {sense.tags.map((tag, tagIndex) => (
                                        <span key={tagIndex} className='tag'>
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {showAll && word.jlpt && word.jlpt.length > 0 && (
                <div className='jlpt-tags'>
                    {word.jlpt.map((level, index) => (
                        <span key={index} className='jlpt-tag'>
                            {formatJLPT(level)}
                        </span>
                    ))}
                </div>
            )}

            {isFlashcard && !revealed && <div className='flashcard-hint'>Tap to reveal</div>}
        </div>
    );
};

export default WordCard;
