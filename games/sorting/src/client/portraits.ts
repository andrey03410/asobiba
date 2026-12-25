import { DEMO_PORTRAITS, DEMO_POSTERS, type DemoPortrait, type DemoPoster, type LookId } from "../rules";
import { portraitSvg } from "@asobiba/looks";

export const demoPortraitSvg = (id: DemoPortrait, look: LookId) => portraitSvg(DEMO_PORTRAITS.indexOf(id), look);
const POSTERS: Record<DemoPoster, { name: string[]; bg: string; mid: string; light: string; art: string }> = {
  tide: { name: ["ГОРОД НАД", "ПРИЛИВОМ"], bg: "#123a5c", mid: "#2f7fa6", light: "#f3e6c4", art: '<circle cx="205" cy="150" r="52" fill="#f3e6c4"/><path d="M40 330V210h40v-60h36v60h28v-96h44v96h30v-40h42v160z" fill="#0b2540"/>' },
  beacon: { name: ["ПОСЛЕДНИЙ", "МАЯК"], bg: "#2b1b45", mid: "#6b3f7d", light: "#ffd98a", art: '<path d="M150 120L10 70v90zM150 120L290 60v80z" fill="#ffd98a" opacity=".6"/><path d="M128 330l10-190h24l10 190z" fill="#fff4e0"/><path d="M132 140h36v-26h-36z" fill="#c9432f"/>' },
  midnight: { name: ["КЛИНОК", "ПОЛУНОЧИ"], bg: "#14141c", mid: "#8d1f2d", light: "#f1f1f4", art: '<circle cx="150" cy="190" r="92" fill="#8d1f2d"/><path d="M236 84L96 300l-14-8L222 76z" fill="#f1f1f4"/><path d="M92 262l34 22-8 12-34-22z" fill="#d9a441"/>' },
  orbit: { name: ["ПИСЬМА", "С ОРБИТЫ"], bg: "#0f2f3f", mid: "#e07a4b", light: "#fdf3df", art: '<circle cx="150" cy="200" r="66" fill="#e07a4b"/><ellipse cx="150" cy="200" rx="122" ry="30" fill="none" stroke="#fdf3df" stroke-width="7" transform="rotate(-18 150 200)"/><path d="M212 112h48v32h-48zl24 18 24-18" fill="#fdf3df" stroke="#0f2f3f" stroke-width="4"/>' },
  teahouse: { name: ["ЧАЙНАЯ", "У МОСТА"], bg: "#33513a", mid: "#a9c18a", light: "#fbf4e2", art: '<path d="M20 310q130-120 260 0v20q-130-110-260 0z" fill="#7b2d26"/><path d="M84 190h132l24-34H60zM100 190v64h100v-64z" fill="#fbf4e2"/><path d="M130 130q-12-18 0-34M160 130q-12-18 0-34" fill="none" stroke="#a9c18a" stroke-width="7"/>' },
  lanterns: { name: ["НОЧЬ", "ФОНАРЕЙ"], bg: "#3a1020", mid: "#c2412c", light: "#ffe6b0", art: '<path d="M0 90q150 70 300 0" fill="none" stroke="#ffe6b0" stroke-width="4"/><g fill="#ff9a4a"><ellipse cx="70" cy="170" rx="34" ry="44"/><ellipse cx="150" cy="215" rx="42" ry="54"/><ellipse cx="232" cy="168" rx="34" ry="44"/></g>' },
  glacier: { name: ["ЛЕДНИК", "НОМЕР СЕМЬ"], bg: "#1b4b63", mid: "#7fc4d6", light: "#f3fbff", art: '<path d="M0 330L80 130l52 90 46-120 122 230z" fill="#f3fbff"/><path d="M80 130l-26 66 30 22zM178 100l-24 62 40 34z" fill="#a9dbe8"/>' },
  octopus: { name: ["КАФЕ", "«ОСЬМИНОГ»"], bg: "#5b2a5e", mid: "#e2738f", light: "#fff0f2", art: '<circle cx="150" cy="170" r="72" fill="#e2738f"/><path d="M84 200q-30 90-54 80M120 236q-10 70-34 84M180 236q10 70 34 84M216 200q30 90 54 80" fill="none" stroke="#e2738f" stroke-width="24" stroke-linecap="round"/><circle cx="126" cy="166" r="11" fill="#fff0f2"/><circle cx="174" cy="166" r="11" fill="#fff0f2"/>' },
  northline: { name: ["СЕВЕРНАЯ", "ЛИНИЯ"], bg: "#20303a", mid: "#52707c", light: "#ffd86b", art: '<path d="M96 330L142 90h16l46 240z" fill="#52707c"/><path d="M146 110h8v30h-8zM144 170h12v40h-12zM142 244h16v56h-16z" fill="#ffd86b"/><circle cx="222" cy="104" r="26" fill="#ffd86b"/>' },
  clockbirds: { name: ["САД", "МЕХАНИЧЕСКИХ", "ПТИЦ"], bg: "#7a4b22", mid: "#d99b45", light: "#fff3d6", art: '<circle cx="120" cy="220" r="56" fill="none" stroke="#fff3d6" stroke-width="16" stroke-dasharray="18 11"/><path d="M160 190q40-70 100-60-20 20-30 50-20 40-70 40zM250 132l28 4-22 14z" fill="#d99b45"/>' },
};
/** A 2:3 cover with a thin frame and lettering at both edges: any crop would be seen at once. */
function demoPosterSvg(id: DemoPoster): string {
  const p = POSTERS[id], text = 'font-family="Manrope, Douga Manrope, Arial, sans-serif" font-weight="700" text-anchor="middle"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450" width="600" height="900"><rect width="300" height="450" fill="${p.bg}"/><rect y="330" width="300" height="120" fill="${p.mid}"/>${p.art}<rect x="5" y="5" width="290" height="440" fill="none" stroke="${p.light}" stroke-width="3"/><text x="150" y="32" ${text} font-size="13" letter-spacing="4" fill="${p.light}">СТУДИЯ АСОБИ</text>${p.name.map((line, i) => `<text x="150" y="${(p.name.length === 3 ? 362 : 376) + i * 32}" ${text} font-size="${line.length > 10 ? 27 : 32}" fill="${p.light}" stroke="${p.bg}" stroke-width="6" paint-order="stroke">${line}</text>`).join("")}</svg>`;
}
const isPoster = (id: DemoPortrait | DemoPoster): id is DemoPoster => (DEMO_POSTERS as readonly string[]).includes(id);
const cache = new Map<string, string>();
export function demoPortraitUri(id: DemoPortrait | DemoPoster, look: LookId): string {
  const key = `${id}:${look}`;
  let uri = cache.get(key);
  if (!uri) cache.set(key, uri = `data:image/svg+xml,${encodeURIComponent(isPoster(id) ? demoPosterSvg(id) : demoPortraitSvg(id, look))}`);
  return uri;
}
