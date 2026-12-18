import { useEffect, useState } from 'react';
import { fetchHanjaTable, getLoadedHanjaTable } from '../apis/hanjaData';
import type { HanjaTable } from '../apis/hanjaData';

// 한국 한자음 표. 보조 정보이므로 실패해도 화면 동작은 막지 않고 failed로만 알림
export const useHanjaTable = () => {
    const [table, setTable] = useState<HanjaTable | null>(getLoadedHanjaTable);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (table) return;

        let cancelled = false;
        fetchHanjaTable()
            .then((loaded) => {
                if (!cancelled) setTable(loaded);
            })
            .catch((error) => {
                console.error('Error loading hanja data:', error);
                if (!cancelled) setFailed(true);
            });

        return () => {
            cancelled = true;
        };
    }, [table]);

    return { table, failed };
};
