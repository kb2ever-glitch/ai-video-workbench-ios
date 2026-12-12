import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, getMedia } from '../db';
import type { Work, Persona, PointLog, Profile } from '../types';
import { makePlaceholderVideoSvg } from '../engine';

export function Points() {
  const nav = useNavigate();
  const [logs, setLogs] = useState<PointLog[]>([]);
  const [filter, setFilter] = useState<'all' | 'in' | 'out'>('all');
  useEffect(() => {
    const load = () => db.points.orderBy('at').reverse().toArray().then(setLogs);
    load();
    window.addEventListener('dbchange', load);
    return () => window.removeEventListener('dbchange', load);
  }, []);
  const balance = logs.length ? logs[0].balance : 0;
  const shown = logs.filter((l) => filter === 'all' || (filter === 'in' ? l.delta > 0 : l.delta < 0));
  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">积分</div></div>
      </div>
      <div className="hero-card" style={{ background: 'linear-gradient(135deg,#ff9a5a,#f25c1f)' }}>
        <div className="hero-desc" style={{ color: 'rgba(255,255,255,0.8)' }}>当前余额</div>
        <div style={{ fontSize: 40, fontWeight: 700, marginTop: 6 }}>{balance}</div>
      </div>
      <div className="seg" style={{ marginTop: 16 }}>
        <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>全部</button>
        <button className={filter === 'in' ? 'active' : ''} onClick={() => setFilter('in')}>获得</button>
        <button className={filter === 'out' ? 'active' : ''} onClick={() => setFilter('out')}>消耗</button>
      </div>
      {shown.map((l) => (
        <div className="list-row" key={l.id}>
          <div className="lr-main"><b>{l.reason}</b><span>{new Date(l.at).toLocaleString('zh-CN')} · 余额 {l.balance}</span></div>
          <span className="lr-val" style={{ color: l.delta > 0 ? '#2a9d5c' : '#d93a3a' }}>
            {l.delta > 0 ? '+' : ''}{l.delta}
          </span>
        </div>
      ))}
    </div>
  );
}

export function WorkDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [work, setWork] = useState<Work | null>(null);
  const [media, setMedia] = useState<string>('');
  useEffect(() => {
    db.works.get(id!).then(async (w) => {
      setWork(w || null);
      if (w) setMedia((await getMedia(w.mediaId)) || makePlaceholderVideoSvg(w.title, '#ff8a4c'));
    });
  }, [id]);
  if (!work) return <div className="empty">作品不存在</div>;
  const editTo: Record<string, string> = {
    'voice-video': '/create/voice-video', copywriting: '/create/copywriting',
    cover: '/create/cover', edit: '/create/edit',
  };
  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">作品详情</div></div>
      </div>
      <div className="preview-card">
        <div className="preview-frame"><img src={makePlaceholderVideoSvg(work.title, '#ff8a4c')} alt="作品" /></div>
      </div>
      <div className="form-card">
        <div className="video-title">{work.title}</div>
        <div className="video-meta">来源：{work.source} · {new Date(work.createdAt).toLocaleString('zh-CN')}</div>
        <div className="hint" style={{ marginTop: 10, fontSize: 13 }}>{work.script}</div>
      </div>
      <button className="primary-btn" onClick={() => nav(`/create/${work.source === 'voice-video' ? 'voice-video' : work.source === 'edit' ? 'edit' : 'copywriting'}`)}>再编辑</button>
    </div>
  );
}

export function PersonaEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [p, setP] = useState<Persona | null>(null);
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (id === 'new') {
      setP({ id: `p-${Date.now()}`, name: '', imageType: '真人形象', voice: '温暖女声',
        appearance: '', storeName: '', address: '', catchphrase: '', createdAt: Date.now(), isDefault: false });
    } else db.personas.get(id!).then((v) => setP(v || null));
  }, [id]);
  if (!p) return <div className="empty">预设不存在</div>;
  const save = async () => {
    if (!p.name.trim()) { setToast('请填名称'); setTimeout(() => setToast(''), 2000); return; }
    await db.personas.put(p);
    window.dispatchEvent(new Event('dbchange'));
    nav(-1);
  };
  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">人物预设</div></div>
      </div>
      <div className="form-card">
        {([
          ['name', '预设名称'], ['imageType', '形象类型'], ['voice', '声音/音色'],
          ['appearance', '外观描述'], ['storeName', '门店名'], ['address', '地址'], ['catchphrase', '口头禅'],
        ] as const).map(([k, label]) => (
          <div className="field" key={k}>
            <label>{label}</label>
            <input value={String(p[k])} onChange={(e) => setP({ ...p, [k]: e.target.value })} />
          </div>
        ))}
        <button className="primary-btn" onClick={save}>保存</button>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default function Me() {
  const nav = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [favs, setFavs] = useState<number>(0);
  const [balance, setBalance] = useState(0);
  const [tab, setTab] = useState<'works' | 'personas' | 'favs'>('works');
  const [trash, setTrash] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [toast, setToast] = useState('');

  const load = () => Promise.all([
    db.profile.get('me'), db.works.toArray(), db.personas.toArray(),
    db.favorites.count(), db.points.orderBy('at').toArray(),
  ]).then(([pf, ws, ps, fc, logs]) => {
    setProfile(pf || null); setWorks(ws); setPersonas(ps); setFavs(fc);
    setBalance(logs.length ? logs[logs.length - 1].balance : 0);
  });

  useEffect(() => {
    load();
    const h = () => load();
    window.addEventListener('dbchange', h);
    return () => window.removeEventListener('dbchange', h);
  }, []);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2400); };

  const softDelete = async (id: string) => {
    await db.works.update(id, { deleted: true });
    window.dispatchEvent(new Event('dbchange'));
    showToast('已移入回收站');
  };
  const restore = async (id: string) => {
    await db.works.update(id, { deleted: false });
    window.dispatchEvent(new Event('dbchange'));
    showToast('已恢复');
  };
  const purge = async () => {
    await db.works.where('deleted').equals(1 as never).delete();
    const all = await db.works.toArray();
    for (const w of all) if (w.deleted) await db.works.delete(w.id);
    window.dispatchEvent(new Event('dbchange'));
    showToast('回收站已清空');
  };
  const saveProfile = async () => {
    if (profile) { await db.profile.put(profile); setEditingProfile(false); showToast('已保存'); }
  };
  const setDefault = async (id: string) => {
    for (const p of personas) await db.personas.update(p.id, { isDefault: p.id === id });
    window.dispatchEvent(new Event('dbchange'));
  };

  const visibleWorks = works.filter((w) => w.deleted === trash);

  return (
    <div>
      <div className="page-head"><div><div className="page-title">我的</div></div></div>

      <div className="form-card">
        {editingProfile && profile ? (
          <>
            <div className="field"><label>商家名称</label><input value={profile.shopName} onChange={(e) => setProfile({ ...profile, shopName: e.target.value })} /></div>
            <div className="field"><label>主营行业</label><input value={profile.industry} onChange={(e) => setProfile({ ...profile, industry: e.target.value })} /></div>
            <div className="field"><label>联系方式</label><input value={profile.contact} onChange={(e) => setProfile({ ...profile, contact: e.target.value })} /></div>
            <div className="field"><label>简介</label><input value={profile.intro} onChange={(e) => setProfile({ ...profile, intro: e.target.value })} /></div>
            <button className="primary-btn" onClick={saveProfile}>保存</button>
          </>
        ) : (
          <div className="list-row" onClick={() => setEditingProfile(true)}>
            <div className="recent-thumb" style={{ background: '#ddd' }} />
            <div className="lr-main"><b>{profile?.shopName || '我的店铺'}</b><span>{profile?.industry || '未设置行业'} · {profile?.intro || '点此编辑账户信息'}</span></div>
            <span className="recent-more">›</span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <div className="list-row" style={{ flex: 1, margin: 0 }} onClick={() => nav('/me/points')}>
          <div className="lr-main"><b>{balance}</b><span>积分余额</span></div>
        </div>
        <div className="list-row" style={{ flex: 1, margin: 0 }}>
          <div className="lr-main"><b>{favs}</b><span>我的收藏</span></div>
        </div>
      </div>

      <div className="seg">
        <button className={tab === 'works' ? 'active' : ''} onClick={() => { setTab('works'); setTrash(false); }}>作品</button>
        <button className={tab === 'personas' ? 'active' : ''} onClick={() => setTab('personas')}>人物资产</button>
        <button className={tab === 'favs' ? 'active' : ''} onClick={() => setTab('favs')}>收藏</button>
      </div>

      {tab === 'works' && (
        <>
          <div className="plan-bar" onClick={() => setTrash(!trash)}>
            <span>{trash ? '回收站' : `我的作品 · ${works.filter((w) => !w.deleted).length} 条`}</span>
            <span>{trash ? '返回结果' : '查看回收站'}</span>
          </div>
          {trash && <button className="ghost-btn" onClick={purge} style={{ marginBottom: 10 }}>清空回收站</button>}
          {visibleWorks.length === 0 ? <div className="empty">{trash ? '回收站是空的' : '还没有作品'}</div> :
            visibleWorks.map((w) => (
              <div className="list-row" key={w.id}>
                <div className="recent-thumb" />
                <div className="lr-main" onClick={() => nav(`/me/works/${w.id}`)}>
                  <b>{w.title}</b><span>{w.source} · {new Date(w.createdAt).toLocaleString('zh-CN')}</span>
                </div>
                {trash ?
                  <button className="small-btn" onClick={() => restore(w.id)}>恢复</button> :
                  <button className="small-btn danger" onClick={() => softDelete(w.id)}>删除</button>}
              </div>
            ))}
        </>
      )}

      {tab === 'personas' && (
        <>
          {personas.map((p) => (
            <div className="list-row" key={p.id}>
              <div className="lr-main" onClick={() => nav(`/me/persona/${p.id}`)}>
                <b>{p.name} {p.isDefault ? '· 默认' : ''}</b><span>{p.voice} · {p.storeName || '未填门店'}</span>
              </div>
              {!p.isDefault && <button className="small-btn" onClick={() => setDefault(p.id)}>设默认</button>}
              <button className="small-btn danger" onClick={async () => { await db.personas.delete(p.id); window.dispatchEvent(new Event('dbchange')); }}>删</button>
            </div>
          ))}
          <button className="ghost-btn" onClick={() => nav('/me/persona/new')}>＋ 新增人物预设</button>
        </>
      )}

      {tab === 'favs' && (
        <div className="empty">收藏的视频在热门页点「我的收藏」入口查看，共 {favs} 条</div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
