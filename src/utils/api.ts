import type { CopgPersistedState, SharedMediaFile } from '../types/copg';

export async function fetchBackendState(): Promise<Partial<CopgPersistedState> | null> {
  try {
    const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok: boolean; state?: Partial<CopgPersistedState> | null };
    return json.ok && json.state ? json.state : null;
  } catch {
    return null;
  }
}

export async function saveBackendState(state: CopgPersistedState): Promise<boolean> {
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSharedMediaFiles(): Promise<SharedMediaFile[] | null> {
  try {
    const res = await fetch('/api/camera/files');
    if (!res.ok) return null;
    const json = (await res.json()) as { ok: boolean; files?: SharedMediaFile[] };
    return json.ok && Array.isArray(json.files) ? json.files : null;
  } catch {
    return null;
  }
}

export async function uploadCameraMedia(payload: {
  name: string;
  mimeType: string;
  dataBase64: string;
  width: number;
  height: number;
  durationSec?: number;
}): Promise<{ ok: true; file: SharedMediaFile } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/camera/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { ok: boolean; file?: SharedMediaFile; error?: string };
    if (res.ok && json.ok && json.file) {
      return { ok: true, file: json.file };
    }
    return { ok: false, error: json.error ?? 'Upload failed' };
  } catch {
    return { ok: false, error: 'Backend offline — using local preview' };
  }
}

export async function deleteCameraMedia(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/camera/files/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function probeCameraStream(url: string): Promise<{
  ok: boolean;
  status?: number;
  contentType?: string;
  latencyMs?: number;
  error?: string;
  note?: string;
}> {
  try {
    const res = await fetch('/api/camera/stream-probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    return (await res.json()) as {
      ok: boolean;
      status?: number;
      contentType?: string;
      latencyMs?: number;
      error?: string;
      note?: string;
    };
  } catch {
    return { ok: false, error: 'Stream probe unavailable offline' };
  }
}

export async function fetchKeyboxRecords(): Promise<import('../types/copg').KeyboxRecord[] | null> {
  try {
    const res = await fetch('/api/keybox/list');
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok: boolean;
      records?: import('../types/copg').KeyboxRecord[];
    };
    return json.ok && Array.isArray(json.records) ? json.records : null;
  } catch {
    return null;
  }
}

export async function uploadKeyboxXml(payload: {
  name: string;
  xml: string;
}): Promise<
  | { ok: true; record: import('../types/copg').KeyboxRecord }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch('/api/keybox/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      ok: boolean;
      record?: import('../types/copg').KeyboxRecord;
      error?: string;
    };
    if (res.ok && json.ok && json.record) {
      return { ok: true, record: json.record };
    }
    return { ok: false, error: json.error ?? 'Failed to validate keybox XML' };
  } catch {
    return { ok: false, error: 'Backend offline — keybox validated locally only' };
  }
}

export async function deleteKeyboxRecord(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/keybox/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function generateLocalRkpKeybox(): Promise<{
  ok: boolean;
  record?: import('../types/copg').KeyboxRecord;
  error?: string;
}> {
  try {
    const res = await fetch('/api/keybox/generate-rkp', { method: 'POST' });
    return (await res.json()) as {
      ok: boolean;
      record?: import('../types/copg').KeyboxRecord;
      error?: string;
    };
  } catch {
    return { ok: false, error: 'Backend offline' };
  }
}

export async function checkKeyboxRevocation(id: string): Promise<{
  ok: boolean;
  status?: 'valid' | 'revoked' | 'warning';
  checkedAt?: string;
  detail?: string;
}> {
  try {
    const res = await fetch('/api/keybox/check-revocation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    return (await res.json()) as {
      ok: boolean;
      status?: 'valid' | 'revoked' | 'warning';
      checkedAt?: string;
      detail?: string;
    };
  } catch {
    return { ok: false };
  }
}

export async function fetchPifProfile(): Promise<{
  ok: boolean;
  profile?: {
    manufacturer: string;
    brand: string;
    model: string;
    product: string;
    device: string;
    release: string;
    buildId: string;
    incremental: string;
    fingerprint: string;
    securityPatch: string;
    firstApiLevel: number;
  };
  fetchedAt?: string;
  logs?: string[];
  error?: string;
}> {
  try {
    const res = await fetch('/api/pif/fetch', { method: 'POST' });
    return (await res.json()) as {
      ok: boolean;
      profile?: {
        manufacturer: string;
        brand: string;
        model: string;
        product: string;
        device: string;
        release: string;
        buildId: string;
        incremental: string;
        fingerprint: string;
        securityPatch: string;
        firstApiLevel: number;
      };
      fetchedAt?: string;
      logs?: string[];
      error?: string;
    };
  } catch {
    return { ok: false, error: 'Backend offline' };
  }
}

export async function syncSecurityBulletinPatch(): Promise<{
  ok: boolean;
  securityPatch?: string;
  syncedAt?: string;
}> {
  try {
    const res = await fetch('/api/security-patch/sync', { method: 'POST' });
    return (await res.json()) as {
      ok: boolean;
      securityPatch?: string;
      syncedAt?: string;
    };
  } catch {
    return { ok: false };
  }
}
