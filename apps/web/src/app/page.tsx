'use client';

import AuctionGrid from '@/components/common/auction/AuctionGrid';
import AuctionNavbar from '@/components/common/auction/AuctionNavbar';
import HeroSection from '@/components/common/auction/HeroSection';
import HowItWorksSection from '@/components/common/auction/HowItWorksSection';
import SiteFooter from '@/components/common/SiteFooter';

import { useAuctionBrowse, useAuctionPreview } from './(main)/auctions/_hooks/useAuctionBrowse';

export default function Home() {
  const preview = useAuctionPreview();
  const browse = useAuctionBrowse();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AuctionNavbar />
      <main className="flex-1">
        <HeroSection preview={preview} />
        <AuctionGrid browse={browse} />
        <HowItWorksSection />
      </main>
      <SiteFooter />
    </div>
  );
}
