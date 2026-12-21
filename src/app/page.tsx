import { Hero } from '@/components/landing/Hero';
import { HowItWorksDemo } from '@/components/landing/HowItWorksDemo';
import { Features } from '@/components/landing/Features';
import { Gallery } from '@/components/landing/Gallery';
import { MarketingLayout } from '@/components/landing/MarketingLayout';

export default function LandingPage() {
  return (
    <MarketingLayout>
      <Hero />
      <HowItWorksDemo />
      <Features />
      <Gallery />
    </MarketingLayout>
  );
}