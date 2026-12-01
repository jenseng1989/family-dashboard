"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useLoader, useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Lightbulb, Plug, Thermometer, Droplets, PersonStanding, LockKeyhole, UnlockKeyhole, Tv, Speaker, DoorOpen, DoorClosed, Camera, ShieldAlert, Zap, Radio, CircleHelp, SlidersHorizontal } from "lucide-react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Box3, Mesh, Vector3, Spherical, PerspectiveCamera, MathUtils, Plane, Object3D, Material, ACESFilmicToneMapping, PCFShadowMap } from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { CanvasTexture, DoubleSide, OrthographicCamera, SRGBColorSpace, BufferAttribute } from "three";

export type Room = { id: string; name: string; x: number; z: number; area?: string; notes?: string };
export type Device = { id: string; name: string; type: string; roomId: string; x: number; z: number; manufacturer?: string; entityId?: string };
export type LightState = { on: boolean; brightness: number };

const parts = [
  { file: "/hemmet3d/kville7/vaggar.stl", color: "#eee6d8", opacity: 1, kind: "wall" },
  { file: "/hemmet3d/kville7/dorrar.stl", color: "#fafafa", opacity: 1, kind: "door" },
  { file: "/hemmet3d/kville7/fonster.stl", color: "#a4d7ed", opacity: .42, kind: "glass" },
  { file: "/hemmet3d/kville7/golv.stl", color: "#ffffff", opacity: 1, kind: "floor" },
];
function Part({ file, color, opacity, kind, top }: (typeof parts)[number] & { top: boolean }) {
  const source = useLoader(STLLoader, file);
  const geometry = useMemo(() => {
    if (kind !== "floor") return source;
    const g = source.clone();
    const p = g.attributes.position;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[i * 2] = (p.getX(i) + 4.048) / 8.096;
      uv[i * 2 + 1] = (p.getZ(i) + 5.805) / 11.61;
    }
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    return g;
  }, [source, kind]);
  const texture = useMemo(() => {
    if (kind !== "floor") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 1024; canvas.height = 1536;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    let seed = 42;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let x = 0; x < 1024; x += 24) {
      for (let y = -Math.floor(rand()*180); y < 1536; y += 180) {
        const v = Math.floor(rand()*22);
        ctx.fillStyle = `rgb(${177+v},${137+v},${94+v})`;
        ctx.fillRect(x,y,24,180);
        ctx.strokeStyle = "rgba(70,45,25,.22)";
        ctx.strokeRect(x+.5,y+.5,23,179);
        for(let j=0;j<8;j++) {
          ctx.fillStyle = `rgba(90,55,25,${rand()*.12})`;
          ctx.fillRect(x+rand()*23,y+rand()*100,1,30+rand()*80);
        }
      }
    }
    // Bathroom footprint from the projected wall geometry (world X/Z).
    const px = (x:number) => (x+4.048)/8.096*1024;
    const py = (z:number) => (1-(z+5.805)/11.61)*1536;
    const left=px(-3.74), right=px(-2.02), upper=py(1.50), lower=py(-1.36);
    ctx.save(); ctx.beginPath(); ctx.rect(left,upper,right-left,lower-upper); ctx.clip();
    ctx.fillStyle="#aeb4b8"; ctx.fillRect(left,upper,right-left,lower-upper);
    ctx.strokeStyle="#dce0e2"; ctx.lineWidth=1.5;
    for(let x=left;x<right;x+=38) for(let y=upper;y<lower;y+=40) ctx.strokeRect(x,y,38,40);
    ctx.restore();
    const t = new CanvasTexture(canvas); t.colorSpace=SRGBColorSpace; t.anisotropy=4;
    return t;
  }, [kind]);
  useEffect(() => () => { texture?.dispose(); }, [texture]);
  useEffect(() => () => { if (geometry !== source) geometry.dispose(); }, [geometry, source]);
  return <mesh geometry={geometry} castShadow={!top && kind !== "floor" && kind !== "glass"} receiveShadow={!top}>
    <meshStandardMaterial color={top && kind === "wall" ? "#c5bfb3" : color} map={texture} transparent={opacity < 1} opacity={opacity} side={DoubleSide} roughness={kind === "glass" ? .18 : .85} depthWrite={opacity === 1} />
  </mesh>;
}
const wallNames = [...Array.from({length:6}, (_,i) => `Yttervägg 0${i+1}`), ...Array.from({length:7}, (_,i) => `Innervägg 0${i+1}`)];
type WallMode = "auto" | "all" | "outer" | "inner" | "none" | "manual";
const wallLinks: Record<string,string[]> = {"Yttervägg 01":["Dörr 01"],"Yttervägg 04":["Fönster 01","Fönster 02","Fönster 03"],"Yttervägg 05":["Dörr 05","Fönster 04","Fönster 05"],"Innervägg 03":["Dörr 02","Dörr 03"],"Innervägg 06":["Dörr 04"]};
function KvilleModel({ top, mode, manual, onVisibility }: { top:boolean; mode:WallMode; manual:Record<string,boolean>; onVisibility:(value:Record<string,boolean>)=>void }) {
  const gltf = useLoader(GLTFLoader, "/hemmet3d/kville7/kville.glb", loader => loader.setMeshoptDecoder(MeshoptDecoder));
  const { gl, camera } = useThree();
  const {model, entries, owned} = useMemo(() => {
    const model = gltf.scene.clone(true);
    const center = new Box3().setFromObject(model).getCenter(new Vector3());
    const objects = new Map<string,Object3D>();
    const pair = (source:Object3D, copy:Object3D) => {
      const index = gltf.parser.associations.get(source)?.nodes;
      if(index !== undefined) objects.set(gltf.parser.json.nodes[index].name,copy);
      source.children.forEach((child,i)=>pair(child,copy.children[i]));
    };
    pair(gltf.scene,model);
    model.position.x -= center.x; model.position.z -= center.z;
    model.updateMatrixWorld(true);
    const owned:Material[] = [];
    const finishes = new Map<string,Object3D[]>();
    const link = (wall:string, object?:Object3D) => { if(object) finishes.set(wall,[...(finishes.get(wall)||[]),object]); };
    const mapping:Record<string,string> = {"Väggkakel – långvägg":"Yttervägg 06","Väggkakel – tvättvägg":"Innervägg 04","Väggkakel – duschvägg":"Innervägg 05","Väggkakel – dörrens vänstra sida":"Innervägg 06","Väggkakel – ovanför vänster foder":"Innervägg 06","Väggkakel – ovanför dörröppningen":"Innervägg 06"};
    for(const [name,object] of objects) { if(mapping[name]) link(mapping[name],object); if(name.startsWith("Lång kakelyta –")) link("Yttervägg 06",object); if(name.startsWith("Kort kakelyta –")) link("Innervägg 05",object); }
    const shared = objects.get("Väggkakel – dörrens högra sida");
    if(shared?.parent) {
      const other = shared.clone(true); shared.parent.add(other);
      const boundary = -8.281-center.z;
      const clip = (object:Object3D, sign:number) => object.traverse(mesh=>{ if(!(mesh instanceof Mesh)) return; const make=(material:Material)=>{const copy=material.clone(); copy.clippingPlanes=[new Plane(new Vector3(0,0,sign),-sign*boundary)]; owned.push(copy); return copy;}; mesh.material=Array.isArray(mesh.material)?mesh.material.map(make):make(mesh.material); });
      clip(shared,-1); clip(other,1); link("Innervägg 07",shared); link("Innervägg 06",other);
    }
    const entries = wallNames.flatMap(name=>{
      const object=objects.get(name+":1")||objects.get(name); if(!object) return [];
      const box=new Box3().setFromObject(object), mid=box.getCenter(new Vector3()), size=box.getSize(new Vector3());
      const normal=new Vector3(); if(size.x>=size.z) normal.z=mid.z>=0?1:-1; else normal.x=mid.x>=0?1:-1;
      const linked=[object,...(wallLinks[name]||[]).flatMap(n=>{const o=objects.get(n+":1")||objects.get(n);return o?[o]:[];}),...(finishes.get(name)||[])];
      return [{name,mid,normal,linked,visible:true}];
    });
    model.traverse(object=>{if(object instanceof Mesh) object.raycast=()=>{};});
    if(entries.length!==13) console.warn("Kville: hittade",entries.length,"av 13 väggar");
    return {model,entries,owned};
  },[gltf]);
  useEffect(()=>{const previous=gl.localClippingEnabled;gl.localClippingEnabled=true;return()=>{gl.localClippingEnabled=previous;};},[gl]);
  useEffect(()=>()=>{owned.forEach(material=>material.dispose());},[owned]);
  useEffect(()=>{model.traverse(object=>{if(object instanceof Mesh){const materials=Array.isArray(object.material)?object.material:[object.material];object.castShadow=!top&&!materials.some(m=>m.transparent||m.opacity<1||m.clippingPlanes?.length);object.receiveShadow=!top;}});},[model,top]);
  const last = useRef("");
  useFrame(()=>{
    const state:Record<string,boolean>={};
    for(const entry of entries){const outer=entry.name.startsWith("Ytter");let visible=true;
      if(mode==="manual") visible=manual[entry.name]??true;
      else if(mode==="none") visible=false;
      else if(mode==="outer") visible=!outer;
      else if(mode==="inner") visible=outer;
      else if(mode==="auto"&&!top&&outer){const x=camera.position.x-entry.mid.x,z=camera.position.z-entry.mid.z;const facing=(x*entry.normal.x+z*entry.normal.z)/Math.max(1e-6,Math.hypot(x,z));visible=!(facing>(entry.visible ? .12 : .04));}
      entry.visible=visible;entry.linked.forEach(o=>{o.visible=visible;});state[entry.name]=visible;
    }
    const signature=JSON.stringify(state);if(signature!==last.current){last.current=signature;onVisibility(state);}
  });
  return <primitive object={model} dispose={null} />;
}
type LightingMode = "day" | "soft" | "evening";
const lightingPresets = {
  day: { ambient: 1.5, main: 3, fill: .65, color: "#fff4df", exposure: 1.05 },
  soft: { ambient: 2.3, main: 1.4, fill: .8, color: "#ffffff", exposure: 1.05 },
  evening: { ambient: .85, main: 2, fill: .4, color: "#ffc184", exposure: .95 },
};
function ModelLighting({ top, mode, shadows }: { top: boolean; mode: LightingMode; shadows: boolean }) {
  const { gl, scene, invalidate } = useThree();
  const preset = lightingPresets[mode];
  const enabled = !top && shadows;
  useEffect(() => {
    gl.toneMapping = ACESFilmicToneMapping;
    gl.toneMappingExposure = top ? 1 : preset.exposure;
    gl.shadowMap.type = PCFShadowMap;
    gl.shadowMap.enabled = enabled;
    scene.traverse(object => {
      if (object instanceof Mesh) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => { material.needsUpdate = true; });
      }
    });
    invalidate();
  }, [gl, scene, invalidate, top, preset.exposure, enabled]);
  if (top) return <>
    <ambientLight intensity={1.35} />
    <hemisphereLight args={["#fff5e5", "#8190a5", .65]} />
    <directionalLight position={[6,14,7]} intensity={1.6} />
  </>;
  return <>
    <hemisphereLight args={["#fff8ef", "#8292a6", preset.ambient]} />
    <directionalLight position={[-8,14,7]} color={preset.color} intensity={preset.main} castShadow={enabled} shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={.1} shadow-camera-far={65} shadow-bias={-.00015} shadow-normalBias={.015} shadow-radius={2} />
    <directionalLight position={[8,7,-8]} color="#dce9ff" intensity={preset.fill} />
  </>;
}
function FitTopCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof OrthographicCamera) || !size.width || !size.height) return;
    const aspect = size.width / size.height;
    const halfHeight = Math.max(6.7, 4.7 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.zoom = 1;
    camera.position.set(0, 22, .001);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}
const cameraViews = {
  nw: [-1,.85,-1], ne: [1,.85,-1], sw: [-1,.85,1], se: [1,.85,1],
  north: [0,0,-1], south: [0,0,1], east: [1,0,0], west: [-1,0,0],
} as const;
type CameraView = keyof typeof cameraViews;
type CameraRequest = { view: CameraView; revision: number };
function CameraController({ request }: { request: CameraRequest }) {
  const { camera, controls, size } = useThree();
  const orbit = controls as unknown as import("three/examples/jsm/controls/OrbitControls.js").OrbitControls | null;
  const tween = useRef<{ elapsed: number; from: Spherical; to: Spherical; target: Vector3 } | null>(null);
  useEffect(() => {
    if (!orbit || !(camera instanceof PerspectiveCamera)) return;
    const center = new Vector3(0, .8, 0);
    const vertical = MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * Math.max(.1, size.width / Math.max(1,size.height)));
    const distance = Math.min(80, 8 / Math.sin(Math.min(vertical,horizontal)));
    const direction = new Vector3(...cameraViews[request.view]).normalize();
    const from = new Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    const to = new Spherical().setFromVector3(direction.multiplyScalar(distance));
    to.theta = from.theta + Math.atan2(Math.sin(to.theta-from.theta), Math.cos(to.theta-from.theta));
    tween.current = { elapsed: 0, from, to, target: orbit.target.clone() };
    const cancel = () => { tween.current = null; };
    orbit.addEventListener("start", cancel);
    return () => { orbit.removeEventListener("start", cancel); tween.current = null; };
  }, [camera, orbit, request, size.width, size.height]);
  useFrame((_, delta) => {
    const t = tween.current;
    if (!t || !orbit) return;
    t.elapsed += delta;
    const progress = Math.min(1,t.elapsed/.45);
    const e = progress*progress*(3-2*progress);
    const spherical = new Spherical(MathUtils.lerp(t.from.radius,t.to.radius,e), MathUtils.lerp(t.from.phi,t.to.phi,e), MathUtils.lerp(t.from.theta,t.to.theta,e));
    orbit.target.copy(t.target).lerp(new Vector3(0,.8,0),e);
    camera.position.copy(new Vector3().setFromSpherical(spherical).add(orbit.target));
    orbit.update();
    if (progress === 1) tween.current = null;
  });
  return null;
}
type ModelMediaState = { playing: boolean };
type ModelClimateState = { temperature: number; humidity: number };
type ModelElectricState = { watts: number };

function DeviceMarker({ device, lights, securityStates, mediaStates, climateStates, electricStates, selected, disabled, onSelect }: {
  device: Device; lights: Record<string, LightState>;
  securityStates?: Record<string, { active: boolean }>;
  mediaStates?: Record<string, ModelMediaState>;
  climateStates?: Record<string, ModelClimateState>;
  electricStates?: Record<string, ModelElectricState>;
  selected: boolean; disabled: boolean; onSelect: (id: string) => void;
}) {
  const kind = device.type.toLowerCase();
  const isLight = ["light", "dimmer", "switch"].includes(kind);
  const isOn = lights[device.id]?.on ?? false;
  const brightness = Math.max(0, Math.min(100, lights[device.id]?.brightness ?? 100));
  const active = securityStates?.[device.id]?.active ?? false;
  const playing = mediaStates?.[device.id]?.playing ?? false;
  const watts = electricStates?.[device.id]?.watts;
  const climate = climateStates?.[device.id];
  const icon = isLight ? "bulb"
    : ["plug", "outlet", "socket"].includes(kind) ? "plug"
    : kind === "lock" ? "lock"
    : ["door", "contact", "door_sensor"].includes(kind) ? "door"
    : ["media", "speaker", "tv", "media_player"].includes(kind) ? "media"
    : ["temperature", "thermostat", "climate"].includes(kind) ? "temp"
    : kind === "humidity" ? "humidity"
    : ["motion", "binary_sensor"].includes(kind) ? "motion"
    : kind === "camera" ? "camera"
    : kind === "alarm" ? "alarm"
    : ["energy", "power", "electricity", "meter"].includes(kind) ? "energy"
    : "sensor";
  const color = isLight ? (isOn ? "#facc15" : "#94a3b8")
    : icon === "lock" || icon === "door" ? (active ? "#fb923c" : "#4ade80")
    : icon === "media" ? (playing ? "#c084fc" : "#94a3b8")
    : icon === "temp" || icon === "humidity" ? "#22d3ee"
    : icon === "energy" ? "#60a5fa"
    : active ? "#fb923c" : "#94a3b8";
  const caption = icon === "temp" && climate ? `${climate.temperature.toFixed(1)}°`
    : icon === "humidity" && climate ? `${Math.round(climate.humidity)}%`
    : icon === "energy" && typeof watts === "number" ? `${Math.round(watts)}W`
    : "";
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 160; canvas.height = 176;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const cx = 80, cy = 75;
    if (isLight && isOn) {
      const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 70);
      glow.addColorStop(0, `rgba(250,204,21,${Math.max(.15, brightness / 140)})`);
      glow.addColorStop(1, "rgba(250,204,21,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 160, 160);
    }
    ctx.beginPath(); ctx.arc(cx, cy, 43, 0, Math.PI * 2);
    ctx.fillStyle = selected ? "#475569" : "#0f172a"; ctx.fill();
    ctx.lineWidth = selected ? 6 : 3;
    ctx.strokeStyle = selected ? "#fde68a" : "#64748b"; ctx.stroke();
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const line = (...points: number[]) => {
      ctx.beginPath(); ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1]);
      ctx.stroke();
    };
    const rect = (x:number,y:number,w:number,h:number) => { ctx.beginPath(); ctx.roundRect(x,y,w,h,4); ctx.stroke(); };
    if (icon === "bulb") {
      ctx.beginPath(); ctx.arc(0,-9,18,Math.PI,0); ctx.lineTo(14,7);
      ctx.lineTo(9,15); ctx.lineTo(-9,15); ctx.lineTo(-14,7); ctx.closePath(); ctx.stroke();
      line(-8,23,8,23); line(-5,30,5,30);
    } else if (icon === "media") {
      rect(-25,-19,50,34); line(-12,25,12,25); line(0,15,0,25);
      if (playing) { ctx.beginPath(); ctx.moveTo(-5,-11); ctx.lineTo(9,-2); ctx.lineTo(-5,7); ctx.closePath(); ctx.fill(); }
    } else if (icon === "plug") {
      line(-11,-25,-11,-8); line(11,-25,11,-8); rect(-19,-8,38,26); line(0,18,0,29);
    } else if (icon === "lock") {
      rect(-19,-3,38,31); ctx.beginPath();
      ctx.arc(0,-3,13,Math.PI,0); ctx.stroke();
      if (active) line(13,-3,13,-12);
    } else if (icon === "door") {
      rect(-20,-27,40,54); ctx.beginPath(); ctx.arc(10,3,3,0,Math.PI*2); ctx.fill();
    } else if (icon === "temp") {
      rect(-7,-26,14,39); ctx.beginPath(); ctx.arc(0,20,12,0,Math.PI*2); ctx.stroke();
      line(0,-13,0,20);
    } else if (icon === "humidity") {
      ctx.beginPath(); ctx.moveTo(0,-27); ctx.bezierCurveTo(-28,6,-22,25,0,27);
      ctx.bezierCurveTo(22,25,28,6,0,-27); ctx.stroke();
    } else if (icon === "energy") {
      line(7,-29,-13,1,2,1,-7,29,16,-5,1,-5,7,-29);
    } else if (icon === "camera") {
      rect(-25,-15,34,30); line(9,-8,25,-18,25,18,9,8);
    } else if (icon === "motion") {
      ctx.beginPath(); ctx.arc(0,-21,6,0,Math.PI*2); ctx.fill();
      line(0,-13,0,6,-15,21); line(0,6,15,23); line(-17,-5,0,-13,18,-3);
    } else if (icon === "alarm") {
      ctx.beginPath(); ctx.moveTo(0,-27); ctx.lineTo(26,22); ctx.lineTo(-26,22); ctx.closePath(); ctx.stroke();
      line(0,-10,0,7); ctx.beginPath(); ctx.arc(0,14,2,0,Math.PI*2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0,0,18,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
    if (caption) {
      ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#fff"; ctx.fillText(caption,80,154);
    }
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [icon, color, caption, selected, isLight, isOn, brightness, playing, active]);
  useEffect(() => () => { texture?.dispose(); }, [texture]);
  if (!texture) return null;
  return <sprite renderOrder={100} position={[0,.44,0]} scale={[.85,.94,1]}
    onClick={event => { event.stopPropagation(); if (!disabled) onSelect(device.id); }}>
    <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
  </sprite>;
}

function RoomMarker({ room, selected, disabled, onSelect }: {
  room: Room; selected: boolean; disabled: boolean; onSelect?: (id: string) => void;
}) {
  // A map pin is drawn directly on a Three.js sprite, avoiding nested React roots.
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 176;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (selected) {
      const glow = ctx.createRadialGradient(80, 76, 10, 80, 76, 67);
      glow.addColorStop(0, "rgba(251,191,36,.55)");
      glow.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 160, 160);
    }
    // Filled location pin with a circular cutout.
    ctx.beginPath();
    ctx.moveTo(80, 132);
    ctx.bezierCurveTo(68, 113, 43, 89, 43, 67);
    ctx.bezierCurveTo(43, 15, 117, 15, 117, 67);
    ctx.bezierCurveTo(117, 89, 92, 113, 80, 132);
    ctx.closePath();
    ctx.fillStyle = selected ? "#fbbf24" : "#ef4444";
    ctx.fill();
    ctx.strokeStyle = selected ? "#fff7ed" : "#fecaca";
    ctx.lineWidth = selected ? 6 : 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(80, 65, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#101b2d";
    ctx.fill();
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [selected]);
  useEffect(() => () => { texture?.dispose(); }, [texture]);
  if (!texture) return null;
  return <sprite renderOrder={100} position={[0, .49, 0]} scale={[.76, .84, 1]}
    onClick={event => { event.stopPropagation(); if (!disabled) onSelect?.(room.id); }}>
    <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
  </sprite>;
}

export default function ApartmentModel({ view, rooms, devices, lights, securityStates, mediaStates, climateStates, electricStates, selectedId, onSelect, reset, onClearSelection, selectedRoomId, onSelectRoom, placingRoom, onPlaceRoom, placingDevice, onPlaceDevice }: {
  view: "2d" | "3d"; rooms: Room[]; devices: Device[];
  lights: Record<string, LightState>; securityStates?: Record<string, { active: boolean }>; mediaStates?: Record<string, ModelMediaState>; climateStates?: Record<string, ModelClimateState>; electricStates?: Record<string, ModelElectricState>; selectedId: string | null;
  onSelect: (id: string) => void; reset: number; onClearSelection?: () => void;
  selectedRoomId?: string | null; onSelectRoom?: (id: string) => void; placingRoom?: boolean; onPlaceRoom?: (x: number, z: number) => void; placingDevice?: boolean; onPlaceDevice?: (x: number, z: number) => void;
}) {
  const top = view === "2d";
  const [panel, setPanel] = useState<"camera" | "walls" | "light" | null>(null);
  const panelClass = (active: boolean) => `min-h-10 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${active ? "border-sky-400/60 bg-sky-500/20 text-sky-100" : "border-white/15 bg-white/5 hover:bg-white/10"}`;
  const [legacy, setLegacy] = useState(false);
  const [lightingMode, setLightingMode] = useState<LightingMode>("day");
  const [shadows, setShadows] = useState(true);
  const [wallMode,setWallMode]=useState<WallMode>("auto");
  const [manual,setManual]=useState<Record<string,boolean>>({});
  const [visible,setVisible]=useState<Record<string,boolean>>({});
  const wallLabels:Record<WallMode,string>={auto:"Automatiskt",all:"Alla",outer:"Dölj ytterväggar",inner:"Dölj innerväggar",none:"Dölj alla",manual:"Manuellt"};
  const [cameraRequest, setCameraRequest] = useState<CameraRequest>({ view: "se", revision: 0 });
  const cameraLabels: Record<CameraView,string> = { nw:"Iso NV",ne:"Iso NÖ",sw:"Iso SV",se:"Iso SÖ",north:"Norr",south:"Söder",east:"Öster",west:"Väster" };
  return <div className="space-y-2">
    <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs text-slate-300">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><div className="font-semibold text-slate-100">{legacy ? "Tidigare STL-modell" : "Kville – SolidCraft V1.0"}</div><div className="mt-0.5 text-slate-400">{top ? "Planvy · 2D" : "Interaktiv modell · 3D"}</div></div>
        <button type="button" className="rounded-lg border border-white/15 px-3 py-2 hover:bg-white/10" onClick={() => setLegacy(value => !value)}>{legacy ? "Visa nya modellen" : "Visa tidigare modell"}</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!top && <button type="button" onClick={() => setPanel(panel === "camera" ? null : "camera")} aria-expanded={panel === "camera"} className={panelClass(panel === "camera")}>Kamera · {cameraLabels[cameraRequest.view]}</button>}
        {!legacy && <button type="button" onClick={() => setPanel(panel === "walls" ? null : "walls")} aria-expanded={panel === "walls"} className={panelClass(panel === "walls")}>Väggar · {wallLabels[wallMode]}</button>}
        {!top && <button type="button" onClick={() => setPanel(panel === "light" ? null : "light")} aria-expanded={panel === "light"} className={panelClass(panel === "light")}>Ljus · {lightingMode === "day" ? "Dagsljus" : lightingMode === "soft" ? "Studio" : "Kväll"}</button>}
        {!top && <button type="button" className={panelClass(false)} onClick={() => setCameraRequest(previous => ({ ...previous, revision: previous.revision + 1 }))}>Återställ vy</button>}
      </div>
      {!top && panel === "camera" && <div className="mt-3 border-t border-white/10 pt-3">
        <div className="mb-2 font-medium text-slate-200">Kameravinkel</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(Object.keys(cameraLabels) as CameraView[]).map(key => <button key={key} type="button" aria-pressed={cameraRequest.view === key} className={panelClass(cameraRequest.view === key)} onClick={() => setCameraRequest(previous => ({ view:key, revision:previous.revision+1 }))}>{cameraLabels[key]}</button>)}</div>
        <p className="mt-2 text-slate-400">Väderstreck enligt modellens koordinater.</p>
      </div>}
      {!legacy && panel === "walls" && <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{(Object.keys(wallLabels) as WallMode[]).map(mode => <button type="button" key={mode} aria-pressed={wallMode===mode} className={panelClass(wallMode===mode)} onClick={()=>{if(mode==="manual" && wallMode!=="manual")setManual({...visible});setWallMode(mode);}}>{wallLabels[mode]}</button>)}</div>
        <details className="rounded-lg border border-white/10 p-2"><summary className="cursor-pointer py-1">Individuella väggar</summary><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{wallNames.map(name=><label key={name} className="flex min-h-9 items-center gap-2"><input type="checkbox" className="accent-sky-400" checked={wallMode==="manual"?(manual[name]??true):(visible[name]??true)} onChange={event=>{setManual({...visible,...(wallMode==="manual"?manual:{}),[name]:event.target.checked});setWallMode("manual");}}/>{name}</label>)}</div></details>
      </div>}
      {!top && panel === "light" && <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{([ ["day","Dagsljus"], ["soft","Studioljus"], ["evening","Kvällsljus"] ] as const).map(([mode,label]) => <button key={mode} type="button" aria-pressed={lightingMode===mode} className={panelClass(lightingMode===mode)} onClick={()=>setLightingMode(mode)}>{label}</button>)}</div>
        <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="accent-sky-400" checked={shadows} onChange={event => setShadows(event.target.checked)} /> Realtidsskuggor</label>
      </div>}
    </div>
    <div className="h-[min(65svh,650px)] min-h-[320px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#101b2d]">
    <Canvas shadows={!top && shadows} key={`${view}-${reset}-${legacy}`} orthographic={top} camera={top ? { position: [0,22,.001], zoom: 1, near: .1, far: 100 } : { position: [12,15,17], fov: 48, near: .1, far: 100 }} gl={{ antialias: true }} onPointerMissed={() => { if (!placingRoom && !placingDevice) onClearSelection?.(); }}>
      {top && <FitTopCamera />}
      <color attach="background" args={["#101b2d"]} />
      <ModelLighting top={top} mode={lightingMode} shadows={shadows} />
      <gridHelper args={[20,20,"#334155","#1e293b"]} position={[0,-.025,0]} />
      <Suspense fallback={null}>{legacy ? parts.map(part => <Part key={part.file} {...part} top={top} />) : <KvilleModel top={top} mode={wallMode} manual={manual} onVisibility={setVisible} />}</Suspense>
      {placingRoom && top && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0,.16,0]} onClick={event => { event.stopPropagation(); onPlaceRoom?.(event.point.x, event.point.z); }}>
        <planeGeometry args={[200,200]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} />
      </mesh>}
      {placingDevice && top && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0,.24,0]} onClick={event => { event.stopPropagation(); onPlaceDevice?.(event.point.x, event.point.z); }}>
        <planeGeometry args={[200,200]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} />
      </mesh>}
      {rooms.map(room => <group key={room.id} position={[room.x,.19,room.z]}>
        <RoomMarker room={room} selected={selectedRoomId === room.id}
          disabled={!!(placingRoom || placingDevice)} onSelect={onSelectRoom} />
      </group>)}
      {devices.map(device => {
        const selected = device.id === selectedId;
        return <group key={device.id} position={[device.x,.09,device.z]}>
          {selected && <mesh position={[0,.035,0]} raycast={() => null}><cylinderGeometry args={[.31,.31,.012,32]} /><meshBasicMaterial color="#fde68a" depthTest={false} /></mesh>}
          <DeviceMarker device={device} lights={lights} securityStates={securityStates} mediaStates={mediaStates} climateStates={climateStates} electricStates={electricStates} selected={selected} disabled={!!(placingDevice || placingRoom)} onSelect={onSelect} />
        </group>;
      })}
      <OrbitControls makeDefault target={[0,top ? 0 : .8,0]} enableDamping minDistance={3} maxDistance={top ? 35 : 80} minZoom={.25} maxZoom={12} maxPolarAngle={top ? .001 : Math.PI / 2} enableRotate={!top} />
      {!top && <CameraController request={cameraRequest} />}
    </Canvas>
    </div>
  </div>;
}
