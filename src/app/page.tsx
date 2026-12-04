import type { Metadata } from 'next';
import Landing from '@/components/landing/Landing';
import './landing.css';

const title = 'HOUSEofAMES · Fine jewellery, made yours · Gaborone, Botswana';
const description = 'Diamond and gemstone jewellery made to order in Botswana. Turn every piece in live 3D, try it on with your camera, choose from 56 gemstones and receive your personal price. Nothing to pay until you accept.';

export const metadata: Metadata = {
  metadataBase: new URL('https://houseofames.com'),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website', url: '/', siteName: 'HOUSEofAMES', title, description, locale: 'en_BW',
    images: [{ url: '/landing/og.jpg', width: 1200, height: 630, alt: 'A pavé solitaire diamond ring on emerald silk — HOUSEofAMES' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/landing/og.jpg'] },
  robots: { index: true, follow: true },
};

/** The house in one page: what HOUSEofAMES makes and how a piece becomes yours, every door leading into the app. */
export default function Home() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'JewelryStore',
    name: 'HOUSEofAMES',
    legalName: 'AMES DE BRILLIANTE (Pty) Ltd',
    url: 'https://houseofames.com',
    image: 'https://houseofames.com/landing/og.jpg',
    description,
    telephone: '+267 72 839 152',
    address: { '@type': 'PostalAddress', addressLocality: 'Gaborone', addressCountry: 'BW' },
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <Landing />
  </>;
}
