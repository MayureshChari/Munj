import { useEffect } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { config } from './config';
import { MatchesProvider } from './context/Matches';
import { ServerStatusProvider, useServerStatus } from './context/ServerStatus';
import Layout from './components/Layout';
import DiyaCursor from './components/DiyaCursor';
import TouchBlade from './components/TouchBlade';
import OfflineScreen from './components/OfflineScreen';
import { Loader } from './components/Ornaments';
import Home from './pages/Home';
import ScanPage from './pages/ScanPage';
import ResultsPage from './pages/ResultsPage';
import NotFound from './pages/NotFound';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Gate() {
  const { status } = useServerStatus();
  if (status === 'checking') return <Loader label="Opening the gallery…" />;
  if (status === 'offline') return <OfflineScreen />;
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/scan" element={<ScanPage />} />
      <Route path="/my-photos" element={<ResultsPage />} />
      <Route path="/event/*" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  const Router = config.router === 'hash' ? HashRouter : BrowserRouter;
  return (
    <ServerStatusProvider>
      <MatchesProvider>
        <Router>
          <ScrollToTop />
          <DiyaCursor />
          <TouchBlade />
          <Layout><Gate /></Layout>
        </Router>
      </MatchesProvider>
    </ServerStatusProvider>
  );
}
