import { MENU_CSS } from "./css-menu";
import { ARCADE_SCENERY, MATSURI_SCENERY } from "./css-scenery";

/** Class names start with `srt`: the looks were born in the sorting game. Every game takes a copy with its own prefix. */
const named = (css: string, prefix: string) => (prefix === "srt" ? css : css.replaceAll("srt", prefix));
const face = (family: string, file: string, weight: number) => `@font-face{font-family:"${family}";src:url("/fonts/sorting/${file}.woff2") format("woff2");font-weight:${weight};font-style:normal;font-display:swap}`;

const ROOT = `${face("Douga Rubik", "rubik-700", 700)}
${face("Douga Oswald", "oswald-700", 700)}
${face("Douga Cormorant Garamond", "cormorant-garamond-700", 700)}
${face("Handjet", "handjet-600", 700)}
${face("Dela Gothic One", "dela-gothic-one", 700)}
${face("Douga Manrope", "manrope-500", 500)}
${face("Douga Manrope", "manrope-700", 700)}
.srt{position:relative;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;isolation:isolate;background:var(--bg);color:var(--ink);font-family:"Douga Manrope",system-ui,sans-serif;font-weight:500;line-height:1.3;text-align:left}
.srt *{box-sizing:border-box}
.srt h1,.srt h2,.srt h3,.srt p,.srt ul,.srt figure{margin:0;padding:0}
.srt ul{list-style:none}
.srt button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.srt button:disabled{cursor:default}
.srt button:focus-visible{outline:4px solid var(--ink);outline-offset:3px}
.srt-screen{min-height:320px}
.srt-fit,.srt-backdrop{position:absolute;inset:0}
.srt-backdrop{z-index:-1;overflow:hidden;pointer-events:none}
.srt-own-bg{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.28}
.srt-canvas{position:absolute;left:50%;top:50%;transform-origin:50% 50%}
.srt-tv{position:relative;width:1280px;height:720px;padding:36px 56px;display:flex;flex-direction:column;justify-content:space-between}
.srt-icon{flex:none;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;object-fit:contain}
.srt h1,.srt h2,.srt h3,.srt-main,.srt-count,.srt-cat,.srt-tier>b,.srt-countdown b,.srt-digit,.srt-slot strong{font-family:var(--head),"Douga Manrope",sans-serif;font-weight:700}
.srt-manga h1,.srt-manga h2,.srt-manga h3,.srt-manga .srt-main,.srt-manga .srt-cat,.srt-manga .srt-tier>b,.srt-manga .srt-slot strong{text-transform:uppercase}
`;
const BUTTONS = `/* Buttons */
.srt-controls{position:absolute;right:56px;bottom:36px;display:flex;align-items:center;gap:18px}
.srt-hint{font-size:21px;color:var(--muted)}
.srt-main{min-height:60px;padding:0 40px;border:0;background:var(--accent)}
.srt .srt-main{font-size:calc(26px*var(--size));color:var(--on-accent);font-family:var(--head),"Douga Manrope",sans-serif;font-weight:700}
.srt-main:hover:not(:disabled){filter:brightness(1.08)}
.srt-main:active:not(:disabled){transform:translateY(2px)}
.srt .srt-main:disabled{background:color-mix(in srgb,var(--muted) 24%,var(--bg));color:var(--muted)}
.srt-holo .srt-main{clip-path:polygon(16px 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%,0 16px)}
.srt-manga .srt-main{border:5px solid var(--line);box-shadow:6px 6px 0 var(--line)}
.srt-sakura .srt-main{border-radius:999px}
.srt-quiet{min-height:44px;padding:0 18px;border:0;background:color-mix(in srgb,var(--panel) 88%,transparent)}
.srt .srt-quiet{font-size:18px;color:var(--muted);font-weight:700}
.srt .srt-quiet:hover:not(:disabled){color:var(--ink)}
.srt-manga .srt-quiet{border:3px solid var(--line)}
.srt-sakura .srt-quiet{border-radius:999px}
.srt-holo button:focus-visible{outline-offset:-5px;outline-color:#fff}
.srt-holo .srt-main:focus-visible,.srt-manga .srt-main:focus-visible{outline-color:var(--on-accent);outline-offset:-10px;outline-width:3px}
`;
const SHEET = `.k-top{position:absolute;z-index:4;right:6px;top:7px;display:flex}
.k-top button{width:40px;height:44px;padding:0;display:grid;place-items:center;border:0;background:none;color:var(--ink);opacity:.62;transition:opacity .2s}
.k-top button:active{opacity:1}
.k-top svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.k-top [data-sheet] svg{width:24px;height:24px;stroke-width:3.6}
.srt-phone .srt-phone-head{padding-right:76px}
.srt-phone .srt-hand>.srt-main{margin-top:auto}
.is-full .k-full{display:none}.is-full .k-top button{opacity:.26}
.srt-phone.is-full .srt-phone-head{padding-right:32px}
.k-shade{position:absolute;z-index:5;inset:0;padding:0;border:0;background:color-mix(in srgb,#000 55%,transparent);opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s .2s}
.k-sheet{position:absolute;z-index:6;left:0;right:0;bottom:0;padding:20px 16px 22px;display:grid;gap:8px;background:var(--panel);color:var(--ink);border-top:2px solid var(--line);border-radius:20px 20px 0 0;transform:translateY(102%);visibility:hidden;transition:transform .26s cubic-bezier(.2,.8,.3,1),visibility 0s .26s}
.has-sheet .k-shade{opacity:1;visibility:visible;transition-delay:0s}
.has-sheet .k-sheet{transform:none;visibility:visible;transition-delay:0s}
.k-sheet h2{margin:0 0 4px;font-size:calc(24px*var(--size));line-height:1.15}
.k-sheet p{margin:0 0 6px;font-size:16px;line-height:1.4;color:var(--muted)}
.k-sheet button{min-height:54px;padding:0 16px;display:flex;align-items:center;gap:14px;border:0;border-radius:12px;background:color-mix(in srgb,var(--ink) 8%,transparent);font-size:18px;font-weight:700;text-align:left}
.k-sheet svg{flex:none;width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.srt-manga .k-sheet,.srt-arcade .k-sheet{border-radius:0;border-top-width:5px}.srt-manga .k-sheet button,.srt-arcade .k-sheet button{border-radius:0}
.srt-holo .k-sheet,.srt-holo .k-sheet button{border-radius:3px}
@media(prefers-reduced-motion:reduce){.k-sheet,.k-shade,.k-top button{transition:none}}`;
const SCENERY = `/* Backgrounds */
.srt-floor{position:absolute;left:-50%;right:-50%;bottom:0;height:42%;transform:perspective(420px) rotateX(62deg);transform-origin:50% 100%;background-image:repeating-linear-gradient(0deg,rgba(111,227,255,.3) 0 2px,transparent 2px 64px),repeating-linear-gradient(90deg,rgba(111,227,255,.22) 0 2px,transparent 2px 64px);animation:srt-floor 3.2s linear infinite}
.srt-haze{position:absolute;left:0;right:0;bottom:24%;height:22%;background:linear-gradient(var(--bg),rgba(6,12,22,0))}
.srt-speed{position:absolute;inset:-60%;background:repeating-conic-gradient(from 0deg at 45% 50%,rgba(17,17,17,.13) 0deg .7deg,transparent .7deg 4.2deg);animation:srt-speed .5s steps(2) infinite}
.srt-tone{position:absolute;right:0;bottom:0;width:50%;height:30%;background-image:radial-gradient(#d3d4cf 28%,transparent 30%);background-size:14px 14px;clip-path:polygon(100% 0,100% 100%,0 100%)}
.srt-moon{position:absolute;right:-12%;top:-28vmin;width:min(50vw,110vh);aspect-ratio:1;border-radius:50%;background:#fdf3f1}
.srt-petal{position:absolute;top:-8%;border-radius:80% 0 80% 0;background:#eb9db2;animation:srt-petal 18s linear infinite}
@keyframes srt-scan{from{transform:translateY(-10px)}to{transform:translateY(560px)}}
@keyframes srt-nod{50%{transform:rotate(var(--r)) translateY(-7px)}}
@keyframes srt-sway{50%{transform:translateY(-8px)}}
@keyframes srt-rise{from{opacity:0;transform:translateY(36px)}}
@keyframes srt-in{from{opacity:0;transform:translateX(24px)}}
@keyframes srt-pop{from{transform:scale(1.18)}}
@keyframes srt-think{50%{opacity:.35}}
@keyframes srt-beat{50%{transform:scale(1.35)}}
@keyframes srt-count{from{opacity:0;transform:scale(1.7)}35%{opacity:1}}
@keyframes srt-floor{to{background-position:0 64px}}
@keyframes srt-speed{to{transform:rotate(1.6deg)}}
@keyframes srt-petal{to{transform:translate(-22vw,118vh) rotate(420deg)}}
@media (prefers-reduced-motion:reduce){.srt *,.srt *::before,.srt *::after{animation:none!important;transition:none!important}.srt-petal{top:20%!important;opacity:.5}.srt-holo .srt-portrait-in::after{display:none}}`;

/** Fonts, the root of a look, the 1280×720 canvas and the reset. */
export const rootCss = (prefix: string) => named(ROOT, prefix);
export const buttonsCss = (prefix: string) => named(BUTTONS, prefix);
/** Living backgrounds and their keyframes. */
export const sceneryCss = (prefix: string) => named(SCENERY, prefix);
export const arcadeSceneryCss = (prefix: string) => named(ARCADE_SCENERY, prefix);
export const matsuriSceneryCss = (prefix: string) => named(MATSURI_SCENERY, prefix);
/** The host's side menu, its handle, the undo toast and the pause. */
export const menuCss = (prefix: string) => named(MENU_CSS, prefix);
/** The phone sheet behind the dots. */
export const sheetCss = (prefix: string) => named(SHEET, prefix);
