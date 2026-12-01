/** 내집노트 화면 → /api/naejip 호출. 실패하면 서버가 준 안내 문구를 그대로 돌려준다 */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function api<T = Record<string, unknown>>(method: string, url: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      if (res.status === 401) return { ok: false, error: '로그인이 풀렸습니다. 새로고침한 뒤 다시 로그인해 주세요.' };
      return { ok: false, error: data.error ?? '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: '인터넷 연결을 확인한 뒤 다시 시도해 주세요.' };
  }
}
