import {JewellerUpdates} from '@/components/JewellerFavourites';
import {SilkRoot} from '@/components/SilkPreference';
import PageTranslator from '@/components/PageTranslator';
import type { Metadata } from "next";
import "./globals.css";
import PhoneGate from "@/components/PhoneGate";
import Header from "@/components/header";
import Footer from "@/components/footer";

export const metadata: Metadata = {
  title: "HOUSEofAMES",
  description: "AMES fine jewellery, made to order in Gaborone, Botswana. Turn every piece in live 3D and make it yours.",
  openGraph: { title: "HOUSEofAMES", description: "AMES fine jewellery, made to order in Gaborone, Botswana.", siteName: "HOUSEofAMES", type: "website" },
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@300,400,500,700,900&display=swap" />
      </head>
      <body className="min-h-full flex flex-col">
        <SilkRoot /><JewellerUpdates/><PageTranslator/>
        <Header />
        <main className="flex-1"><PhoneGate>{children}</PhoneGate></main>
        <Footer />
      </body>
    </html>
  );
}
