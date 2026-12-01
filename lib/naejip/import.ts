/**
 * 장부 표 붙여넣기 — 스프레드시트·표에서 복사한 줄을 장부 항목으로 바꾼다 (순수 함수).
 * 볼트 「잔금일 돈 장부」를 한 번 옮겨 담는 데 쓴다. 실데이터는 레포에 두지 않는다.
 *
 * 한 줄 = 탭(또는 |) 으로 나눈 칸:
 *   방향 | 묶음 | 항목 | 금액 | 상태 | 출처 | 날짜(선택) | 대안 금액(선택)
 *   - 방향: 들어옴 / 나감 (in / out)
 *   - 금액: 비우면 금액 미정
 *   - 상태: 확정 · 계산 · 확인 필요 · 견적 대기 (비우면 확정)
 * 첫 칸이 '방향'인 줄(머리줄)과 빈 줄은 건너뛴다.
 */
import { LEDGER_STATUS_LABEL, type LedgerStage, type LedgerStatus } from './constants';
import { parseLedgerItem, type LedgerFields } from './validate';

export const IMPORT_MAX_ROWS = 200;

const DIRECTION_WORDS: Record<string, 'in' | 'out'> = {
  '들어옴': 'in', '들어오는 돈': 'in', '입': 'in', in: 'in',
  '나감': 'out', '나가는 돈': 'out', '출': 'out', out: 'out',
};

const STATUS_WORDS: Record<string, LedgerStatus> = Object.fromEntries(
  Object.entries(LEDGER_STATUS_LABEL).map(([k, v]) => [v, k as LedgerStatus]),
);

export interface ImportResult {
  items: LedgerFields[];
  errors: { line: number; message: string }[];
}

export function parseLedgerPaste(raw: string, stage: LedgerStage): ImportResult {
  const out: ImportResult = { items: [], errors: [] };
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');

  lines.forEach((line, i) => {
    const lineNo = i + 1;
    if (!line.trim()) return;
    const cells = (line.includes('\t') ? line.split('\t') : line.split('|')).map((c) => c.trim());
    if (cells[0] === '방향') return;

    const direction = DIRECTION_WORDS[cells[0]?.toLowerCase() ?? ''];
    if (!direction) {
      out.errors.push({ line: lineNo, message: `방향은 「들어옴」 또는 「나감」이어야 합니다: ${cells[0] ?? ''}` });
      return;
    }
    const statusWord = cells[4] ?? '';
    const status = statusWord ? STATUS_WORDS[statusWord] : 'fixed';
    if (!status) {
      out.errors.push({ line: lineNo, message: `상태는 확정·계산·확인 필요·견적 대기 중 하나입니다: ${statusWord}` });
      return;
    }

    const body: Record<string, unknown> = {
      stage,
      direction,
      group_label: cells[1] ?? '',
      label: cells[2] ?? '',
      amount: cells[3] ?? '',
      status,
      source_label: cells[5] ?? '',
      sort_order: out.items.length,
    };
    if (cells[6]) body.due_date = cells[6];
    if (cells[7]) body.alt_amount = cells[7];

    const parsed = parseLedgerItem(body, 'create');
    if (!parsed.ok) out.errors.push({ line: lineNo, message: parsed.error });
    else out.items.push(parsed.value);
  });

  if (out.items.length > IMPORT_MAX_ROWS) {
    out.errors.push({ line: 0, message: `한 번에 ${IMPORT_MAX_ROWS}줄까지 가져올 수 있습니다.` });
  }
  return out;
}
