import { MetadataRoute } from 'next';
import { WEBSITE_PACKAGES } from '@/lib/website-packages';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://jaengseung-made.com';
  const now = new Date();

  return [
    { url: base, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${base}/websites`, lastModified: now, changeFrequency: 'weekly', priority: 0.95 },
    ...WEBSITE_PACKAGES.map((p) => ({
      url: `${base}/websites/${p.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.85,
    })),
    { url: `${base}/care`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/software`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/custom`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/support`, lastModified: now, changeFrequency: 'daily', priority: 0.5 },
    { url: `${base}/labs`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/legal/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal/refund`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
