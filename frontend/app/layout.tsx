import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '../landing.css';
import './site.css';

const title = 'ProofPass: prove you qualify, keep the document';
const description = 'Turn a digitally signed credential into a reusable Pass for regulated finance and commerce on Stellar Testnet. Share the proof, not the PDF.';

export const metadata: Metadata = {
  metadataBase: new URL('https://proof-pass-roan.vercel.app'),
  title: { default: title, template: '%s · ProofPass' },
  description,
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  manifest: '/site.webmanifest',
  openGraph: { title, description, siteName: 'ProofPass', images: ['/og-image.png'], type: 'website' },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
};

export const viewport: Viewport = { themeColor: '#101916' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body id="top">{children}</body></html>;
}
