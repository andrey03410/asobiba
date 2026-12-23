import { DEMO_PORTRAITS, DEMO_POSTERS, type DemoPortrait, type DemoPoster, type LookId } from "../rules";

interface Person { bg: string; bg2: string; hair: string; hair2: string; cloth: string; acc: string }
interface Palette { line: string; lw: number; skin: string; shade: string; eye: string; white: string; a: Person; r: Person; y: Person }
const PALETTES: Record<LookId, Palette> = {
  holo: { line: "#07131f", lw: 0, skin: "#c9eef5", shade: "#8fcfdf", eye: "#062033", white: "#f4fdff",
    a: { bg: "#0f3550", bg2: "#17506f", hair: "#2fb3d3", hair2: "#1a7f9f", cloth: "#0c2a40", acc: "#ff8cc6" },
    r: { bg: "#112a4a", bg2: "#1c4270", hair: "#0a1a2c", hair2: "#1f4568", cloth: "#2a6f96", acc: "#ffd27a" },
    y: { bg: "#0c3a44", bg2: "#13565f", hair: "#e2fbff", hair2: "#a5dbe6", cloth: "#0b2230", acc: "#6fe3ff" } },
  manga: { line: "#111111", lw: 3.5, skin: "#ffffff", shade: "#d9d9d6", eye: "#111111", white: "#ffffff",
    a: { bg: "#ffffff", bg2: "#b9bab6", hair: "#111111", hair2: "#4a4a4a", cloth: "#ffffff", acc: "#d8232f" },
    r: { bg: "#e6e7e3", bg2: "#8f908c", hair: "#8b8c88", hair2: "#5d5e5a", cloth: "#111111", acc: "#d8232f" },
    y: { bg: "#ffffff", bg2: "#c9cac6", hair: "#ffffff", hair2: "#d0d1cd", cloth: "#6f706c", acc: "#d8232f" } },
  sakura: { line: "#4a2238", lw: 0, skin: "#fdeadf", shade: "#f0c6b8", eye: "#3b1f33", white: "#ffffff",
    a: { bg: "#f2b9c6", bg2: "#f8d3da", hair: "#8a3f58", hair2: "#6a2b43", cloth: "#fff6f4", acc: "#c23a68" },
    r: { bg: "#c9bfdc", bg2: "#ded6ea", hair: "#352f50", hair2: "#524a76", cloth: "#5d4a7a", acc: "#e6b34d" },
    y: { bg: "#f0d6b4", bg2: "#f8e7cf", hair: "#f3ecef", hair2: "#d3c2cc", cloth: "#7d3350", acc: "#8a6414" } },
  arcade: { line: "#1b1b4b", lw: 4, skin: "#ffe3cf", shade: "#f2b99b", eye: "#1b1b4b", white: "#ffffff",
    a: { bg: "#ffd43b", bg2: "#ffe583", hair: "#d11f3a", hair2: "#9c1230", cloth: "#ffffff", acc: "#1f55c4" },
    r: { bg: "#7fcfff", bg2: "#b5e4ff", hair: "#1b1b4b", hair2: "#3a4478", cloth: "#1f55c4", acc: "#ffd43b" },
    y: { bg: "#8fd48a", bg2: "#bdeab9", hair: "#fff3b8", hair2: "#e8c95a", cloth: "#17703a", acc: "#d11f3a" } },
  matsuri: { line: "#2a0a14", lw: 0, skin: "#ffe2c4", shade: "#eeb286", eye: "#2a0a14", white: "#fff8ec",
    a: { bg: "#8f2430", bg2: "#b93a35", hair: "#2a0a14", hair2: "#571a28", cloth: "#fff1dc", acc: "#ffc24a" },
    r: { bg: "#3b2456", bg2: "#583a78", hair: "#ffc98a", hair2: "#d08a4a", cloth: "#1c1030", acc: "#ff7d5e" },
    y: { bg: "#1f4a52", bg2: "#2f6b70", hair: "#f6ece6", hair2: "#cdb5ac", cloth: "#a5321f", acc: "#ffc24a" } },
};

/** Ink has no hue: people differ by tone. */
const MANGA_HAIR = [["#ffffff", "#d0d1cd"], ["#4a4a4a", "#222222"], ["#cfd0cb", "#8b8c88"]];

function turnHue(hex: string, degrees: number): string {
  if (!degrees) return hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d < .02) return hex;
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = ((max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + degrees) % 360;
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round((l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function demoPortraitSvg(id: DemoPortrait, look: LookId): string {
  const index = DEMO_PORTRAITS.indexOf(id), kind = (["a", "r", "y"] as const)[index % 3]!, group = Math.floor(index / 3), turn = [0, 62, 322, 112][group]!;
  const p = PALETTES[look];
  const c = Object.fromEntries(Object.entries(p[kind]).map(([k, v]) => [k, turnHue(v, look === "manga" ? 0 : turn)])) as unknown as Person;
  if (look === "manga" && group) [c.hair, c.hair2] = MANGA_HAIR[(group + index) % 3] as [string, string];
  const s = p.lw ? `stroke="${p.line}" stroke-width="${p.lw}" stroke-linejoin="round" stroke-linecap="round"` : "";
  let dots = `<circle cx="${kind === "r" ? 205 : 105}" cy="150" r="135" fill="${c.bg2}"/>`;
  if (look === "manga") {
    dots = "";
    for (let y = 0; y < 15; y++) for (let x = 0; x < 16; x++) dots += `<circle cx="${x * 20 + (y % 2) * 10}" cy="${y * 17}" r="${(7.2 - y * .45).toFixed(1)}" fill="${c.bg2}"/>`;
  }
  const narrow = kind === "r";
  const eyes = [118, 182].map((x, i) => { const right = i === 1, h = narrow ? 9 : 14; return `<ellipse cx="${x}" cy="192" rx="${narrow ? 10 : 11}" ry="${h}" fill="${p.eye}"/><circle cx="${x - 3}" cy="${narrow ? 189 : 186}" r="3.6" fill="${p.white}"/><circle cx="${x + 4}" cy="${narrow ? 195 : 199}" r="2" fill="${p.white}"/>`
    + `<path d="M${x - 15} ${190 - h * .55 + (right ? 0 : 3)} Q${x} ${180 - h * .55} ${x + 15} ${190 - h * .55 + (right ? 3 : 0)}" fill="none" stroke="${p.eye}" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="M${x - 13} ${narrow ? (right ? 166 : 174) : 164} Q${x} ${narrow ? 166 : 158} ${x + 13} ${narrow ? (right ? 170 : 162) : 164}" fill="none" stroke="${c.hair2}" stroke-width="3.4" stroke-linecap="round"/>`; }).join("");
  const face = `<path d="M92 172 C90 222 124 254 150 262 C176 254 210 222 208 172 C206 104 94 104 92 172Z" fill="${p.skin}" ${s}/>`;
  const neck = `<path d="M130 236 L130 292 L150 322 L170 292 L170 236Z" fill="${p.shade}" ${s}/>`;
  const mouth = narrow ? `<path d="M140 234 L162 231" stroke="${p.eye}" stroke-width="3.2" stroke-linecap="round"/>` : `<path d="M139 230 Q150 239 161 230" fill="none" stroke="${p.eye}" stroke-width="3.2" stroke-linecap="round"/>`;
  const nose = `<path d="M150 208 L147 214" stroke="${p.shade}" stroke-width="3" stroke-linecap="round"/>`;
  let back: string, body: string, front: string;
  if (kind === "a") {
    back = `<path d="M150 72 C70 72 62 140 66 200 C70 270 44 330 30 400 L112 400 L112 250 L188 250 L188 400 L270 400 C256 330 230 270 234 200 C238 140 230 72 150 72Z" fill="${c.hair2}" ${s}/>`;
    body = `<path d="M28 400 C36 328 92 302 130 290 L150 324 L170 290 C208 302 264 328 272 400Z" fill="${c.cloth}" ${s}/><path d="M130 290 L112 322 L150 350 L188 322 L170 290 L150 324Z" fill="${c.acc}" ${s}/>`;
    front = `<path d="M150 78 C76 78 72 150 76 262 C92 240 94 206 97 182 C116 172 134 150 142 118 C152 150 186 172 204 180 C206 206 210 240 224 262 C228 150 224 78 150 78Z" fill="${c.hair}" ${s}/><path d="M196 96 L236 78 L230 112 L250 128 L206 122Z" fill="${c.acc}" ${s}/>`;
  } else if (kind === "r") {
    body = `<path d="M22 400 C30 330 88 306 120 292 L150 340 L180 292 C212 306 270 330 278 400Z" fill="${c.cloth}" ${s}/><path d="M120 292 L104 262 L92 326 L146 392 L150 340Z" fill="${c.hair2}" ${s}/><path d="M180 292 L196 262 L208 326 L154 392 L150 340Z" fill="${c.hair2}" ${s}/><circle cx="206" cy="352" r="8" fill="${c.acc}" ${s}/>`;
    back = `<path d="M84 200 L70 160 L86 110 L150 74 L214 110 L230 160 L216 200Z" fill="${c.hair2}" ${s}/>`;
    front = `<path d="M88 206 L62 172 L78 160 L56 122 L88 122 L84 82 L120 96 L136 54 L164 86 L200 62 L204 98 L242 98 L226 132 L248 158 L220 166 L212 206 C210 184 206 168 196 154 L184 178 L168 140 L150 180 L134 142 L114 178 L106 152 C96 168 90 186 88 206Z" fill="${c.hair}" ${s}/>`;
  } else {
    // The tail hangs behind the shoulder.
    back = `<path d="M196 116 C262 128 276 216 258 330 C250 346 236 344 234 326 C238 260 226 208 190 190Z" fill="${c.hair}" ${s}/><path d="M212 118 L236 112 L242 136 L216 144Z" fill="${c.acc}" ${s}/><path d="M150 74 C80 74 72 140 78 210 L222 210 C228 140 220 74 150 74Z" fill="${c.hair2}" ${s}/>`;
    body = `<path d="M24 400 C32 330 90 304 130 290 L150 324 L170 290 C210 304 268 330 276 400Z" fill="${c.cloth}" ${s}/><path d="M130 290 L150 324 L170 290 L186 306 L150 392 L114 306Z" fill="${p.white}" ${s}/><path d="M144 330 L156 330 L162 380 L150 396 L138 380Z" fill="${c.acc}" ${s}/>`;
    front = `<path d="M86 214 C68 120 92 78 150 78 C208 78 232 120 214 214 C210 176 190 146 156 118 C124 146 92 172 86 214Z" fill="${c.hair}" ${s}/><g fill="none" stroke="${look === "holo" ? c.acc : p.eye}" stroke-width="4"><rect x="98" y="176" width="42" height="32" rx="11"/><rect x="160" y="176" width="42" height="32" rx="11"/><path d="M140 188 Q150 182 160 188"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="600" height="800"><rect width="300" height="400" fill="${c.bg}"/>${dots}${back}${neck}${body}${face}${nose}${mouth}${eyes}${front}</svg>`;
}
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
