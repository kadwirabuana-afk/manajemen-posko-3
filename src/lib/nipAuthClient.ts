import type {
  NipAccountProfile,
  NipDirectorySuggestion,
  NipDirectorySyncEntry,
  NipLoginErrorResponse,
  NipLoginSuccessResponse,
  NipMatchResult,
} from '../types/nipAuth';

const API_BASE = '/api/auth/nip';

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function searchNipDirectory(query: string, limit = 12): Promise<NipDirectorySuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(
    `${API_BASE}/directory?q=${encodeURIComponent(q)}&limit=${encodeURIComponent(String(limit))}`,
    { method: 'GET' }
  );
  if (!res.ok) return [];
  const data = await parseJsonSafe<{ suggestions?: NipDirectorySuggestion[] }>(res);
  return Array.isArray(data?.suggestions) ? data.suggestions : [];
}

export async function checkNipNameMatch(name: string, nip: string): Promise<NipMatchResult> {
  const res = await fetch(`${API_BASE}/check-match`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, nip }),
  });
  const data = await parseJsonSafe<NipMatchResult>(res);
  if (!data) {
    return {
      matched: false,
      error: 'Gagal memeriksa kecocokan NIP ke server. Silakan coba lagi.',
    };
  }
  return data;
}

export type RegisterNipResult =
  | {
      ok: true;
      account: NipAccountProfile;
      message: string;
      token?: string;
      expiresAt?: string;
    }
  | { ok: false; error: string; status?: string };

export async function registerNipAccount(payload: {
  name: string;
  nip: string;
  password: string;
  confirmPassword: string;
}): Promise<RegisterNipResult> {
  const res = await fetch(`${API_BASE}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{
    account?: NipAccountProfile;
    message?: string;
    token?: string;
    expiresAt?: string;
    error?: string;
    status?: string;
  }>(res);
  if (!res.ok || !data?.account) {
    return {
      ok: false,
      error: data?.error || 'Pendaftaran gagal. Silakan periksa kembali data Anda.',
      status: data?.status,
    };
  }
  return {
    ok: true,
    account: data.account,
    token: data.token,
    expiresAt: data.expiresAt,
    message:
      data.message ||
      (data.account.status === 'approved'
        ? 'Pendaftaran berhasil dan akun Anda langsung terverifikasi otomatis.'
        : 'Pendaftaran berhasil. Akun Anda menunggu verifikasi Admin Posko.'),
  };
}

export type LoginNipResult =
  | { ok: true; data: NipLoginSuccessResponse }
  | { ok: false; error: NipLoginErrorResponse };

export async function loginWithNipPassword(
  nip: string,
  password: string
): Promise<LoginNipResult> {
  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nip, password }),
  });
  if (!res.ok) {
    const err = await parseJsonSafe<NipLoginErrorResponse>(res);
    return {
      ok: false,
      error: err || {
        error: 'Gagal masuk dengan NIP dan password. Silakan coba lagi.',
      },
    };
  }
  const data = await parseJsonSafe<NipLoginSuccessResponse>(res);
  if (!data?.token || !data?.account) {
    return {
      ok: false,
      error: { error: 'Respons sesi server tidak lengkap.' },
    };
  }
  return { ok: true, data };
}

export async function fetchNipSessionMe(token: string): Promise<{
  ok: boolean;
  account?: NipAccountProfile;
  error?: string;
  status?: string;
}> {
  const res = await fetch(`${API_BASE}/me`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonSafe<{
    account?: NipAccountProfile;
    error?: string;
    status?: string;
  }>(res);
  if (!res.ok || !data?.account) {
    return { ok: false, error: data?.error, status: data?.status };
  }
  return { ok: true, account: data.account };
}

export async function logoutNipSession(token: string): Promise<void> {
  await fetch(`${API_BASE}/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function fetchAdminNipAccounts(firebaseIdToken: string): Promise<NipAccountProfile[]> {
  const res = await fetch(`${API_BASE}/admin/accounts`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${firebaseIdToken}` },
  });
  if (!res.ok) {
    const err = await parseJsonSafe<{ error?: string }>(res);
    throw new Error(err?.error || 'Gagal memuat daftar pendaftar akun NIP.');
  }
  const data = await parseJsonSafe<{ accounts?: NipAccountProfile[] }>(res);
  return Array.isArray(data?.accounts) ? data.accounts : [];
}

export async function approveNipAccount(
  firebaseIdToken: string,
  id: string
): Promise<NipAccountProfile> {
  const res = await fetch(`${API_BASE}/admin/approve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ id }),
  });
  const data = await parseJsonSafe<{ account?: NipAccountProfile; error?: string }>(res);
  if (!res.ok || !data?.account) {
    throw new Error(data?.error || 'Gagal menyetujui akun NIP.');
  }
  return data.account;
}

export async function rejectNipAccount(
  firebaseIdToken: string,
  id: string,
  reason?: string
): Promise<NipAccountProfile> {
  const res = await fetch(`${API_BASE}/admin/reject`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ id, reason: reason?.trim() || undefined }),
  });
  const data = await parseJsonSafe<{ account?: NipAccountProfile; error?: string }>(res);
  if (!res.ok || !data?.account) {
    throw new Error(data?.error || 'Gagal menolak akun NIP.');
  }
  return data.account;
}

export async function deleteNipAccount(
  firebaseIdToken: string,
  id: string
): Promise<{ ok: true; id: string }> {
  const res = await fetch(`${API_BASE}/admin/delete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ id }),
  });
  const data = await parseJsonSafe<{ ok?: boolean; id?: string; error?: string }>(res);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Gagal menghapus akun NIP.');
  }
  return { ok: true, id: data.id || id };
}

export async function syncNipDirectoryToServer(
  firebaseIdToken: string,
  entries: NipDirectorySyncEntry[]
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/sync-directory`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ entries }),
  });
  if (!res.ok) {
    const err = await parseJsonSafe<{ error?: string }>(res);
    throw new Error(err?.error || 'Gagal menyinkronkan direktori ke server.');
  }
}
