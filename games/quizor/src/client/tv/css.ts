import { arcadeSceneryCss, buttonsCss, matsuriSceneryCss, menuCss, rootCss, sceneryCss, sheetCss } from "@asobiba/looks/client";
import { BASE_CSS } from "./css-base";

/** Live data is longer, bigger and more numerous than the prototype: everything here adapts the compositions to it. */
const DATA_CSS = `
.qt [hidden]{display:none!important}
.qt-hand{position:absolute;inset:0;max-width:560px;margin:0 auto}
.q-op>span,.q-qq h1,.q-row strong,.q-plate h2,.q-slot span,.q-slot strong,.q-right strong,.q-bub p{overflow-wrap:break-word}
.q-qq h1{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:7;overflow:hidden}.q-v-reveal .q-qq h1,.q-v-judge .q-qq h1{-webkit-line-clamp:3}
.qt-manga .q-v-reveal .q-qq h1{display:-webkit-box}
/* options */
.q-a-pics{grid-template-columns:repeat(var(--cols,4),minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}.q-a-order{grid-template-columns:repeat(var(--cols,4),minmax(0,1fr))}
.q-a-multi{grid-template-columns:repeat(var(--cols,2),minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}.q-a-choice{grid-auto-rows:minmax(0,1fr)}.q-a-order[data-rows="2"]{height:100%}
.q-res.q-a-pics{grid-template-columns:repeat(var(--cols,2),minmax(0,1fr))}.q-res.q-a-multi{grid-template-columns:repeat(var(--cols,1),minmax(0,1fr))}
.q-op{overflow:hidden}.qt-matsuri .q-v-ask .q-op{overflow:visible}
.q-pic{flex:1 1 0;position:relative;min-height:0}.q-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.q-op:not(.q-a-pics .q-op,.q-a-order .q-op,.q-f-pics .q-op) .q-pic{flex:none;width:56px;height:56px}.q-a-order .q-pic{width:100%}
.q-res .q-a-rank .q-pic{height:44px}.q-slot .q-pic,.q-tray .q-pic{height:52px;margin-bottom:4px}
.q-ans[data-d=m] .q-op{font-size:24px}.q-ans[data-d=l] .q-op{font-size:20px;padding:6px 14px;gap:12px}.q-ans[data-d=xl] .q-op{font-size:17px;padding:4px 12px;gap:10px}
.q-ans[data-d=l] .q-lt{width:38px;height:38px;font-size:calc(21px*var(--size))}.q-ans[data-d=xl] .q-lt{width:30px;height:30px;font-size:calc(17px*var(--size))}
.q-ans[data-d=l],.q-ans[data-d=xl]{gap:10px}
.qt .q-res[data-d=m] .q-op{font-size:21px}.qt .q-res[data-d=l] .q-op,.qt .q-res[data-d=xl] .q-op{font-size:17px;padding:4px 12px}
.q-res[data-d=l] .q-lt,.q-res[data-d=xl] .q-lt{width:30px;height:30px;font-size:calc(17px*var(--size))}
.q-a-match[data-n=many]>div{gap:7px}.q-a-match[data-n=many] .q-op{font-size:20px;padding:2px 14px}.q-a-match[data-n=many] .q-lt{width:32px;height:32px;font-size:calc(18px*var(--size))}
.q-a-match>div{grid-auto-rows:minmax(0,1fr)}.q-a-pairs,.q-a-rank{grid-auto-rows:minmax(0,1fr)}
.q-listen{flex:none!important;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--ink);color:var(--bg);font-size:24px;cursor:pointer}
.q-a-rank .q-dots{margin-left:auto!important;width:auto!important}.q-row p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.q-v-reveal[data-t=two] .q-row p{-webkit-line-clamp:1}
.q-dot-more{background:var(--ink);color:var(--bg)}
.q-res.q-a-choice .q-op{gap:9px;padding:8px 12px;font-size:clamp(15px,calc(100px/(var(--lw,8)*.58)),24px)}.q-res.q-a-choice .q-lt{width:34px;height:34px}.q-res.q-a-choice .q-dots{flex-wrap:wrap;justify-content:flex-end;max-width:62px;gap:4px}.q-res.q-a-choice .q-dot{width:28px;height:28px;font-size:16px}
.q-a-choice.q-ans[data-d=l] .q-op{font-size:25px}.q-a-choice.q-ans[data-d=xl] .q-op{font-size:21px}.q-v-ask[data-m=both] .q-ans[data-d=l] .q-op{font-size:19px}
.q-v-reveal .q-qq .q-why{margin-top:10px!important;max-width:1180px;font-size:25px;line-height:1.28;font-weight:700;color:var(--ink);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.q-v-reveal .q-qq .q-why[data-long]{font-size:21px}.q-a-pics .q-lt{z-index:1}.q-qq h1{padding-bottom:.08em}
/* a question on its own */
.q-v-ask[data-m=solo] .q-qq{text-align:center;align-self:center}.q-v-ask[data-m=solo] .q-qq h1{max-width:1100px;margin:0 auto}
.qt-holo .q-v-ask[data-m=solo],.qt-sakura .q-v-ask[data-m=solo]{grid-template:56px minmax(0,1fr) 58px/1fr;grid-template-areas:"head" "qq" "pl"}
.qt-manga .q-v-ask[data-m=solo]{grid-template:60px minmax(0,1fr) 58px/1fr;grid-template-areas:"head" "qq" "pl";gap:26px}.qt-manga .q-v-ask[data-m=solo] .q-qq{margin:0 60px}.qt-manga .q-v-ask[data-m=solo] .q-qq h1{font-size:calc(var(--fs)*var(--size)*.86)}.qt-manga .q-v-ask[data-m=solo] .q-qq::after{left:120px;top:auto;bottom:-19px;border-width:0 5px 5px 0}
.qt-arcade .q-v-ask[data-m=solo]{grid-template:56px minmax(0,1fr) auto minmax(0,1fr) 54px/1fr;grid-template-areas:"head" "." "qq" "." "pl"}.qt-arcade .q-v-ask[data-m=solo] .q-qq{padding:44px 60px}.qt-arcade .q-v-ask[data-m=solo] .q-qq h1{font-size:calc(var(--fs)*var(--size)*.86)}
.qt-matsuri .q-v-ask[data-m=solo]{grid-template:60px minmax(0,1fr) 58px/1fr;grid-template-areas:"head" "qq" "pl"}.qt-matsuri .q-v-ask[data-m=solo] .q-qq{margin:0 90px;padding:40px 70px;clip-path:none;border-radius:16px;border:3px solid #ffb45c}.qt-matsuri .q-v-ask[data-m=solo] .q-qq h1{font-size:calc(var(--fs)*var(--size)*.9)}
.qt-matsuri .q-v-ask .q-qq h1[data-long]{font-size:21px}.qt-manga .q-v-ask .q-qq h1[data-long]{font-size:calc(var(--fs)*var(--size)*.86)}
.q-now{display:flex;align-items:center;gap:14px}.q-v-ask[data-m=solo] .q-now,.qt-matsuri .q-now,.qt-sakura .q-now{justify-content:center}
/* media */
.q-med-image .q-art,.q-med-video .q-art{display:grid;place-items:center}
.q-med-image .q-art>.qz-image,.q-med-video .q-art>.qz-media,.q-med .q-scene{width:100%;height:100%;min-width:0;min-height:0;margin:0;overflow:hidden}
.q-med .qz-image :is(img,canvas){display:block;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain;aspect-ratio:auto!important;border-radius:0;box-shadow:none}
.q-med .qz-media{position:relative}.q-med .qz-media video{display:block;width:100%;height:100%;max-height:none;object-fit:contain;background:#000;border-radius:0}
.q-med .qz-media-controls>span{display:none}.q-med .qz-media-controls{position:absolute;left:0;right:0;bottom:22px;margin:0;padding:0;border:0;background:none;display:flex;justify-content:center}
.q-med .qz-media-controls button{min-height:52px;padding:0 24px;border:0;border-radius:10px;background:var(--accent);color:var(--on-accent);font-weight:700;font-size:20px}
.q-med .qz-media>p{position:absolute;left:16px;right:16px;top:16px;font-size:18px}
.q-med .qz-tiles{position:absolute;inset:0}
.q-med-audio .qz-media{position:static}.q-med-audio .qz-media audio{display:none}.q-med-audio .qz-media-controls{bottom:50%;transform:translateY(50%)}.q-med-audio .qz-media-controls button{box-shadow:0 0 0 10px var(--panel)}
.q-med:not(.q-med-audio)>.qz-media{position:absolute;inset:auto 0 0 0;height:0;overflow:visible}.q-med:not(.q-med-audio)>.qz-media audio{display:none}
.q-med-audio.is-quiet .q-wave i{animation-play-state:paused;opacity:.45}.q-med-audio .q-track i,.q-med-video .q-track i{transition:width .2s linear}
.q-med-image.is-grid .q-art{gap:8px;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(0,1fr)}.q-med-image[data-n="3"] .q-art>:first-child{grid-column:1/3}
.q-caption{position:absolute;left:0;right:0;bottom:0;padding:8px 16px;font-size:18px;font-weight:700;text-align:center;background:color-mix(in srgb,var(--bg) 82%,transparent)}
.qt-manga .q-art img{filter:none}.q-med-image .q-art{background:color-mix(in srgb,var(--panel) 80%,transparent)}
.q-a-pt .q-art,.q-med-image .q-art:has(.q-shot),.q-f-pt .q-art{container-type:size;display:grid;place-items:center}
.q-shot{position:relative;aspect-ratio:var(--ar);width:min(100cqw,calc(100cqh*var(--ar)))}.q-shot img{display:block;width:100%;height:100%;user-select:none;-webkit-user-drag:none}
.qt .q-a-pt .q-art .q-shot em{margin:0;transform:translate(-50%,-50%);box-shadow:0 0 0 4px #0008}.q-a-pt .q-art{height:100%}.q-res.q-a-pt{height:100%}
.qt .q-med .qz-image{background:none;border:0;box-shadow:none}
.qt-sakura .q-v-ask .q-med-image,.qt-sakura .q-v-ask .q-med-video{border-radius:28px!important}
.qt-sakura .q-ans.q-a-pics .q-op{border-radius:36px;padding-top:62px}.qt-sakura .q-ans.q-a-pics .q-lt{top:12px}
.qt-matsuri .q-ans.q-a-pics:not(:has(>:nth-child(5))){--cols:2!important}
.qt-matsuri .q-v-ask .q-a-order:not(:has(>:nth-child(7))){--cols:2!important;height:min(100%,340px)}.qt-matsuri .q-v-ask .q-a-order:has(>:nth-child(5)):not(:has(>:nth-child(7))){height:100%;grid-auto-rows:minmax(0,1fr)}.qt-matsuri .q-v-ask .q-a-order:has(>:nth-child(5)):not(:has(>:nth-child(7))) .q-op{flex-direction:row;justify-content:flex-start;text-align:left;font-size:24px}.qt-matsuri .q-v-ask .q-a-order:has(>:nth-child(5)):not(:has(>:nth-child(7))) .q-lt{flex:none;width:48px;height:48px;font-size:26px}
.qt-matsuri .q-v-ask .q-qq h1{-webkit-line-clamp:14}.qt-matsuri .q-v-ask .q-qq h1[data-long]{font:700 23px/1.25 "Douga Manrope"}
.qt-arcade .q-rows[data-n=crowd] .q-row{padding:0 12px;gap:0 10px}.qt-arcade .q-rows[data-n=crowd] .q-chip{padding:1px 8px}.qt-arcade .q-v-ask[data-m=both] .q-a-choice{grid-template-columns:1fr;gap:14px}.qt-arcade .q-v-ask[data-m=both] .q-op{padding:4px 18px}
/* the presenter and the button */
.q-host.is-bare{grid-template-columns:1fr;justify-items:end}.qt-sakura .q-host.is-bare{justify-items:center}.q-host.is-bare:empty{visibility:hidden}.qt-arcade .q-host.is-bare:not(:empty){background:none;box-shadow:none}
.q-bub p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.q-bub p.is-long{font-size:20px;-webkit-line-clamp:3}
.q-host .qt-main:disabled{opacity:.7}
/* the crowd */
.q-pp>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q-pp.is-gone{opacity:.55}
.q-pl[data-many]{gap:8px;flex-wrap:nowrap}.q-pl[data-many] .q-pp{min-width:0;padding:0 10px;gap:7px;font-size:18px}.q-pl[data-many] .q-pp b{font-size:calc(19px*var(--size))}
.q-pl:has(.q-pp:nth-child(9)) .q-mk{display:none}.q-pl:has(.q-pp:nth-child(9)) .q-pp{font-size:15px;padding:0 6px}.q-pl:has(.q-pp:nth-child(9)) .q-pp b{font-size:calc(15px*var(--size))}
.q-chip{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.q-rows[data-n]{gap:7px}.q-rows[data-n] .q-row{grid-template-columns:var(--who,104px) minmax(0,1fr) auto;gap:0 12px;padding:2px 14px}.q-rows[data-n] .q-row strong{font-size:19px;-webkit-line-clamp:1}.q-rows[data-n] .q-row p{grid-column:2;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.q-rows[data-n] .q-row .q-chip{grid-row:1/3;font-size:calc(18px*var(--size));padding:4px 6px}.q-rows[data-n] .q-pts b{font-size:calc(24px*var(--size))}
.q-rows[data-n=crowd]{grid-template-columns:1fr 1fr}.q-rows[data-n=crowd] .q-row{grid-template-columns:minmax(0,1fr) auto}.q-rows[data-n=crowd] .q-row .q-chip{grid-row:1;grid-column:1}.q-rows[data-n=crowd] .q-row strong{grid-column:1;font-size:15px}.q-rows[data-n=crowd] .q-row p{display:none}.q-rows[data-n=crowd] .q-row .q-pts{grid-area:1/2/3/3}
.q-table[data-n]{gap:9px}.q-table[data-n] .q-lead{height:auto;min-height:0;padding:5px 22px}.q-table[data-n]{grid-auto-rows:minmax(0,1fr);align-content:stretch}.q-table[data-n] .q-place{font-size:calc(34px*var(--size))}.q-table[data-n] .q-nm{font-size:25px}.q-table[data-n] .q-sum{font-size:calc(32px*var(--size))}
.q-table[data-n=crowd]{grid-template-columns:1fr 1fr}.q-table[data-n=crowd] .q-lead{grid-template-columns:44px minmax(0,1fr) auto}.q-table[data-n=crowd] :is(.q-bar,small){display:none}
.q-nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.q-upnext{text-align:right}.q-upnext small{display:block;font-size:19px;font-weight:700;color:var(--muted)}.q-upnext b{font:700 calc(32px*var(--size))/1.15 var(--head)}
/* reveal */
.q-a-text .q-plate{max-height:100%;overflow:hidden}.q-a-text.is-alone{grid-template-rows:1fr}.qt .q-a-text.is-alone .q-plate h2{font-size:min(calc(100px*var(--size)),var(--fit,999px))}.qt .q-a-text.is-alone .q-plate h2[data-long=m]{font-size:min(calc(74px*var(--size)),var(--fit,999px))}.qt .q-a-text.is-alone .q-plate h2[data-long=l]{font-size:min(calc(58px*var(--size)),var(--fit,999px))}.qt .q-a-text.is-alone .q-plate h2[data-long=xl]{font-size:min(calc(34px*var(--size)),var(--fit,999px))}
.q-plate ul{display:grid;gap:16px;margin-top:12px!important}.q-plate li span{display:block;font-size:19px;font-weight:700}.q-plate li b{font:700 calc(36px*var(--size))/1.12 var(--head)}.q-plate li:nth-last-child(n+4):first-child,.q-plate li:nth-last-child(n+4):first-child~li{display:flex;gap:14px;align-items:baseline}.q-plate li:nth-last-child(n+4):first-child b,.q-plate li:nth-last-child(n+4):first-child~li b{font-size:calc(23px*var(--size))}
.q-a-text .q-med{grid-area:auto;width:100%!important;height:auto!important;max-width:none}.q-res.q-a-text .q-med+.q-plate{padding:12px 22px}.q-res.q-a-text .q-med+.q-plate h2{font-size:calc(31px*var(--size))}.q-res.q-a-text .q-med+.q-plate h2[data-long]{font-size:calc(23px*var(--size))}
.q-a-num .q-big[data-long]{font-size:calc(76px*var(--size))}.is-res em{min-width:8px;opacity:.9}.q-a-num{justify-content:center}.is-res{margin-top:118px}.qt-arcade .q-a-number{gap:14px}
.q-unit{font-size:32px;font-weight:700;color:var(--muted)}
/* title cards */
.q-intro{max-width:900px;font-size:26px!important;margin-top:16px!important}.qt-sakura .q-intro{margin-inline:auto!important}
.q-v-final.is-solo{grid-template:minmax(0,1fr) auto auto/1fr;grid-template-areas:"t" "f" "host"}.q-v-final .q-title{min-width:0}.q-v-final .q-title h1{overflow-wrap:anywhere}.q-step>span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q-step.q-s2>div{height:190px}.q-pod{height:100%}.q-facts{flex-wrap:wrap}.q-facts .q-rest b{font-size:calc(24px*var(--size))}
.q-v-final .q-pod:has(>:only-child),.q-v-final .q-pod:has(>:nth-child(2):last-child){grid-template-columns:repeat(2,1fr)}
/* layers */
.g-over>.q-lost{pointer-events:auto}.qt-phone .q-lost .q-box{width:auto;margin:0 14px;padding:24px 18px}.qt-phone .q-lost h2{font-size:calc(28px*var(--size))}.qt-phone .q-lost p{font-size:17px}.qt-phone .q-lost .q-box>div:last-child{flex-direction:column;gap:10px;width:100%}
.qt-phone .q-lost .qt-main{padding:0 14px;font-size:calc(21px*var(--size))}
/* phone */
.qt-phone kbd{display:none}
.qt-phone{min-height:0}.has-icons .q-ptop{padding-right:78px}.is-full .q-ptop{padding-right:34px}.q-pt.is-low{color:var(--no)}
.q-ptxt[data-long]{font-size:calc(17px*var(--size))!important}
.q-field{min-width:0}.q-f:not(.q-f-many){display:flex;flex-direction:column}.q-f:not(.q-f-many)>.q-field{flex:1 0 auto;display:flex;flex-direction:column}.q-f:not(.q-f-many)>.q-field>*{flex:1 0 auto}
.q-f.q-f-buzz{display:grid}
.q-f-many{display:flex;flex-direction:column;gap:22px}.q-f-many h3{font-size:18px!important;margin-bottom:10px!important}.q-f-many .q-f-num output{font-size:calc(64px*var(--size))}.q-f-many .q-stp{margin-top:8px}.q-f-many>.q-note{margin-top:auto}
.q-f .q-pic{width:100%}.q-f-list .q-op .q-pic{width:52px;height:52px}.q-f-pics .q-pic{margin-top:22px;min-height:92px}.q-f-pics .q-op{height:auto;min-height:170px}
.q-f .q-op:disabled{opacity:.55}.q-f-num output[data-long]{font-size:calc(84px*var(--size))}
.q-f-text textarea{width:100%;padding:14px 18px;font:700 20px "Douga Manrope";color:var(--ink);background:var(--panel);border:3px solid var(--line);border-radius:var(--r);outline:0;resize:none}.q-f-text textarea:focus{border-color:var(--accent)}
.q-f-pt .q-art{aspect-ratio:auto;height:auto;container-type:inline-size;border:0;background:none}.q-f-pt .q-shot{width:100%}.q-f-pt .q-shot img{border:3px solid var(--line)}
.q-tray button{overflow-wrap:anywhere}.q-f-match[data-n=many]{gap:10px}.q-f-match[data-n=many] .q-slots{gap:7px}.q-f-match[data-n=many] .q-slot{grid-template-columns:minmax(0,.8fr) minmax(0,1fr);align-items:center;gap:10px;min-height:46px;padding:4px 12px}.q-f-match[data-n=many] .q-slot strong{font-size:16px;line-height:1.15;min-height:0;text-align:right}.q-f-match[data-n=many] .q-tray button{min-height:52px}.q-slot .q-pic img,.q-tray .q-pic img{object-position:0 50%}.q-tray .q-pic img{object-position:50% 50%}
.qt-phone .q-med{flex:none;grid-area:auto;width:100%;height:auto;transform:none;margin:0;border-radius:14px}.qt-phone .q-med:not(.q-med-audio){aspect-ratio:16/9;max-height:34%}.qt-phone .q-med .q-art{height:100%}.qt-phone .q-med-audio{height:150px;padding:14px 18px;gap:10px}.qt-phone .q-med-audio p{font-size:15px}.qt-phone .q-wave{gap:3px}.qt-phone .q-med .qz-media-controls{bottom:10px}.qt-phone .q-med-audio .qz-media-controls{bottom:50%}.qt-phone .q-med .qz-media-controls button{min-height:44px;font-size:16px}
.qt-phone .q-ph-res.is-own .q-msg{flex:0 1 auto}.q-ph-res.is-own .q-msg h1{font-size:calc(60px*var(--size))}.q-ph-res.is-own .q-okm{font-size:40px}.q-ph-res.is-own{overflow-y:auto}
.q-others .is-ok>.q-pts{color:var(--ok)}.q-others .is-no>.q-pts{color:var(--no)}.q-others .is-part>.q-pts{color:var(--half)}.q-others .is-none>.q-pts{color:var(--muted)}.q-others{flex:1 1 auto;min-height:60px;overflow-y:auto;display:grid;grid-template-columns:minmax(0,1fr);gap:7px;align-content:start}.q-others li{display:flex;align-items:center;gap:10px;padding:6px 10px;background:var(--panel);border-radius:var(--r)}.q-others .q-chip{font-size:calc(17px*var(--size));padding:4px 10px;max-width:40%}.q-others li>span:not(.q-chip){flex:1;min-width:0;font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q-others .q-pts{margin-left:auto}.q-others .q-pts b,.q-others b.q-pts{font-size:calc(20px*var(--size))}
.qt .q-remark{flex:none;padding:10px 14px;background:var(--panel);border-radius:var(--r);font-size:16px;font-weight:700;line-height:1.3}.qt .q-remark small{display:block;color:var(--accent);font-size:14px}
.q-paused{position:absolute;inset:0;z-index:2;display:grid;place-content:center;justify-items:center;gap:10px;padding:20px;text-align:center;pointer-events:none}.q-paused b{font:700 calc(46px*var(--size))/1 var(--head)}.q-paused p{font-size:18px;font-weight:700}
.q-offline{position:absolute;z-index:4;left:12px;right:12px;top:56px;padding:9px 14px;border-radius:9px;background:var(--ink);color:var(--bg);font-size:16px;font-weight:700;text-align:center}
.qt-phone .k-sheet{max-width:560px;margin:0 auto}.k-sheet .q-seg button{min-height:46px;padding:0 6px;justify-content:center;font-size:16px;border-radius:8px;gap:0}.qt .k-sheet .q-seg .is-on{background:var(--ink);color:var(--panel)}.k-sheet .q-fix h3,.k-sheet .g-list h3{font-size:calc(18px*var(--size))}
@media(max-height:560px){.qt-phone .q-ph{gap:7px;padding:8px 14px}.qt-phone .q-okm{font-size:38px}.qt.qt-phone .q-send{min-height:50px}}
@media(prefers-reduced-motion:reduce){.qt .q-tm i{transition:none}}
`;
/** Digits of a condensed face stand in for pixel ones in the arcade look. */
const DIGITS = `@font-face{font-family:"QDigits";src:url("/fonts/sorting/oswald-700.woff2") format("woff2");font-weight:700;font-display:swap;size-adjust:80%;unicode-range:U+30-39,U+2B,U+2212}`;
export const TV_CSS = [DIGITS, rootCss("qt"), buttonsCss("qt"), arcadeSceneryCss("qt"), matsuriSceneryCss("qt"), menuCss("qt"), sheetCss("qt"), sceneryCss("qt"), BASE_CSS, DATA_CSS].join("\n");
