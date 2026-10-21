import type { Metadata } from "next";
import Script from "next/script";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.css"; // 제목 서체 (design-system/DESIGN.md)
import "./globals.css";
import DashboardShell from "./components/DashboardShell";

export const metadata: Metadata = {
  title: {
    default: "웹사이트 제작 · 완성 소프트웨어 | 쟁승메이드",
    template: "%s | 쟁승메이드",
  },
  description:
    "실제로 동작하는 예시를 보고 고르는 웹사이트 제작. 익스프레스 99,000원부터 랜딩·기업·쇼핑몰·대시보드까지 공개 가격으로, 바로 쓰는 완성 소프트웨어도 제공합니다.",
  keywords: [
    "홈페이지 제작",
    "웹사이트 제작 비용",
    "랜딩페이지 제작",
    "쇼핑몰 제작",
    "외주 개발",
    "소프트웨어 개발",
    "웹사이트 제작",
    "업무 자동화",
    "백엔드 개발자",
    "프리랜서 개발자",
  ],
  authors: [{ name: "박재오", url: "https://jaengseung-made.com" }],
  creator: "박재오",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "https://jaengseung-made.com",
    siteName: "쟁승메이드",
    title: "웹사이트 제작 · 완성 소프트웨어 | 쟁승메이드",
    description:
      "실제로 동작하는 예시를 보고 고르는 웹사이트 제작. 익스프레스 99,000원부터 랜딩·기업·쇼핑몰·대시보드까지 공개 가격으로, 바로 쓰는 완성 소프트웨어도 제공합니다.",
    images: [
      {
        url: "https://jaengseung-made.com/og-image.png",
        width: 1200,
        height: 630,
        alt: "쟁승메이드 — 웹사이트 제작 · 완성 소프트웨어",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "웹사이트 제작 · 완성 소프트웨어 | 쟁승메이드",
    description:
      "실제로 동작하는 예시를 보고 고르는 웹사이트 제작. 익스프레스 99,000원부터 랜딩·기업·쇼핑몰·대시보드까지 공개 가격으로, 바로 쓰는 완성 소프트웨어도 제공합니다.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': 'https://jaengseung-made.com/#person',
      name: '박재오',
      url: 'https://jaengseung-made.com',
      jobTitle: '소프트웨어 엔지니어',
      email: 'bgg8988@gmail.com',
      telephone: '010-3907-1392',
      knowsAbout: ['Python', 'Java', 'Spring Boot', 'Next.js', '외주 개발', '웹사이트 제작', '업무 자동화', 'API 설계'],
      description: '24시간 돌아가는 실서비스를 직접 설계·운영합니다. 맞춤 소프트웨어 외주 개발과 검증된 완성 소프트웨어를 제공합니다.',
    },
    {
      '@type': 'LocalBusiness',
      '@id': 'https://jaengseung-made.com/#business',
      name: '쟁승메이드',
      url: 'https://jaengseung-made.com',
      description: '보고 고르는 웹사이트 제작 · 맞춤 개발 · 완성 소프트웨어 스토어.',
      email: 'bgg8988@gmail.com',
      telephone: '010-3907-1392',
      priceRange: '₩',
      areaServed: '대한민국',
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: '쟁승메이드 개발 서비스',
        itemListElement: [
          {
            '@type': 'Offer',
            url: 'https://jaengseung-made.com/websites',
            availability: 'https://schema.org/InStock',
            price: '99000',
            priceCurrency: 'KRW',
            itemOffered: {
              '@type': 'Service',
              name: '웹사이트 제작',
              url: 'https://jaengseung-made.com/websites',
              description: '랜딩·브랜드/기업·쇼핑몰/예약·대시보드 웹사이트 제작 패키지. 익스프레스 99,000원부터.',
              serviceType: 'Web Development',
              provider: { '@id': 'https://jaengseung-made.com/#business' },
              areaServed: '대한민국',
            },
          },
          {
            '@type': 'Offer',
            url: 'https://jaengseung-made.com/custom',
            availability: 'https://schema.org/InStock',
            itemOffered: {
              '@type': 'Service',
              name: '맞춤 개발',
              url: 'https://jaengseung-made.com/custom',
              description: '업무 자동화·봇·API·웹 서비스 맞춤 개발.',
              serviceType: 'Custom Software Development',
              provider: { '@id': 'https://jaengseung-made.com/#business' },
              areaServed: '대한민국',
            },
          },
        ],
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-WG77RNHXRK"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-WG77RNHXRK', {
              send_page_view: true,
              custom_map: { dimension1: 'service_type' }
            });
          `}
        </Script>
      </head>
      <body className="antialiased">
        <DashboardShell>{children}</DashboardShell>
      </body>
    </html>
  );
}
