import { useLayoutEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import SearchPage from './pages/SearchPage';
import RandomWordsPage from './pages/RandomWordsPage';
import WordBankPage from './pages/WordBankPage';
import NotFoundPage from './pages/NotFoundPage';
import { SearchProvider } from './contexts/SearchProvider';

import './utils/animations.css';
import './App.css';

const Layout = () => {
    const { pathname } = useLocation();

    // 페이지를 옮기면 맨 위에서 시작 (검색 페이지는 이전 위치를 직접 복원)
    useLayoutEffect(() => {
        if (pathname !== '/') {
            window.scrollTo(0, 0);
        }
    }, [pathname]);

    return (
        <div id='wrapper'>
            <Header />
            <main id='main-content'>
                <Outlet />
            </main>
            <Footer />
        </div>
    );
};

function App() {
    return (
        <div id='app'>
            <BrowserRouter>
                <SearchProvider>
                    <Routes>
                        <Route path='/' element={<Layout />}>
                            <Route index element={<SearchPage />} />
                            <Route path='random-words' element={<RandomWordsPage />} />
                            <Route path='word-bank' element={<WordBankPage />} />
                            <Route path='*' element={<NotFoundPage />} />
                        </Route>
                    </Routes>
                </SearchProvider>
            </BrowserRouter>
        </div>
    );
}

export default App;
