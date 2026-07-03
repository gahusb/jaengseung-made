import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '나의 이야기를 음악으로',
  description: '당신의 이야기를 AI가 가사와 음악으로. 스토리를 들려주면 나만의 노래가 완성됩니다. 로그인 무료.',
};

export default function MusicLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
