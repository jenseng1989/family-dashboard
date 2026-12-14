"use client";

import {
  Globe2,
  LoaderCircle,
  Telescope,
  Orbit,
  Compass,
} from "lucide-react";
import dynamic from "next/dynamic";

import WidgetGate from "@/components/dashboard/WidgetGate";
import {
  exploreTabWidgetIds,
} from "@/config/widgets";

function ExploreLoading({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex min-h-[320px] w-full items-center justify-center rounded-[2rem] border border-white/10 bg-white/[0.03]">
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-violet-300">
          {icon}
        </div>
        <div className="flex items-center gap-2">
          <LoaderCircle size={18} className="animate-spin" />
          <span className="text-sm font-semibold">Laddar {label}…</span>
        </div>
      </div>
    </div>
  );
}

const SpaceDashboard = dynamic(
  () => import("@/components/dashboard/FunDashboard"),
  {
    loading: () => (
      <ExploreLoading icon={<Telescope size={23} />} label="Rymden" />
    ),
  }
);

const EarthDashboard = dynamic(
  () => import("@/components/dashboard/FunOtherDashboard"),
  {
    loading: () => (
      <ExploreLoading icon={<Globe2 size={23} />} label="Jorden" />
    ),
  }
);

const OverviewDashboard = dynamic(
  () => import("@/components/dashboard/ExploreOverviewDashboard"),
  { loading: () => <ExploreLoading icon={<Compass size={23} />} label="Översikt" /> }
);

const WorldMapDashboard = dynamic(
  () => import("@/components/dashboard/WorldMapDashboard"),
  { loading: () => <ExploreLoading icon={<Orbit size={23} />} label="Världskarta" /> }
);

const UniverseDashboard = dynamic(() => import("@/components/dashboard/UniverseDashboard"), { ssr: false, loading: () => <ExploreLoading icon={<Orbit size={23} />} label="Universum" /> });

export default function ExploreDashboardTab({ selectedTab = "overview" }: { selectedTab?: "overview" | "space" | "earth" | "world-map" | "universe" }) {
  return (
    <div className="grid w-full min-w-0 grid-cols-12 gap-5">
      <div className="col-span-12 min-w-0">
        {selectedTab === "overview" ? (
          <OverviewDashboard />
        ) : selectedTab === "universe" ? (
          <UniverseDashboard />
        ) : selectedTab === "world-map" ? (
          <WorldMapDashboard />
        ) : selectedTab === "space" ? (
          <WidgetGate widgetId={exploreTabWidgetIds.space}><SpaceDashboard /></WidgetGate>
        ) : (
          <WidgetGate widgetId={exploreTabWidgetIds.earth}><EarthDashboard /></WidgetGate>
        )}
      </div>
    </div>
  );
}
