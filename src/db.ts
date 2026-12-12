import Dexie, { type EntityTable } from 'dexie';
import type {
  Profile, PointLog, Work, Persona, Favorite, Draft, GenTask, PrefKey,
} from './types';

interface Pref {
  key: PrefKey;
  value: string;
}

interface Media {
  id: string;
  kind: 'video' | 'image' | 'audio';
  data: string;
  createdAt: number;
}

class AppDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  points!: EntityTable<PointLog, 'id'>;
  works!: EntityTable<Work, 'id'>;
  personas!: EntityTable<Persona, 'id'>;
  favorites!: EntityTable<Favorite, 'id'>;
  drafts!: EntityTable<Draft, 'id'>;
  tasks!: EntityTable<GenTask, 'id'>;
  prefs!: EntityTable<Pref, 'key'>;
  media!: EntityTable<Media, 'id'>;

  constructor() {
    super('ai-video-workbench');
    this.version(1).stores({
      profile: 'id',
      points: 'id, at',
      works: 'id, createdAt, source, deleted',
      personas: 'id, createdAt, isDefault',
      favorites: 'id, sampleId, at',
      drafts: 'id, line, updatedAt',
      tasks: 'id, line, status, createdAt',
      prefs: 'key',
      media: 'id, kind, createdAt',
    });
  }
}

export const db = new AppDB();

let seeded = false;
export async function seedOnce(): Promise<void> {
  if (seeded) return;
  seeded = true;
  const n = await db.profile.count();
  if (n === 0) {
    await db.profile.add({
      id: 'me',
      shopName: '我的店铺',
      industry: '餐饮',
      contact: '',
      logo: '',
      intro: '',
    });
    await db.points.add({ id: 'init', at: Date.now(), delta: 100, reason: '初始赠送', balance: 100 });
    await db.prefs.bulkAdd([
      { key: 'industry', value: '推荐' },
      { key: 'planCollapsed', value: 'false' },
      { key: 'lastBackupAt', value: String(Date.now()) },
      { key: 'dailyGoal', value: '3' },
      { key: 'lastVoice', value: '温暖女声' },
    ]);
    await db.personas.add({
      id: 'preset-1',
      name: '门店主播',
      imageType: '真人形象',
      voice: '温暖女声',
      appearance: '干净利落，微笑出镜',
      storeName: '我的店铺',
      address: '',
      catchphrase: '欢迎来到我家',
      createdAt: Date.now(),
      isDefault: true,
    });
  }
}

export async function getPref(key: PrefKey): Promise<string | undefined> {
  const row = await db.prefs.get(key);
  return row?.value;
}

export async function setPref(key: PrefKey, value: string): Promise<void> {
  await db.prefs.put({ key, value });
}

export async function getBalance(): Promise<number> {
  const logs = await db.points.orderBy('at').toArray();
  return logs.length ? logs[logs.length - 1].balance : 0;
}

export async function charge(delta: number, reason: string): Promise<number> {
  const balance = await getBalance();
  const next = balance + delta;
  await db.points.add({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    delta,
    reason,
    balance: next,
  });
  return next;
}

export async function saveMedia(kind: 'video' | 'image' | 'audio', data: string): Promise<string> {
  const id = `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await db.media.add({ id, kind, data, createdAt: Date.now() });
  return id;
}

export async function getMedia(id: string): Promise<string | undefined> {
  const row = await db.media.get(id);
  return row?.data;
}

export interface Snapshot {
  version: 1;
  exportedAt: number;
  data: {
    profile: Profile[];
    points: PointLog[];
    works: Work[];
    personas: Persona[];
    favorites: Favorite[];
    drafts: Draft[];
    tasks: GenTask[];
    prefs: Pref[];
    media: Media[];
  };
}

export async function exportSnapshot(): Promise<Snapshot> {
  const [profile, points, works, personas, favorites, drafts, tasks, prefs, media] = await Promise.all([
    db.profile.toArray(), db.points.toArray(), db.works.toArray(), db.personas.toArray(),
    db.favorites.toArray(), db.drafts.toArray(), db.tasks.toArray(), db.prefs.toArray(),
    db.media.toArray(),
  ]);
  return { version: 1, exportedAt: Date.now(), data: { profile, points, works, personas, favorites, drafts, tasks, prefs, media } };
}

export async function importSnapshot(snap: Snapshot, merge = false): Promise<void> {
  const tables = [
    db.profile, db.points, db.works, db.personas,
    db.favorites, db.drafts, db.tasks, db.prefs, db.media,
  ] as const;
  const keys = ['profile', 'points', 'works', 'personas', 'favorites', 'drafts', 'tasks', 'prefs', 'media'] as const;
  if (!merge) {
    await db.transaction('rw', [...tables], async () => {
      for (const t of tables) await t.clear();
    });
  }
  await db.transaction('rw', [...tables], async () => {
    for (let i = 0; i < tables.length; i++) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (tables[i] as any).bulkPut(snap.data[keys[i]]);
    }
  });
}

export async function backupBeforeImport(): Promise<void> {
  const snap = await exportSnapshot();
  const blob = new Blob([JSON.stringify(snap)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `临时备份-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
  await setPref('tempBackupAt', String(Date.now()));
}
