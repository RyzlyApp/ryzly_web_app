"use client";

import React, { Suspense, useState } from "react";
import AOSProvider from "@/components/AOSProvider";
import UnauthorisedLayout from "@/components/shared/unauthorisedLayout";
import Footer from "@/components/main-landing-page/Footer";
import {
  Hero,
  PracticeJob,
  WhatYouGet,
  TracksSection,
  WhyRyzlySection,
  WorkplacePillars,
  PricingSection,
  WorkExpFAQs,
  ExperienceAccessModal,
} from "@/components/workexp";
import { Track } from "@/components/workexp/types";
import useExperienceFlow from "@/hook/useExperienceFlow";

export default function WorkExp() {
  const [, setSelectedTrack] = useState<Track | null>(null);
  const { handleExperienceClick } = useExperienceFlow();

  const handleOpenEnroll = (track?: Track) => {
    if (track) {
      setSelectedTrack(track);
    }
    handleExperienceClick();
  };

  return (
    <AOSProvider>
      <UnauthorisedLayout main={true}>
        <div className="w-full min-h-screen bg-[#1D1348] text-white font-figtree selection:bg-[#5160E7] selection:text-white relative overflow-x-hidden">
          <Hero onOpenEnroll={() => handleOpenEnroll()} />
          <PracticeJob />
          <WhatYouGet />
          <TracksSection onOpenEnroll={handleOpenEnroll} />
          <WhyRyzlySection />
          <WorkplacePillars />
          <PricingSection onOpenEnroll={() => handleOpenEnroll()} />
          <WorkExpFAQs />
          <Footer />

          <Suspense fallback={null}>
            <ExperienceAccessModal />
          </Suspense>
        </div>
      </UnauthorisedLayout>
    </AOSProvider>
  );
}
