import React, { useEffect, useId, useRef } from 'react';
import './DetailModal.css';

interface DetailModalProps {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}

// 한자·단어 상세 모달의 공용 틀
const DetailModal: React.FC<DetailModalProps> = ({ title, onClose, children }) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    // 마우스를 누르기 시작한 곳이 바깥인지 기록 (안에서 글자를 드래그하다 바깥에서 놓아도 닫히지 않도록)
    const pressedOutsideRef = useRef(false);

    // showModal()이 포커스 가두기·Esc 닫기·닫은 뒤 포커스 복귀를 처리함
    useEffect(() => {
        dialogRef.current?.showModal();
    }, []);

    // close 이벤트는 비동기로 오므로 기다리지 않고 바로 알림 (닫자마자 다시 열어도 무시되지 않도록)
    const close = () => {
        dialogRef.current?.close();
        onClose();
    };

    return (
        <dialog
            ref={dialogRef}
            className='detail-modal'
            aria-labelledby={titleId}
            // Esc는 cancel에서 바로 처리. 브라우저가 cancel 없이 닫는 경우를 대비해 onClose도 유지
            onCancel={(e) => {
                e.preventDefault();
                close();
            }}
            onClose={onClose}
            // 패널이 dialog를 꽉 채우므로 dialog 자체가 눌리면 바깥(배경)을 누른 것
            onMouseDown={(e) => {
                pressedOutsideRef.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
                if (e.target === e.currentTarget && pressedOutsideRef.current) close();
            }}
        >
            <div className='detail-panel'>
                <div className='detail-header'>
                    <h2 id={titleId} lang='ja'>
                        {title}
                    </h2>
                    {/* 열릴 때 포커스를 받는 첫 버튼. 저장처럼 상태를 바꾸는 버튼은 이 앞에 두지 않음 */}
                    <button type='button' className='detail-close' onClick={close} aria-label='닫기'>
                        ✕
                    </button>
                </div>

                {/* 내용이 길면 이 영역만 스크롤 (키보드로도 스크롤 가능하도록 tabIndex) */}
                <div className='detail-body' tabIndex={0}>
                    {children}
                </div>
            </div>
        </dialog>
    );
};

export default DetailModal;
