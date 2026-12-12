import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  db, exportSnapshot, importSnapshot, backupBeforeImport, setPref, getPref,
} from '../db';
import type { Snapshot } from '../db';
import type { GenMode } from '../engine';

export default function Settings() {
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Snapshot | null>(null);
  const [mode, setMode] = useState<GenMode>('demo');
  const [tempBackup, setTempBackup] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    getPref('genMode').then((v) => { if (v === 'demo' || v === 'doubao' || v === 'api') setMode(v); });
    getPref('tempBackupAt').then((v) => { if (v) setTempBackup(new Date(Number(v)).toLocaleString('zh-CN')); });
  }, []);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  const doExport = async () => {
    const snap = await exportSnapshot();
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AI视频工作台备份-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    await setPref('lastBackupAt', String(Date.now()));
    showToast('备份已导出');
  };

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const snap = JSON.parse(String(reader.result)) as Snapshot;
        if (snap.version !== 1 || !snap.data) throw new Error('格式不对');
        setPending(snap);
      } catch { showToast('备份文件格式不对'); }
    };
    reader.readAsText(file);
  };

  const doImport = async () => {
    if (!pending) return;
    await backupBeforeImport();
    await importSnapshot(pending, false);
    await setPref('lastBackupAt', String(Date.now()));
    setPending(null);
    window.dispatchEvent(new Event('dbchange'));
    showToast('恢复完成');
  };

  const chooseMode = async (m: GenMode) => {
    setMode(m);
    await setPref('genMode', m);
    if (m !== 'demo') showToast(`${m === 'doubao' ? '豆包免费' : '自定义 API'}：接口预留，暂未接入`);
  };

  return (
    <div>
      <div className="page-head">
        <button className="back-btn" onClick={() => nav(-1)}>‹</button>
        <div><div className="page-title">设置</div><div className="page-sub">数据存在本机，不联网</div></div>
      </div>

      <div className="section-label">生成方式</div>
      <div className="form-card">
        <div className="seg">
          <button className={mode === 'demo' ? 'active' : ''} onClick={() => chooseMode('demo')}>占位演示</button>
          <button className={mode === 'doubao' ? 'active' : ''} onClick={() => chooseMode('doubao')}>豆包免费</button>
          <button className={mode === 'api' ? 'active' : ''} onClick={() => chooseMode('api')}>自定义 API</button>
        </div>
        <div className="hint">
          当前用占位演示，不联网也能出片。豆包免费和自定义 API 已留好接口，暂时不接；以后接入只换引擎实现，界面不变。
        </div>
      </div>

      <div className="section-label">数据备份</div>
      <div className="form-card">
        <button className="primary-btn" onClick={doExport}>导出备份</button>
        <button className="ghost-btn" style={{ marginTop: 10 }} onClick={() => fileRef.current?.click()}>导入恢复</button>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={pickFile} style={{ display: 'none' }} />
        <div className="hint">
          数据存在本机浏览器数据库里。清除站点数据会一起清掉，建议定期导出备份到文件。
        </div>
        {tempBackup && <div className="hint">恢复前自动临时备份：{tempBackup}</div>}
      </div>

      {pending && (
        <div className="modal-mask" onClick={() => setPending(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>确认恢复备份</h3>
            <div className="hint" style={{ fontSize: 13 }}>
              导出时间：{new Date(pending.exportedAt).toLocaleString('zh-CN')}<br />
              包含作品 {pending.data.works?.length || 0} 条、预设 {pending.data.personas?.length || 0} 条、流水 {pending.data.points?.length || 0} 条。<br />
              恢复会覆盖当前全部数据。恢复前会自动再导出一份临时备份。
            </div>
            <button className="primary-btn" style={{ marginTop: 14 }} onClick={doImport}>确认恢复</button>
            <button className="ghost-btn" onClick={() => setPending(null)}>取消</button>
          </div>
        </div>
      )}

      <div className="section-label">关于</div>
      <div className="form-card">
        <div className="hint" style={{ fontSize: 13 }}>
          AI视频工作台 v1.0<br />
          三大模块：热门找灵感 / 创作出片 / 我的攒资产<br />
          全程不登录、不联网，数据只在这台设备上。
        </div>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
