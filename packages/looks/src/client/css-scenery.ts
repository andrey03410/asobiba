export const ARCADE_SCENERY = `.srt-arcade{--px:0 -5px var(--line),0 5px var(--line),-5px 0 var(--line),5px 0 var(--line);background:linear-gradient(#7fcfff 0 26%,#94d9ff 26% 48%,#aee4ff 48% 68%,#c9eeff 68%)}
.a-cloud{position:absolute;width:32px;height:16px;transform:scale(var(--z));color:#fff;background:#fff;box-shadow:16px 0,32px 0,48px 0,64px 0,16px -16px,32px -16px,48px -16px,32px -32px,-16px 0,80px 0,0 16px #dff4ff,16px 16px #dff4ff,32px 16px #dff4ff,48px 16px #dff4ff,64px 16px #dff4ff;animation:a-drift 60s steps(80) infinite}
.a-hill{position:absolute;left:0;right:0;bottom:0;height:34%;background:#8fd48a;clip-path:polygon(0 60%,6% 60%,6% 46%,12% 46%,12% 34%,24% 34%,24% 46%,30% 46%,30% 60%,38% 60%,38% 72%,52% 72%,52% 56%,58% 56%,58% 40%,64% 40%,64% 24%,78% 24%,78% 40%,84% 40%,84% 56%,92% 56%,92% 68%,100% 68%,100% 100%,0 100%)}
.a-hill.a-near{height:22%;background:#66bf6b;transform:scaleX(-1)}
.a-ground{position:absolute;left:0;right:0;bottom:0;height:7%;background:linear-gradient(#3f9a4c 0 10px,transparent 10px),repeating-linear-gradient(90deg,#b9713a 0 32px,#a5602d 32px 64px)}
.a-flash{position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.34) 0 40px,transparent 40px 80px);animation:a-run .8s steps(8) infinite}
@keyframes a-drift{from{translate:0}50%{translate:90px}to{translate:0}}
@keyframes a-run{to{background-position:80px 0}}
@keyframes a-blink{50%{opacity:.25}}
@keyframes a-hop{50%{translate:0 -6px}}`;
export const MATSURI_SCENERY = `.srt-matsuri{background:radial-gradient(120% 70% at 50% 108%,#a5321f 0,#5e1720 42%,var(--bg) 78%)}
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
@keyframes m-hang{0%,100%{rotate:-1.1deg}50%{rotate:1.1deg}}`;
