import { saveMedia } from './db';

// ============================================================
// 生成引擎插拔层
// 第一版：全部占位实现（不联网、不调模型）
// 生成方式三选一：demo(占位) / doubao(豆包免费) / api(自定义API)
// 约束规则内置在管线里，前端不显示
// ============================================================

export type GenMode = 'demo' | 'doubao' | 'api';

export interface VideoParams {
  script: string;
  personaId: string;
  voice: string;
  durationSec: number;
}
export interface EngineResult<T = Record<string, unknown>> {
  status: 'ok' | 'error';
  result?: T;
  error?: string;
  violations?: string[];
}
export interface CopyBrief {
  industry: string;
  sellingPoint: string;
  audience: string;
  tone: '口语' | '专业' | '搞笑';
}
export interface CopyVersion {
  title: string;
  script: string;
  lines: string[];
}
export interface CoverSpec {
  title: string;
  subtitle: string;
  templateId: string;
  bgMediaId?: string;
  fontSize: number;
  color: string;
  x: number;
  y: number;
}
export interface Clip {
  mediaId: string;
  durationSec: number;
  source: 'generated' | 'sample';
  label?: string;
}
export interface Timeline {
  clips: Clip[];
  subtitle: string;
  bgmId?: string;
}

// ---------- 内置约束（前端不显示，生成时自动执行） ----------

const BANNED_WORDS = [
  '最好', '最佳', '第一', '唯一', '国家级', '顶级', '极致', '完美',
  '绝对', '包治', '根治', '特效', '永久', '万能', '100%', '全网最低',
];

export function checkConstraints(text: string): string[] {
  const hits: string[] = [];
  for (const w of BANNED_WORDS) if (text.includes(w)) hits.push(w);
  return hits;
}

function splitLines(script: string): string[] {
  return script
    .split(/[。！？\n!?]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function makePlaceholderVideoSvg(title: string, color: string): string {
  const safe = title.replace(/[<>&]/g, '').slice(0, 12);
  return svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 360 640">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#10141f"/>
    </linearGradient></defs>
    <rect width="360" height="640" fill="url(#g)"/>
    <circle cx="180" cy="250" r="74" fill="rgba(255,255,255,0.10)"/>
    <path d="M180 214v72M144 250h72" stroke="rgba(255,255,255,0.7)" stroke-width="3" stroke-linecap="round"/>
    <text x="180" y="410" text-anchor="middle" fill="#fff" font-size="26" font-family="sans-serif">${safe}</text>
    <text x="180" y="450" text-anchor="middle" fill="rgba(255,255,255,0.6)" font-size="14" font-family="sans-serif">AI视频工作台 · 占位画面</text>
  </svg>`);
}

export function makeCoverSvg(spec: CoverSpec): string {
  const palette: Record<string, [string, string]> = {
    warm: ['#ff9a5a', '#ff6b35'],
    night: ['#2b3a55', '#101725'],
    fresh: ['#48c6a8', '#1f8a78'],
    clean: ['#eef1f6', '#d7dde8'],
  };
  const [c1, c2] = palette[spec.templateId] || palette.warm;
  const safe = spec.title.replace(/[<>&]/g, '').slice(0, 20);
  const safeSub = (spec.subtitle || '').replace(/[<>&]/g, '').slice(0, 24);
  return svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 360 640">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient></defs>
    <rect width="360" height="640" fill="url(#g)"/>
    <text x="50%" y="${spec.y}" text-anchor="middle" fill="${spec.color}" font-size="${spec.fontSize}" font-weight="700" font-family="sans-serif">${safe}</text>
    ${safeSub ? `<text x="50%" y="${spec.y + spec.fontSize + 8}" text-anchor="middle" fill="${spec.color}" opacity="0.8" font-size="${Math.round(spec.fontSize * 0.5)}" font-family="sans-serif">${safeSub}</text>` : ''}
  </svg>`);
}

// ---------- 五个插拔接口 ----------

export async function generateVideo(
  params: VideoParams,
  onProgress: (p: number) => void,
  _mode: GenMode = 'demo',
): Promise<EngineResult<{ mediaId: string; durationSec: number }>> {
  if (!params.script.trim()) return { status: 'error', error: '文案不能为空' };
  if (!params.personaId) return { status: 'error', error: '请先选择人物预设' };
  const violations = checkConstraints(params.script);
  for (let i = 0; i <= 10; i++) {
    onProgress(i * 10);
    await wait(300);
  }
  const data = makePlaceholderVideoSvg(params.script, '#ff8a4c');
  const mediaId = await saveMedia('image', data);
  return {
    status: 'ok',
    result: { mediaId, durationSec: params.durationSec },
    violations: violations.length ? violations : undefined,
  };
}

export async function synthesizeVoice(
  text: string,
  _voice: string,
  _mode: GenMode = 'demo',
): Promise<EngineResult<{ text: string }>> {
  if (!text.trim()) return { status: 'error', error: '文案不能为空' };
  await wait(400);
  return { status: 'ok', result: { text } };
}

export async function generateCopy(
  brief: CopyBrief,
  _mode: GenMode = 'demo',
): Promise<EngineResult<{ versions: CopyVersion[] }>> {
  const themes: Record<string, string[]> = {
    口语: ['这家店，来过的人都说值', '别再踩坑了，今天一次性说清'],
    专业: ['专注多年，把每个细节做到位', '从需求出发，给你一套完整方案'],
    搞笑: ['老板疯了？居然这么便宜', '我摊牌了，这价格真没赚你钱'],
  };
  const t = themes[brief.tone] || themes.口语;
  const versions: CopyVersion[] = [0, 1].map((i) => {
    const title = `${brief.sellingPoint} · ${t[i]}`;
    const script = `${brief.audience}，${t[i]}。${brief.sellingPoint}，我们只做实在的。想了解，评论区见。`;
    return { title, script, lines: splitLines(script) };
  });
  return { status: 'ok', result: { versions } };
}

export async function generateCover(
  spec: CoverSpec,
  mode: GenMode = 'demo',
): Promise<EngineResult<{ mediaId: string }>> {
  if (!spec.title.trim()) return { status: 'error', error: '封面标题不能为空' };
  if (mode === 'demo') {
    const data = makeCoverSvg(spec);
    const mediaId = await saveMedia('image', data);
    return { status: 'ok', result: { mediaId } };
  }
  return { status: 'error', error: '当前生成方式为占位演示，豆包/API 尚未接入' };
}

export async function exportEdit(
  timeline: Timeline,
  onProgress: (p: number) => void,
  _mode: GenMode = 'demo',
): Promise<EngineResult<{ mediaId: string; durationSec: number }>> {
  if (timeline.clips.length === 0) return { status: 'error', error: '请先添加片段' };
  for (let i = 0; i <= 6; i++) {
    onProgress(i * 16);
    await wait(250);
  }
  const first = timeline.clips[0];
  const stored = first.mediaId ? await (await import('./db')).getMedia(first.mediaId) : undefined;
  const data = stored || makePlaceholderVideoSvg(timeline.subtitle, '#ff8a4c');
  const mediaId = await saveMedia('image', data);
  const total = timeline.clips.reduce((s, c) => s + c.durationSec, 0);
  return { status: 'ok', result: { mediaId, durationSec: total } };
}
