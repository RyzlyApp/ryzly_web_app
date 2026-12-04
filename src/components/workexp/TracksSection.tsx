"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Skeleton } from "@heroui/skeleton";
import useWorkExperience, { useSignedUrl } from "@/hook/useWorkExperience";
import { Track } from "./types";
import { tracks as fallbackTracks } from "./data";

interface TracksSectionProps {
  onOpenEnroll?: (track: Track) => void;
}

const getTrackCover = (cover?: string, typeName?: string) => {
  if (cover) {
    if (cover.startsWith("http://") || cover.startsWith("https://")) return cover;
    if (cover.startsWith("/")) return cover;
    const imageBase = process.env.NEXT_PUBLIC_IMAGE_BASE;
    return imageBase ? `${imageBase}/${cover}` : `/${cover}`;
  }
  const lower = (typeName || "").toLowerCase();
  if (lower.includes("design")) return "/workexp/track_design.png";
  if (lower.includes("management") || lower.includes("pm")) return "/workexp/track_pm.png";
  if (lower.includes("marketing")) return "/workexp/track_marketing.jpg";
  if (lower.includes("analytics") || lower.includes("data")) return "/workexp/track_analytics.png";
  return "/workexp/practicing_job.jpg";
};

function TrackCardImage({
  coverImage,
  typeName,
  title,
}: {
  coverImage?: string;
  typeName?: string;
  title: string;
}) {
  const { data: signedUrl } = useSignedUrl(coverImage);
  const fallback = getTrackCover(coverImage, typeName);
  const imageSrc = signedUrl || fallback;

  return (
    <Image
      src={imageSrc}
      alt={title}
      fill
      className="object-cover"
    />
  );
}

export default function TracksSection({ }: TracksSectionProps = {}) {
  const { publishedExperiences, isLoading } = useWorkExperience();

  return (
    <section
      id="tracks"
      className="py-24 lg:py-32 px-[5%] lg:px-[10%] bg-white text-gray-900 relative font-figtree"
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Column: Heading and description */}
          <div className="lg:col-span-4" data-aos="fade-right">
            <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12]">
              <span className="text-[#1D1348] block">Choose your track</span>
              <span className="text-[#D9531E] block">Build real</span>
              <span className="text-[#D9531E] block">experiences.</span>
            </h2>
            <p className="mt-5 text-sm sm:text-base text-gray-600 leading-relaxed font-normal max-w-sm">
              Each track puts you in a real-world work environment with realistic
              briefs, stakeholders, and feedback.
            </p>
          </div>

          {/* Right Column: 2x2 Tracks Grid */}
          <div className="lg:col-span-8">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-10">
                {[0, 1, 2, 3].map((n) => (
                  <div key={n} className="flex flex-col gap-3">
                    <Skeleton className="aspect-[16/11] w-full rounded-2xl" />
                    <Skeleton className="h-7 w-3/4 rounded-lg mt-2" />
                    <Skeleton className="h-16 w-full rounded-lg" />
                    <Skeleton className="h-10 w-28 rounded-full" />
                  </div>
                ))}
              </div>
            ) : publishedExperiences.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-10">
                {publishedExperiences.map((exp, idx) => {
                  const title = exp.type?.name || "Work Experience Track";
                  const description =
                    exp.description ||
                    "Each track puts you in a real-world work environment with realistic briefs, stakeholders, and feedback.";

                  return (
                    <div
                      key={exp._id}
                      data-aos="fade-up"
                      data-aos-delay={idx * 100}
                      className="flex flex-col"
                    >
                      {/* Track Image */}
                      <div className="relative aspect-[16/11] w-full rounded-2xl overflow-hidden bg-gray-100 shadow-sm">
                        <TrackCardImage
                          coverImage={exp.coverImage}
                          typeName={exp.type?.name}
                          title={title}
                        />
                      </div>

                      {/* Track Title */}
                      <h3 className="text-xl sm:text-2xl font-bold text-[#1D1348] mt-5 mb-2">
                        {title}
                      </h3>

                      {/* Track Description */}
                      <p className="text-sm text-gray-600 leading-relaxed font-normal mb-6 flex-1">
                        {description}
                      </p>

                      {/* CTA Button */}
                      <div>
                        <Link
                          href={`/workexp/${exp._id}`}
                          className="inline-flex items-center justify-center px-6 py-2.5 bg-[#5B6BF0] hover:bg-[#4857DF] text-white text-sm font-semibold rounded-full transition-all duration-200 shadow-sm hover:shadow cursor-pointer"
                        >
                          Get Started
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-10">
                {fallbackTracks.slice(0,3).map((track, idx) => (
                  <div
                    key={track.id}
                    data-aos="fade-up"
                    data-aos-delay={idx * 100}
                    className="flex flex-col"
                  >
                    {/* Track Image */}
                    <div className="relative aspect-[16/11] w-full rounded-2xl overflow-hidden bg-gray-100 shadow-sm">
                      <Image
                        src={track.image}
                        alt={track.title}
                        fill
                        className="object-cover"
                      />
                    </div>

                    {/* Track Title */}
                    <h3 className="text-xl sm:text-2xl font-bold text-[#1D1348] mt-5 mb-2">
                      {track.title}
                    </h3>

                    {/* Track Description */}
                    <p className="text-sm text-gray-600 leading-relaxed font-normal mb-6 flex-1">
                      {track.description}
                    </p>

                    {/* CTA Button */}
                    <div>
                      <Link
                        href={`/workexp/${track.id}`}
                        className="inline-flex items-center justify-center px-6 py-2.5 bg-[#5B6BF0] hover:bg-[#4857DF] text-white text-sm font-semibold rounded-full transition-all duration-200 shadow-sm hover:shadow cursor-pointer"
                      >
                        Get Started
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
