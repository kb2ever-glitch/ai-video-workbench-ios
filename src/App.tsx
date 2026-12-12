import { Routes, Route, useNavigate, useLocation, NavLink } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Hot, { HotDetail } from './pages/Hot';
import Create from './pages/Create';
import VoiceVideo from './pages/VoiceVideo';
import Copywriting from './pages/Copywriting';
import Cover from './pages/Cover';
import Edit from './pages/Edit';
import Me, { Points, WorkDetail, PersonaEdit } from './pages/Me';
import Settings from './pages/Settings';
import { getBalance, getPref } from './db';

function TopBar() {
  const navigate = useNavigate();
  const [balance, setBalance] = useState(0);
  const [industry, setIndustry] = useState('推荐');
  useEffect(() => {
    getBalance().then(setBalance);
    getPref('industry').then((v) => v && setIndustry(v));
    const onUpdate = () => {
      getBalance().then(setBalance);
      getPref('industry').then((v) => v && setIndustry(v));
    };
    window.addEventListener('dbchange', onUpdate);
    return () => window.removeEventListener('dbchange', onUpdate);
  }, []);
  return (
    <header className="topbar">
      <div className="topbar-brand">AI视频工作台</div>
      <div className="topbar-right">
        <button className="chip" onClick={() => navigate('/hot')}>{industry}</button>
        <button className="chip" onClick={() => navigate('/me/points')}>⭐ {balance}</button>
        <button className="icon-btn" onClick={() => navigate('/settings')} aria-label="设置">⚙</button>
      </div>
    </header>
  );
}

function TabBar() {
  const items = [
    { to: '/hot', label: '热门', icon: '◉' },
    { to: '/create', label: '创作', icon: '＋' },
    { to: '/me', label: '我的', icon: '◍' },
  ];
  return (
    <nav className="tabbar">
      {items.map((it) => (
        <NavLink key={it.to} to={it.to} className={({ isActive }) => `tabbar-item ${isActive ? 'active' : ''}`}>
          <span className="tabbar-icon">{it.icon}</span>
          <span>{it.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function App() {
  const loc = useLocation();
  const secondary = /\/(hot\/|\/create\/|\/me\/|\/settings)/.test(loc.pathname) && !['/create', '/me'].includes(loc.pathname) && !loc.pathname.startsWith('/hot/');
  const showTop = !secondary;
  const showTabs = !secondary;

  return (
    <div className="app-shell">
      {showTop && <TopBar />}
      <main className={`main ${showTabs ? 'with-tabs' : ''}`}>
        <Routes>
          <Route path="/" element={<Hot />} />
          <Route path="/hot" element={<Hot />} />
          <Route path="/hot/:id" element={<HotDetail />} />
          <Route path="/create" element={<Create />} />
          <Route path="/create/voice-video" element={<VoiceVideo />} />
          <Route path="/create/copywriting" element={<Copywriting />} />
          <Route path="/create/cover" element={<Cover />} />
          <Route path="/create/edit" element={<Edit />} />
          <Route path="/me" element={<Me />} />
          <Route path="/me/points" element={<Points />} />
          <Route path="/me/works/:id" element={<WorkDetail />} />
          <Route path="/me/persona/:id" element={<PersonaEdit />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      {showTabs && <TabBar />}
    </div>
  );
}
