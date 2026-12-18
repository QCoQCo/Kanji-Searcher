// 한자 → 한국 한자음 목록 (첫 번째가 대표 음). scripts/build-hanja.mjs로 생성
// JLPT 단어 데이터의 한자와 상용한자가 대상이며, 음을 못 찾은 글자는 들어 있지 않음
export type HanjaTable = Record<string, string[]>;

let loadedTable: HanjaTable | null = null;
let pendingRequest: Promise<HanjaTable> | null = null;

const requestHanjaTable = async (): Promise<HanjaTable> => {
    const response = await fetch('/data/hanja-ko.json');
    if (!response.ok) {
        throw new Error(`Failed to load hanja data (${response.status})`);
    }
    loadedTable = await response.json();
    return loadedTable!;
};

// 이미 받은 표 (없으면 null). 컴포넌트가 다시 마운트될 때 첫 렌더부터 쓰기 위함
export const getLoadedHanjaTable = (): HanjaTable | null => loadedTable;

// 여러 카드가 동시에 불러도 요청은 한 번만 보냄. 실패하면 다음 호출에서 다시 시도
export const fetchHanjaTable = (): Promise<HanjaTable> => {
    if (!pendingRequest) {
        pendingRequest = requestHanjaTable().catch((error) => {
            pendingRequest = null;
            throw error;
        });
    }
    return pendingRequest;
};
