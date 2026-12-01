'use client';

/**
 * 내집노트 화면 오류 — 장부·체크리스트·일정을 불러오지 못했을 때.
 * 빈 화면이나 0원 합계를 보여 주지 않고, 불러오지 못했다고 말한다.
 */
export default function NaejipError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-prose">
      <h1 className="font-display text-h2 text-ink">불러오지 못했습니다</h1>
      <div className="notice notice-danger mt-6">
        <p className="text-body-sm">
          장부와 일정을 지금 불러오지 못했습니다. 저장된 내용은 그대로 있습니다. 잠시 뒤 다시 시도해 주세요.
        </p>
      </div>
      <button type="button" className="btn btn-primary mt-6" onClick={reset}>다시 불러오기</button>
    </div>
  );
}
