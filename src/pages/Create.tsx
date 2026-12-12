import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, getPref } from '../db';
import type { Work } from '../types';

export default function Create() {
  const navigate = useNavigate();
  const [recent, setRecent] = useState<Work[]>([]);
  const [recording, setRecording] = useState(false);
  const [quota] = useState(3);

  useEffect(() => {
    const load = async () => db.works.orderBy('createdAt').reverse().filter((w) => !w.deleted).limit(3).toArray();
    load();
    const h = () => load().then(setRecent);
    h();
    window.addEventListener('dbchange', h);
    return () => window.removeEventListener('dbchange', h);
  }, []);

  const startVoice = () => {
    if (recording) {
      setRecording(false);
      navigate('/create/voice-video', { state: { fromVoice: true } });
      return;
    }
    setRecording(true);
    setTimeout(() => {
      setRecording(false);
      navigate('/create/voice-video', { state: { fromVoice: true } });
    }, 1400);
  };

  const tools = [
    { to: '/create/copywriting', icon: '✎', label: '文案', desc: '一句话出多版本口播稿' },
    { to: '/create/cover', icon: '▧', label: '封面', desc: '标题加模板出封面图' },
    { to: '/create/edit', icon: '✂', label: '剪辑', desc: '片段加字幕出成片' },
  ];

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="page-title">创作</div>
          <div className="page-sub">今天还能免费生成 {quota} 条</div>
        </div>
      </div>

      <div className="hero-card">
        <div className="hero-top">
          <span className="hero-badge">最省事</span>
          <span className="hero-add">＋</span>
        </div>
        <div className="hero-title">一句话，出一条视频</div>
        <div className="hero-desc">输入文案，自动配音、配画面、出成片</div>
        <div className="mic-row">
          <button className={`mic-btn ${recording ? 'recording' : ''}`} onClick={startVoice} aria-label="语音输入">
            {recording ? '●' : '🎤'}
          </button>
          <div className="mic-text">
            <b>{recording ? '正在听…' : '点一下，说出来'}</b>
            <span>说完自动配音出片</span>
            <u onClick={() => navigate('/create/voice-video')}>或粘贴文案</u>
          </div>
        </div>
        <div className="hero-footer">
          <button className="hero-start" onClick={() => navigate('/create/voice-video')}>开始创作 →</button>
        </div>
      </div>

      <div className="section-label">其他方式</div>
      <div className="quick-tools">
        {tools.map((t) => (
          <button key={t.to} className="quick-tool" onClick={() => navigate(t.to)}>
            <span className="qt-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="section-label">最近做的</div>
      {recent.length === 0 ? (
        <div className="empty">还没有作品，先做一条</div>
      ) : recent.slice(0, 1).map((w) => (
        <div className="recent-row" key={w.id} onClick={() => navigate(`/me/works/${w.id}`)}>
          <div className="recent-thumb" />
          <div className="recent-info">
            <b>{w.title}</b>
            <span>{w.status === 'done' ? '已完成' : w.status === 'failed' ? '生成失败' : '草稿'} · {new Date(w.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <span className="recent-more">查看全部 ›</span>
        </div>
      ))}
    </div>
  );
}
