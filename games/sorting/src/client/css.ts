/** The root colour douga paints under every video. The live background of a look must show instead. */
export const DOUGA_ROOT_COLOR = "#080c14";
const rgb = [1, 3, 5].map((i) => parseInt(DOUGA_ROOT_COLOR.slice(i, i + 2), 16)).join(", ");

const face = (family: string, file: string, weight: number) => `@font-face{font-family:"${family}";src:url("/fonts/sorting/${file}.woff2") format("woff2");font-weight:${weight};font-style:normal;font-display:swap}`;

export const SORTING_CSS = `
${face("Douga Rubik", "rubik-700", 700)}
${face("Douga Oswald", "oswald-700", 700)}
${face("Douga Cormorant Garamond", "cormorant-garamond-700", 700)}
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
.srt [data-douga-interactive] [style*="rgb(${rgb})"]{background:transparent!important}
.srt-fit,.srt-plan,.srt-backdrop{position:absolute;inset:0}
.srt-backdrop{z-index:-1;overflow:hidden;pointer-events:none}
.srt-own-bg{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.28}
.srt-canvas{position:absolute;left:50%;top:50%;transform-origin:50% 50%}
.srt-tv{position:relative;width:1280px;height:720px;padding:36px 56px;display:flex;flex-direction:column;justify-content:space-between}
.srt-icon{flex:none;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;object-fit:contain}
.srt h1,.srt h2,.srt h3,.srt-main,.srt-count,.srt-cat,.srt-tier>b,.srt-countdown b,.srt-digit,.srt-slot strong{font-family:var(--head),"Douga Manrope",sans-serif;font-weight:700}
.srt-manga h1,.srt-manga h2,.srt-manga h3,.srt-manga .srt-main,.srt-manga .srt-cat,.srt-manga .srt-tier>b,.srt-manga .srt-slot strong{text-transform:uppercase}

/* Head */
.srt-head{display:flex;align-items:center;gap:32px;height:56px;flex:none}
.srt-head h1{font-size:calc(40px*var(--size));line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 0 auto;max-width:560px}
.srt-legend{min-width:0;display:flex;gap:8px 20px;flex-wrap:wrap;max-height:56px;overflow:hidden;font-weight:700;font-size:19px}
.srt-legend:has(:nth-child(6)){font-size:14px;line-height:18px;gap:1px 14px}
.srt-legend li{display:flex;align-items:center;gap:7px;color:var(--tone)}
.srt-count{margin-left:auto;display:flex;gap:24px;flex:none;font-size:calc(28px*var(--size));color:var(--muted);font-variant-numeric:tabular-nums lining-nums;white-space:nowrap}
.srt-clock{color:var(--accent);font-variant-numeric:tabular-nums lining-nums}

/* Portraits */
.srt-portrait{position:relative;width:100%;height:100%}
.srt-portrait-in{position:relative;width:100%;height:100%;overflow:hidden;background:var(--panel)}
.srt-portrait img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 30%}
.srt-portrait img.srt-blur{position:absolute;inset:-12%;width:124%;height:124%;max-width:none;filter:blur(18px);opacity:.8}
.srt-portrait img.srt-whole{position:absolute;inset:0;object-fit:contain;object-position:50% 50%}
.srt-letter{position:absolute;inset:0;display:grid;place-items:center;font:700 80px var(--head);color:var(--muted)}
.srt-holo .srt-portrait{--c:9%;padding:2px;background:var(--accent);clip-path:polygon(var(--c) 0,100% 0,100% calc(100% - 22px),calc(100% - 22px) 100%,0 100%,0 22px)}
.srt-holo .srt-portrait-in{clip-path:inherit}
.srt-holo .srt-portrait-in::before{content:"";position:absolute;z-index:1;inset:0;background:repeating-linear-gradient(0deg,rgba(6,12,22,.2) 0 1px,transparent 1px 4px)}
.srt-holo .srt-screen-only,.srt-holo .srt-portrait-in::after{content:"";position:absolute;z-index:2;left:0;right:0;top:0;height:3px;background:#d8f8ff;box-shadow:0 0 22px 7px rgba(111,227,255,.55);animation:srt-scan 3.6s linear calc(var(--i)*-1.1s) infinite}
.srt-manga .srt-portrait{border:5px solid var(--line);background:#fff;box-shadow:10px 10px 0 var(--line);--r:-2.2deg;transform:rotate(var(--r));animation:srt-nod 3.4s ease-in-out calc(var(--i)*-.9s) infinite}
.srt-manga :nth-child(2 of .srt-card)>.srt-portrait,.srt-manga .srt-leader:nth-child(even) .srt-portrait{--r:1.4deg}
.srt-manga :nth-child(3 of .srt-card)>.srt-portrait{--r:2.6deg}
.srt-sakura .srt-portrait{border:7px solid var(--panel);border-radius:999px 999px 20px 20px;overflow:hidden;box-shadow:0 18px 44px rgba(122,44,76,.26);animation:srt-sway 6s ease-in-out calc(var(--i)*-1.7s) infinite}
.srt .srt-portrait.is-poster,.srt .srt-pick .srt-portrait.is-poster,.srt .srt-portrait.is-poster .srt-portrait-in{clip-path:none;border-radius:0}
.srt.srt-sakura .srt-portrait.is-poster,.srt.srt-sakura .srt-pick .srt-portrait.is-poster{border-radius:6px}
.srt-thumb{flex:none;width:72px;height:72px;object-fit:cover;object-position:50% 28%;background:var(--panel)}
.srt-holo .srt-thumb{clip-path:polygon(14% 0,100% 0,100% 86%,86% 100%,0 100%,0 14%)}
.srt-manga .srt-thumb{border:3px solid var(--line)}
.srt-sakura .srt-thumb{border-radius:50%}
.srt .srt-thumb.is-poster{object-fit:contain;object-position:50% 50%;clip-path:none;border-radius:0;border:0;background:none}

/* TV: choice */
.srt-cards{--w:240px;display:flex;justify-content:center;gap:40px}
.srt-cards[data-count="4"]{--w:218px;gap:32px}
.srt-cards[data-count="5"]{--w:190px;gap:26px}
.srt-cards[data-count="6"]{--w:164px;gap:20px}
.srt-cards[data-count="1"]{--w:285px}
.srt-card{display:flex;flex-direction:column;align-items:center;width:calc(var(--w) + 70px);text-align:center;animation:srt-rise .6s cubic-bezier(.2,.8,.3,1) calc(var(--i)*.13s) both}
.srt-cards[data-count="4"] .srt-card{width:268px}.srt-cards[data-count="5"] .srt-card{width:212px}.srt-cards[data-count="6"] .srt-card{width:178px}
.srt-card>.srt-portrait{width:var(--w);height:calc(var(--w)*1.325);flex:none}
.srt-card h2{margin-top:18px;font-size:calc(30px*var(--size));line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;max-width:100%}
.srt-card.is-bare h2{-webkit-line-clamp:3}
.srt-card:has(.is-poster) h2{font-size:calc(24px*var(--size))}
.srt-cards:is([data-count="5"],[data-count="6"]) .srt-card:has(.is-poster) h2{font-size:calc(19px*var(--size))}
.srt-card p{font-size:21px;color:var(--muted);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.srt-cards[data-count="4"] h2{font-size:calc(26px*var(--size))}
.srt-cards[data-count="5"] h2,.srt-cards[data-count="6"] h2{font-size:calc(24px*var(--size))}
.srt-cards[data-count="5"] p,.srt-cards[data-count="6"] p{font-size:18px}
.srt-bottom{min-height:56px;display:flex;justify-content:center;padding-inline:185px}
.srt-ready{display:flex;justify-content:center;gap:14px;flex-wrap:wrap}
.srt-ready li{display:flex;align-items:center;gap:10px;height:56px;padding:0 20px;font-weight:700;font-size:21px;background:var(--panel);transition:background .3s,color .3s}
.srt-ready li span{max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srt-ready small{font-size:inherit;font-weight:500}
.srt-ready .is-ready{background:var(--accent);color:var(--on-accent);animation:srt-pop .4s cubic-bezier(.2,1.6,.4,1)}
.srt-ready .is-ready small{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.srt-ready .is-away{color:var(--muted)}
.srt-ready svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;flex:none}
.srt-ready svg.srt-dots{fill:currentColor;stroke:none;animation:srt-think 1.4s ease-in-out infinite}
.srt-many{gap:8px}.srt-many li{height:38px;padding:0 14px;font-size:17px;gap:8px}.srt-many li span{max-width:120px}.srt-many svg{width:18px;height:18px}
.srt-holo .srt-ready li,.srt-holo .srt-quiet,.srt-holo .srt-pill{clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}
.srt-manga .srt-ready li,.srt-manga .srt-pill{border:3px solid var(--line)}
.srt-sakura .srt-ready li,.srt-sakura .srt-pill{border-radius:999px}
.srt-countdown{position:absolute;inset:0;display:grid;place-items:center;background:color-mix(in srgb,var(--bg) 62%,transparent)}
.srt-countdown b{font-size:360px;line-height:1;color:var(--accent);font-variant-numeric:lining-nums;animation:srt-count .9s cubic-bezier(.2,.8,.3,1) both}
.srt-manga .srt-countdown b{-webkit-text-stroke:10px var(--line);paint-order:stroke fill}

/* Buttons */
.srt-controls{position:absolute;right:56px;bottom:30px;display:flex;align-items:center;gap:18px}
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

/* Table */
.srt-area{position:absolute;left:56px;right:56px;top:112px;bottom:108px;display:flex;flex-direction:column;justify-content:center;animation:srt-rise .5s cubic-bezier(.2,.8,.3,1) both}
.srt-area-tall{bottom:36px}
.srt-table{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;background:var(--panel);overflow:clip}
.srt-holo .srt-table{border-radius:4px}.srt-manga .srt-table{border:5px solid var(--line)}.srt-sakura .srt-table{border-radius:28px}
.srt-table th{text-align:left;font-weight:700}
.srt-table td,.srt-table tbody th{border-top:2px solid var(--line)}
.srt-manga .srt-table td,.srt-manga .srt-table tbody th{border-top-width:4px}
.srt-table tbody tr{animation:srt-in .4s ease-out calc(var(--i)*.08s + .15s) both}
.srt-cat{display:flex;align-items:center;gap:12px;font-size:min(calc(31px*var(--size)),var(--fit));color:var(--tone);line-height:1.1;overflow-wrap:anywhere}
.srt-corner{color:var(--muted);font-size:21px}
.srt-who{display:flex;align-items:center;gap:18px;min-width:0}
.srt-who{max-width:100%}.srt-who>span,.srt-who>strong{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.srt-late{color:var(--muted);font-weight:500}
.srt-pill{display:inline-flex;align-items:center;gap:8px;max-width:100%;min-height:42px;padding:0 16px;background:var(--tone);color:var(--on-tone);font-weight:700;font-size:20px}
.srt-pill>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srt-screen .srt-table th,.srt-screen .srt-table td{padding:9px 24px}
.srt-screen .srt-table td,.srt-screen .srt-table tbody th{font-size:26px;font-weight:700}
.srt-screen .srt-by-player tbody th{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srt-screen .srt-by-player .srt-corner{width:22%}
.srt-screen .srt-by-player.has-posters td{font-size:20px;line-height:1.2}
.srt-screen .srt-by-item .srt-corner{width:28%}
.srt-screen .srt-by-item .srt-thumb{width:60px;height:60px}
.srt-screen .srt-by-item td,.srt-screen .srt-by-item th{padding:7px 14px}
.srt-screen .srt-by-item tbody th{font-size:22px;line-height:1.2}
.srt-screen .srt-player-col{font-size:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srt-screen .srt-late{font-size:19px}
.srt-screen .srt-dense .srt-pill{padding:0 9px;gap:5px;font-size:16px;min-height:34px}
.srt-screen .srt-dense .srt-player-col{font-size:16px}
.srt-screen .srt-dense .srt-thumb{width:48px;height:48px}.srt-screen .srt-dense tbody th{font-size:18px}.srt-screen .srt-dense .srt-who{gap:12px}
.srt-screen .srt-dense td{padding:7px 5px}
.srt-screen .srt-dense .srt-late{font-size:14px}
.srt-screen .srt-dense .srt-corner{width:22%}

/* Finale */
.srt-finale{display:flex;flex-direction:column;gap:18px;min-height:0;flex:1}
.srt-tabs+.srt-finale-grid{--tiers-h:478px}
.srt-tabs{display:flex;gap:10px;flex-wrap:wrap}
.srt-tabs button{min-height:44px;padding:0 18px;border:2px solid var(--line);background:var(--panel);}
.srt .srt-tabs button{font-weight:700;font-size:18px}
.srt-tabs button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.srt-sakura .srt-tabs button{border-radius:999px}
.srt-finale-grid{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:36px;align-items:center}
.srt-leaders{display:flex;justify-content:center;gap:26px;flex-wrap:wrap}
.srt-leader{--w:210px;width:var(--w);display:flex;flex-direction:column;align-items:center;text-align:center;animation:srt-rise .5s ease-out calc(var(--i)*.1s) both}
.srt-leaders[data-count="4"] .srt-leader{--w:180px}
.srt-leaders:is([data-count="5"],[data-count="6"],[data-count="7"],[data-count="8"],[data-count="9"],[data-count="10"]){gap:12px 18px}
.srt-leaders:is([data-count="5"],[data-count="6"],[data-count="7"],[data-count="8"],[data-count="9"],[data-count="10"]) .srt-leader{--w:124px}
.srt-leader h3{display:flex;align-items:center;gap:8px;color:var(--tone);font-size:min(calc(27px*var(--size)),var(--fit));line-height:1.2;margin-bottom:12px;white-space:nowrap}
.srt-leader .srt-portrait{width:100%;height:calc(var(--w)*1.32)}
.srt-leader strong{max-width:100%;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;margin-top:14px;font-size:21px;line-height:1.2}
.srt-leader>span{font-size:17px;color:var(--muted)}
.srt-leaders:is([data-count="5"],[data-count="6"],[data-count="7"],[data-count="8"],[data-count="9"],[data-count="10"]) :is(h3){font-size:min(calc(19px*var(--size)),var(--fit));margin-bottom:6px}
.srt-leaders:is([data-count="5"],[data-count="6"],[data-count="7"],[data-count="8"],[data-count="9"],[data-count="10"]) :is(strong){font-size:15px;margin-top:6px;-webkit-line-clamp:1}
.srt-screen .srt-leaders:is([data-count="5"],[data-count="6"],[data-count="7"],[data-count="8"],[data-count="9"],[data-count="10"]) .srt-leader>span{font-size:14px;white-space:nowrap}
.srt-facts{display:flex;flex-direction:column;gap:20px;font-size:19px}
.srt-facts section{padding:20px 22px;background:var(--panel);display:flex;flex-direction:column;gap:10px}
.srt-manga .srt-facts section{border:4px solid var(--line)}.srt-sakura .srt-facts section{border-radius:24px}
.srt-facts h3{font-size:calc(22px*var(--size));line-height:1.15;color:var(--accent)}
.srt-facts p{color:var(--muted)}.srt-facts strong{font-size:22px;line-height:1.2}
.srt-tiers{display:flex;flex-direction:column;gap:8px;height:100%;min-height:0}
.srt-tier{flex:1;min-height:0;display:flex;background:var(--panel);animation:srt-in .4s ease-out calc(var(--i)*.09s) both}
.srt-manga .srt-tier{border:4px solid var(--line)}.srt-sakura .srt-tier{border-radius:20px;overflow:hidden}
.srt-tier>b{flex:none;width:112px;padding:4px;display:grid;place-items:center;text-align:center;background:var(--tone);color:var(--on-tone);font-size:calc(30px*var(--size));line-height:1;overflow-wrap:anywhere}
.srt-tier>div{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:4px 14px;overflow:hidden}
.srt-tier figure{flex:0 1 92px;min-width:0;display:flex;flex-direction:column;align-items:center}
.srt-screen .srt-tier .srt-thumb{width:auto;height:calc((var(--tiers-h,540px)/var(--rows)) - 38px);aspect-ratio:1;max-width:100%}
.srt-tier figcaption{font-size:14px;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Phone */
.srt-hand{position:relative;width:100%;height:100%;max-width:560px;margin:0 auto;padding:16px max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));display:flex;flex-direction:column;gap:12px;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain}
.srt-phone-head{flex:none}
.srt-phone-head p{display:flex;justify-content:space-between;font-size:15px;font-weight:700;color:var(--muted)}
.srt-phone-head h1{font-size:calc(28px*var(--size));line-height:1.15;overflow-wrap:anywhere}
.srt-picks{flex:1 1 210px;min-height:170px;max-height:300px;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:12px;padding-top:8px}
.srt-picks[data-count="4"]{grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
.srt-picks:is([data-count="5"],[data-count="6"]){grid-template-columns:repeat(3,minmax(0,1fr));flex-basis:380px;min-height:380px;max-height:460px}
.srt-picks[data-count="1"]{grid-template-columns:minmax(0,240px);justify-content:center;flex-basis:280px;max-height:380px}
.srt-picks[data-count="2"]{grid-template-columns:repeat(2,minmax(0,180px));justify-content:center}
.srt-pick{min-width:0;min-height:0;display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:0;border:0;background:none;text-align:center;transition:transform .22s ease,opacity .2s}
.srt-manga .srt-pick{transition-timing-function:steps(3);transition-duration:.12s}
.srt-pick .srt-portrait{flex:1;min-height:0;margin-bottom:4px;animation:none;transform:none;box-shadow:none}
.srt-holo .srt-pick .srt-portrait{padding:3px;background:var(--line);clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}
.srt-manga .srt-pick .srt-portrait{border-width:4px}
.srt-sakura .srt-pick .srt-portrait{border-width:4px;border-radius:60px 60px 12px 12px}
.srt-holo .srt-pick .srt-portrait-in::after{animation:none;display:none}
.srt-holo .srt-pick.is-current .srt-portrait{background:var(--accent)}
.srt-pick.is-current{transform:translateY(-8px)}
.srt-pick.is-current .srt-portrait{border-color:var(--accent)}
.srt-pick.is-placed .srt-portrait{opacity:.45}
.srt-cap{flex:none;display:block;min-height:68px;font-style:normal}
.srt-picks:is([data-count="1"],[data-count="2"]) .srt-cap{min-height:36px}
.srt-pick b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:15px;line-height:1.2;overflow-wrap:anywhere}
.srt-pick .srt-cap span{margin-top:3px;font-size:13px;line-height:1.2;color:var(--muted);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.srt-say{flex:none;font-size:16px;text-align:center;min-height:21px}
.srt-slots{flex:none;display:grid;gap:10px}
.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]){grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.srt-slot{display:flex;align-items:center;gap:12px;width:100%;min-height:74px;padding:6px 14px;background:var(--panel);border:2px solid var(--tone);text-align:left;transition:background .2s}
.srt .srt-slot{color:var(--tone)}
.srt-slots[data-count="4"] .srt-slot{min-height:64px}
.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot{min-height:58px;padding-inline:10px;gap:8px}
.srt-manga .srt-slot{border-width:4px}.srt-sakura .srt-slot{border-radius:24px}.srt-holo .srt-slot{border-radius:4px}
.srt-slot strong{flex:1;min-width:0;font-size:min(calc(24px*var(--size)),var(--fit));line-height:1.05;overflow-wrap:anywhere}
.srt-slots:not([data-count="2"],[data-count="3"]) .srt-slot strong{font-size:min(calc(19px*var(--size)),var(--fit))}
.srt .srt-slot.is-full{background:var(--tone);color:var(--on-tone)}
.srt-inside{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:700}
.srt-inside em{font-style:normal;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srt-inside .srt-thumb{width:48px;height:48px}
.srt-inside .srt-thumb+.srt-thumb{margin-left:-24px}
.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-inside em{display:none}
.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-inside .srt-thumb{width:38px;height:38px}
.srt.srt-phone .srt-main{flex:none;min-height:56px;font-size:calc(22px*var(--size));width:100%}
.srt-phone .srt-undo{background:var(--panel)}
.srt.srt-phone .srt-undo:not(:disabled){color:var(--ink);box-shadow:inset 0 0 0 2px var(--accent)}
.srt-host{flex:none;display:flex;justify-content:center}
.srt-wait{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;font-size:17px}
.srt-wait h1{font-size:calc(32px*var(--size));line-height:1.15}
.srt-wait p{color:var(--muted);max-width:30ch}
.srt-digit{font-size:180px;line-height:1;color:var(--accent);font-variant-numeric:lining-nums;animation:srt-count .9s cubic-bezier(.2,.8,.3,1) both}
.srt-tv-icon{width:120px;fill:none;stroke:var(--accent);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.srt-tv-icon circle{animation:srt-beat 1.6s ease-in-out infinite;transform-origin:48px 31px}
.srt-hand.srt-phase-reveal{max-width:none}
.srt-plan-tall{position:relative;flex:1;min-height:0}
.srt-scroll{flex:1 0 auto}
.srt-phone .srt-area{position:static}
.srt-phone .srt-by-player th,.srt-phone .srt-by-player td{padding:8px 6px;font-size:14px;vertical-align:middle}
.srt-phone .srt-by-player tbody th{overflow:hidden;text-overflow:ellipsis}
.srt-phone .srt-cat{font-size:min(calc(16px*var(--size)),var(--fit-phone));gap:5px;flex-direction:column;align-items:flex-start}
.srt-phone .srt-cat .srt-icon{width:22px;height:22px}
.srt-phone .srt-corner{font-size:14px}
.srt-phone .srt-by-player .srt-who{flex-direction:column;align-items:flex-start;gap:3px;font-weight:700}
.srt-phone .srt-by-player .srt-who>span{display:block;white-space:nowrap}
.srt-phone .srt-by-player .srt-thumb{width:50px;height:50px}
.srt-phone .srt-by-item,.srt-phone .srt-by-item tbody{display:block}
.srt-phone .srt-by-item thead{display:none}
.srt-phone .srt-by-item tr{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px 10px;padding:12px}
.srt-phone .srt-by-item tr+tr{border-top:2px solid var(--line)}
.srt-phone .srt-by-item th,.srt-phone .srt-by-item td{border:0;padding:0;display:block;min-width:0}
.srt-phone .srt-by-item th{grid-column:1/-1;font-size:17px}
.srt-phone .srt-by-item td::before{content:attr(data-name);display:block;font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:2px}
.srt-phone .srt-by-item .srt-thumb{width:52px;height:52px}
.srt-phone .srt-pill{font-size:15px;min-height:34px;padding:0 12px}
.srt-phone .srt-late{font-size:14px}
.srt-phone .srt-finale{flex:none}
.srt-phone .srt-finale-grid{display:flex;flex-direction:column;align-items:stretch;gap:20px}
.srt-phone .srt-leaders{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 16px}
.srt-phone .srt-leaders .srt-leader{width:auto}
.srt-phone .srt-leader .srt-portrait{height:auto;aspect-ratio:3/4;animation:none}
.srt-phone .srt-leader strong{font-size:16px}
.srt-phone .srt-leader>span{font-size:14px}
.srt-phone .srt-tiers{height:auto}
.srt-phone .srt-tier{flex:none;min-height:84px}
.srt-phone .srt-tier>b{width:64px;font-size:calc(22px*var(--size))}
.srt-phone .srt-tier>div{flex-wrap:wrap;padding:8px}
.srt-phone .srt-tier figure{flex:none;width:58px}
.srt-phone .srt-tier .srt-thumb{width:50px;height:50px}
@media (orientation:landscape) and (max-height:560px){
.srt-phase-choose.srt-hand{max-width:980px;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;gap:6px 20px;padding-block:8px}
.srt-phase-choose .srt-phone-head{grid-column:1;grid-row:1}.srt-phase-choose .srt-phone-head h1{font-size:calc(20px*var(--size))}
.srt-phase-choose .srt-picks{grid-column:1;grid-row:2/4;min-height:120px;max-height:none}
.srt-phase-choose .srt-pick .srt-cap span{display:none}.srt-phase-choose .srt-pick .srt-cap{min-height:0}
.srt-phase-choose .srt-say{grid-column:2;grid-row:1}
.srt-phase-choose .srt-slots{grid-column:2;grid-row:2;align-content:center;gap:6px}
.srt-phase-choose .srt-slot,.srt-phase-choose .srt-slots[data-count] .srt-slot{min-height:46px;padding-block:3px}
.srt-phase-choose .srt-inside .srt-thumb{width:36px;height:36px}
.srt-phase-choose .srt-main{grid-column:2;grid-row:3;min-height:46px}
.srt-phase-choose .srt-host{grid-column:1/-1;grid-row:4}
}
/* Backgrounds */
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
@media (prefers-reduced-motion:reduce){.srt *,.srt *::before,.srt *::after{animation:none!important;transition:none!important}.srt-petal{top:20%!important;opacity:.5}.srt-holo .srt-portrait-in::after{display:none}}
`;
