import type { Metadata } from 'next';
import AppAccountShell from '@/components/AppAccountShell';
import TradeEnquiryForm from '@/components/TradeEnquiryForm';

export const metadata: Metadata = { title: 'Stone trade enquiries · AMES DE BRILLIANTE', description: 'Professional enquiries about rough diamonds and semi-precious stones, handled by AMES DE BRILLIANTE in Botswana.' };

export default function TradePage() {
  return <AppAccountShell title="AMES DE BRILLIANTE">
    <p className="ames-trade-subheading" data-trade-subheading>Stone trade enquiries.</p>
    <p className="mt-3 text-sm" style={{ color: '#ffffff' }}>For professional buyers discussing rough diamonds or semi-precious stones. Each enquiry is reviewed by the AMES DE BRILLIANTE team, who will reply by email.</p>
    <TradeEnquiryForm />
  </AppAccountShell>;
}
