import type { Metadata } from 'next';
import AppAccountShell from '@/components/AppAccountShell';
import TradeEnquiryForm from '@/components/TradeEnquiryForm';

export const metadata: Metadata = { title: 'Stone trade enquiries · AMES DE BRILLIANTE', description: 'Professional enquiries about rough diamonds and semi-precious stones, handled by AMES DE BRILLIANTE in Botswana.' };

export default function TradePage() {
  return <AppAccountShell title="AMES DE BRILLIANTE">
    <p className="ames-trade-subheading" data-trade-subheading>Stone trade enquiries.</p>
    <details className="ames-about mt-3 text-sm" data-trade-about>
      <summary className="flex cursor-pointer list-none items-center gap-2 text-white/80">How trade enquiries work<span aria-hidden className="ames-about-chev">▾</span></summary>
      <p className="mt-2" style={{ color: '#ffffff' }}>For professional buyers discussing rough diamonds or semi-precious stones. Each enquiry is reviewed by the AMES DE BRILLIANTE team, who will reply by email.</p>
    </details>
    <TradeEnquiryForm />
  </AppAccountShell>;
}
