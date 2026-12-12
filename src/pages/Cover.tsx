import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db';
import { generateCover, makeCoverSvg, type CoverSpec } from '../engine';

export default function Cover() {
  const nav = useNavigate();
  const [spec, setSpec] = useState<CoverSpec>({
    title: '说出你要做的视频', subtitle: '自动配音、配画面、出成片',
    templateId: 'warm', fontSize: 32, color: '#ffffff', x: 180, y: 320,
  });
  const [result, setResult] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const templates = [
    { id: 'warm', label: '暖橙' }, { id: 'night', label: '深蓝' },
    { id: 'fresh', label: '清新' }, { id: 'clean', label: '简约' },
  ];

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2400); };

  const gen = async () => {
    const res = await generateCover(spec);
    if (res.status === 'ok' && res.result) {
      setResult(res.result.mediaId);
      showToast('封面已生成');
    } else showToast(res.error || '生成失败');
  };

  const setAsWorkCover = async () => {
    // 设为最近一个作品的封面
    const works = await db.works.orderBy('createdAt').reverse().toArray();
    if (!works.length) { showToast('还没有作品'); return; }
    await db.works.update(works[0].id, { cover: result || '' });
    window.dispatchEvent(new Event('dbchange'));
    showToast('已设为最新作品的封面');
  };

  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">封面设计</div><div className="page-sub">改标题，预览立刻变</div></div>
      </div>

      <div className="preview-card">
        <div className="preview-frame">
          <img src={makeCoverSvg(spec)} alt="封面预览" />
        </div>
      </div>

      <div className="form-card">
        <div className="field"><label>封面标题</label>
          <input value={spec.title} onChange={(e) => setSpec({ ...spec, title: e.target.value })} />
        </div>
        <div className="field"><label>副标题</label>
          <input value={spec.subtitle} onChange={(e) => setSpec({ ...spec, subtitle: e.target.value })} />
        </div>
        <div className="field"><label>模板</label>
          <div className="seg">
            {templates.map((t) => (
              <button key={t.id} className={spec.templateId === t.id ? 'active' : ''}
                onClick={() => setSpec({ ...spec, templateId: t.id })}>{t.label}</button>
            ))}
          </div>
        </div>
        <div className="field"><label>字号：{spec.fontSize}px</label>
          <input type="range" min="18" max="56" value={spec.fontSize}
            onChange={(e) => setSpec({ ...spec, fontSize: Number(e.target.value) })} />
        </div>
        <button className="primary-btn" onClick={gen}>生成并保存封面</button>
        {result && <button className="ghost-btn" style={{ marginTop: 10 }} onClick={setAsWorkCover}>设为最新作品封面</button>}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
