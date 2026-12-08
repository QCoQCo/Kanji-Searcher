import React from 'react';
import type { JLPTLevel } from '../types/kanji';
import './JLPTFilter.css';

interface JLPTFilterProps {
    selectedLevels: Record<JLPTLevel, boolean>;
    onLevelChange: (level: JLPTLevel, checked: boolean) => void;
}

const JLPT_LEVELS: JLPTLevel[] = ['N1', 'N2', 'N3', 'N4', 'N5'];

const JLPTFilter: React.FC<JLPTFilterProps> = ({ selectedLevels, onLevelChange }) => {
    return (
        <div className='jlpt-filter' role='group' aria-label='JLPT 레벨 필터'>
            <span className='jlpt-filter-title'>JLPT</span>
            {JLPT_LEVELS.map((level) => (
                <label key={level} className='jlpt-filter-option'>
                    <input
                        type='checkbox'
                        checked={selectedLevels[level]}
                        onChange={(e) => onLevelChange(level, e.target.checked)}
                    />
                    {level}
                </label>
            ))}
        </div>
    );
};

export default JLPTFilter;
