import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db';
import { generateCopy, type CopyVersion, type CopyBrief } from '../engine';
import { makePlaceholderVideoSvg } from '../engine';

export default function Copywriting() {
  const nav = useNavigate();
  const [brief, setBrief] = useState<CopyBrief>({
    industry: '餐饮', sellingPoint: '', audience: '', tone: '口语',
  });
  const [versions, setVersions] = useState<CopyVersion[]>([]);
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState('');

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2400); };

  const gen = async () => {
    if (!brief.sellingPoint.trim()) { showToast('请填写卖点'); return; }
    const res = await generateCopy(brief);
    if (res.status === 'ok' && res.result) {
      setVersions(res.result.versions);
      setSelected(0);
      showToast('已生成 2 个版本');
    }
  };

  const copy = async (v: CopyVersion) => {
    try { await navigator.clipboard.writeText(v.script); showToast('已复制口播稿'); }
    catch { showToast('复制失败，请手动选择'); }
  };

  const editVersion = (i: number, field: keyof CopyVersion, value: string) => {
    setVersions((vs) => vs.map((v, idx) => idx === i ? { ...v, [field]: field === 'lines' ? value.split('\n') : value } : v));
  };

  const save = async () => {
    const v = versions[selected];
    if (!v) return;
    await db.drafts.add({
      id: `d-${Date.now()}`, line: 'copywriting',
      content: { brief, version: v }, updatedAt: Date.now(),
    });
    window.dispatchEvent(new Event('dbchange'));
    showToast('已保存草稿');
  };

  const sendToVideo = () => {
    const v = versions[selected];
    if (!v) return;
    nav('/create/voice-video', { state: { script: v.script } });
  };

  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">文案设计</div><div className="page-sub">需求 → 多版本口播稿</div></div>
      </div>

      <div className="form-card">
        <div className="field">
          <label>行业</label>
          <select value={brief.industry} onChange={(e) => setBrief({ ...brief, industry: e.target.value })}>
            <option>餐饮</option><option>美业</option><option>家居</option>
            <option>养老</option><option>服饰</option><option>探店</option>
          </select>
        </div>
        <div className="field"><label>卖点</label>
          <input value={brief.sellingPoint} onChange={(e) => setBrief({ ...brief, sellingPoint: e.target.value })} placeholder="比如：汤底每天现熬" />
        </div>
        <div className="field"><label>目标人群</label>
          <input value={brief.audience} onChange={(e) => setBrief({ ...brief, audience: e.target.value })} placeholder="比如：附近上班族" />
        </div>
        <div className="field"><label>风格</label>
          <div className="seg">
            {(['口语', '专业', '搞笑'] as const).map((t) => (
              <button key={t} className={brief.tone === t ? 'active' : ''} onClick={() => setBrief({ ...brief, tone: t })}>{t}</button>
            ))}
          </div>
        </div>
        <button className="primary-btn" onClick={gen}>生成文案</button>
      </div>

      {versions.length > 0 && (
        <>
          <div className="section-label">多版本对比（点击切换）</div>
          <div className="seg">
            {versions.map((_, i) => (
              <button key={i} className={selected === i ? 'active' : ''} onClick={() => setSelected(i)}>版本 {i + 1}</button>
            ))}
          </div>
          <div className="form-card">
            <div className="field"><label>标题</label>
              <input value={versions[selected].title} onChange={(e) => editVersion(selected, 'title', e.target.value)} />
            </div>
            <div className="field"><label>口播稿</label>
              <textarea value={versions[selected].script} onChange={(e) => editVersion(selected, 'script', e.target.value)} rows={6} />
            </div>
            <div className="field"><label>分句脚本</label>
              <textarea value={versions[selected].lines.join('\n')} onChange={(e) => editVersion(selected, 'lines', e.target.value)} rows={5} />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="small-btn" onClick={() => copy(versions[selected])}>复制</button>
              <button className="small-btn" onClick={save}>保存草稿</button>
              <button className="small-btn" onClick={sendToVideo}>送去生成视频</button>
            </div>
          </div>
        </>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
