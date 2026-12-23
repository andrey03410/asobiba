/** Side menu of the shared screen, its handle, the undo toast and the pause. */
export const MENU_CSS = `
.srt kbd{display:inline-grid;place-items:center;min-width:1.9em;padding:.1em .5em;border:1.5px solid currentColor;border-radius:.35em;font:700 .8em/1.35 "Douga Manrope",system-ui,sans-serif;opacity:.8}
.srt-screen .srt-tv{transform-origin:0 50%;transition:transform .32s cubic-bezier(.2,.8,.3,1)}
.srt-screen.has-menu:not(.is-narrow) .srt-tv{transform:scale(.73)}
/* Controls keep one size in any window: a layer of its own, scaled as a whole. */
.g-over{position:absolute;z-index:6;left:0;top:0;width:calc(100%/var(--u));height:calc(100%/var(--u));transform:scale(var(--u));transform-origin:0 0;pointer-events:none}
.g-over>*{pointer-events:auto}
.g-over>.g-pause,.g-over>.g-offline{pointer-events:none}
.g-menu{position:absolute;z-index:6;right:0;top:0;bottom:0;width:344px;padding:24px 24px 20px;display:flex;flex-direction:column;gap:18px;overflow-y:auto;outline:0;background:var(--panel);color:var(--ink);border-left:2px solid var(--line);transform:translateX(102%);visibility:hidden;transition:transform .32s cubic-bezier(.2,.8,.3,1),visibility 0s .32s}
.has-menu .g-menu{transform:none;visibility:visible;transition-delay:0s}
.g-menu header{display:flex;align-items:center;justify-content:space-between}
.g-menu h2{margin:0;font-size:calc(28px*var(--size));line-height:1.1}
.g-menu h3{margin:0 0 10px;font-size:calc(20px*var(--size));line-height:1.1}
.g-menu button{font-weight:700;border:0;background:color-mix(in srgb,var(--ink) 9%,transparent);color:inherit}
.g-menu button:disabled{opacity:.5}
.g-menu .is-now:disabled,.g-rounds button:disabled{opacity:1}
.g-menu button:hover:not(:disabled){background:color-mix(in srgb,var(--ink) 17%,transparent)}
.g-menu .g-x{width:44px;height:44px;margin:-6px -8px -6px 0;display:grid;place-items:center;border-radius:8px;background:none}
.g-x svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round}
.g-acts{display:grid;gap:9px}
.g-act{position:relative;overflow:hidden;min-height:56px;padding:0 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:8px;font-size:20px;line-height:1.15;text-align:left;touch-action:none;user-select:none;-webkit-user-select:none}
.g-act kbd{font-size:14px;flex:none}
.g-act[data-hold]{flex-direction:column;align-items:flex-start;justify-content:center;gap:2px}
.g-act small{font-size:15px;line-height:1.1;font-weight:500;color:var(--muted)}
.g-menu .g-act.is-main,.g-menu .g-act.is-main:hover{background:var(--accent);color:var(--on-accent)}
.g-act::before{content:"";position:absolute;inset:0;z-index:0;background:var(--accent);opacity:.45;transform:scaleX(0);transform-origin:0 50%}
.g-act>*{position:relative}
.g-act.is-pressing::before{transform:none;transition:transform 1s linear}
.g-rounds{display:grid;grid-template-columns:repeat(6,1fr);gap:7px}
.g-rounds button{height:44px;padding:0;border-radius:8px;font-size:18px}
.g-rounds .is-now{background:var(--accent);color:var(--on-accent)}
.g-rounds button:disabled:not(.is-now){background:none;color:var(--muted);border:2px dashed var(--line)}
.g-rounds .is-skipped{background:linear-gradient(to top right,transparent 47%,var(--ink) 47% 53%,transparent 53%),color-mix(in srgb,var(--ink) 9%,transparent);color:var(--muted)}
.g-menu .g-list{flex:0 1 auto;min-height:120px;display:flex;flex-direction:column}.g-menu .g-rounds{overflow-y:auto;padding:1px}
.g-rounds.is-many{grid-template-columns:repeat(8,1fr);gap:5px}.g-rounds.is-many button{height:34px;font-size:15px}
.g-menu section p{margin:10px 0 0;font-size:15px;line-height:1.3;color:var(--muted)}
.g-menu footer{margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.g-menu footer button{min-height:44px;padding:0 8px;border-radius:8px;font-size:16px}
.srt-screen button:focus-visible{outline:4px solid var(--ink);outline-offset:3px}
/* Lives in the empty margin under the cards: 30px high, the game never draws there. */
.g-tab{position:absolute;z-index:5;right:0;bottom:0;height:29px;padding:0 14px 0 16px;display:flex;align-items:center;gap:9px;border:2px solid var(--line);border-width:2px 0 0 2px;border-radius:10px 0 0 0;background:var(--panel);color:var(--ink);font-size:17px;line-height:1;font-weight:700;transform:translateY(102%);transition:transform .22s}
.g-tab kbd{font-size:13px;line-height:1.2}
.is-awake .g-tab,.g-tab:focus-visible{transform:none}
@media (hover:none){.g-tab{transform:none}}
.srt-screen.is-full:not(.is-awake):not(.has-menu){cursor:none}
.has-menu .g-tab{display:none}
.g-next{display:flex;align-items:center;gap:12px}
/* What just happened and the way back */
.g-toast{position:absolute;z-index:7;right:40px;top:22px;display:flex;animation:g-in .3s cubic-bezier(.2,.8,.3,1);align-items:center;gap:20px;padding:12px 14px 12px 24px;border-radius:12px;background:var(--ink);color:var(--bg);font-size:22px;font-weight:700;white-space:nowrap}
.has-menu .g-toast{right:364px}
.g-toast button{min-height:48px;padding:0 16px;border:0;border-radius:8px;background:var(--bg);color:var(--ink);font-weight:700}
@keyframes g-in{from{opacity:0;transform:translateY(-24px)}}
.g-offline{position:absolute;z-index:7;left:50%;top:18px;margin:0;transform:translateX(-50%);padding:8px 20px;border-radius:8px;background:var(--ink);color:var(--bg);font-size:20px;font-weight:700}
.g-pause{position:absolute;z-index:5;inset:0;display:grid;place-content:center;justify-items:center;gap:18px;background:color-mix(in srgb,var(--bg) 78%,transparent)}
.g-pause b{font:700 calc(110px*var(--size))/1 var(--head),sans-serif}.g-pause span{font-size:26px}
.has-menu .g-pause{right:344px}
.is-paused .srt-tv *,.is-paused .srt-backdrop *,.is-paused .srt-hand *{animation-play-state:paused!important}
.srt-phone.is-paused .srt-hand{pointer-events:none;opacity:.07}
.srt-manga .g-menu{border-left:5px solid var(--line)}
.srt-manga :is(.g-act,.g-rounds button,.g-toast,.g-toast button,.g-menu footer button,.g-tab),.srt-arcade :is(.g-act,.g-rounds button,.g-toast,.g-toast button,.g-menu footer button,.g-tab){border-radius:0}
.srt-manga :is(.g-act,.g-menu footer button){box-shadow:inset 0 0 0 3px var(--line)}
.srt-arcade .g-menu{border-left:6px solid var(--line)}
.srt-arcade .g-act{box-shadow:inset 0 -5px rgba(27,27,75,.2)}
.srt-sakura :is(.g-act,.g-menu footer button){border-radius:999px;padding-inline:20px}
.srt-holo :is(.g-act,.g-rounds button,.g-toast){border-radius:3px}

@media(prefers-reduced-motion:reduce){.srt-screen .srt-tv,.g-menu,.g-tab{transition:none}.g-toast{animation:none}}
.srt-phone .g-toast{left:12px;right:12px;top:auto;bottom:82px;gap:10px;padding:8px 8px 8px 16px;font-size:16px;justify-content:space-between;white-space:normal;z-index:3}
.srt-phone .g-toast button{min-height:44px;font-size:16px}
/* The host at the table: the same commands inside the phone sheet */
.srt-phone .k-sheet{max-height:92%;overflow-y:auto}
.k-sheet .g-acts{margin-bottom:4px}
.k-sheet .g-act{justify-content:space-between;gap:10px;padding:0 16px;font-size:18px}
.k-sheet .g-act[data-hold]{align-items:flex-start;justify-content:center;gap:0}
.srt .k-sheet .g-act.is-main{background:var(--accent);color:var(--on-accent)}
.k-sheet .g-list h3{margin:4px 0 8px;font-size:calc(18px*var(--size))}
.k-sheet .g-rounds{grid-template-columns:repeat(auto-fill,minmax(42px,1fr))}.k-sheet .g-rounds button{min-height:42px;height:42px;padding:0;justify-content:center;border-radius:8px;gap:0}
.k-sheet .g-list p{margin:8px 0 4px;font-size:14px}
.srt .k-sheet button:disabled{opacity:.5}
`;
