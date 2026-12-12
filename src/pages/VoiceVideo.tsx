import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { db, charge, getPref, setPref, saveMedia } from '../db';
import { generateVideo, makePlaceholderVideoSvg, checkConstraints, type GenMode } from '../engine';
import type { Persona, SampleVideo, Work, GenTask } from '../types';

export default function VoiceVideo() {
  const nav = useNavigate();
  const loc = useLocation();
  const state = loc.state as { template?: SampleVideo; fromVoice?: boolean; script?: string } | null;
  const [script, setScript] = useState('');
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [persona, setPersona] = useState('');
  const [voice, setVoice] = useState('温暖女声');
  const [duration, setDuration] = useState(20);
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ mediaId: string } | null>(null);
  const [taskId, setTaskId] = useState('');
  const [mode, setMode] = useState<GenMode>('demo');
  const [showMode, setShowMode] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const init = async () => {
      const ps = await db.personas.toArray();
      setPersonas(ps);
      const lastP = await getPref('lastPersona');
      const def = ps.find((p) => p.isDefault);
      const chosen = (lastP && ps.some((p) => p.id === lastP)) ? lastP : def?.id || ps[0]?.id || '';
      setPersona(chosen);
      setVoice((await getPref('lastVoice')) || def?.voice || '温暖女声');
      setDuration(Number((await getPref('lastDuration')) || 20));
      if (state?.template) setScript(state.template.script);
      else if (state?.script) setScript(state.script);
    };
    init();
  }, []);

  const violations = useMemo(() => script ? checkConstraints(script) : [], [script]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  };

  const saveDraft = async () => {
    const id = taskId || `t-${Date.now()}`;
    setTaskId(id);
    await db.drafts.put({
      id, line: 'voice-video',
      content: { script, persona, voice, duration },
      updatedAt: Date.now(),
    });
    window.dispatchEvent(new Event('dbchange'));
    showToast('草稿已保存');
  };

  const generate = async () => {
    if (!script.trim()) { showToast('请先填写文案'); return; }
    if (!persona) { showToast('请先选择人物预设'); return; }
    setRunning(true);
    setProgress(0);
    setResult(null);
    const id = taskId || `t-${Date.now()}`;
    setTaskId(id);
    await db.tasks.put({
      id, line: 'voice-video', status: 'running', progress: 0,
      params: { script, persona, voice, duration }, createdAt: Date.now(),
    });
    await db.drafts.delete(id);
    const res = await generateVideo(
      { script, personaId: persona, voice, durationSec: duration },
      (p) => setProgress(p),
      mode,
    );
    if (res.status === 'ok' && res.result) {
      setResult({ mediaId: res.result.mediaId });
      await db.tasks.put({
        id, line: 'voice-video', status: 'done', progress: 100,
        params: { script, persona, voice, duration },
        result: res.result, createdAt: Date.now(),
      });
      await charge(-10, '语音生成视频');
      await setPref('lastPersona', persona);
      await setPref('lastVoice', voice);
      await setPref('lastDuration', String(duration));
      window.dispatchEvent(new Event('dbchange'));
      showToast(res.violations?.length ? `已生成，含违禁词：${res.violations.join('、')}` : '生成完成');
    } else {
      await db.tasks.put({
        id, line: 'voice-video', status: 'failed', progress: 0,
        params: { script, persona, voice, duration },
        error: res.error, createdAt: Date.now(),
      });
      window.dispatchEvent(new Event('dbchange'));
      showToast(res.error || '生成失败');
    }
    setRunning(false);
  };

  const saveAsWork = async () => {
    if (!result) { showToast('请先生成视频'); return; }
    const w: Work = {
      id: `w-${Date.now()}`, title: script.slice(0, 20) || '未命名视频',
      cover: '', mediaId: result.mediaId, source: 'voice-video',
      createdAt: Date.now(), personaId: persona, script, status: 'done', deleted: false,
    };
    await db.works.add(w);
    window.dispatchEvent(new Event('dbchange'));
    showToast('已保存到「我的-作品」');
  };

  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div>
          <div className="page-title">语音生成视频</div>
          <div className="page-sub">文案 → 配音 → 画面 → 成片</div>
        </div>
      </div>

      {state?.template && (
        <div className="violation">这是模板，请替换成你自己的内容</div>
      )}

      <div className="form-card">
        <div className="field">
          <label><span className="step-num">1</span>视频文案</label>
          <textarea value={script} onChange={(e) => setScript(e.target.value)} placeholder="粘贴文案，或点上方话筒说出来" rows={5} />
          {violations.length > 0 && <div className="violation">含违禁词：{violations.join('、')}（已提示，不阻断）</div>}
        </div>
        <div className="field">
          <label><span className="step-num">2</span>人物预设</label>
          <select value={persona} onChange={(e) => setPersona(e.target.value)}>
            <option value="">请选择人物预设</option>
            {personas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {personas.length === 0 && <div className="hint">还没有人物预设，去「我的」新增一个</div>}
        </div>
        <div className="field">
          <label><span className="step-num">3</span>音色与时长</label>
          <div style={{ display: 'flex', gap: 10 }}>
            <select value={voice} onChange={(e) => setVoice(e.target.value)}>
              <option>温暖女声</option><option>沉稳男声</option><option>活力女声</option>
            </select>
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              <option value={15}>15 秒</option><option value={20}>20 秒</option>
              <option value={30}>30 秒</option><option value={45}>45 秒</option>
            </select>
          </div>
        </div>
      </div>

      <div className="form-card">
        <div className="seg">
          <button className={mode === 'demo' ? 'active' : ''} onClick={() => setMode('demo')}>占位演示</button>
          <button className={mode === 'doubao' ? 'active' : ''} onClick={() => { setMode('doubao'); setShowMode(true); }}>豆包免费</button>
          <button className={mode === 'api' ? 'active' : ''} onClick={() => { setMode('api'); setShowMode(true); }}>自定义 API</button>
        </div>
        {showMode && mode !== 'demo' && (
          <div className="violation">{mode === 'doubao' ? '豆包免费生成：接口预留，暂未接入' : '自定义 API：接口预留，暂未接入'}</div>
        )}
        <button className="primary-btn" onClick={generate} disabled={running}>
          {running ? `生成中 ${progress}%` : '开始生成'}
        </button>
        {running && (
          <div className="progress-wrap">
            <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
            <div className="progress-label">正在配音、配画面、合成… {progress}%</div>
          </div>
        )}
      </div>

      {result && (
        <div className="preview-card">
          <div className="preview-frame"><img src={makePlaceholderVideoSvg(script, '#ff8a4c')} alt="生成结果" /></div>
          <button className="primary-btn" style={{ marginTop: 12 }} onClick={saveAsWork}>保存为作品</button>
        </div>
      )}

      <button className="ghost-btn" onClick={saveDraft}>保存草稿</button>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
