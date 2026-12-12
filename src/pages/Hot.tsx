import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, getPref, setPref } from '../db';
import { SAMPLES } from '../samples';
import { makePlaceholderVideoSvg } from '../engine';
import type { SampleVideo, GenTask, Work, Draft } from '../types';

function usePlan() {
  const [items, setItems] = useState<{ label: string; to: string }[]>([]);
  useEffect(() => {
    const calc = async () => {
      const [tasks, works, personas] = await Promise.all([
        db.tasks.toArray(), db.works.toArray(), db.personas.toArray(),
      ]);
      const out: { label: string; to: string }[] = [];
      const failed = tasks.filter((t) => t.status === 'failed');
      if (failed.length) out.push({ label: `${failed.length} 条生成失败待重试`, to: '/create/voice-video' });
      const drafts = await db.drafts.toArray();
      if (drafts.length) out.push({ label: `${drafts.length} 条草稿未完成`, to: '/create' });
      const noCover = works.filter((w) => !w.cover && !w.deleted);
      if (noCover.length) out.push({ label: `${noCover.length} 个作品待补封面`, to: '/create/cover' });
      const badPersona = personas.filter((p) => !p.storeName || !p.voice);
      if (badPersona.length) out.push({ label: `${badPersona.length} 个人物预设不完整`, to: `/me/persona/${badPersona[0].id}` });
      setItems(out);
    };
    calc();
    const h = () => calc();
    window.addEventListener('dbchange', h);
    return () => window.removeEventListener('dbchange', h);
  }, []);
  return items;
}

export function HotDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const s = SAMPLES.find((x) => x.id === id);
  if (!s) return <div className="empty">视频不存在</div>;
  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => navigate(-1)}>‹</button>
        <div><div className="page-title">视频详情</div></div>
      </div>
      <div className="preview-card">
        <div className="preview-frame"><img src={makePlaceholderVideoSvg(s.title, s.color)} alt="视频画面" /></div>
      </div>
      <div className="form-card">
        <div className="video-title">{s.title}</div>
        <div className="video-meta">{s.author} · {s.durationSec}秒 · ♥ {s.likes}</div>
        <div className="hint" style={{ marginTop: 12, fontSize: 13, color: '#444' }}>{s.script}</div>
      </div>
      <button className="primary-btn" onClick={() => navigate('/create/voice-video', { state: { template: s } })}>剪同款</button>
    </div>
  );
}

export default function Hot() {
  const navigate = useNavigate();
  const [industry, setIndustry] = useState('推荐');
  const [collapsed, setCollapsed] = useState(false);
  const [share, setShare] = useState<SampleVideo | null>(null);
  const [favIds, setFavIds] = useState<string[]>([]);
  const [remindBackup, setRemindBackup] = useState(false);
  const plan = usePlan();
  const industries = ['推荐', '餐饮', '美业', '家居', '养老', '服饰', '探店'];

  useEffect(() => {
    getPref('industry').then((v) => v && setIndustry(v));
    getPref('planCollapsed').then((v) => setCollapsed(v === 'true'));
    getPref('lastBackupAt').then((v) => {
      if (v && Date.now() - Number(v) > 7 * 86400000) setRemindBackup(true);
    });
    const loadFav = async () => setFavIds((await db.favorites.toArray()).map((f) => f.sampleId));
    loadFav();
    const h = () => loadFav();
    window.addEventListener('dbchange', h);
    return () => window.removeEventListener('dbchange', h);
  }, []);

  const list = useMemo(
    () => industry === '推荐' ? SAMPLES : SAMPLES.filter((s) => s.industry === industry),
    [industry],
  );

  const chooseIndustry = async (name: string) => {
    setIndustry(name);
    await setPref('industry', name);
    window.dispatchEvent(new Event('dbchange'));
  };

  const toggleFav = async (s: SampleVideo) => {
    const exist = await db.favorites.where('sampleId').equals(s.id).first();
    if (exist) {
      await db.favorites.delete(exist.id);
      setFavIds((ids) => ids.filter((i) => i !== s.id));
    } else {
      await db.favorites.add({ id: `f-${Date.now()}`, sampleId: s.id, at: Date.now() });
      setFavIds((ids) => [...ids, s.id]);
    }
    window.dispatchEvent(new Event('dbchange'));
  };

  const cutSame = (s: SampleVideo) => {
    navigate('/create/voice-video', { state: { template: s } });
  };

  const copyText = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* 无剪贴板权限时静默 */ }
  };

  return (
    <div>
      {remindBackup && (
        <div className="plan-bar" onClick={() => { setRemindBackup(false); navigate('/settings'); }}>
          <span>已超过 7 天没备份数据了</span><b>去备份 ›</b>
        </div>
      )}
      <div className="industry-bar">
        {industries.map((name) => (
          <button key={name} className={`industry-tag ${industry === name ? 'active' : ''}`}
            onClick={() => chooseIndustry(name)}>{name}</button>
        ))}
      </div>

      <div className="plan-bar" onClick={async () => {
        const next = !collapsed;
        setCollapsed(next);
        await setPref('planCollapsed', String(next));
      }}>
        <span><b>今日计划</b> · {plan.length ? `${plan.length} 件事待办` : '今天没有待办'}</span>
        <span>{collapsed ? '展开' : '收起'}</span>
      </div>
      {!collapsed && plan.length > 0 && (
        <div className="form-card" style={{ padding: 12 }}>
          {plan.map((p, i) => (
            <div key={i} className="list-row" onClick={() => navigate(p.to)}>
              <div className="lr-main"><b>{p.label}</b></div>
              <span className="recent-more">›</span>
            </div>
          ))}
        </div>
      )}

      {list.map((s) => (
        <div className="video-card" key={s.id}>
          <div className="video-frame" onClick={() => navigate(`/hot/${s.id}`)}>
            <img src={makePlaceholderVideoSvg(s.title, s.color)} alt={s.title} />
            <span className="video-play">▶</span>
          </div>
          <div className="video-body">
            <div className="video-title">{s.title}</div>
            <div className="video-meta">{s.author} · {s.durationSec}秒 · ♥ {s.likes}</div>
            <div className="video-actions">
              <button className="act-btn primary" onClick={() => cutSame(s)}>剪同款</button>
              <button className="act-btn" onClick={() => setShare(s)}>转发</button>
              <button className={`act-btn ${favIds.includes(s.id) ? 'active' : ''}`} onClick={() => toggleFav(s)}>
                {favIds.includes(s.id) ? '已收藏' : '收藏'}
              </button>
            </div>
          </div>
        </div>
      ))}

      {share && (
        <div className="modal-mask" onClick={() => setShare(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>分享「{share.title}」</h3>
            <button className="primary-btn" onClick={() => copyText(share.title + '\n' + share.script)}>复制文案</button>
            <button className="ghost-btn" onClick={() => copyText(`https://local.app/video/${share.id}`)}>复制链接</button>
            <div className="hint">第一版只做分享面板，不真实外发</div>
            <button className="ghost-btn" onClick={() => setShare(null)}>关闭</button>
          </div>
        </div>
      )}
    </div>
  );
}
