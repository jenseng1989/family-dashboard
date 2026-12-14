"use client";

import { Component, useState, useEffect, useMemo, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Line, Stars } from "@react-three/drei";
import { HelioVector, Body, GeoMoon, GeoVector, MoonPhase, Illumination, SiderealTime, Rotation_EQJ_EQD, RotateVector } from "astronomy-engine";
import { Vector3 } from "three";
import ExploreUniverse from "./ExploreUniverse";
import SkyDashboard from "./SkyDashboard";
import IssDashboard from "./IssDashboard";
import DashboardDialog from "@/components/dashboard/DashboardDialog";

const planets = [
  { name: "Solen", color: "#ffbd42", radius: 1.15, orbit: 0, angle: 0, diameter: 1392700, distance: 0, period: 0, fact: "Stjärnan i solsystemets centrum." },
  { name: "Merkurius", color: "#aaa49d", radius: .17, orbit: 2, angle: .7, diameter: 4879, distance: 57.9, period: 88, fact: "Den minsta planeten och närmast solen." },
  { name: "Venus", color: "#e5b775", radius: .29, orbit: 3, angle: 2.2, diameter: 12104, distance: 108.2, period: 225, fact: "En tät atmosfär gör Venus mycket varm." },
  { name: "Jorden", color: "#398bdc", radius: .31, orbit: 4.1, angle: 4.1, diameter: 12742, distance: 149.6, period: 365.25, fact: "Vår hemplanet med flytande vatten på ytan." },
  { name: "Mars", color: "#c85b36", radius: .22, orbit: 5.2, angle: 5.5, diameter: 6779, distance: 227.9, period: 687, fact: "Den röda planeten har två små månar." },
  { name: "Jupiter", color: "#d2a27d", radius: .85, orbit: 7.1, angle: 1.3, diameter: 139820, distance: 778.6, period: 4333, fact: "Solsystemets största planet, en gasjätte." },
  { name: "Saturnus", color: "#e5cd91", radius: .68, orbit: 9.5, angle: 3.2, diameter: 116460, distance: 1433.5, period: 10759, fact: "Känd för sina omfattande ringar av is och sten." },
  { name: "Uranus", color: "#83d9df", radius: .48, orbit: 12, angle: 5.1, diameter: 50724, distance: 2872.5, period: 30688, fact: "En isjätte med kraftigt lutad rotationsaxel." },
  { name: "Neptunus", color: "#4969dc", radius: .47, orbit: 14.5, angle: 2.5, diameter: 49244, distance: 4495.1, period: 60182, fact: "Den yttersta planeten har mycket kraftiga vindar." },
] as const;
type Planet = typeof planets[number];
const fmt = (n: number) => n.toLocaleString("sv-SE");
const button = "rounded-xl border border-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/10 focus-visible:outline focus-visible:outline-cyan-300";
type Position = [number, number, number];
type Positions = Record<string, Position>;
const bodies = [Body.Mercury, Body.Venus, Body.Earth, Body.Mars, Body.Jupiter, Body.Saturn, Body.Uranus, Body.Neptune];
const DAY = 86400000;
const minTime = Date.UTC(1900,0,1), maxTime = Date.UTC(2101,0,1)-1;
function calculatePositions(time: number): Positions {
  const result: Positions = { Solen: [0,0,0] };
  planets.slice(1).forEach((p,i) => {
    const v = HelioVector(bodies[i], new Date(time));
    // Rotate J2000 equatorial coordinates into the J2000 ecliptic plane.
    const e = 23.4392911 * Math.PI / 180;
    const y = v.y*Math.cos(e)+v.z*Math.sin(e);
    const z = -v.y*Math.sin(e)+v.z*Math.cos(e);
    const scale = p.orbit / Math.hypot(v.x,y,z);
    result[p.name] = [v.x*scale,z*scale,-y*scale];
  });
  return result;
}
class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
function Map2D({ select, orbits, positions }: { select: (p: Planet) => void; orbits: boolean; positions: Positions }) {
  return <svg viewBox="-17 -17 34 34" className="h-full w-full" aria-label="Solsystemet för vald tid">
    {orbits && planets.filter(p => p.orbit).map(p => <circle key={p.name} r={p.orbit} fill="none" stroke="#334155" strokeWidth=".045" />)}
    {planets.map(p => { const [x,,z] = positions[p.name]; return <g key={p.name} transform={`translate(${x} ${z})`} role="button" tabIndex={0} aria-label={p.name} onClick={() => select(p)} onKeyDown={e => { if(e.key === "Enter" || e.key === " ") { e.preventDefault(); select(p); } }} className="cursor-pointer"><circle r={Math.max(.65,p.radius)} fill="transparent"/><circle r={p.radius} fill={p.color}/>{p.name === "Saturnus" && <ellipse rx="1.15" ry=".38" fill="none" stroke="#e5cd91" strokeWidth=".16"/>}<text y={-p.radius-.28} textAnchor="middle" fontSize=".55" fill="#e2e8f0">{p.name}</text></g>; })}
  </svg>;
}
function Scene({ select, orbits, positions }: { select: (p: Planet) => void; orbits: boolean; positions: Positions }) {
  return <>
    <ambientLight intensity={.65}/><pointLight position={[0,0,0]} intensity={180} decay={1.5}/><Stars radius={85} depth={35} count={1500} factor={3} fade/>
    {orbits && planets.filter(p => p.orbit).map(p => <Line key={p.name} points={Array.from({length:129},(_,i): [number,number,number] => [p.orbit*Math.cos(i*Math.PI/64),0,p.orbit*Math.sin(i*Math.PI/64)])} color="#475569" lineWidth={1}/>)}
    {planets.map(p => <group key={p.name} position={positions[p.name]}><mesh onClick={e => { e.stopPropagation(); select(p); }}><sphereGeometry args={[p.radius,32,24]}/>{p.orbit === 0 ? <meshBasicMaterial color={p.color}/> : <meshStandardMaterial color={p.color} roughness={.85}/>}</mesh>{p.name === "Saturnus" && <mesh rotation={[-Math.PI/2+.28,0,0]} onClick={e => { e.stopPropagation(); select(p); }}><ringGeometry args={[.86,1.3,64]}/><meshBasicMaterial color="#d9c69a" side={2} transparent opacity={.75}/></mesh>}</group>)}
    <OrbitControls makeDefault enableDamping minDistance={3} maxDistance={75}/>
  </>;
}
// Earth-fixed coordinates: x at Greenwich, y north, z toward west.
function earthMoonData(time: number) {
  const date = new Date(time);
  const rotation = Rotation_EQJ_EQD(date);
  const fixed = (v: ReturnType<typeof GeoMoon>): Position => {
    const q = RotateVector(rotation, v);
    const a = SiderealTime(date) * Math.PI / 12;
    return [q.x*Math.cos(a)+q.y*Math.sin(a), q.z, q.x*Math.sin(a)-q.y*Math.cos(a)];
  };
  const moon = fixed(GeoMoon(date));
  const sun = fixed(GeoVector(Body.Sun,date,true));
  const norm = (v: Position, r: number): Position => { const k=r/Math.hypot(...v); return [v[0]*k,v[1]*k,v[2]*k]; };
  const phase = MoonPhase(date);
  const names = ["Nymåne","Tilltagande månskära","Första kvarteret","Tilltagande måne","Fullmåne","Avtagande måne","Sista kvarteret","Avtagande månskära"];
  return { moon: norm(moon,3.8), sun: norm(sun,12), phase, name:names[Math.round(phase/45)%8], illumination:Illumination(Body.Moon,date).phase_fraction, distance:Math.hypot(...moon)*149597870.7, longitude:Math.atan2(-sun[2],sun[0])*180/Math.PI, latitude:Math.asin(sun[1]/Math.hypot(...sun))*180/Math.PI };
}
type EarthData = ReturnType<typeof earthMoonData>;
function globePoint(lat:number,lon:number,r=1.008): Position {
  const a=lat*Math.PI/180,b=lon*Math.PI/180;
  return [r*Math.cos(a)*Math.cos(b),r*Math.sin(a),-r*Math.cos(a)*Math.sin(b)];
}
function EarthScene({data}:{data:EarthData}) {
  const grids=useMemo(()=>[
    ...[-60,-30,0,30,60].map(lat=>Array.from({length:97},(_,i)=>globePoint(lat,i*360/96))),
    ...Array.from({length:12},(_,j)=>Array.from({length:49},(_,i)=>globePoint(i*180/48-90,j*30)))
  ],[]);
  const sunlight=useMemo(()=>new Vector3(...data.sun).normalize(),[data.sun]);
  return <><ambientLight intensity={.12}/><directionalLight position={data.sun} intensity={2.5}/><Stars radius={65} depth={20} count={900} factor={3} fade/>
    <mesh><sphereGeometry args={[1,64,48]}/><meshStandardMaterial color="#2478b8" roughness={1}/></mesh>
    {grids.map((points,i)=><Line key={i} points={points} color="#83b6d5" transparent opacity={.28} lineWidth={.7}/>)}
    <mesh position={globePoint(57.7089,11.9746,1.025)}><sphereGeometry args={[.035,12,12]}/><meshBasicMaterial color="#fbbf24"/></mesh>
    <mesh position={data.moon}><sphereGeometry args={[.273,32,24]}/><meshStandardMaterial color="#b9b8b4" roughness={1}/></mesh>
    <Line points={[[0,0,0],data.moon]} color="#64748b" dashed dashSize={.08} gapSize={.08}/>
    <Line points={[[0,0,0],sunlight.clone().multiplyScalar(5).toArray()]} color="#fbbf24" dashed dashSize={.12} gapSize={.1}/>
    <OrbitControls makeDefault enableDamping minDistance={2} maxDistance={25}/></>;
}
function MoonDisk({data}:{data:EarthData}) {
  const waxing=data.phase<180, k=1-2*data.illumination;
  const d=`M 50 8 A 42 42 0 0 ${waxing?1:0} 50 92 A ${Math.max(.001,42*Math.abs(k))} 42 0 0 ${waxing?(k>=0?0:1):(k>=0?1:0)} 50 8 Z`;
  return <svg viewBox="0 0 100 100" className="mx-auto h-28 w-28" role="img" aria-label={data.name}><circle cx="50" cy="50" r="42" fill="#202938" stroke="#64748b"/>{data.illumination>.999?<circle cx="50" cy="50" r="42" fill="#e2e8f0"/>:data.illumination>.001&&<path d={d} fill="#e2e8f0"/>}</svg>;
}
function EarthMoon({time,reset}:{time:number;reset:number}) {
  const data=useMemo(()=>earthMoonData(time),[time]);
  const [view,setView]=useState<"3d"|"2d">("3d");
  const fallback=<svg viewBox="-5 -3 10 6" className="h-full w-full" aria-label="Schematisk jord- och månvy"><circle r="1" fill="#2478b8"/><line x2={data.sun[0]/3} y2={-data.sun[2]/3} stroke="#fbbf24" strokeWidth=".04" strokeDasharray=".12 .08"/><circle cx={data.moon[0]} cy={-data.moon[2]} r=".273" fill="#cbd5e1"/><text y="1.4" fill="white" fontSize=".28" textAnchor="middle">Jorden</text><text x={data.moon[0]} y={-data.moon[2]-.4} fill="white" fontSize=".28" textAnchor="middle">Månen</text></svg>;
  return <div className="space-y-3"><div className="flex flex-wrap gap-2">{(["2d","3d"] as const).map(v=><button key={v} type="button" className={`${button} ${view===v?"bg-cyan-500/20 text-cyan-200":""}`} aria-pressed={view===v} onClick={()=>setView(v)}>{v.toUpperCase()}</button>)}</div><div className="relative h-[min(60vh,480px)] min-h-[280px] overflow-hidden rounded-2xl border border-white/10 bg-[#030712]">{view==="2d"?fallback:<SceneBoundary key={reset} fallback={fallback}><Canvas camera={{position:[5,4,7],fov:48}} dpr={[1,1.5]} fallback={fallback}><EarthScene data={data}/></Canvas></SceneBoundary>}</div>
  <p className="text-xs text-slate-400">Jordfast vy med koordinatnät. Gul punkt: Göteborg. Gul linje: riktning mot solen. Månens avstånd är komprimerat; 2D visar en projektion utan dag/natt-skuggning.</p>
  <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center"><h3 className="font-semibold">Månfas</h3><MoonDisk data={data}/><p className="font-bold">{data.name}</p><p className="text-sm text-slate-400">{(data.illumination*100).toFixed(1)} % belyst</p></div><div className="rounded-2xl border border-white/10 bg-white/5 p-4"><h3 className="font-semibold">Jorden och månen</h3><dl className="mt-3 space-y-3 text-sm"><div><dt className="text-slate-400">Avstånd till månen (centrum–centrum)</dt><dd className="font-bold">{fmt(Math.round(data.distance))} km</dd></div><div><dt className="text-slate-400">Solens zenitpunkt</dt><dd className="font-bold">{Math.abs(data.latitude).toFixed(1)}° {data.latitude>=0?"N":"S"}, {Math.abs(data.longitude).toFixed(1)}° {data.longitude>=0?"Ö":"V"}</dd></div><div><dt className="text-slate-400">Månens fasvinkel (elongation)</dt><dd className="font-bold">{data.phase.toFixed(1)}°</dd></div></dl></div></div></div>;
}
export default function UniverseDashboard() {
  const [section,setSection] = useState<"solar"|"earth"|"iss"|"sky"|"explore">("solar");
  const [mode,setMode] = useState<"2d"|"3d">("3d");
  const [orbits,setOrbits] = useState(true);
  const [selected,setSelected] = useState<Planet|null>(null);
  const [reset,setReset] = useState(0);
  const [time,setTime] = useState(() => Date.now());
  const [playing,setPlaying] = useState(false);
  const [speed,setSpeed] = useState(10);
  const positions = useMemo(() => calculatePositions(time), [time]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(now-last,1000); last=now;
      setTime(t => Math.min(maxTime,t+delta/1000*speed*DAY));
    },100);
    return () => window.clearInterval(timer);
  },[playing,speed]);
  useEffect(() => { if(time>=maxTime) setPlaying(false); },[time]);
  const jump = (days:number) => { setPlaying(false); setTime(t=>Math.max(minTime,Math.min(maxTime,t+days*DAY))); };
  const map = <Map2D select={setSelected} orbits={orbits} positions={positions}/>;
  return <section className="min-w-0 space-y-4 rounded-3xl border border-white/10 bg-[#0b1425] p-3 text-slate-100 sm:p-5">
    <header><p className="text-xs font-semibold uppercase tracking-widest text-violet-300">Universum · U6</p><h2 className="mt-1 text-2xl font-bold">{section==="solar"?"Solsystemet":section==="earth"?"Jorden och månen":section==="sky"?"Stjärnhimlen":section==="explore"?"Utforskarläge":"Satelliter och ISS"}</h2><p className="mt-1 text-sm text-slate-400">{section==="solar"?"Utforska solen och de åtta planeterna.":section==="earth"?"Utforska dag, natt och månens faser för vald tid.":section==="sky"?"Utforska himlen från vald observationsplats.":section==="explore"?"Jämför storlekar, avstånd och restider.":"Följ ISS i verklig tid."}</p></header>
    <div className="flex flex-wrap gap-2">{([ ["solar","Solsystemet"],["earth","Jorden och månen"],["iss","Satelliter och ISS"],["sky","Stjärnhimlen"],["explore","Utforskarläge"] ] as const).map(([v,label])=><button key={v} type="button" aria-pressed={section===v} className={`${button} ${section===v?"bg-cyan-500/20 text-cyan-200":""}`} onClick={()=>{setPlaying(false);setSection(v);}}>{label}</button>)}</div>
    {section==="explore"?<ExploreUniverse planets={planets}/>:section==="iss"?<IssDashboard/>:<>{section==="solar"?    <div className="flex flex-wrap gap-2">{(["2d","3d"] as const).map(m => <button key={m} type="button" aria-pressed={mode===m} onClick={()=>setMode(m)} className={`${button} ${mode===m?"bg-cyan-500/20 text-cyan-200":""}`}>{m.toUpperCase()}</button>)}<button type="button" aria-pressed={orbits} onClick={()=>setOrbits(v=>!v)} className={button}>Planetbanor: {orbits?"På":"Av"}</button><button type="button" onClick={()=>setReset(v=>v+1)} className={button} disabled={mode==="2d"}>Återställ vy</button></div>:section==="earth"?<button type="button" className={button} onClick={()=>setReset(v=>v+1)}>Återställ vy</button>:null}
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Tidsmaskin</h3><span className="text-sm text-cyan-200 tabular-nums">{new Date(time).toISOString().slice(0,16).replace("T"," ")} UTC</span></div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={()=>jump(-30)}>−30 dygn</button><button type="button" className={button} onClick={()=>jump(-1)}>−1 dygn</button>
        <button type="button" className={button} onClick={()=>setPlaying(v=>!v)} disabled={time>=maxTime}>{playing?"Pausa":"Spela"}</button>
        <button type="button" className={button} onClick={()=>jump(1)}>+1 dygn</button><button type="button" className={button} onClick={()=>jump(30)}>+30 dygn</button>
        <button type="button" className={button} onClick={()=>{setPlaying(false);setTime(Date.now());}}>Nu</button>
      </div>
      <div className="flex flex-wrap gap-3"><label className="min-w-0 text-sm">Datum (UTC)<input type="date" className="block max-w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-slate-100" min="1900-01-01" max="2100-12-31" value={new Date(time).toISOString().slice(0,10)} onChange={e=>{const t=Date.parse(e.target.value+"T00:00:00Z");if(Number.isFinite(t)&&t>=minTime&&t<=maxTime){setPlaying(false);setTime(t);}}}/></label><label className="text-sm">Klockslag (UTC)<input type="time" className="block rounded-lg border border-white/15 bg-slate-900 p-2" value={new Date(time).toISOString().slice(11,16)} onChange={e=>{const t=Date.parse(new Date(time).toISOString().slice(0,10)+"T"+e.target.value+":00Z");if(Number.isFinite(t)){setPlaying(false);setTime(t);}}}/></label><label className="text-sm">Hastighet<select className="block rounded-lg border border-white/15 bg-slate-900 p-2" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,10,30,365].map(v=><option key={v} value={v}>{v} dygn/sek</option>)}</select></label></div>
      <label className="block text-xs text-slate-400">År 1900–2100<input aria-label="Tidsreglage" type="range" min={0} max={Math.floor((maxTime-minTime)/DAY)} step={1} value={Math.floor((time-minTime)/DAY)} onChange={e=>{setPlaying(false);setTime(minTime+Number(e.target.value)*DAY);}} className="block w-full accent-cyan-400"/></label>
    </div>
    {section==="sky"?<SkyDashboard time={time}/>:section==="earth"?<EarthMoon time={time} reset={reset}/>:<>
    <div className="relative h-[min(65vh,560px)] min-h-[280px] overflow-hidden rounded-2xl border border-white/10 bg-[#030712]">{mode==="2d"?map:<SceneBoundary key={reset} fallback={<div className="h-full"><p className="absolute left-2 top-2 text-xs text-amber-300">3D kunde inte starta – visar 2D.</p>{map}</div>}><Canvas camera={{position:[0,24,28],fov:48,near:.1,far:200}} dpr={[1,1.5]} fallback={map}><Scene select={setSelected} orbits={orbits} positions={positions}/></Canvas></SceneBoundary>}</div>
    <p className="text-xs text-slate-400">3D: dra för att rotera, nyp eller använd mushjulet för att zooma. Planeternas riktningar beräknas astronomiskt för vald tid. Storlekar och avstånd är schematiska; planetbanorna visas som cirklar.</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{planets.map(p=><button key={p.name} type="button" onClick={()=>setSelected(p)} className={`${button} flex items-center gap-2 text-left`}><span className="h-3 w-3 shrink-0 rounded-full" style={{background:p.color}}/>{p.name}</button>)}</div>
    </>}
    </>}
    {selected && <DashboardDialog title={selected.name} busy={false} onClose={()=>setSelected(null)}><div className="space-y-4"><p className="text-sm text-slate-300">{selected.fact}</p><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-400">Diameter</dt><dd className="font-bold">{fmt(selected.diameter)} km</dd></div>{selected.orbit>0 && <><div><dt className="text-slate-400">Medelavstånd från solen</dt><dd className="font-bold">{fmt(selected.distance)} miljoner km</dd></div><div><dt className="text-slate-400">Omloppstid</dt><dd className="font-bold">{fmt(selected.period)} dygn</dd></div></>}</dl><button type="button" className={button} onClick={()=>setSelected(null)}>Stäng</button></div></DashboardDialog>}
  </section>;
}
