import React, { useState } from 'react';
import './KanjiStrokeImage.css';

const SIZE = 150;

function getStrokeGifUrl(kanji: string): string | null {
    // 확장 영역 한자는 length가 2이므로 코드 포인트 단위로 셈
    if (Array.from(kanji).length !== 1) return null;
    const codepoint = kanji.codePointAt(0)?.toString(16);
    return codepoint
        ? `https://raw.githubusercontent.com/mistval/kanji_images/master/gifs/${codepoint}.gif`
        : null;
}

interface KanjiStrokeImageProps {
    kanji: string;
    className?: string;
}

// 획순 이미지. 없는 한자는 깨진 이미지 대신 같은 크기의 안내를 표시 (카드 높이 유지)
const KanjiStrokeImage: React.FC<KanjiStrokeImageProps> = ({ kanji, className = '' }) => {
    const [failed, setFailed] = useState(false);
    const url = getStrokeGifUrl(kanji);

    if (!url || failed) {
        return <div className={`stroke-image-missing ${className}`}>획순 이미지 없음</div>;
    }

    return (
        <img
            className={className}
            src={url}
            alt={`${kanji} 획순`}
            width={SIZE}
            height={SIZE}
            onError={() => setFailed(true)}
        />
    );
};

export default KanjiStrokeImage;
