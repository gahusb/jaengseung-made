import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/naejip/server';
import { NotInvited, PageTitle } from '../_components/parts';
import FloorplanApp from './_components/FloorplanApp';

export const dynamic = 'force-dynamic';
export const metadata = { title: '3D 배치도' };

/**
 * 3D 배치도 — 집(naejip_homes)·DB 를 쓰지 않는다. 그린 내용은 이 브라우저에만 저장된다.
 * 지금은 다른 내집노트 화면과 같이 초대제. 따로 먼저 공개할 때는 이 가드만 바꾸면 된다(화면은 로그인 정보에 기대지 않는다).
 */
export default async function FloorplanPage() {
  const v = await getViewer();
  if (v.kind === 'anonymous') redirect(`/login?next=${encodeURIComponent('/naejip/floorplan')}`);
  if (v.kind === 'not_allowed') return <NotInvited email={v.email} />;
  return (
    <>
      <PageTitle
        title="3D 배치도"
        lead="평면도 위에 벽을 따라 그리고 가구 상자를 놓아 3D 로 돌려 봅니다. 그린 내용과 평면도는 이 브라우저에만 저장됩니다."
      />
      <FloorplanApp />
    </>
  );
}
