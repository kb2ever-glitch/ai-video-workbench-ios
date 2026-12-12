import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, getMedia } from '../db';
import { exportEdit, makePlaceholderVideoSvg, type Clip, type GenMode } from '../engine';

const initialClips: Clip[] = [
  { mediaId: '', durationSec: 5, source: 'sample', label: '片段一' },
  { mediaId: '', durationSec: 5, source: 'sample', label: '片段二' },
];

export default function Edit() {
  const nav = useNavigate();
  const [clips, setClips] = useState<Clip[]>(initialClips);
  const [subtitle, setSubtitle] = useState('');
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ mediaId: string } | null>(null);
  const [toast, setToast] = useState('');
  const [mode] = useState<GenMode>('demo');

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2400); };

  const addClip = () => {
    setClips([...clips, {
      mediaId: '', durationSec: 5, source: 'sample', label: `片段${clips.length + 1}`,
    }]);
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= clips.length) return;
    const next = [...clips];
    [next[i], next[j]] = [next[j], next[i]];
    setClips(next);
  };

  const remove = (i: number) => setClips(clips.filter((_, idx) => idx !== i));

  const exportVideo = async () => {
    if (clips.length === 0) { showToast('请先添加片段'); return; }
    setRunning(true); setProgress(0); setResult(null);
    const res = await exportEdit({ clips, subtitle }, (p) => setProgress(p), mode);
    if (res.status === 'ok' && res.result) {
      setResult({ mediaId: res.result.mediaId });
      const w = {
        id: `w-${Date.now()}`, title: subtitle.slice(0, 20) || '剪辑成片',
        cover: '', mediaId: res.result.mediaId, source: 'edit',
        createdAt: Date.now(), personaId: '', script: subtitle,
        status: 'done' as const, deleted: false,
      };
      await db.works.add(w);
      window.dispatchEvent(new Event('dbchange'));
      showToast('已导出并保存到「我的-作品」');
    } else showToast(res.error || '导出失败');
    setRunning(false);
  };

  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">剪辑</div><div className="page-sub">片段 + 字幕 → 成片</div></div>
      </div>

      <div className="preview-card">
        <div className="preview-frame">
          <img src={makePlaceholderVideoSvg(subtitle || '剪辑预览', '#7a6bb5')} alt="剪辑预览" />
        </div>
      </div>

      <div className="section-label">片段轨道（点箭头调顺序）</div>
      <div className="timeline">
        {clips.map((c, i) => (
          <div className="clip" key={i}>
            <span className="del" onClick={() => remove(i)}>×</span>
            <div style={{ textAlign: 'center' }}>
              <div>{c.label}</div>
              <div style={{ fontSize: 10, opacity: 0.8 }}>{c.durationSec}秒</div>
              <div style={{ marginTop: 6 }}>
                <button onClick={() => move(i, -1)}>‹</button>
                <button onClick={() => move(i, 1)}>›</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <button className="ghost-btn" onClick={addClip}>＋ 添加片段</button>

      <div className="form-card" style={{ marginTop: 14 }}>
        <div className="field"><label>字幕文本</label>
          <textarea value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="输入要叠加的字幕" rows={3} />
        </div>
        <button className="primary-btn" onClick={exportVideo} disabled={running}>
          {running ? `导出中 ${progress}%` : '导出成片'}
        </button>
        {running && (
          <div className="progress-wrap">
            <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
      </div>

      {result && (
        <div className="preview-card">
          <div className="preview-frame"><img src={makePlaceholderVideoSvg(subtitle, '#7a6bb5')} alt="成片" /></div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
