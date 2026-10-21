/** 계좌이체 입금 계좌 단일 소스 — 주문·외주 메일과 화면 공용 (클라이언트 import 가능) */
export const BANK = { name: '케이뱅크', account: '100-116-337157', holder: '박재오' } as const;

export const BANK_INFO = `${BANK.name} ${BANK.account} (예금주: ${BANK.holder})`;
