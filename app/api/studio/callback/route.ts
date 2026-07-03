import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

// Suno webhook 수신용 최소 엔드포인트.
// 트랙 저장은 폴링 + 클라이언트 트리거(/api/studio/tracks)가 담당하므로 여기서는 200만 반환한다.
export async function POST() {
  return NextResponse.json({ ok: true });
}
