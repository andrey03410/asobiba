/** Аркада (`a-`) and Мацури (`m-`): scenery and the way they redraw every common part. */
export const LOOKS_CSS = `
/* ================= Аркада: a sunny 16-bit level, hard pixels, stepped motion ================= */
.srt-arcade{--px:0 -5px var(--line),0 5px var(--line),-5px 0 var(--line),5px 0 var(--line);background:linear-gradient(#7fcfff 0 26%,#94d9ff 26% 48%,#aee4ff 48% 68%,#c9eeff 68%)}
.a-cloud{position:absolute;width:32px;height:16px;transform:scale(var(--z));color:#fff;background:#fff;box-shadow:16px 0,32px 0,48px 0,64px 0,16px -16px,32px -16px,48px -16px,32px -32px,-16px 0,80px 0,0 16px #dff4ff,16px 16px #dff4ff,32px 16px #dff4ff,48px 16px #dff4ff,64px 16px #dff4ff;animation:a-drift 60s steps(80) infinite}
.a-hill{position:absolute;left:0;right:0;bottom:0;height:34%;background:#8fd48a;clip-path:polygon(0 60%,6% 60%,6% 46%,12% 46%,12% 34%,24% 34%,24% 46%,30% 46%,30% 60%,38% 60%,38% 72%,52% 72%,52% 56%,58% 56%,58% 40%,64% 40%,64% 24%,78% 24%,78% 40%,84% 40%,84% 56%,92% 56%,92% 68%,100% 68%,100% 100%,0 100%)}
.a-hill.a-near{height:22%;background:#66bf6b;transform:scaleX(-1)}
.a-ground{position:absolute;left:0;right:0;bottom:0;height:7%;background:linear-gradient(#3f9a4c 0 10px,transparent 10px),repeating-linear-gradient(90deg,#b9713a 0 32px,#a5602d 32px 64px)}
.a-flash{position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.34) 0 40px,transparent 40px 80px);animation:a-run .8s steps(8) infinite}
@keyframes a-drift{from{translate:0}50%{translate:90px}to{translate:0}}
@keyframes a-run{to{background-position:80px 0}}
@keyframes a-blink{50%{opacity:.25}}
@keyframes a-hop{50%{translate:0 -6px}}
.srt-arcade .srt-portrait,.srt-arcade .srt-portrait.is-poster{border-radius:0;background:var(--panel);padding:5px;box-shadow:var(--px),0 14px 0 rgba(27,27,75,.28);animation:a-hop 1.2s steps(2) calc(var(--i)*-.2s) infinite}
.srt-phone.srt-arcade .srt-portrait,.srt-arcade .k-cand .srt-portrait,.srt-arcade .k-one-card .srt-portrait{animation:none}
.srt-arcade .srt-thumb{box-shadow:0 -3px var(--line),0 3px var(--line),-3px 0 var(--line),3px 0 var(--line)}
.srt-arcade .srt-thumb.is-poster{box-shadow:none}
.srt-arcade .k-panel,.srt-arcade .srt-table,.srt-arcade .srt-facts section{box-shadow:var(--px)}
.srt-arcade .srt-table{overflow:visible}
.srt-arcade .k-chip,.srt-arcade .srt-ready li,.srt-arcade .srt-quiet,.srt-arcade .k-mark,.srt-arcade .k-stamp{box-shadow:0 -4px var(--line),0 4px var(--line),-4px 0 var(--line),4px 0 var(--line)}
.srt-arcade .srt-ready{gap:22px}.srt-arcade .srt-ready li{height:50px}
.srt-arcade .srt-ready .is-ready{background:#ffd43b;color:var(--ink)}
.srt-arcade .srt-main{margin:5px;box-shadow:var(--px),inset 0 -7px rgba(27,27,75,.28),inset 0 5px rgba(255,255,255,.3)}
.srt.srt-phone.srt-arcade .srt-main{width:calc(100% - 10px)}
.srt.srt-arcade .srt-main:disabled{background:#dbe6f2;color:#4d567f}
.srt-arcade h1,.srt-arcade h2{letter-spacing:.01em}
.srt-arcade .srt-count{color:var(--ink)}
.srt-arcade .srt-countdown b,.srt-arcade .srt-digit,.srt-arcade .k-verdict{color:#ffd43b;-webkit-text-stroke:12px var(--line);paint-order:stroke fill;animation-timing-function:steps(5)}
.srt-arcade .k-verdict{-webkit-text-stroke-width:9px;font-size:66px}
.srt-arcade .k-verdict .k-crown{stroke:#ffd43b;stroke-width:2.6;filter:drop-shadow(0 0 0 var(--line)) drop-shadow(2px 0 0 var(--line)) drop-shadow(-2px 0 0 var(--line)) drop-shadow(0 2px 0 var(--line)) drop-shadow(0 -2px 0 var(--line))}
/* The fighter-select cursor */
.srt-arcade .k-cand{transition:none}
.srt-arcade .k-cand.is-lit{transform:none}
.srt-arcade .k-cand.is-lit .srt-portrait{filter:none;box-shadow:var(--px),0 0 0 14px var(--p)}
.srt-arcade .k-best.is-over .k-cand{transition:transform .4s steps(5),opacity .4s steps(4)}
.srt-arcade .k-best.is-over .k-cand.is-win .srt-portrait{box-shadow:var(--px),0 0 0 13px #ffd43b,0 0 0 18px var(--line)}
.srt-arcade .k-best{gap:24px}.srt-arcade .k-cand{width:174px}.srt-arcade .k-cand .srt-portrait{width:154px;height:204px}
.srt-arcade .k-votes{gap:16px;margin-top:14px}
.srt-arcade .k-ten .srt-portrait{width:134px;height:178px;margin:5px;box-shadow:0 -4px var(--line),0 4px var(--line),-4px 0 var(--line),4px 0 var(--line)}
.srt-arcade .k-slot{overflow:visible;margin:0 5px}.srt-arcade .k-cols section{gap:18px}.srt-arcade .k-slot.is-common{outline:0;background:#fff3b8}
.srt-arcade .k-slot .srt-thumb{width:66px;height:66px}.srt-arcade .k-slot.is-first .srt-thumb{width:100px;height:100px}
.srt-arcade .k-rows{gap:20px}.srt-arcade .k-lanes{gap:30px}
.srt-arcade .k-base{box-shadow:var(--px)}.srt-arcade .k-steps{gap:28px;padding:0 5px}.srt-arcade .k-rest{gap:22px;padding:0 5px}.srt-arcade .k-podium{gap:26px}
.srt-arcade .is-gold .k-base{background:#ffd43b;color:var(--ink)}
.srt-arcade .k-tile{border:5px solid var(--line)}
.srt-arcade .k-grid{gap:16px}
.srt-arcade .k-side{gap:24px}.srt-arcade .k-side.has-next{gap:19px;bottom:118px}.srt-arcade .k-side .srt-ready{gap:20px}
.srt-arcade .k-eight circle{fill:#5f6da6}
.srt-arcade .k-late,.srt-arcade .k-votes .k-chip{animation-timing-function:steps(6)}
.srt-arcade .k-lines path{stroke-linecap:butt}
.srt-arcade .k-lines .k-halo{stroke:var(--line);opacity:1}
.srt-phone.srt-arcade .k-panel{box-shadow:0 -3px var(--line),0 3px var(--line),-3px 0 var(--line),3px 0 var(--line);margin:0 3px}
.srt-phone.srt-arcade .k-rows{gap:14px;padding:4px 0}.srt-phone.srt-arcade .k-scroll{padding:4px 0;gap:15px}
.srt-phone.srt-arcade .srt-portrait{padding:0;border:4px solid var(--line);box-shadow:none}
.srt-phone.srt-arcade .is-mine .srt-portrait,.srt-phone.srt-arcade .is-current .srt-portrait,.srt-phone.srt-arcade .is-in .srt-portrait{border-color:var(--accent)}
.srt-phone.srt-arcade .is-mine .srt-portrait,.srt-phone.srt-arcade .is-current .srt-portrait{outline:5px solid #ffd43b}
.srt-arcade .k-badge{border-radius:0;background:#ffd43b;color:var(--ink);border:4px solid var(--line)}
.srt-arcade .k-place{border:4px solid var(--line);background:rgba(255,255,255,.55)}.srt.srt-arcade .k-place{color:var(--muted)}
.srt-arcade .k-place.is-target,.srt-arcade .k-place.is-full.is-target{border-color:var(--accent);background:#ffd43b}.srt.srt-arcade .k-place.is-target{color:var(--ink)}
.srt-arcade .k-pad .k-arrow{border-radius:0;border:3px solid var(--line);color:var(--ink)}
.srt-arcade .k-pad .k-tile{border-width:4px}.srt-arcade .k-pad.has-mine .k-tile.is-on{box-shadow:0 0 0 3px #ffd43b}
.srt-arcade .srt-slot{border:4px solid var(--line)}
.srt-arcade .srt-undo{color:var(--ink)!important}
.srt-phone.srt-arcade .a-cloud{scale:.6}
.srt-phone.srt-arcade .srt-table{margin:4px;width:calc(100% - 8px)}

/* ================= Мацури: a festival night, paper lanterns, fireworks ================= */
.srt-matsuri{background:radial-gradient(120% 70% at 50% 108%,#a5321f 0,#5e1720 42%,var(--bg) 78%)}
.m-glow{position:absolute;inset:0;background-image:radial-gradient(circle at 50% 100%,transparent 30%,rgba(255,194,74,.13) 31% 38%,transparent 39% 48%,rgba(255,194,74,.13) 49% 56%,transparent 57%),radial-gradient(circle at 50% 100%,transparent 30%,rgba(255,194,74,.13) 31% 38%,transparent 39% 48%,rgba(255,194,74,.13) 49% 56%,transparent 57%);background-size:64px 32px;background-position:0 0,32px 16px;-webkit-mask-image:linear-gradient(transparent 58%,#000);mask-image:linear-gradient(transparent 58%,#000)}
.m-roofs{position:absolute;left:0;right:0;bottom:0;height:96px;opacity:.72;background:#16040a;clip-path:polygon(0 62%,5% 62%,9% 40%,3% 44%,14% 20%,25% 44%,19% 40%,23% 62%,36% 62%,36% 34%,34% 34%,34% 24%,33% 10%,57% 10%,56% 24%,56% 34%,54% 34%,54% 62%,52.500% 62%,52.500% 34%,37.500% 34%,37.500% 62%,68% 62%,72% 42%,66% 46%,78% 16%,90% 46%,84% 42%,88% 62%,100% 62%,100% 100%,0 100%)}
.m-garland{position:absolute;left:0;right:0;top:0;height:40px;display:flex;justify-content:space-around;border-top:3px solid #7c2b2c}
.m-lamp{position:relative;display:block;width:20px;height:24px;margin-top:var(--drop,0);border-radius:9px/11px;background:repeating-linear-gradient(transparent 0 4px,rgba(120,20,10,.35) 4px 5px),radial-gradient(#ffe6a3,#ff7a3c 75%);box-shadow:0 0 16px 3px rgba(255,122,60,.45);transform-origin:50% -12px;animation:m-sway 3.6s ease-in-out infinite}
.m-lamp::before,.m-lamp::after{content:"";position:absolute;left:25%;right:25%;height:4px;background:#22070d}
.m-lamp::before{top:-3px}.m-lamp::after{bottom:-3px}
.m-far{position:absolute;scale:calc(var(--z)*2.6);opacity:.3;filter:blur(1.5px)}
.srt-phone .m-garland{display:none}.srt-phone .m-far{opacity:.2}
.m-fire{position:absolute;width:380px;height:380px;margin:-190px;stroke:#ffc24a;stroke-width:1.4;stroke-linecap:round;opacity:0;animation:m-fire 2.7s ease-out infinite}
.m-fire path:nth-child(3n){stroke:#ff8f6b}
@keyframes m-sway{0%,100%{rotate:-5deg}50%{rotate:5deg}}
@keyframes m-fire{0%{opacity:0;transform:scale(.1)}18%{opacity:.75}70%{opacity:.3;transform:scale(1)}100%{opacity:0;transform:scale(1.06) translateY(8px)}}
@keyframes m-hang{0%,100%{rotate:-1.1deg}50%{rotate:1.1deg}}
/* Every person is a lit paper lantern, every poster a framed ema plate */
.srt-matsuri .srt-portrait{overflow:visible;padding:0;border-radius:0;filter:drop-shadow(0 0 20px rgba(255,140,60,.42));transform-origin:50% -20px;animation:m-hang 4.4s ease-in-out calc(var(--i)*-.8s) infinite}
.srt-matsuri .srt-portrait-in{border:4px solid #ffb45c;border-radius:34px/46px}
.srt-matsuri .srt-portrait::before,.srt-matsuri .srt-portrait::after{content:"";position:absolute;z-index:2;left:26%;right:26%;height:11px;background:#16040a;border:2px solid var(--accent);border-radius:4px}
.srt-matsuri .srt-portrait::before{top:-7px}.srt-matsuri .srt-portrait::after{bottom:-7px}
.srt-matsuri .srt-portrait.is-poster .srt-portrait-in{border-radius:4px;border:5px solid #c98a3e;outline:2px solid #16040a;outline-offset:-7px}
.srt-matsuri .srt-portrait.is-poster::after{display:none}
.srt-matsuri .srt-portrait.is-poster::before{left:42%;right:42%;height:14px;top:-12px;border-radius:8px 8px 0 0}
.srt-phone.srt-matsuri .srt-portrait,.srt-matsuri .k-cand .srt-portrait,.srt-matsuri .k-one-card .srt-portrait{animation:none}
.srt-matsuri .srt-thumb{border-radius:16px/20px;border:2px solid #ffb45c}
.srt-matsuri .srt-thumb.is-poster{border:0;border-radius:2px}
.srt-matsuri .k-panel,.srt-matsuri .srt-table,.srt-matsuri .srt-facts section{border:2px solid var(--line);border-radius:18px}
.srt-matsuri .k-panel{background:color-mix(in srgb,var(--panel) 90%,transparent)}
.srt-matsuri .k-chip,.srt-matsuri .srt-ready li,.srt-matsuri .srt-pill,.srt-matsuri .srt-quiet{border-radius:14px/50%}
.srt-matsuri .srt-ready li{border:2px solid var(--line)}.srt-matsuri .srt-ready .is-ready{border-color:#fff1dc;box-shadow:0 0 26px rgba(255,194,74,.5)}
.srt-matsuri .srt-main{border-radius:22px/50%;box-shadow:0 0 30px rgba(255,170,60,.35),inset 0 0 0 4px var(--accent),inset 0 0 0 6px rgba(46,16,4,.4)}
.srt.srt-matsuri .srt-main:disabled{box-shadow:none;background:#5a2a30;color:#e2b6a6}
.srt-matsuri .srt-countdown b,.srt-matsuri .srt-digit,.srt-matsuri .k-verdict{text-shadow:0 0 44px rgba(255,150,50,.75)}
.srt-matsuri .srt-count{font-size:22px}
.srt-matsuri .k-cand.is-lit .srt-portrait{filter:drop-shadow(0 0 30px var(--p)) brightness(1.12)}
.srt-matsuri .k-cand.is-lit .srt-portrait-in{border-color:var(--p)}
.srt-matsuri .k-best:not(.is-over) .k-cand:not(.is-lit) .srt-portrait{filter:brightness(.72)}
.srt-matsuri .k-best.is-over .is-win .srt-portrait{filter:drop-shadow(0 0 40px rgba(255,194,74,.95))}
.srt-matsuri .k-cand .srt-portrait{width:158px;height:209px}
.srt-matsuri .k-ten{top:112px}.srt-matsuri .k-ten{gap:24px 28px}.srt-matsuri .k-ten .srt-portrait{width:128px;height:168px}
.srt-matsuri .k-ten .srt-portrait-in{border-width:3px;border-radius:26px/34px}
.srt-matsuri .k-ten h2{margin-top:14px}
.srt-matsuri .srt-card h2{margin-top:24px}
.srt-matsuri .k-steps h2{margin-top:16px}
.srt-matsuri .k-slot.is-first>b{border-radius:0}
.srt-matsuri .k-slot.is-common{outline-offset:-3px}
.srt-matsuri .k-base{border-radius:16px 16px 4px 4px;border:2px solid var(--line)}
.srt-matsuri .k-tile{border:3px solid #ffb45c;border-radius:26px/30px}
.srt-matsuri .k-tile.is-lost{border-color:var(--line)}
.srt-matsuri .k-mark,.srt-matsuri .k-stamp{border-radius:14px/50%}
.srt-matsuri .k-eight circle{fill:#a85a50}
.srt-matsuri .k-field.is-run .k-tile.is-on{box-shadow:0 0 34px rgba(255,170,60,.55)}
.srt-phone.srt-matsuri .srt-portrait{filter:none}
.srt-phone.srt-matsuri .srt-portrait-in{border-width:3px;border-color:#b86a3a;border-radius:22px/28px}
.srt-phone.srt-matsuri .is-poster .srt-portrait-in{border-width:3px;border-radius:4px;outline:0}
.srt-phone.srt-matsuri .srt-portrait::before,.srt-phone.srt-matsuri .srt-portrait::after{display:none}
.srt-phone.srt-matsuri :is(.is-mine,.is-current,.is-in) .srt-portrait-in{border-color:var(--accent);box-shadow:0 0 20px rgba(255,194,74,.7)}
.srt-matsuri .k-place{border-radius:14px/18px}
.srt-matsuri .k-pad .k-arrow{color:var(--accent)}.srt.srt-matsuri .k-arrow.is-on{color:var(--on-accent)}
.srt-matsuri .k-pad .k-tile{border-width:3px;border-radius:16px/20px;border-color:#b86a3a}
.srt-matsuri .srt-slot{border-radius:22px/50%}
.srt-phone.srt-matsuri .k-panel{border-radius:14px}
@media(prefers-reduced-motion:reduce){.m-fire{opacity:.4!important}}
/* Arcade: running text never lies on the hills */
.srt-arcade :is(h1,h2,h3,.srt-main,.srt-cat,.srt-count,.srt-slot strong){letter-spacing:.035em}
.srt-arcade :is(.k-sum,.k-hero p,.srt-hint,.srt-say,.k-get,.k-tip,.k-win,.k-side>p,.k-none){background:rgba(255,255,255,.9);padding:5px 12px}
.srt-arcade .k-hero h2,.srt-arcade .srt-card h2,.srt-arcade .k-ten h2,.srt-arcade .k-cand h2,.srt-arcade .k-one-card h2,.srt-arcade .k-steps h2,.srt-arcade .srt-leader strong,.srt-arcade .srt-leader>span,.srt-arcade .srt-leader h3,.srt-arcade .k-one b,.srt-arcade .k-ten-ph b,.srt-arcade .srt-pick b{paint-order:stroke fill;-webkit-text-stroke:5px rgba(255,255,255,.85)}
.srt-arcade :is(.srt-say,.k-win,.srt-hint){align-self:center}
`;
