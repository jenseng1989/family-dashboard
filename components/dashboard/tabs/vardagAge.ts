export function stockholmDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get = (type:string) => parts.find(p=>p.type===type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function ageOf(birthday?:string, today=stockholmDate()):number|null {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday) || birthday>today) return null;
  const date = new Date(birthday+"T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==birthday) return null;
  const [y,m,d]=today.split("-").map(Number), [by,bm,bd]=birthday.split("-").map(Number);
  return y-by-(m<bm||(m===bm&&d<bd)?1:0);
}
export function ageFits(age:number|null, item:{min_age:number;max_age:number|null}):boolean {
  return age!==null && age>=item.min_age && (item.max_age===null||age<=item.max_age);
}
export function ageFocus(age:number|null):string {
  if(age===null)return "Födelsedatum saknas eller är ogiltigt. Alla åldrar visas.";
  if(age<1)return "Inga rekommenderade sysslor ännu. Lek och gemenskap räcker gott.";
  if(age<=2)return "Lekfull delaktighet tillsammans med en vuxen.";
  if(age<=4)return "Enkla vardagssysslor med stöd.";
  if(age<=6)return "Små egna ansvarsområden med stöd.";
  if(age<=9)return "Regelbundna hushållssysslor.";
  if(age<=12)return "Ökat självständigt ansvar.";
  if(age<=15)return "Planering och hushållsansvar.";
  if(age<=18)return "Förberedelse för vuxenlivet.";
  return "Anpassa uppdragen efter individens behov.";
}
