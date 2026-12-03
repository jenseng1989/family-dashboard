"use client";

import {
  ReactNode,
  useState,
} from "react";

import {
  Baby,
  UserRound,
  Users,
} from "lucide-react";

import type { MemberType } from "@/lib/family";

type PersonTab = {
  id: string;
  label: string;
  emoji: string;
  memberType: MemberType;
  content: ReactNode;
};

type FamilyTabsProps = {
  sharedContent: ReactNode;
  personTabs: PersonTab[];
  selectedLabel?: string;
  hideNavigation?: boolean;
};

export default function FamilyTabs({
  sharedContent,
  personTabs,
  selectedLabel,
  hideNavigation = false,
}: FamilyTabsProps) {
  const [activeTab, setActiveTab] =
    useState<string>("shared");

  const currentTab = selectedLabel === undefined ? activeTab : selectedLabel === "Gemensam" ? "shared" : (personTabs.find(tab => tab.id === selectedLabel)?.id ?? personTabs.find(tab => tab.label.toLocaleLowerCase("sv-SE") === selectedLabel.toLocaleLowerCase("sv-SE"))?.id ?? personTabs.find(tab => tab.label.toLocaleLowerCase("sv-SE").split(" ")[0] === selectedLabel.toLocaleLowerCase("sv-SE"))?.id ?? "shared");
  // Reset a removed selection before committing the next render.
  if (
    selectedLabel === undefined && activeTab !== "shared" &&
    !personTabs.some((tab) => tab.id === activeTab)
  ) {
    setActiveTab("shared");
  }

  const activePersonTab =
    personTabs.find(
      (tab) => tab.id === currentTab
    );

  const activeContent =
    currentTab === "shared"
      ? sharedContent
      : activePersonTab?.content ??
        sharedContent;


  return (
    <div className="w-full min-w-0">
      {!hideNavigation && <nav
        aria-label="Familjeflikar"
        className="mb-4 rounded-2xl border border-white/10 bg-white/[0.06] p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl sm:mb-5 sm:p-2"
      >
        <div
          className="flex gap-1.5 overflow-x-auto sm:gap-2"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={
              activeTab === "shared"
            }
            onClick={() =>
              setActiveTab("shared")
            }
            className={[
              "flex min-h-12 min-w-[110px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2",
              "text-xs font-semibold transition duration-300 sm:text-sm",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
              activeTab === "shared"
                ? "bg-emerald-500 text-white shadow-lg shadow-emerald-950/30"
                : "text-slate-300 hover:bg-white/10 hover:text-white",
            ].join(" ")}
          >
            <Users size={18} />

            <span className="hidden sm:inline">
              Gemensam
            </span>

            <span className="sm:hidden">
              Gem.
            </span>
          </button>

          {personTabs.map((tab) => {
            const isActive =
              activeTab === tab.id;

            const TypeIcon =
              tab.memberType === "child"
                ? Baby
                : UserRound;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() =>
                  setActiveTab(tab.id)
                }
                className={[
                  "flex min-h-12 min-w-[110px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2",
                  "text-xs font-semibold transition duration-300 sm:text-sm",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                  isActive
                    ? "bg-emerald-500 text-white shadow-lg shadow-emerald-950/30"
                    : "text-slate-300 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                <TypeIcon
                  size={16}
                  className={
                    isActive
                      ? "shrink-0 text-white/80"
                      : "shrink-0 text-slate-500"
                  }
                />

                <span className="truncate">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>}

      <div
        key={currentTab}
        role="tabpanel"
        className="animate-[fadeIn_300ms_ease-out]"
      >
        {activeContent}
      </div>
    </div>
  );
}