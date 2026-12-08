import React from 'react';
import { Link } from 'react-router-dom';
import './NotFoundPage.css';

const NotFoundPage: React.FC = () => (
    <div className='not-found-page'>
        <div className='not-found-icon'>🧭</div>
        <h2>페이지를 찾을 수 없습니다</h2>
        <p>주소가 잘못되었거나 없어진 페이지입니다.</p>
        <Link to='/' className='not-found-link'>
            검색 페이지로 이동
        </Link>
    </div>
);

export default NotFoundPage;
