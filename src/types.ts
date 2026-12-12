export type TaskStatus = 'pending' | 'running' | 'done' | 'failed';

export interface SampleVideo {
  id: string;
  industry: string;
  title: string;
  script: string;
  author: string;
  durationSec: number;
  cover: string;
  likes: number;
  template: { durationSec: number; structure: string };
  color: string;
}

export interface Persona {
  id: string;
  name: string;
  imageType: string;
  voice: string;
  appearance: string;
  storeName: string;
  address: string;
  catchphrase: string;
  createdAt: number;
  isDefault: boolean;
}

export interface Work {
  id: string;
  title: string;
  cover: string;
  mediaId: string;
  source: string;
  createdAt: number;
  personaId: string;
  script: string;
  status: TaskStatus;
  deleted: boolean;
}

export interface PointLog {
  id: string;
  at: number;
  delta: number;
  reason: string;
  balance: number;
}

export interface Draft {
  id: string;
  line: string;
  content: Record<string, unknown>;
  updatedAt: number;
}

export interface GenTask {
  id: string;
  line: string;
  status: TaskStatus;
  params: Record<string, unknown>;
  progress: number;
  result?: Record<string, unknown>;
  error?: string;
  createdAt: number;
}

export interface Favorite {
  id: string;
  sampleId: string;
  at: number;
}

export interface Profile {
  id: string;
  shopName: string;
  industry: string;
  contact: string;
  logo: string;
  intro: string;
}

export type PrefKey =
  | 'industry'
  | 'planCollapsed'
  | 'lastPage'
  | 'lastBackupAt'
  | 'tempBackupAt'
  | 'dailyGoal'
  | 'lastVoice'
  | 'lastPersona'
  | 'lastDuration'
  | 'genMode';
