import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // self-host(NAS) 배포용 standalone 출력. Vercel은 이 설정을 무시하므로 양쪽 호환.
  output: 'standalone',
  // workspace/ 하위 프로젝트라 Next가 상위를 추적 루트로 오인 → standalone 중첩 방지 위해 고정
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // 2026-09-28 리뉴얼 v2: 웹사이트 제작 메인 재정립 — 구 경로는 체인 없이 최종 목적지로 한 번에
      { source: '/products', destination: '/software', permanent: true },
      { source: '/products/:id', destination: '/software/:id', permanent: true },
      { source: '/outsourcing', destination: '/custom', permanent: true },
      { source: '/showcase', destination: '/websites#examples', permanent: true },
      { source: '/work/website/samples/:slug', destination: '/demo/:slug', permanent: true },
      { source: '/services/website/samples/:slug', destination: '/demo/:slug', permanent: true },
      // Music 사업부 마이그 / music/packs 고아 구매 경로 차단(2026-06-12 orders 통합)
      { source: '/services/music', destination: '/software', permanent: true },
      { source: '/music/packs', destination: '/software', permanent: true },
      { source: '/services/music/samples', destination: '/music/samples', permanent: true },
      { source: '/studio', destination: '/music/studio', permanent: true },
      // 웹사이트 관련 구 URL → 패키지 페이지
      { source: '/work/website', destination: '/websites', permanent: true },
      { source: '/services/website', destination: '/websites', permanent: true },
      // 커스텀 외주 구 URL → 맞춤 개발
      { source: '/work/freelance', destination: '/custom', permanent: true },
      { source: '/work', destination: '/custom', permanent: true },
      { source: '/freelance', destination: '/custom', permanent: true },
      // 블로그 자동화 폐기(2026-05-29 재정의)
      { source: '/services/blog', destination: '/custom', permanent: true },
      { source: '/work/blog', destination: '/custom', permanent: true },
      // 사주 (Labs 소속, 경로 유지)
      { source: '/saju', destination: '/work/saju', permanent: true },
      { source: '/saju/input', destination: '/work/saju/input', permanent: true },
      { source: '/saju/result', destination: '/work/saju/result', permanent: true },
    ];
  },
};

export default nextConfig;
