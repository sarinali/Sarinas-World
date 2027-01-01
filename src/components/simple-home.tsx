"use client";

import Image from "next/image";
import Link from "next/link";
import { companiies } from "@/constants/companies";
import { socials } from "@/constants/socials";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import TechnicalBlogs from "@/components/technical-blogs";
import Fresno from "./fresno";


export default function SimpleHome() {
  const current = companiies[0];
  const past = companiies.slice(1);

  return (
    <main className="max-w-[600px] mx-auto px-8 pt-14 pb-8">
      <Fresno />

      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1
            className="text-5xl font-bold leading-tight mb-1"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Sarina Li
          </h1>
          <p className="text-gray-400 text-sm tracking-widest">李晶</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 pt-2">
          {socials.filter(s => !s.linkURL.includes("notion") && s.linkInfo.toLowerCase() !== "blog").slice(0, 3).map((s) => (
            <Link
              key={s.linkURL}
              href={s.linkURL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-900 transition-colors"
            >
              <s.icon width={13} height={13} />
              <span>{s.linkInfo.split(" ")[0]}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Bio */}
      <p className="text-gray-600 leading-relaxed mb-5 max-w-sm">
        Hi! I&apos;m Sarina, an engineer at the intersection of research,
        engineering, and startups. Studying at{" "}
        <a
          href="https://www.utoronto.ca/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="University of Toronto (UofT)"
          className="-mx-1 whitespace-nowrap rounded px-1 py-0.5 text-[#1e3765] underline decoration-current/50 underline-offset-2 transition-colors hover:bg-[#e5ecf8] hover:decoration-current focus-visible:bg-[#e5ecf8]"
        >
          <Image
            src="/brands/uoft.svg"
            alt=""
            width={9}
            height={18}
            unoptimized
            className="mr-1 inline-block h-[18px] w-auto align-[-0.2em]"
          />
          UofT
        </a>, previously on exchange at{" "}
        <a
          href="https://www.hku.hk/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="The University of Hong Kong (HKU)"
          className="-mx-1 whitespace-nowrap rounded px-1 py-0.5 text-[#024638] underline decoration-current/50 underline-offset-2 transition-colors hover:bg-[#dff3eb] hover:decoration-current focus-visible:bg-[#dff3eb]"
        >
          <Image
            src="/brands/hku.svg"
            alt=""
            width={16}
            height={18}
            unoptimized
            className="mr-1 inline-block h-[18px] w-auto align-[-0.2em]"
          />
          HKU
        </a>.
      </p>

      {/* Currently */}
      <div className="mb-5">
        <p className="text-xs text-gray-400 uppercase tracking-widest mb-2.5">
          Currently
        </p>
        <CompanyRow company={current} />
      </div>

      {/* Previously */}
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-widest mb-2.5">
          Previously
        </p>
        <div className="space-y-2.5">
          {past.map((c) => (
            <CompanyRow key={c.companyName} company={c} />
          ))}
        </div>
      </div>

      <TechnicalBlogs />

      <p className="text-xs text-gray-300 mt-8">Last updated: May 2026</p>
    </main>
  );
}

function CompanyRow({ company }: { company: (typeof companiies)[number] }) {
  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <div className="flex items-start gap-3 group cursor-pointer">
          <Link
            href={company.companyURL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 mt-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-6 h-6 rounded overflow-hidden bg-gray-100 transition-opacity group-hover:opacity-100 opacity-80">
              <Image
                src={company.companyImage}
                alt={company.companyName}
                width={24}
                height={24}
                className="object-cover w-full h-full"
                unoptimized
              />
            </div>
          </Link>
          <div>
            <Link
              href={company.companyURL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-gray-800 hover:text-gray-900 underline underline-offset-2 transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              {company.companyName}
            </Link>
            {company.companyTeam && (
              <p className="text-xs text-gray-400 mt-0.5">{company.companyTeam}</p>
            )}
          </div>
        </div>
      </HoverCardTrigger>

      {company.companyTeam && (
        <HoverCardContent
          align="start"
          className="border-gray-200 bg-white/90 backdrop-blur-sm text-gray-600 shadow-md"
        >
          <p className="text-gray-900 font-medium text-sm mb-1">
            {company.companyTeam}
          </p>
          <p className="text-gray-500 text-sm leading-snug">
            {company.companyWorkDescription}
          </p>
        </HoverCardContent>
      )}
    </HoverCard>
  );
}
