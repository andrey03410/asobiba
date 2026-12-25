/** Round kinds: the best, the top, one line, and the reveal of the sort. `k-` classes live inside every look. */
export const ROUNDS_CSS = `
.k-chip{display:inline-flex;align-items:center;justify-content:center;max-width:190px;min-height:44px;padding:0 18px;background:var(--p);color:var(--on-p);font-weight:700;font-size:21px;white-space:nowrap}
.srt-holo .k-chip{clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px)}
.srt-manga .k-chip{border:3px solid var(--line)}
.srt-sakura .k-chip{border-radius:999px}
.k-panel{background:var(--panel)}
.srt-holo .k-panel{border-radius:4px}.srt-manga .k-panel{border:5px solid var(--line)}.srt-sakura .k-panel{border-radius:28px}
.k-head{font-family:var(--head),sans-serif;font-weight:700}
.srt-manga .k-head{text-transform:uppercase}
.k-crown{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;flex:none}
.k-ph-hero{flex:none;display:flex;justify-content:center;gap:12px}
.k-ph-hero>div{width:190px;height:252px}.k-ph-hero.is-many>div{width:106px;height:142px}
.srt-phone .k-win{text-align:center;font-size:20px;color:var(--accent)}
.k-late{animation:srt-rise .5s cubic-bezier(.2,.8,.3,1) both}

/* TV: ten cards in two rows */
.k-ten{position:absolute;left:56px;right:56px;top:104px;display:grid;grid-template-columns:repeat(5,196px);justify-content:center;gap:16px 28px}
.k-ten article{display:flex;flex-direction:column;align-items:center;text-align:center;animation:srt-rise .5s cubic-bezier(.2,.8,.3,1) calc(var(--i)*.05s) both}
.k-ten .srt-portrait{width:142px;height:189px}
.k-ten h2{margin-top:9px;font-size:calc(20px*var(--size));line-height:1.1;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.k-ten .srt-portrait.is-poster+h2{font-size:17px;font-family:inherit;text-transform:none}
.srt-manga .k-ten .srt-portrait{border-width:4px;box-shadow:6px 6px 0 var(--line)}
.srt-sakura .k-ten .srt-portrait{border-width:5px}

/* TV: the best one */
.k-best{position:absolute;left:0;right:0;top:128px;bottom:0;display:flex;justify-content:center;gap:20px}
.k-chip>span{overflow:hidden;text-overflow:ellipsis}
.k-cand{width:178px;display:flex;flex-direction:column;align-items:center;text-align:center;transition:transform .6s cubic-bezier(.2,.9,.3,1.2),opacity .5s,filter .5s}
.k-cand .srt-portrait{width:164px;height:217px;flex:none;animation:none}
.k-cand h2{margin-top:16px;font-size:calc(22px*var(--size));line-height:1.12;min-height:2.3em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.k-cand .is-poster+h2{font-size:calc(18px*var(--size));min-height:3.4em}
.k-votes{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:8px}
.k-votes .k-chip{animation:k-land .55s cubic-bezier(.2,1.3,.4,1) both}
.k-cand.is-lit{transform:translateY(-12px)}
.k-cand.is-lit .srt-portrait{filter:brightness(1.25) drop-shadow(0 0 20px var(--p))}
.srt-manga .k-cand.is-lit .srt-portrait{filter:none;border-color:var(--p);box-shadow:10px 10px 0 var(--p)}
.k-best.is-over .k-cand:not(.is-win){opacity:.34;filter:grayscale(.7)}
.k-best.is-over .k-cand.is-win{transform:scale(1.14) translateY(8px)}
.k-verdict{position:absolute;left:0;right:0;bottom:34px;display:flex;justify-content:center;align-items:center;gap:16px;font-size:calc(42px*var(--size));color:var(--accent);animation:srt-count .5s cubic-bezier(.2,.8,.3,1) both}
@keyframes k-land{from{opacity:0;transform:translateY(230px) scale(1.5)}60%{opacity:1}}
.k-duo>.srt-nothing{grid-column:1/-1}
.k-duo{position:absolute;left:56px;right:56px;top:112px;bottom:108px;display:grid;grid-template-columns:330px minmax(0,1fr);gap:56px;align-items:center}
.k-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:16px}
.k-hero .srt-portrait{width:270px;height:358px}
.k-hero.is-many{flex-direction:row;flex-wrap:wrap;justify-content:center}
.k-hero.is-many .srt-portrait{width:148px;height:196px}
.k-hero h2{font-size:calc(34px*var(--size));line-height:1.1}
.k-hero p{display:flex;align-items:center;gap:10px;color:var(--accent);font-weight:700;font-size:22px}
.srt .k-rows{margin:0;padding:0}
.k-rows{display:flex;flex-direction:column;gap:12px;list-style:none}
.k-rows li{display:flex;align-items:center;gap:20px;padding:12px 22px}
.k-rows .srt-thumb{width:76px;height:76px}
.k-rows strong{flex:1;font-size:26px;line-height:1.15;min-width:0}
.k-rows .k-votes{flex-direction:row;margin:0}
.srt .k-none{margin-top:20px}
.k-none{display:flex;align-items:center;gap:14px;color:var(--muted);font-size:20px}
.k-none .srt-thumb{width:56px;height:56px;filter:grayscale(1);opacity:.7}

/* TV: tops */
.k-cols{position:absolute;left:56px;right:56px;top:104px;bottom:30px;display:grid;grid-template-columns:repeat(var(--n),minmax(0,390px));justify-content:center;gap:24px}
.k-cols section{display:flex;flex-direction:column;gap:9px;min-height:0}
.k-cols header{display:flex;justify-content:center}
.k-slot{position:relative;flex:1;min-height:0;display:flex;align-items:center;gap:16px;padding:0 18px 0 0;overflow:hidden}
.k-slot.is-first{flex:1.45}
.srt-manga .k-slot{border-width:4px}.srt-sakura .k-slot{border-radius:20px}
.k-slot>b{flex:none;width:58px;align-self:stretch;display:grid;place-items:center;font-family:var(--head),sans-serif;font-size:calc(32px*var(--size));color:var(--muted);font-variant-numeric:lining-nums}
.k-slot.is-first>b{color:var(--on-p);background:var(--p);font-size:calc(44px*var(--size))}
.k-slot .k-in{display:flex;align-items:center;gap:16px;min-width:0;opacity:0;transform:translateX(60px)}
.k-slot.is-open .k-in{opacity:1;transform:none;transition:transform .5s cubic-bezier(.2,1.2,.4,1),opacity .3s}
.k-slot .srt-thumb{width:78px;height:78px}.k-slot.is-first .srt-thumb{width:118px;height:118px}
.k-slot strong{font-size:24px;line-height:1.12;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.k-slot.is-first strong{font-size:29px}
.has-posters .k-slot strong{font-size:20px}.has-posters .k-slot.is-first strong{font-size:24px}
.k-slot.is-common{outline:4px solid var(--accent);outline-offset:-4px}
.k-podium{position:absolute;left:56px;top:112px;bottom:40px;width:640px;display:flex;flex-direction:column;gap:18px}
.k-steps{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.16fr) minmax(0,1fr);gap:18px;align-items:end}
.k-steps article{display:flex;flex-direction:column;align-items:center;text-align:center;animation:srt-rise .6s cubic-bezier(.2,.8,.3,1) calc(var(--i)*.16s) both}
.k-steps .srt-portrait{width:150px;height:200px}.k-steps .is-gold .srt-portrait{width:182px;height:242px}
.k-steps h2{margin:12px 0 8px;font-size:calc(22px*var(--size));line-height:1.1;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.k-steps:last-child .srt-portrait{width:178px;height:237px}.k-steps:last-child .is-gold .srt-portrait{width:214px;height:285px}.k-steps:last-child:has(.is-gold~.is-gold) .srt-portrait{width:178px;height:237px}
.has-posters .k-steps h2{font-size:18px;font-family:inherit;text-transform:none}
.k-base{width:100%;display:flex;align-items:center;justify-content:center;gap:12px;background:var(--panel);font-size:20px;font-weight:700;color:var(--muted)}
.srt-manga .k-base{border:4px solid var(--line)}.srt-sakura .k-base{border-radius:18px 18px 6px 6px}
.k-base b{font-family:var(--head),sans-serif;font-size:calc(34px*var(--size));color:var(--ink);font-variant-numeric:lining-nums}
.is-gold .k-base{background:var(--accent);color:var(--on-accent)}.is-gold .k-base b{color:inherit}
.k-rest{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.k-rest li{display:flex;align-items:center;gap:12px;padding:7px 14px;font-weight:700;font-size:18px;line-height:1.15}
.k-rest .srt-thumb{width:48px;height:48px}.k-rest span{color:var(--muted)}.k-rest strong{flex:1;min-width:0}
.srt-manga .k-rest .k-panel{border-width:3px}.srt-sakura .k-rest .k-panel{border-radius:18px}
.k-who{position:absolute;right:56px;top:112px;bottom:112px;width:496px;border-collapse:separate;border-spacing:0;table-layout:fixed;font-size:17px}
.k-who th,.k-who td{padding:6px 8px;border-top:2px solid var(--line);text-align:left;font-weight:700;line-height:1.15}
.k-who thead th{border:0;height:54px}
.k-who tr>:first-child{width:44px;text-align:center;color:var(--muted);font-size:20px}
.k-who .srt-thumb{display:block;width:44px;height:44px;margin-bottom:2px}
.srt-tv .k-who:is([data-rows="2"],[data-rows="3"]):not(.is-many,.is-crowd) .srt-thumb{width:92px;height:92px}
.k-who .k-chip{min-height:34px;font-size:17px;padding:0 12px}
.has-posters .k-who td{font-size:13px}

/* TV: one line */
.k-field{position:absolute;left:56px;top:104px;width:716px;height:586px}
.k-grid{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:14px}
.k-tile{position:relative;overflow:hidden;background:var(--panel);display:flex;flex-direction:column;min-width:0;min-height:0;transition:opacity .5s,filter .5s,transform .45s cubic-bezier(.2,1.2,.4,1)}
.srt-holo .k-tile{border:2px solid var(--line)}.srt-manga .k-tile{border:5px solid var(--line)}.srt-sakura .k-tile{border-radius:24px;border:5px solid var(--panel)}
.k-art{position:relative;flex:1;min-height:0;overflow:hidden}
.k-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 22%}
.k-art img.k-blur{inset:-15%;width:130%;height:130%;filter:blur(16px);opacity:.75}
.k-art img.k-whole{object-fit:contain;object-position:50% 50%}
.k-tile>b{flex:none;padding:5px 8px 6px;text-align:center;font-size:21px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.has-posters .k-tile>b{font-size:17px}
.k-field .k-tile{animation:srt-rise .5s cubic-bezier(.2,.8,.3,1) calc(var(--i)*.05s) backwards}
.k-field.is-run .k-tile{animation:none}
.k-field.is-run .k-tile:not(.is-on){opacity:.3}
.k-field.is-run .k-tile.is-on{transform:scale(1.035);z-index:1}
.k-field.is-run.is-over .k-tile{opacity:1;transform:none;z-index:auto}
.k-field.is-run.is-over .k-tile.is-lost{opacity:.36;filter:grayscale(1);transform:scale(.93) rotate(-1.4deg)}
.k-lines{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:2}
.k-lines path{fill:none;stroke-linecap:round;stroke-width:11;transition:opacity .4s}
.k-lines .k-halo{stroke:var(--bg);stroke-width:18;opacity:.7}
.k-lines text{font:700 21px "Douga Manrope",sans-serif;text-anchor:middle;dominant-baseline:central}
.k-lines g{transition:opacity .4s}
.k-lines g.is-dim{opacity:.0}
.k-draw path{stroke-dasharray:1;animation:k-draw .75s cubic-bezier(.5,0,.2,1) both}
.k-draw circle,.k-draw text{animation:srt-count .3s both}
@keyframes k-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.k-mark{position:absolute;left:var(--x);top:var(--y);transform:translate(-50%,0) rotate(-4deg);z-index:3;padding:5px 14px;font-size:20px;font-weight:700;white-space:nowrap;background:var(--accent);color:var(--on-accent)}
.srt-sakura .k-mark{border-radius:999px}.srt-manga .k-mark{border:3px solid var(--line)}
.k-side{position:absolute;left:820px;right:56px;top:104px;bottom:30px;display:flex;flex-direction:column;gap:16px}
.k-side.has-next{bottom:112px}
.k-side h2{font-size:calc(31px*var(--size));line-height:1.15}
.k-side>p{font-size:22px;line-height:1.35;color:var(--muted)}
.k-side .srt-ready{flex-direction:column;align-items:stretch;margin-top:auto}
.k-eight{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;margin-top:6px}
.k-eight svg{width:100%;height:auto;display:block}
.k-eight circle{fill:var(--line)}.k-eight path{stroke:var(--accent);stroke-width:5;stroke-linecap:round}
.k-took{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:12px 18px;transition:opacity .4s}
.k-side .k-took{max-height:166px}
.k-took header{display:flex;align-items:center;gap:14px}
.k-took header>span:last-child{color:var(--muted);font-size:18px;font-weight:700}
.k-took .k-three{display:flex;gap:10px;visibility:hidden}
.k-took.is-open .k-three{visibility:visible}
.k-took.is-open .k-three figure{animation:srt-in .45s cubic-bezier(.2,1,.3,1) calc(var(--i)*.13s) both}
.k-three figure{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;font-size:16px;font-weight:700;line-height:1.1}
.k-three .srt-thumb{width:62px;height:62px}
.k-three figcaption{all:unset;min-width:0;overflow:hidden;text-overflow:ellipsis}
.has-posters .k-three figcaption{display:none}
.k-sum{font-size:19px;line-height:1.35}.k-sum b{color:var(--accent)}

/* Phone */
.srt-phone{display:flex;flex-direction:column}
.srt-phone .srt-hand{flex:1;min-height:0;height:auto}
.k-top{position:absolute;z-index:4;right:6px;top:7px;display:flex}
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
@media(prefers-reduced-motion:reduce){.k-sheet,.k-shade,.k-top button{transition:none}}
.k-one{flex:1 0 330px;min-height:0;display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-template-rows:repeat(var(--rows),minmax(0,1fr));gap:10px;padding:6px 4px 0}
.k-one button,.k-ten-ph button{position:relative;min-width:0;min-height:0;padding:0;border:0;background:none;display:flex;flex-direction:column;gap:5px;text-align:center;transition:transform .2s,opacity .25s}
.k-one b{font-size:16px;line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;flex:none}
.srt-phone .srt-portrait{animation:none;transform:none;box-shadow:none}
.k-one .srt-portrait,.k-ten-ph .srt-portrait{flex:1;min-height:0;height:auto}
.srt-holo .k-one .srt-portrait,.srt-holo .k-ten-ph .srt-portrait{padding:3px;background:var(--line);clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}
.srt-phone.srt-holo .srt-portrait-in::after{display:none}
.srt-manga .k-one .srt-portrait,.srt-manga .k-ten-ph .srt-portrait{border-width:4px}
.srt-sakura .k-one .srt-portrait{border-width:4px;border-radius:26px}
.srt-sakura .k-ten-ph .srt-portrait{border-width:3px;border-radius:40px 40px 10px 10px}
.k-one .is-mine{transform:scale(1.03)}
.k-one .is-mine .srt-portrait,.k-ten-ph .is-in .srt-portrait{border-color:var(--accent)}
.srt-holo .k-one .is-mine .srt-portrait,.srt-holo .k-ten-ph .is-in .srt-portrait{background:var(--accent)}
.k-one.has-mine button:not(.is-mine){opacity:.45}
.k-badge{position:absolute;z-index:3;right:6px;top:6px;width:44px;height:44px;display:none;place-items:center;border-radius:50%;background:var(--accent);color:var(--on-accent);font:700 24px var(--head),sans-serif;font-variant-numeric:lining-nums}
.is-mine .k-badge,.is-in .k-badge{display:grid;animation:srt-pop .3s cubic-bezier(.2,1.6,.4,1)}
.k-places{flex:none;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:7px}
.k-place{position:relative;height:88px;padding:0;border:2px dashed var(--muted);background:color-mix(in srgb,var(--panel) 80%,transparent);display:grid;place-items:center;overflow:hidden}
.srt .k-place{font:700 30px var(--head),sans-serif;color:var(--muted);font-variant-numeric:lining-nums}
.srt-sakura .k-place{border-radius:16px}
.k-place.is-target{border:3px solid var(--accent)}.srt .k-place.is-target{color:var(--accent)}
.k-place.is-full{border-style:solid;border-color:var(--line)}.k-place.is-full.is-target{border-color:var(--accent)}
.k-place img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 28%}
.k-place img.is-poster{object-fit:contain;object-position:50% 50%;background:var(--panel)}
.k-place i{position:absolute;left:0;bottom:0;min-width:24px;height:24px;display:grid;place-items:center;background:var(--accent);color:var(--on-accent);font:700 15px "Douga Manrope";font-style:normal}
.k-ten-ph{flex:1 0 300px;min-height:0;display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-template-rows:repeat(var(--rows),minmax(0,1fr));gap:9px 8px}
.k-one b,.k-ten-ph b{hyphens:auto}
.k-ten-ph b{flex:none;font-size:13px;line-height:1.15;height:1.2em;overflow:hidden}
.has-posters .k-ten-ph b{height:2.3em}
.k-ten-ph .is-in .srt-portrait{opacity:.5}
.k-ten-ph .k-badge{width:36px;height:36px;font-size:20px;right:50%;top:34%;transform:translateX(50%);animation:none}
.k-pad{flex:1 0 330px;min-height:0;max-height:520px;display:grid;grid-template-columns:44px repeat(3,minmax(0,1fr));grid-template-rows:44px repeat(3,minmax(70px,1fr)) 44px;gap:7px;touch-action:none;user-select:none;position:relative}
.k-pad .k-arrow{border:0;padding:0;background:var(--panel);display:grid;place-items:center;border-radius:10px;color:var(--muted)}
.srt-manga .k-arrow{border:3px solid var(--line);border-radius:0}
.k-arrow svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.srt .k-arrow.is-on{background:var(--accent);color:var(--on-accent)}
.k-pad .k-tile{padding:0;border-width:3px;text-align:center}
.srt-sakura .k-pad .k-tile{border-radius:16px}
.k-pad .k-tile>b{font-size:14px;padding:3px 3px 4px}
.has-posters .k-pad .k-tile>b{display:none}
.k-cell{min-width:0;min-height:0;padding:0;border:0;background:none}
.k-cell .k-tile{width:100%;height:100%;pointer-events:none}
.k-pad.has-mine .k-tile{opacity:.36}
.k-pad.has-mine .k-tile.is-on{opacity:1;border-color:var(--accent)}
.k-tip{grid-column:2/-1;align-self:center;font-size:15px;color:var(--muted);text-align:center;line-height:1.25}
.k-get{flex:none;min-height:92px;display:flex;flex-direction:column;justify-content:center;text-align:center;gap:4px;font-size:16px}
.k-get strong{font-size:18px;line-height:1.25}.k-get span{color:var(--muted)}
.srt-phone .k-rows li{padding:10px 12px;gap:10px;flex-wrap:wrap}
.srt-phone .k-rows{gap:8px}
.srt-phone .k-rows .srt-thumb{width:56px;height:56px}.srt-phone .k-rows strong{font-size:17px}
.srt-phone .k-rows em{font-style:normal;color:var(--muted);font-size:14px;font-weight:700}
.srt-phone .k-rows li>b{font:700 26px var(--head);width:26px;text-align:center;color:var(--accent);font-variant-numeric:lining-nums}
.srt-phone .k-chip{min-height:30px;font-size:14px;padding:0 11px}
.srt-phone .srt-manga .k-panel,.srt-manga.srt-phone .k-panel{border-width:3px}.srt-sakura.srt-phone .k-panel{border-radius:18px}
.k-mini{position:relative;flex:none;width:100%;max-width:440px;margin:0 auto;aspect-ratio:358/392}
.k-mini .k-field{inset:0;width:auto;height:auto;left:0;top:0}
.k-mini .k-grid{gap:7px}.k-mini .k-tile{border-width:3px}.k-mini .k-tile>b{font-size:13px;padding:3px}
.has-posters .k-mini .k-tile>b{display:none}
.k-mini .k-lines path{stroke-width:7}.k-mini .k-lines .k-halo{stroke-width:12}.k-mini .k-mark{font-size:13px;padding:3px 8px}
.srt-phone .k-scroll{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:12px}
.srt-phone .k-took{flex:none;padding:8px 12px;gap:0}.srt-phone .k-took header>span:last-child{font-size:14px}
.srt-phone .k-sum{font-size:15px}
.srt-leader h3{white-space:normal;text-align:center;justify-content:center}
@media(prefers-reduced-motion:reduce){.k-late,.k-verdict,.k-turn .srt-portrait,.k-own article,.k-built tbody tr,.k-votes .k-chip,.k-ten article,.k-steps article,.k-field .k-tile,.k-draw *{animation:none!important}}
.has-next .k-took{padding:7px 16px;gap:5px}.has-next .k-took .k-chip{min-height:34px;font-size:18px}.has-next .k-three .srt-thumb{width:50px;height:50px}.has-next .k-three figure{font-size:15px;gap:2px}.has-next{gap:11px}
.k-field.is-over .k-lines path{stroke-width:9}.k-field.is-over .k-lines .k-halo{stroke-width:15}
.k-mini .k-field.is-over .k-lines path{stroke-width:6}.k-mini .k-field.is-over .k-lines .k-halo{stroke-width:10}
/* The round the game already has */
.k-one-card{position:absolute;left:56px;top:112px;width:390px;height:560px}
.k-one-card .srt-portrait{width:360px;height:470px;animation:none}
.k-one-card h2{margin-top:16px;width:360px;text-align:center;font-size:calc(32px*var(--size));line-height:1.1}
.has-posters .k-one-card h2{font-size:calc(25px*var(--size))}
.k-stamp{position:absolute;left:14px;top:26px;z-index:4;padding:8px 22px;font-size:calc(36px*var(--size));line-height:1.2;white-space:nowrap;background:var(--tone,var(--accent));color:var(--on-tone);transform:rotate(-5deg);animation:srt-pop .4s cubic-bezier(.2,1.6,.4,1) both}
.srt-manga .k-stamp{border:4px solid var(--line)}.srt-sakura .k-stamp{border-radius:999px}
.k-lanes{position:absolute;left:502px;right:56px;top:112px;height:500px;display:flex;flex-direction:column;gap:22px}
.k-lane{flex:1;display:flex;align-items:center;gap:20px;padding:0 26px}
.k-lane .srt-cat{flex:none;width:var(--label);font-size:var(--fit);white-space:nowrap;overflow-wrap:normal}
.k-lane .k-votes{flex:1;min-width:0;flex-direction:row;flex-wrap:wrap;margin:0}
.srt-phone .srt-picks .srt-cap{min-height:40px}
/* Five cards and an odd category stay centred and full */
.srt-picks[data-count="5"]{grid-template-columns:repeat(6,minmax(0,1fr))}.srt-picks[data-count="5"] .srt-pick{grid-column:span 2}.srt-picks[data-count="5"] .srt-pick:nth-child(4){grid-column:2/span 2}
.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot:last-child:nth-child(odd){grid-column:1/-1}
.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot strong{font-size:min(calc(19px*var(--size)),var(--fit),3.6vw)}
@media (max-width:389px){.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot{gap:6px;padding-inline:8px}.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot strong{font-size:min(calc(19px*var(--size)),var(--fit),3.4vw)}.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot>.srt-icon{width:24px;height:24px}.srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-inside .srt-thumb{width:28px;height:36px}}
/* By category: one card of every player, face down until its turn */
.k-own{position:absolute;left:56px;right:56px;top:112px;bottom:30px;display:grid;grid-template-columns:repeat(var(--cols),minmax(0,330px));justify-content:center;align-content:center;gap:18px 40px}
.k-own article{display:flex;flex-direction:column;align-items:center;gap:14px;min-width:0;animation:srt-rise .45s cubic-bezier(.2,.8,.3,1) calc(var(--i)*.08s) both}
.k-turn{width:300px;height:400px}
.k-turn .srt-portrait{width:100%;height:100%;animation:k-turn .5s cubic-bezier(.2,.9,.3,1) both}
.k-shut{width:100%;height:100%;display:grid;place-items:center;color:var(--tone);border:4px dashed var(--tone)}
.k-shut .srt-icon{opacity:.75}
.k-own h2{height:2.3em;width:100%;text-align:center;font-family:inherit;text-transform:none;font-size:22px;line-height:1.15;font-weight:700;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.k-own .is-agreed .srt-portrait{outline:6px solid var(--tone);outline-offset:4px}
.k-own>.k-stamp{left:50%;top:46%;translate:-50% 0;font-size:calc(46px*var(--size));padding:10px 30px}
.k-own.is-crowd{gap:8px 26px;grid-template-columns:repeat(var(--cols),minmax(0,240px))}.k-own.is-crowd article{gap:6px}.k-own.is-crowd .k-turn{width:142px;height:190px}.k-own.is-crowd h2{font-size:16px}.k-own.is-crowd .k-chip{min-height:32px;font-size:17px;padding:0 12px}
@keyframes k-turn{from{transform:perspective(900px) rotateY(90deg)}to{transform:none}}
.srt-screen .srt-area.is-built{top:100px;bottom:92px}
.k-built{width:100%;height:100%;table-layout:fixed;border-collapse:separate;border-spacing:0 8px}
.k-built thead th{height:44px;padding:0 10px}.k-built thead th:first-child{width:228px}
.k-built thead .k-chip{min-height:40px;max-width:100%}
.k-built tbody tr{animation:srt-in .4s ease-out calc(var(--i)*.12s + .1s) both}
.k-built :is(tbody th,td){background:var(--panel);padding:5px 14px;text-align:left;vertical-align:middle;font-weight:700}
.k-built tbody th{border-left:8px solid var(--tone);color:var(--tone);font-size:var(--fit);line-height:1.1}
.k-built .srt-cat{display:flex;flex-direction:row;align-items:center;gap:12px;font-size:inherit;overflow-wrap:normal}.k-built .srt-cat .srt-icon{flex:none}
.k-pair{display:flex;align-items:center;gap:14px;min-width:0}.k-pair>span{min-width:0;font-size:19px;line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.srt .k-built .srt-thumb{width:62px;height:84px}
.k-built .is-rest :is(th,td){opacity:.72}.srt .k-built .is-rest .srt-thumb{width:36px;height:48px}.k-built .is-rest .k-pair>span{font-size:16px;-webkit-line-clamp:2}
.k-built .is-common td{box-shadow:inset 0 0 0 3px var(--tone)}
.srt-sakura .k-built tbody th{border-radius:20px 0 0 20px}.srt-sakura .k-built td:last-child{border-radius:0 20px 20px 0}
.srt-manga .k-built :is(tbody th,td){border-block:3px solid var(--line)}.srt-manga .k-built td:last-child{border-right:3px solid var(--line)}
.k-built:is(.is-many,.is-crowd) .k-pair{justify-content:center}.k-built:is(.is-many,.is-crowd) .k-pair>span{display:none}.k-built:is(.is-many,.is-crowd) :is(td,thead th){padding-inline:4px;text-align:center}.k-built.is-crowd .k-chip{font-size:15px;padding:0 6px}
/* Without a room full of three: fewer or more cards, players and categories */
.k-best[data-count="2"],.k-best[data-count="3"],.k-best[data-count="4"]{gap:56px}
.k-best:is([data-count="2"],[data-count="3"],[data-count="4"]) .k-cand{width:220px}
.k-best:is([data-count="2"],[data-count="3"],[data-count="4"]) .srt-portrait{width:200px;height:265px}
.srt-tv .k-best[data-count="2"]{gap:220px}.srt-tv .k-best[data-count="2"] .k-votes{width:400px;margin-inline:-90px}
.k-best.is-two{top:104px;bottom:auto;display:grid;grid-template-columns:repeat(5,196px);gap:14px 28px}
.k-best.is-two .k-cand{position:relative;width:196px}
.k-best.is-two .srt-portrait{width:142px;height:189px}
.k-best.is-two h2{margin-top:10px;min-height:2.24em;font-size:calc(19px*var(--size));-webkit-line-clamp:2}
.k-best.is-two .k-votes{position:absolute;left:0;right:0;top:0;height:189px;margin:0;flex-flow:row wrap;justify-content:center;align-content:flex-end;gap:5px;padding-bottom:7px;z-index:3}
.k-best.is-two .k-chip{min-height:32px;font-size:16px;padding:0 12px;max-width:130px}
.k-best.is-two .k-cand.is-lit{transform:translateY(-6px)}
.k-best.is-two.is-over .k-cand.is-win{transform:scale(1.07)}
.k-best:is(.is-many,.is-crowd):not(.is-two) .k-votes{flex-flow:row wrap;justify-content:center;gap:6px}
.k-best:is(.is-many,.is-crowd):not(.is-two) .k-chip{min-height:34px;font-size:16px;padding:0 9px;max-width:84px}
.k-late-seats{position:absolute;left:0;right:0;bottom:44px;text-align:center;font-size:22px;color:var(--muted)}
.k-best:not(.is-many,.is-crowd,.is-two) .k-votes:has(>:nth-child(3)){flex-flow:row wrap;justify-content:center;gap:6px}
.srt-arcade .k-best:not(.is-many,.is-crowd,.is-two) .k-votes:has(>:nth-child(3)){gap:12px 14px}
.k-best:not(.is-many,.is-crowd,.is-two) .k-votes:has(>:nth-child(3)) .k-chip{min-height:38px;font-size:18px;padding:0 12px;max-width:120px}
.k-verdict{white-space:nowrap}.srt-tv .k-verdict>span{max-width:1090px;overflow:hidden;text-overflow:ellipsis;padding:6px}.srt.srt-screen .k-verdict.is-long{font-size:calc(30px*var(--size))}
.srt-tv .k-best:is([data-count="2"],[data-count="3"],[data-count="4"]).is-over .k-cand.is-win{transform:translateY(18px) scale(1.07)}
.k-slot em{font-style:normal;color:var(--muted);font-size:20px}
.k-slot .k-in{flex:1}
.k-slot strong{min-width:0;overflow-wrap:anywhere}
.k-cols.is-many{gap:16px}.k-cols.is-many .k-slot{gap:10px;padding-right:10px}.k-cols.is-many .k-slot>b{width:42px;font-size:calc(26px*var(--size))}
.k-cols.is-many .k-slot .srt-thumb{width:64px;height:64px}.k-cols.is-many .k-slot.is-first .srt-thumb{width:86px;height:86px}.k-cols.is-many .k-in{gap:10px}
.k-cols.is-many .k-slot strong{font-size:18px}.k-cols.is-many .k-slot.is-first strong{font-size:20px}
.k-cols.is-crowd{gap:12px}.k-cols.is-crowd .k-slot{gap:6px;padding:0 6px 0 0}.k-cols.is-crowd .k-slot>b{width:30px;font-size:calc(20px*var(--size))}
.k-cols.is-crowd .k-in{flex-direction:column;gap:2px;justify-content:center;text-align:center}
.k-cols.is-crowd .k-slot :is(.srt-thumb),.k-cols.is-crowd .k-slot.is-first .srt-thumb{width:62px;height:62px}.k-cols.is-crowd .k-slot.is-first .srt-thumb{width:84px;height:84px}
.k-cols.is-crowd .k-slot strong,.k-cols.is-crowd .k-slot.is-first strong{font-size:14px;-webkit-line-clamp:1;width:100%}
.k-cols.is-crowd .k-chip{font-size:17px;padding:0 10px;min-height:36px;max-width:100%}.k-cols header{min-width:0}
.k-steps[data-count="1"]{grid-template-columns:minmax(0,240px)}.k-steps[data-count="2"]{grid-template-columns:repeat(2,minmax(0,1fr))}
.k-who{overflow:hidden}
.k-who td>span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.k-who:is(.is-many,.is-crowd) td>span{display:none}
.k-who:is(.is-many,.is-crowd) .srt-thumb{width:52px;height:52px;margin:0}
.k-who:is(.is-many,.is-crowd) .k-chip{font-size:14px;padding:0 6px;max-width:100%}
.k-who.is-crowd :is(td,th){padding:4px 3px}.k-who.is-crowd .srt-thumb{width:46px;height:46px}.k-who.is-crowd .k-chip{font-size:12px;padding:0 4px}.k-who.is-crowd .k-chip>span{text-overflow:clip}
.k-rows.is-dense{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.k-rows.is-dense li{display:grid;grid-template-columns:54px minmax(0,1fr);gap:4px 12px;padding:8px 12px}.k-rows.is-dense .srt-thumb{width:54px;height:54px;grid-row:1/3}.k-rows.is-dense strong{font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;align-self:center}
.srt-arcade .k-rows.is-dense{gap:16px 20px}
.k-rows.is-dense .k-chip,:is(.is-many,.is-crowd) .k-rows .k-chip{min-height:30px;font-size:15px;padding:0 10px;max-width:110px}
.k-rows .k-votes{flex-wrap:wrap;justify-content:flex-end;max-width:60%}.k-rows.is-dense .k-votes{max-width:100%;gap:5px;justify-content:flex-start}
:is(.is-many,.is-crowd)>.k-rows.is-dense .k-votes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}:is(.is-many,.is-crowd)>.k-rows.is-dense .k-chip{min-height:25px;font-size:12px;padding:0 4px;max-width:none}:is(.is-many,.is-crowd)>.k-rows.is-dense .k-chip>span{text-overflow:clip}
.k-none+.k-none{margin-top:8px}
.srt-tv .k-none{max-width:calc(100% - 214px);gap:8px}.srt-tv .k-none .srt-thumb{width:44px;height:44px}
.k-side.is-many .k-took{padding:8px 14px;gap:5px}.k-side.is-many .k-three .srt-thumb{width:44px;height:44px}.k-side.is-many .k-three figcaption{display:none}.k-side.is-many{gap:9px}.k-side.is-many .k-took .k-chip{min-height:32px;font-size:17px}
.k-side.is-crowd{gap:8px}.k-side.is-crowd .k-took{padding:4px 12px;gap:0}.k-side.is-crowd .k-three{display:none}.k-side.is-crowd .k-took .k-chip{min-height:30px;font-size:16px;padding:0 12px}.k-side.is-crowd .k-took header>span:last-child{font-size:16px}
.k-took header>.k-chip{max-width:190px}
.k-took header>span:last-child{white-space:nowrap}
.srt-many{flex-wrap:nowrap}.srt-many li{min-width:0;font-size:16px}.srt-many li span{max-width:98px}.srt-many li small{flex:none}.srt-many li:not(.is-away) small{display:none}.srt-arcade .srt-many{gap:16px}.srt-arcade .srt-many li{height:40px;padding:0 10px}
.k-side .srt-ready.srt-many{flex-flow:row wrap;justify-content:center}
.k-lanes{display:grid;grid-template-rows:repeat(var(--rows),minmax(0,1fr));gap:calc(28px - var(--rows)*3px)}
.k-lanes.is-two{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:14px}
.k-lane{min-width:0;min-height:0}
.k-lanes.is-two .k-lane{padding:0 12px;gap:10px}
.k-lanes.is-two .k-chip,.k-lanes:is(.is-many,.is-crowd) .k-chip{min-height:36px;font-size:17px;padding:0 12px;max-width:130px}
.k-lanes.is-two .k-votes,.k-lanes:is(.is-many,.is-crowd) .k-votes{gap:6px;justify-content:flex-start}
.k-lanes.is-two:is(.is-many,.is-crowd) .k-votes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.k-lanes.is-two:is(.is-many,.is-crowd) .k-chip{min-height:30px;font-size:13px;padding:0 4px;max-width:none}.k-lanes.is-two:is(.is-many,.is-crowd) .k-chip>span{text-overflow:clip}
/* Finale of rounds with their own questions */
.has-questions .srt-leader h3{white-space:normal;justify-content:center;align-items:flex-end;min-height:2.4em;line-height:1.15}
.has-questions .srt-leader h3>span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}
/* Phone: the reveal without a shared screen and small devices */
.srt-phone:not(.has-icons) .srt-phone-head{padding-right:0}
.srt-hand{overflow-x:hidden}
.srt-phone .k-scroll>*{flex-shrink:0}
.srt-phone .k-chip{max-width:110px}
.k-paused{position:absolute;inset:0;display:grid;place-items:center;font:700 calc(46px*var(--size)) var(--head),sans-serif;pointer-events:none}
.srt-phone .k-scroll{overflow-x:hidden}
.srt.srt-phone .k-best .k-cand{transform:none!important}
.srt-phone.srt-arcade .k-best.is-over .k-cand.is-win .srt-portrait{box-shadow:0 0 0 4px #ffd43b,0 0 0 7px var(--line)}
.srt-phone :is(.k-cand h2,.k-verdict,.k-hero h2,.k-one-card h2){overflow-wrap:anywhere;max-width:100%}
.srt-phone .k-best,.srt-phone .k-best.is-two{position:static;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px}
.srt-phone .k-best[data-count="2"],.srt-phone .k-best[data-count="4"]{grid-template-columns:repeat(2,minmax(0,1fr))}
.srt-phone .k-best.is-two{grid-template-columns:repeat(4,minmax(0,1fr))}
.srt-phone .k-best .k-cand{position:relative;width:auto;min-width:0}
.srt.srt-phone .k-best .srt-portrait{width:100%;height:auto;aspect-ratio:3/4}
.srt-phone .k-best h2{margin-top:6px;font-size:14px;min-height:1.2em;-webkit-line-clamp:1;font-family:inherit;text-transform:none}
.srt-phone .k-best .k-votes{position:absolute;left:0;right:0;top:0;height:calc(100% - 26px);margin:0;padding:0 2px 5px;flex-flow:row wrap;justify-content:center;align-content:flex-end;gap:3px;z-index:3}
.srt-phone .k-best .k-chip,.srt-phone .k-best.is-two .k-chip{min-height:24px;font-size:12px;padding:0 7px;max-width:72px}
.srt.srt-phone .k-verdict{position:static;gap:10px;-webkit-text-stroke-width:6px;font-size:calc(26px*var(--size));white-space:normal;text-align:center}
.srt-phone .k-late-seats{position:static;font-size:16px}
.srt-phone .k-one-card{position:relative;left:auto;top:auto;width:auto;height:auto;display:flex;flex-direction:column;align-items:center}
.srt-phone .k-one-card .srt-portrait{width:min(46vw,190px);height:auto;aspect-ratio:3/4;margin:0 auto}
.srt-phone .k-one-card h2{margin-top:8px;width:auto;font-size:calc(21px*var(--size))}
.srt-phone .k-stamp{font-size:calc(22px*var(--size));padding:5px 14px;left:50%;top:18px;transform:translateX(-50%) rotate(-5deg);animation:none}
.srt-phone .k-own{position:relative;left:auto;right:auto;top:auto;bottom:auto;grid-template-columns:repeat(min(var(--n),4),minmax(0,1fr));gap:14px 10px;padding:6px 6px 0}
.srt-phone .k-own article{gap:8px}.srt-phone .k-own .k-chip{max-width:100%;min-height:28px;padding:0 8px;font-size:13px}
.srt-phone .k-own .k-turn{width:100%;height:auto;aspect-ratio:3/4;max-width:200px}.srt-phone .k-own h2{font-size:13px;height:3.5em;-webkit-line-clamp:3}
.srt-phone .k-shut{border-width:2px}.srt-phone .k-shut .srt-icon{width:42px;height:42px}.srt-phone .k-own .is-agreed .srt-portrait{outline-width:3px;outline-offset:2px}
.srt-phone .k-own>.k-stamp{translate:none;font-size:calc(24px*var(--size));padding:5px 14px;top:34%}
.srt-phone .k-built{height:auto;border-spacing:0 5px}.srt-phone .k-built thead th{height:34px;padding:0 3px}.srt-phone .k-built thead th:first-child{width:76px}
.srt-phone .k-built .k-chip{min-height:28px;font-size:12px;padding:0 6px}
.srt-phone .k-built :is(tbody th,td){padding:6px 4px;text-align:center}.srt-phone .k-built tbody th{border-left-width:4px;font-size:var(--fit-phone)}
.srt-phone .k-built .srt-cat{flex-direction:column;gap:3px}.srt-phone .k-built .srt-cat .srt-icon{width:22px;height:22px}
.srt-phone .k-pair{flex-direction:column;gap:4px;justify-content:center}.srt-phone .k-pair>span{font-size:11.5px;max-width:100%;overflow-wrap:anywhere}
.srt.srt-phone .k-built .srt-thumb{width:44px;height:60px}.srt.srt-phone .k-built .is-rest .srt-thumb{width:30px;height:40px}.srt-phone .k-built .is-rest .k-pair>span{font-size:11px}
.srt-phone .k-built.is-crowd thead th:first-child{width:58px}.srt.srt-phone .k-built.is-crowd .srt-thumb{width:28px;height:38px}.srt-phone .k-built.is-crowd .k-chip{font-size:10px;padding:0 2px}
.srt-phone .k-lanes{position:static;height:auto;grid-template-rows:none;gap:8px}
.srt-phone .k-lanes.is-two{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.srt-phone .k-lane{min-height:54px;padding:6px 12px;gap:10px}
.srt-phone .k-lane .srt-cat{flex-direction:row;align-items:center}
.srt-phone .k-lanes .k-chip{min-height:26px;font-size:13px;padding:0 9px;max-width:92px}.srt-phone .k-lanes .k-votes{gap:4px}
.srt-phone .k-cols{position:static;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px}
.srt-phone .k-cols section{gap:6px}
.srt-phone .k-cols .k-slot,.srt-phone .k-cols .k-slot.is-first{flex:none;flex-direction:column;gap:2px;padding:4px;min-height:96px;margin:0}
.srt-phone .k-cols .k-slot>b,.srt-phone .k-cols .k-slot.is-first>b{width:100%;font-size:16px;align-self:auto}
.srt-phone .k-cols .k-in{flex-direction:column;gap:3px;text-align:center;width:100%}
.srt-phone .k-cols .k-slot .srt-thumb,.srt-phone .k-cols .k-slot.is-first .srt-thumb{width:46px;height:46px}
.srt-phone .k-cols .k-slot strong,.srt-phone .k-cols .k-slot.is-first strong{font-size:12px;-webkit-line-clamp:1;width:100%}
.srt-phone .k-cols .k-slot em{font-size:12px}
.srt-phone .k-cols .k-chip{max-width:100%;padding:0 6px;font-size:13px}
.srt-phone .k-cols.is-crowd{grid-template-columns:repeat(4,minmax(0,1fr))}
.srt-phone .k-side{position:static;gap:8px}
.srt-phone .k-took .k-three{gap:6px}.srt-phone .k-took .k-three .srt-thumb{width:34px;height:34px}.srt-phone .k-three figure{flex-direction:row;font-size:13px;gap:6px}.srt-phone .k-took.is-open{gap:6px}.srt-phone .k-took:not(.is-open) .k-three{display:none}
.srt-phone .k-three figcaption{white-space:nowrap}
.srt-phone .k-who{position:static;width:100%;font-size:13px}
.srt-phone .k-who thead th{height:40px}.srt-phone .k-who tr>:first-child{width:26px;font-size:15px}.srt-phone .k-who :is(td,th){padding:5px 4px}.srt-phone .k-who .srt-thumb{width:42px;height:42px}
.srt-phone .k-who.is-crowd .srt-thumb{width:32px;height:32px}.srt-phone .k-who.is-crowd .k-chip{font-size:10px;padding:0 2px}
.srt-phone .k-rows .k-votes{max-width:100%}.srt-phone .k-rows strong{flex:1 0 46%}
.srt-phone .srt-nothing{font-size:18px}
.srt-phone .srt-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.srt-phone .srt-tabs button{flex:none}
.k-one[data-count="2"]{flex:0 1 330px;margin:auto 0}
/* Two or three cards to rank: wide rows with a readable name instead of tall slices */
@media (orientation:portrait),(min-height:561px){
.k-ten-ph:is([data-count="2"],[data-count="3"]){grid-template-columns:minmax(0,1fr);grid-template-rows:none;grid-auto-rows:minmax(0,190px);align-content:center;gap:10px}
.k-ten-ph:is([data-count="2"],[data-count="3"]) button{flex-direction:row;align-items:center;gap:14px;padding:8px 62px 8px 8px;background:var(--panel);border:2px solid var(--line);text-align:left}
.srt-sakura .k-ten-ph:is([data-count="2"],[data-count="3"]) button{border-radius:20px}
.k-ten-ph:is([data-count="2"],[data-count="3"]) .is-in{border-color:var(--accent)}
.k-ten-ph:is([data-count="2"],[data-count="3"]) .srt-portrait{flex:none;height:100%;width:auto;aspect-ratio:3/4}
.k-ten-ph:is([data-count="2"],[data-count="3"]) b{flex:1;min-width:0;height:auto;max-height:100%;font-size:19px;line-height:1.2;hyphens:manual}
.k-ten-ph:is([data-count="2"],[data-count="3"]) .k-badge{right:12px;top:50%;width:40px;height:40px;font-size:22px;transform:translateY(-50%)}
}
@media (min-width:700px) and (min-height:561px){
.k-one:not([data-count="2"],[data-count="4"]){grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:minmax(0,1fr)}
.srt-phone .k-sheet{left:50%;right:auto;width:560px;margin-left:-280px}
}
@media (orientation:portrait) and (max-height:740px){
/* A short phone: the button stays on the screen */
.srt-phase-choose.srt-mode-sort{gap:8px;padding-block:10px}.srt-phase-choose.srt-mode-sort h1{font-size:24px}
.srt-phase-choose .srt-picks:is([data-count="5"],[data-count="6"]){flex-basis:220px;min-height:200px;gap:8px 10px}
.srt-phase-choose .srt-picks:is([data-count="5"],[data-count="6"]) .srt-cap{min-height:30px}.srt-phase-choose .srt-picks:is([data-count="5"],[data-count="6"]) .srt-cap span{display:none}
.srt-phase-choose .srt-picks:is([data-count="5"],[data-count="6"]) b{font-size:13px}
.srt-phase-choose .srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]){gap:6px}.srt-phase-choose .srt-slots:not([data-count="2"],[data-count="3"],[data-count="4"]) .srt-slot{min-height:48px;padding-block:3px}
.k-one:is([data-count="5"],[data-count="6"]){grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr))}
}
@media (orientation:landscape) and (max-height:560px){
.srt-phase-choose.srt-hand:is(.srt-mode-pick,.srt-mode-line){grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto}
.srt-phase-choose:is(.srt-mode-pick,.srt-mode-line) .srt-phone-head{grid-column:2;grid-row:1}
.srt-phase-choose :is(.k-one,.k-ten-ph,.k-pad){grid-column:1;grid-row:1/-1;max-height:none}
.srt-phase-choose .k-one{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:minmax(0,1fr)}
.srt-phase-choose .k-ten-ph{grid-template-columns:repeat(5,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:minmax(0,1fr)}
.srt-phase-choose .k-ten-ph:is([data-count="2"],[data-count="3"]){grid-template-columns:repeat(3,minmax(0,1fr))}
.srt-phase-choose .k-places{grid-column:2;grid-row:2}.srt-phase-choose .k-place{height:58px}
.srt-phase-choose:is(.srt-mode-pick,.srt-mode-line) :is(.srt-say,.k-get){grid-column:2;grid-row:3;align-self:center}
/* The reveal on a phone on its side: the card and the answers next to each other */
.srt-hand:is(.srt-phase-reveal,.srt-phase-review){max-width:980px;padding-block:8px;gap:8px}
.srt-phase-reveal.srt-mode-sort .k-scroll{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 20px;align-items:center}
.srt-hand:is(.srt-phase-reveal,.srt-phase-review).srt-mode-line .k-scroll{display:block}
.srt-hand.srt-mode-line .k-scroll>.k-mini{float:left;margin:0 20px 0 0}.srt-hand.srt-mode-line .k-scroll>:not(.k-mini){overflow:hidden}.srt-hand.srt-mode-line .k-scroll>*+*+*{margin-top:8px}
.srt-hand.srt-phase-reveal .k-one-card .srt-portrait{width:min(30vw,160px)}
.srt-hand.srt-phase-reveal .k-own{grid-column:1/-1;grid-template-columns:repeat(var(--n),minmax(0,150px));gap:10px 24px}.srt-hand.srt-phase-reveal .k-own h2{height:2.3em;-webkit-line-clamp:2}
.srt-hand:is(.srt-phase-reveal,.srt-phase-review) .k-mini{width:min(46vw,56vh)}
.srt-hand.srt-phase-finale{max-width:980px;padding-block:8px}.srt-hand.srt-phase-finale .srt-leaders{grid-template-columns:repeat(auto-fit,minmax(150px,200px))}
.srt .srt-hand .srt-main{min-height:46px;height:46px;padding-block:0}.srt.srt-phone .k-verdict{font-size:calc(20px*var(--size))}
.srt-hand.srt-phase-reveal .k-best{width:100%;max-width:660px;margin:0 auto;grid-template-columns:repeat(6,minmax(0,1fr))}
.srt-hand.srt-phase-reveal .k-best.is-two{grid-template-columns:repeat(5,minmax(0,1fr))}
.srt-phase-choose .k-pad{grid-template-rows:30px repeat(3,minmax(0,1fr)) 30px;gap:5px}
}
`;
