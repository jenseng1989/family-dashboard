"use client";

import {
  CloudSun,
  Compass,
  Home,
  HousePlus,
  ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, Menu, X, Lightbulb, Tv, Shield, Zap, Thermometer, BookOpen, ShoppingCart, GraduationCap, Sparkles, Globe2, Telescope, Orbit, UserRound, Baby,
  LoaderCircle,
  MapPin,
  Plane,
  Settings,
  Users,
  HeartPulse,
  Star,
} from "lucide-react";

import dynamic from "next/dynamic";
import Link from "next/link";
import { getFamilyMembersFromDatabase } from "@/lib/family-db";
import type { FamilyMember } from "@/lib/family";
import { getWidgetSettings } from "@/lib/widget-settings";
import Familjetavlan from "@/components/dashboard/Familjetavlan";

import {
  type ReactNode,
  useEffect,
  useState,
  useRef,
} from "react";

import type {
  AppSettings,
  AppTabId,
} from "@/lib/app-settings-client";

import {
  trackDashboardEvent,
} from "@/lib/dashboard-analytics";

type TabId = AppTabId;

function trackTabView(tabId: TabId): void {
  // Statistikens API/databas stödjer ännu inte den nya health-fliken.
  if (tabId === "health") return;
  void trackDashboardEvent("tab_view", tabId);
}

type DashboardTabsProps = {
  initialSettings: AppSettings;
  startContent: Record<"everyday" | "home" | "shopping" | "school" | "vardag", ReactNode>;
  weatherContent: ReactNode;
};

type TabButton = {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: ReactNode;
};

function TabLoading({
  label,
}: {
  label: string;
}) {
  return (
    <div className="flex min-h-[220px] w-full items-center justify-center rounded-3xl border border-white/10 bg-white/[0.03]">
      <div className="flex items-center gap-3 text-slate-400">
        <LoaderCircle
          size={21}
          className="animate-spin text-blue-300"
        />

        <span className="text-sm font-semibold">
          Laddar {label}…
        </span>
      </div>
    </div>
  );
}

/*
 * Dessa tre flikar innehåller klientkompatibla
 * moduler och kan därför lazy-loadas säkert.
 *
 * Väder skickas in som server-renderat
 * innehåll från Dashboard.tsx eftersom
 * WeatherWidget är en async Server Component.
 */

const FamilyDashboardTab = dynamic(
  () =>
    import(
      "@/components/dashboard/tabs/FamilyDashboardTab"
    ),
  {
    loading: () => (
      <TabLoading label="familjen" />
    ),
  }
);

const GothenburgDashboardTab = dynamic(
  () =>
    import(
      "@/components/dashboard/tabs/GothenburgDashboardTab"
    ),
  {
    loading: () => (
      <TabLoading label="Göteborg" />
    ),
  }
);

const ExploreDashboardTab = dynamic(
  () =>
    import(
      "@/components/dashboard/tabs/ExploreDashboardTab"
    ),
  {
    loading: () => (
      <TabLoading label="Utforska" />
    ),
  }
);

const HealthDashboardTab = dynamic(
  () => import("@/components/dashboard/tabs/HealthDashboardTab"),
  { loading: () => <TabLoading label="hälsa och träning" /> }
);

const ResorDashboard = dynamic(
  () => import("@/components/dashboard/resor/ResorDashboard"),
  { loading: () => <TabLoading label="Resor" /> }
);

const SmarthemDashboard = dynamic(
  () => import("@/components/smarthem-preview/SmarthemPreview"),
  { loading: () => <TabLoading label="Smarthem" /> }
);


type Group = "home" | "family" | "fun" | "hemmet3d" | "health";
type ChildId = string;
const staticChildMenus: Record<Group, {id: string; label: string; icon: ReactNode}[]> = {
  health: [
    {id:"Jens",label:"Jens",icon:<UserRound size={16}/>},
    {id:"Lenita",label:"Lenita",icon:<UserRound size={16}/>},
  ],
  home: [
    {id:"home",label:"Planering",icon:<Home size={16}/>},
    {id:"shopping",label:"Ekonomi",icon:<ShoppingCart size={16}/>},
    {id:"school",label:"Skola",icon:<GraduationCap size={16}/>},
    {id:"vardag",label:"Vardag",icon:<Star size={16}/>},
  ],
  family: [
    {id:"Gemensam",label:"Gemensam",icon:<Users size={16}/>},
  ],
  fun: [
    {id:"overview",label:"Översikt",icon:<Compass size={16}/>},
    {id:"space",label:"Rymden",icon:<Telescope size={16}/>},
    {id:"universe",label:"Universum",icon:<Orbit size={16}/>},
    {id:"earth",label:"Jorden",icon:<Globe2 size={16}/>},
    {id:"world-map",label:"Världskarta",icon:<Orbit size={16}/>},
  ],
  hemmet3d: [
    {id:"Översikt",label:"Översikt",icon:<Home size={16}/>},
    {id:"Belysning",label:"Belysning",icon:<Lightbulb size={16}/>},
    {id:"Media",label:"Media",icon:<Tv size={16}/>},
    {id:"Övervakning",label:"Övervakning",icon:<Shield size={16}/>},
    {id:"El",label:"El",icon:<Zap size={16}/>},
    {id:"Klimat",label:"Klimat",icon:<Thermometer size={16}/>},
    {id:"Administration",label:"Administration",icon:<Settings size={16}/>},
  ],
};
const topMenus: {id:TabId; label:string; icon:ReactNode}[] = [
  {id:"today",label:"Start",icon:<Home size={19}/>},
  {id:"home",label:"Hemmet",icon:<HousePlus size={19}/>},
  {id:"weather",label:"Väder",icon:<CloudSun size={19}/>},
  {id:"family",label:"Familjen",icon:<Users size={19}/>},
  {id:"health",label:"Hälsa och Träning",icon:<HeartPulse size={19}/>},
  {id:"gothenburg",label:"Göteborg",icon:<MapPin size={19}/>},
  {id:"fun",label:"Utforska",icon:<Compass size={19}/>},
  {id:"hemmet3d",label:"Smarthem",icon:<HousePlus size={19}/>},
  {id:"resor",label:"Resor",icon:<Plane size={19}/>},
];
const isGroup = (id:TabId): id is Group => id === "home" || id === "family" || id === "fun" || id === "hemmet3d" || id === "health";

export default function DashboardTabs({initialSettings,startContent,weatherContent}:DashboardTabsProps) {
  const initialTab:TabId = (initialSettings.defaultTab === "resor" && !initialSettings.showResorTab) ||
    (initialSettings.defaultTab === "hemmet3d" && !initialSettings.showHemmet3DTab) ? "today" : initialSettings.defaultTab;
  const [activeTab,setActiveTab] = useState<TabId>(initialTab);
  const [childByGroup,setChildByGroup] = useState<Record<Group,string>>({home:"home",family:"Gemensam",fun:"overview",hemmet3d:"Översikt",health:"Jens"});
  const [expanded,setExpanded] = useState<Record<Group,boolean>>({home:initialTab === "home",family:initialTab === "family",fun:initialTab === "fun",hemmet3d:initialTab === "hemmet3d",health:initialTab === "health"});
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [familyLoaded, setFamilyLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let sequence = 0;
    const load = () => {
      const request = ++sequence;
      void getFamilyMembersFromDatabase(true).then(members => {
        if (cancelled || request !== sequence) return;
        setFamilyMembers(members.filter(member => member.isActive).sort((a,b) => a.sortOrder - b.sortOrder));
        setFamilyLoaded(true);
      }).catch(error => { if (!cancelled) console.error("Kunde inte hämta familjemenyn:", error); });
    };
    load();
    window.addEventListener("family-data-changed", load);
    window.addEventListener("focus", load);
    return () => { cancelled = true; window.removeEventListener("family-data-changed", load); window.removeEventListener("focus", load); };
  }, []);
  const childMenus = {
    ...staticChildMenus,
    fun: staticChildMenus.fun.filter(item => item.id !== "universe" || initialSettings.showUniverseTab),
    family: [...staticChildMenus.family, ...familyMembers.map(member => ({
      id: member.id, label: member.displayName,
      icon: member.memberType === "child" ? <Baby size={16}/> : <UserRound size={16}/>,
    }))],
  };
  const resolveFamilyChild = (value: string) => {
    if (value === "Gemensam") return value;
    return familyMembers.find(member => member.id === value)?.id
      ?? familyMembers.find(member => member.displayName.toLocaleLowerCase("sv-SE") === value.toLocaleLowerCase("sv-SE"))?.id
      ?? familyMembers.find(member => member.displayName.toLocaleLowerCase("sv-SE").split(" ")[0] === value.toLocaleLowerCase("sv-SE"))?.id;
  };
  useEffect(() => {
    if (!familyLoaded) return;
    setChildByGroup(previous => {
      const selected = resolveFamilyChild(previous.family) ?? "Gemensam";
      return selected === previous.family ? previous : {...previous, family: selected};
    });
  }, [familyMembers, familyLoaded]);
  const [vardagVisible, setVardagVisible] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void getWidgetSettings().then(settings => {
        if (!cancelled) setVardagVisible(settings.find(s => s.widgetId === "vardag-overview")?.isVisible ?? true);
      }).catch(() => { /* Behåll senaste kända synlighet. */ });
    };
    load();
    window.addEventListener("widget-settings-changed", load);
    return () => { cancelled = true; window.removeEventListener("widget-settings-changed", load); };
  }, []);
  const [mobileOpen,setMobileOpen] = useState(false);
  const [desktopCollapsed,setDesktopCollapsed] = useState(false);
  useEffect(() => {
    try { setDesktopCollapsed(window.localStorage.getItem("family-dashboard-sidebar-collapsed") === "true"); }
    catch { /* Lagring kan vara blockerad. */ }
  }, []);
  const toggleDesktopSidebar = () => setDesktopCollapsed(previous => {
    const next = !previous;
    try { window.localStorage.setItem("family-dashboard-sidebar-collapsed", String(next)); }
    catch { /* Fortsätt utan sparat val. */ }
    return next;
  });
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileSidebarRef = useRef<HTMLElement>(null);
  const [pendingAnchor, setPendingAnchor] = useState<string | null>(null);
  useEffect(() => {
    document.title = initialSettings.dashboardName;
    void trackDashboardEvent("dashboard_view");
    trackTabView(initialTab);
  },[initialSettings.dashboardName,initialTab]);
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobileSidebarRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Stäng meny"]')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
      if (event.key === "Tab" && mobileSidebarRef.current) {
        const focusable = Array.from(mobileSidebarRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);
  // Tillåt Familjetavlans länkar att öppna rätt flik efter sidbyte.
  // Körs bara vid första laddningen och påverkar inte vanlig intern navigering.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (!tabParam) return;
    const target = topMenus.find(item => item.id === tabParam);
    if (!target) return;
    if (target.id === "resor" && !initialSettings.showResorTab) return;
    if (target.id === "hemmet3d" && !initialSettings.showHemmet3DTab) return;
    const child = params.get("child");
    setActiveTab(target.id);
    if (child && isGroup(target.id) && (target.id === "family" || childMenus[target.id].some(item => item.id === child))) {
      setChildByGroup(prev => ({ ...prev, [target.id as Group]: child }));
    }
    if (isGroup(target.id)) setExpanded(prev => ({ ...prev, [target.id as Group]: true }));
    const anchor = params.get("anchor");
    if (anchor) setPendingAnchor(anchor);
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [initialSettings.showResorTab, initialSettings.showHemmet3DTab]);

  const navigate = (tab:TabId,child?:string) => {
    if(tab !== activeTab) trackTabView(tab);
    setActiveTab(tab);
    if(child && isGroup(tab) && (tab === "family" || childMenus[tab].some(item => item.id === child))) {
      const selected = tab === "family" ? (resolveFamilyChild(child) ?? (familyLoaded ? "Gemensam" : child)) : child;
      setChildByGroup(prev => ({...prev, [tab]: selected}));
    }
    if(isGroup(tab)) setExpanded(prev => ({...prev, [tab]: true}));
    setMobileOpen(false);
  };
  useEffect(() => {
    const onNavigate = (event: Event) => {
      const detail = (event as CustomEvent<{ tab?: string; child?: string; anchor?: string }>).detail;
      if (!detail?.tab) return;
      const target = topMenus.find(item => item.id === detail.tab);
      if (!target) return;
      if (target.id === "resor" && !initialSettings.showResorTab) return;
      if (target.id === "hemmet3d" && !initialSettings.showHemmet3DTab) return;
      setPendingAnchor(detail.anchor ?? null);
      navigate(target.id, detail.child);
    };
    window.addEventListener("family-dashboard:navigate", onNavigate);
    return () => window.removeEventListener("family-dashboard:navigate", onNavigate);
  });
  useEffect(() => {
    if (!pendingAnchor) return;
    let frame = 0;
    let attempts = 0;
    const findAndScroll = () => {
      const element = document.getElementById(pendingAnchor);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
        setPendingAnchor(null);
        return;
      }
      if (++attempts < 90) frame = window.requestAnimationFrame(findAndScroll);
      else setPendingAnchor(null);
    };
    frame = window.requestAnimationFrame(findAndScroll);
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab, childByGroup, pendingAnchor]);
  const content = ():ReactNode => {
    switch(activeTab) {
      case "today": return <Familjetavlan embedded vardagVisible={vardagVisible} />;
      case "home": if (childByGroup.home === "vardag" && !vardagVisible) return startContent.home;
        return startContent[childByGroup.home as "home" | "shopping" | "school" | "vardag"] ?? startContent.home;
      case "weather": return weatherContent;
      case "family": return <FamilyDashboardTab selectedLabel={childByGroup.family}/>;
      case "health": return <HealthDashboardTab selectedLabel={childByGroup.health as "Jens" | "Lenita"}/>;
      case "gothenburg": return <GothenburgDashboardTab/>;
      case "fun": return <ExploreDashboardTab selectedTab={(childByGroup.fun === "universe" && !initialSettings.showUniverseTab ? "overview" : childByGroup.fun) as "overview"|"space"|"earth"|"world-map"|"universe"}/>;
      case "resor": return initialSettings.showResorTab ? <ResorDashboard/> : startContent.home;
      case "hemmet3d": return initialSettings.showHemmet3DTab ? <SmarthemDashboard embedded selectedCategory={childByGroup.hemmet3d as "Översikt"|"Belysning"|"Media"|"Övervakning"|"El"|"Klimat"|"Administration"}/> : startContent.home;
      default: return startContent.everyday;
    }
  };
  const sidebar = <nav aria-label="Huvudnavigering" className="space-y-1 pb-5">
    {topMenus.filter(item=>(item.id!=="resor"||initialSettings.showResorTab)&&(item.id!=="hemmet3d"||initialSettings.showHemmet3DTab)).map(item=>{
      const group=isGroup(item.id);
      const isActive=activeTab===item.id;
      return <div key={item.id}>
        <button type="button" aria-expanded={group?expanded[item.id as Group]:undefined}
          aria-current={!group&&isActive?"page":undefined}
          onClick={()=>group ? (desktopCollapsed && window.matchMedia("(min-width: 1024px)").matches ? navigate(item.id, childByGroup[item.id as Group]) : setExpanded(prev=>({...prev,[item.id]:!prev[item.id as Group]}))) : navigate(item.id)}
          title={desktopCollapsed ? item.label : undefined}
          aria-label={item.label}
          className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition lg:justify-start ${desktopCollapsed ? "lg:justify-center lg:px-2" : ""} ${isActive?"bg-cyan-500/15 text-cyan-200":"text-slate-300 hover:bg-white/10 hover:text-white"}`}>
          {item.icon}<span className={desktopCollapsed ? "lg:hidden flex-1" : "flex-1"}>{item.label}</span>{group&&<span className={desktopCollapsed ? "lg:hidden" : ""}>{expanded[item.id as Group]?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</span>}
        </button>
        {group&&expanded[item.id as Group]&&<div className={`${desktopCollapsed ? "lg:hidden " : ""}ml-5 border-l border-cyan-300/20 py-1 pl-3 space-y-0.5`}>
          {childMenus[item.id as Group].filter(child => child.id !== "vardag" || vardagVisible).map(child=><button type="button" key={child.id}
            aria-current={isActive&&childByGroup[item.id as Group]===child.id?"page":undefined}
            onClick={()=>navigate(item.id,child.id)}
            className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition ${isActive&&childByGroup[item.id as Group]===child.id?"bg-cyan-600/25 text-cyan-100":"text-slate-400 hover:bg-white/10 hover:text-white"}`}>
            {child.icon}<span>{child.label}</span>
          </button>)}
        </div>}
      </div>;
    })}
    {initialSettings.showAdminButton&&<Link href="/admin" onClick={()=>setMobileOpen(false)} title={desktopCollapsed ? "Admin" : undefined} aria-label="Admin" className={`mt-5 flex min-h-11 items-center gap-3 rounded-xl border border-white/10 px-3 text-sm font-semibold text-slate-300 hover:bg-white/10 ${desktopCollapsed ? "lg:justify-center lg:px-2" : ""}`}><Settings size={19}/><span className={desktopCollapsed ? "lg:hidden" : ""}>Admin</span></Link>}
  </nav>;
  return <div className="flex w-full min-w-0 gap-5 lg:gap-7">
    <button type="button" aria-label="Stäng sidomenyn" aria-hidden={!mobileOpen} tabIndex={mobileOpen ? 0 : -1} onClick={() => setMobileOpen(false)} className={`fixed inset-0 z-40 bg-black/70 transition-opacity duration-300 lg:hidden ${mobileOpen ? "visible opacity-100" : "invisible pointer-events-none opacity-0"}`} />
    <aside ref={mobileSidebarRef} id="dashboard-mobile-navigation" aria-label="Sidomeny" className={`fixed inset-y-0 left-0 z-50 w-[min(19rem,85vw)] overflow-y-auto overscroll-contain border-r border-white/10 bg-[#111d30] p-4 shadow-2xl transition-transform duration-300 ease-out lg:sticky lg:top-4 lg:z-auto lg:h-[calc(100vh-2rem)] lg:shrink-0 ${desktopCollapsed ? "lg:w-[76px] lg:px-2" : "lg:w-64"} lg:translate-x-0 lg:rounded-2xl lg:border ${mobileOpen?"translate-x-0":"-translate-x-full"}`}>
      <div className={`mb-5 flex items-center justify-between px-2 pt-2 ${desktopCollapsed ? "lg:flex-col lg:gap-3 lg:px-0" : ""}`}><div className={desktopCollapsed ? "lg:hidden" : ""}><div className="text-lg font-bold text-white">{initialSettings.dashboardName}</div><p className="text-[10px] tracking-[.2em] text-cyan-300">NAVIGERING</p></div><button type="button" onClick={toggleDesktopSidebar} aria-label={desktopCollapsed ? "Expandera sidomenyn" : "Minimera sidomenyn"} title={desktopCollapsed ? "Expandera sidomenyn" : "Minimera sidomenyn"} aria-expanded={!desktopCollapsed} className="hidden lg:flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">{desktopCollapsed ? <PanelLeftOpen size={20}/> : <PanelLeftClose size={20}/>}</button><button type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white lg:hidden" onClick={()=>setMobileOpen(false)} aria-label="Stäng meny"><X size={20}/></button></div>
      {sidebar}
    </aside>
    <div className="min-w-0 flex-1">
      <div className="sticky top-0 z-30 mb-4 flex min-h-14 items-center gap-3 rounded-2xl border border-white/10 bg-[#111d30]/95 p-2 shadow-lg shadow-black/10 backdrop-blur-md lg:hidden">
        <button ref={mobileMenuButtonRef} type="button" aria-label="Öppna meny" aria-controls="dashboard-mobile-navigation" aria-expanded={mobileOpen} onClick={()=>setMobileOpen(true)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-800 text-slate-100 transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"><Menu size={22}/></button>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">Du är här</p>
          <p className="truncate text-sm font-bold text-slate-100">{topMenus.find(item=>item.id===activeTab)?.label}{isGroup(activeTab)?` / ${childMenus[activeTab].find(c=>c.id===(activeTab === "home" && childByGroup.home === "vardag" && !vardagVisible ? "home" : childByGroup[activeTab]))?.label??""}`:""}</p>
        </div>
      </div>
      <div key={`${activeTab}-${isGroup(activeTab)?childByGroup[activeTab]:""}`} className="min-w-0 w-full animate-[fadeIn_250ms_ease-out]">{content()}</div>
    </div>
  </div>;
}
