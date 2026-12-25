/** The five compositions, ported from the approved prototype. `qt` is the look, `q-` its parts. */
export const BASE_CSS = `
/* ===== Общее для обликов ===== */
.qt{--ok:var(--good);--no:var(--bad);--r:0px;font-variant-numeric:lining-nums}
.qt h1,.qt h2,.qt h3,.qt .q-qn b,.qt .q-cost b,.qt .q-tm b,.qt .q-lt,.qt .q-pts b,.qt .q-big,.qt .q-place,.qt .q-sum,.qt .q-chip,.qt .q-pp b{font-family:var(--head),"Douga Manrope",sans-serif;font-weight:700;line-height:1.12}
.qt .q-mk{width:1.15em;height:1.15em;flex:none;fill:none;stroke:currentColor;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
.qt svg{display:block}.qt em{font-style:normal}
.qt-page.qt-tv{display:grid;gap:20px 30px;padding:32px 52px 30px;justify-content:stretch;align-content:stretch}
.q-head{grid-area:head;display:flex;align-items:center;gap:22px;min-width:0}
.q-qn{display:flex;align-items:baseline;gap:12px;margin-right:auto;white-space:nowrap}.q-qn b{font-size:calc(30px*var(--size))}.q-qn span{font-size:22px;color:var(--muted);font-weight:700}
.q-cost{display:flex;align-items:baseline;gap:12px;white-space:nowrap}.q-cost b{font-size:calc(34px*var(--size));color:var(--accent)}.q-cost span{font-size:21px;font-weight:700;color:var(--muted)}
.q-tm{position:relative;display:grid;place-items:center;flex:none}.q-tm b{position:relative;font-size:calc(34px*var(--size))}.q-tm.is-low b{color:var(--no)}
.q-tm-no{font-size:21px;font-weight:700;color:var(--muted);white-space:nowrap}
.q-qq{grid-area:qq;min-width:0;align-self:center}.q-qq h1{font-size:calc(var(--fs)*var(--size));text-wrap:balance;hyphens:none}.q-qq p{margin-top:12px;font-size:25px;color:var(--muted);font-weight:700}
.q-med{grid-area:med;min-height:0;min-width:0;position:relative}.q-ans{grid-area:ans;min-height:0;min-width:0}
.q-art{position:relative;overflow:hidden;width:100%;height:100%}.q-art>svg{width:100%;height:100%}
.q-op{position:relative;display:flex;align-items:center;gap:16px;min-width:0;padding:10px 20px;font-weight:700;font-size:28px;line-height:1.15;background:var(--panel);color:var(--ink)}
.q-op>span{min-width:0}.q-lt{flex:none;display:grid;place-items:center;width:48px;height:48px;font-size:calc(26px*var(--size));background:var(--accent);color:var(--on-accent)}
.q-a-choice{display:grid;grid-template-columns:1fr 1fr;gap:18px}.q-a-multi{display:grid;grid-template-columns:1fr 1fr;gap:15px 18px}
.q-a-pics{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}.q-a-pics .q-op{flex-direction:column;justify-content:center;text-align:center;font-size:24px;gap:10px;padding:18px 12px}
.q-pic{width:100%;min-height:0;flex:0 1 auto}.q-pic svg{width:100%;height:100%;max-height:180px}.q-a-pics .q-lt{position:absolute;left:12px;top:12px;width:42px;height:42px;font-size:calc(23px*var(--size))}
.q-a-match{display:grid;grid-template-columns:1fr 1fr;gap:56px}.q-a-match>div{display:grid;gap:14px}.q-a-match .q-op{padding:5px 18px}.q-a-match .q-lt{width:44px;height:44px}
.q-a-order{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;align-self:center;height:min(100%,230px)}.q-a-order .q-op{flex-direction:column;justify-content:center;text-align:center;font-size:26px}.q-a-order .q-lt{width:60px;height:60px;font-size:calc(34px*var(--size))}
.q-ends{display:none}
.q-big{font-size:calc(170px*var(--size));color:var(--accent);line-height:1!important}.q-a-number{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:26px;padding-bottom:44px}.q-a-number .q-big{font-size:calc(130px*var(--size))}
.q-scale{position:relative;width:100%;height:20px}.q-scale>i{position:absolute;inset:0;background:var(--panel);border:2px solid var(--line)}.q-scale>span{position:absolute;top:32px;left:0;font-size:24px;font-weight:700;color:var(--muted)}.q-scale>span:last-child{left:auto;right:0}
.q-a-buzz{display:grid;place-items:center}.q-who{text-align:center}.q-who .q-chip{font-size:calc(80px*var(--size));padding:18px 50px}.q-who p{font-size:30px;font-weight:700;margin-top:20px}
.q-bz{position:relative;display:grid;place-items:center;width:270px;height:270px}.q-bz i{position:absolute;inset:0;border:5px solid var(--accent);border-radius:50%;animation:q-ring 2s ease-out infinite}.q-bz i+i{animation-delay:1s}.q-bz b{display:grid;place-items:center;width:210px;height:210px;border-radius:50%;background:var(--accent);color:var(--on-accent);font:700 calc(38px*var(--size))/1 var(--head)}
@keyframes q-ring{from{transform:scale(.75);opacity:1}to{transform:scale(1.25);opacity:0}}
.q-wave{display:flex;align-items:center;gap:6px;width:100%;height:100%}.q-wave i{flex:1;height:var(--h);background:var(--accent);transform-origin:50% 50%;animation:q-wave 1.1s ease-in-out calc(var(--i)*-.13s) infinite alternate}
@keyframes q-wave{to{transform:scaleY(.35)}}
.q-med-audio{display:grid;grid-template-rows:minmax(0,1fr) 10px auto;gap:16px;padding:26px 30px;background:var(--panel)}.q-med-audio p{display:flex;justify-content:space-between;font-size:22px;font-weight:700;color:var(--muted)}
.q-track{height:10px;background:color-mix(in srgb,var(--ink) 20%,transparent)}.q-track i{display:block;height:100%;width:35%;background:var(--accent)}
.q-med-video .q-track{position:absolute;left:0;right:0;bottom:0}.q-fly{animation:q-fly 5s ease-in-out infinite alternate}@keyframes q-fly{from{transform:translate(-18px,8px)}to{transform:translate(26px,-10px)}}
.q-pl{grid-area:pl;display:flex;gap:16px;align-items:center}
.q-pp{flex:1;display:flex;align-items:center;gap:12px;height:58px;padding:0 20px;font-size:24px;font-weight:700;background:color-mix(in srgb,var(--panel) 85%,transparent);color:var(--ink);transition:background .3s}
.q-pp b{margin-left:auto;font-size:calc(26px*var(--size))}.q-pp small{font-size:20px;font-weight:500;color:var(--muted)}.q-pp.is-in{background:var(--p);color:var(--on-tone)}.q-pp.is-in small{color:inherit}
.q-chip{display:inline-block;padding:7px 18px;font-size:calc(26px*var(--size));background:var(--p);color:var(--on-tone);white-space:nowrap}
.q-dots{display:flex;gap:5px;margin-left:auto;flex:none}.q-dot{display:grid;place-items:center;width:36px;height:36px;font:700 19px/1 "Douga Manrope";font-style:normal;background:var(--p);color:var(--on-tone);border-radius:50%}
/* раскрытие */
.q-res{grid-area:res;min-height:0;min-width:0}.q-rows{grid-area:rows;display:grid;grid-auto-rows:minmax(0,1fr);gap:14px;min-height:0}
.q-res .q-op{font-size:24px;padding:8px 16px;gap:12px}.q-res .q-lt{width:40px;height:40px;font-size:calc(22px*var(--size))}
.q-res .is-ok{background:var(--ok);color:var(--on-tone)}.q-res .is-ok .q-lt{background:var(--on-tone);color:var(--ok)}.q-res .is-off{opacity:.62}.q-res .is-off .q-lt{background:color-mix(in srgb,var(--ink) 25%,transparent);color:var(--ink)}
.q-res.q-a-pics{grid-template-columns:1fr 1fr;gap:14px}.q-res.q-a-pics .q-op{font-size:20px;padding:10px;gap:4px}.q-res .q-pic svg{max-height:104px}.q-res.q-a-pics .q-dots{position:absolute;right:10px;top:10px}.q-res.q-a-pics .is-off{opacity:.75}
.q-res.q-a-multi{grid-template-columns:1fr;gap:9px}.q-res.q-a-multi .q-op{font-size:23px;padding:4px 14px}.q-res.q-a-multi .q-lt{width:36px;height:36px}
.q-a-pairs,.q-a-rank{display:grid;gap:12px}.q-a-pairs .q-op{display:grid;grid-template-columns:1fr 26px 1.15fr 118px;font-size:22px}.q-a-pairs .q-link{height:4px;background:currentColor}.q-a-rank em{margin-left:auto;font:700 calc(28px*var(--size))/1 var(--head)}.q-a-rank .q-dots{margin-left:8px;width:118px}
.q-a-num{display:flex;flex-direction:column;justify-content:space-evenly;align-items:center;padding:0 24px}.q-a-num .q-big{font-size:calc(130px*var(--size));color:var(--ok)}.q-a-num .q-big small{font:700 30px "Douga Manrope";margin-left:14px;color:var(--ink)}
.is-res{margin:110px 0 40px}.is-res em{position:absolute;top:-12px;width:8px;height:44px;margin-left:-4px;background:var(--ok)}.is-res u{position:absolute;bottom:30px;margin-bottom:calc(var(--lift)*36px);padding:3px 12px;font-size:20px;font-weight:700;text-decoration:none;background:var(--p);color:var(--on-tone);white-space:nowrap}
.is-res u.is-left{transform:translateX(-100%)}.is-res u.is-left::after{left:auto;right:0}.is-res u::after{content:"";position:absolute;left:0;top:100%;width:3px;height:calc(10px + var(--lift)*36px);background:var(--p)}
.q-a-pt .q-art em{position:absolute;width:96px;height:96px;margin:-48px;border:6px solid var(--ok);border-radius:50%;box-shadow:0 0 0 2000px #0006}.q-a-pt u,.q-f-pt u{position:absolute;width:40px;height:40px;margin:-20px;display:grid;place-items:center;border-radius:50%;border:3px solid #fff;background:var(--p,var(--accent));color:var(--on-tone);font-weight:700;font-size:19px;text-decoration:none}
.q-a-text{display:grid;grid-template-rows:minmax(0,1fr) auto;gap:18px}.q-a-text .q-plate{align-self:end;padding:18px 26px;background:var(--ok);color:var(--on-tone)}.q-a-text .q-plate:only-child{align-self:center;padding:40px 44px}.q-a-text .q-plate:only-child h2{font-size:calc(100px*var(--size))}.q-plate small{font-size:20px;font-weight:700}.q-plate h2{font-size:calc(38px*var(--size));margin:6px 0 4px!important}.q-plate p{font-size:23px;font-weight:700}
.q-row{display:grid;grid-template-columns:var(--who,104px) minmax(0,1fr) auto;align-content:center;align-items:center;gap:7px 16px;padding:8px 20px;background:var(--panel)}.q-row .q-chip{text-align:center;padding:7px 8px;font-size:calc(24px*var(--size))}
.q-row strong{font-size:25px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.q-row p{grid-column:1/3;font-size:20px;line-height:1.22;color:var(--muted)}.q-row .q-pts{grid-area:1/3/3/4}.q-v-reveal[data-t=two] .q-row strong{font-size:22px}
.q-by{display:inline-block;padding:0 8px;margin-right:8px;background:var(--accent);color:var(--on-accent)}.q-by-host{background:var(--ink);color:var(--bg)}
.q-pts{display:flex;align-items:center;gap:8px;font-size:22px}.q-pts b{font-size:calc(34px*var(--size));min-width:2em;text-align:right}.is-ok .q-pts,.is-ok .q-okm{color:var(--ok)}.is-no .q-pts,.is-no .q-okm{color:var(--no)}.is-part .q-pts,.is-part .q-okm{color:var(--half)}.is-none .q-pts{color:var(--muted)}
.q-host{grid-area:host;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:22px}
.q-face{width:92px;height:92px;overflow:hidden;background:var(--panel);flex:none}.q-face img{display:block;width:150%;margin:-28% 0 0 -25%}
.q-bub small{font-size:19px;font-weight:700;color:var(--accent)}.q-bub p{font-size:25px;line-height:1.25;font-weight:700}
.q-host .qt-main{padding:0 26px;display:flex;align-items:center;gap:14px}.q-host kbd{font-size:15px}
/* проверка */
.q-v-judge{grid-template:auto auto minmax(0,1fr) auto/1fr;grid-template-areas:"head" "qq" "th" "pl"}.q-think{grid-area:th;display:flex;align-items:center;justify-content:center;gap:50px}.q-think .q-face{width:250px;height:250px}.q-think h2{font-size:calc(66px*var(--size))}.q-think p{font-size:27px;font-weight:700;margin-top:14px!important;color:var(--muted)}
.q-dotsb{display:flex;gap:12px;margin-top:26px}.q-dotsb i{width:20px;height:20px;background:var(--accent);animation:q-dot 1.2s ease-in-out infinite}.q-dotsb i:nth-child(2){animation-delay:.2s}.q-dotsb i:nth-child(3){animation-delay:.4s}@keyframes q-dot{0%,60%,100%{transform:none}30%{transform:translateY(-16px)}}
/* заставка, счёт, финал */
.q-v-intro{grid-template:minmax(0,1fr) auto auto auto/1fr;grid-template-areas:"t" "f" "pl" "host";gap:26px}.q-title{grid-area:t;align-self:center}.q-title p{font-size:32px;font-weight:700;color:var(--muted)}.q-title h1{font-size:calc(124px*var(--size));margin-top:8px!important}
.q-facts{grid-area:f;display:flex;gap:18px 56px;font-size:22px;color:var(--muted);font-weight:700}.q-facts li b{display:block;font:700 calc(32px*var(--size))/1.2 var(--head);color:var(--ink)}
.q-v-score{grid-template:auto minmax(0,1fr) auto/1fr;grid-template-areas:"head" "tb" "host"}.q-v-score .q-qn b{font-size:calc(52px*var(--size))}.q-table{grid-area:tb;display:grid;gap:18px;align-content:center}
.q-lead{display:grid;grid-template-columns:70px 170px minmax(0,1fr) 150px 110px;align-items:center;gap:20px;height:104px;padding:0 28px;background:var(--panel);font-size:23px;font-weight:700}.q-place{font-size:calc(52px*var(--size))}.q-nm{font-size:34px}.q-bar i{display:block}.q-lead .q-bar{height:26px;padding:0;background:color-mix(in srgb,var(--ink) 12%,transparent)}.q-lead .q-bar i{height:100%;width:var(--w);background:var(--p)}.q-sum{font-size:calc(46px*var(--size));text-align:right}.q-lead small{font-size:20px;color:var(--muted)}
.q-v-final{grid-template:minmax(0,1fr) auto auto/minmax(0,1fr) 600px;grid-template-areas:"t pod" "f f" "host host"}.q-v-final .q-title h1{color:var(--accent);font-size:calc(150px*var(--size))}.q-pod{grid-area:pod;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;align-items:end}.q-step{text-align:center;font-size:30px;font-weight:700}.q-step>div{margin-top:12px;background:var(--p);color:var(--on-tone);display:flex;flex-direction:column;justify-content:center;gap:8px;height:190px}.q-step.q-s1>div{height:290px}.q-step.q-s3>div{height:140px}.q-step b{font:700 calc(70px*var(--size))/1 var(--head)}.q-step em{font-size:28px}
.q-lost{position:absolute;inset:0;z-index:4;display:grid;place-items:center;background:color-mix(in srgb,var(--bg) 78%,transparent)}.q-lost .q-box{width:720px;padding:36px;text-align:center;background:var(--panel);display:grid;justify-items:center;gap:14px}.q-lost h2{font-size:calc(42px*var(--size))}.q-lost p{font-size:24px;color:var(--muted)}.q-lost .q-box>div:last-child{display:flex;gap:18px;margin-top:12px}.is-off img{filter:grayscale(1);opacity:.6}
.qt .q-alt{white-space:nowrap;min-height:60px;padding:0 18px;font-weight:700;font-size:21px;background:none;border:2px solid var(--line)}
.qt .qt-main{white-space:nowrap}
/* появление */
.is-enter .q-op,.is-enter .q-row,.is-enter .q-lead{animation:q-in .45s cubic-bezier(.2,.8,.3,1) calc(var(--i)*70ms) both}.is-enter .q-v-reveal .q-row{animation-delay:calc(var(--i)*.22s + .35s)}.is-enter .q-v-reveal .q-host,.is-enter .q-v-reveal .q-pts{animation:q-in .5s ease-out 1.1s both}.is-enter .q-step{animation:q-in .6s ease-out calc((2 - var(--i))*.35s) both}
@keyframes q-in{from{opacity:0;transform:translateY(18px)}}
/* меню хозяина */
.q-menu{gap:16px}.q-menu .q-two{display:grid;grid-template-columns:1fr 1fr;gap:9px}.q-menu .q-two .g-act{min-height:46px;font-size:17px}
.q-fix{display:grid;gap:12px}.q-fx>div:first-child{display:flex;align-items:center;gap:10px;margin-bottom:7px}.q-fx .q-chip{font-size:calc(17px*var(--size));padding:4px 10px}.q-fx em{flex:1;min-width:0;font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q-fx b{font-size:19px;margin-left:auto}
.q-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px}.g-menu .q-seg button{min-height:42px;font-size:16px;border-radius:6px}.g-menu .q-seg .is-on,.g-menu .q-seg .is-on:hover{background:var(--ink);color:var(--panel)}
.q-fx.q-pt{display:grid;grid-template-columns:1fr 124px;gap:10px;align-items:center}.q-fx.q-pt>div:first-child{margin:0;min-width:0}

/* ===== Композиции вопроса ===== */
/* Голограмма: пульт. Вопрос слева сверху, картинка справа */
.qt-holo .q-v-ask{grid-template:56px auto minmax(0,1fr) 58px/minmax(0,1fr) 450px;grid-template-areas:"head head" "qq qq" "ans med" "pl pl"}
.qt-holo .q-v-ask[data-m=ans]{grid-template-areas:"head head" "qq qq" "ans ans" "pl pl"}
.qt-holo .q-v-ask[data-m=media]{grid-template:56px minmax(0,1fr) 58px/410px minmax(0,1fr);grid-template-areas:"head head" "qq med" "pl pl"}
.qt-holo .q-v-reveal{grid-template:56px auto minmax(0,1fr) 96px/minmax(0,1fr) 570px;grid-template-areas:"head head" "qq qq" "res rows" "host host"}
/* Манга: разворот. Картинка слева, реплики справа */
.qt-manga .q-v-ask{grid-template:60px auto minmax(0,1fr) 58px/440px minmax(0,1fr);grid-template-areas:"head head" "med qq" "med ans" "pl pl"}
.qt-manga .q-v-ask[data-m=ans]{grid-template:60px auto minmax(0,1fr) 58px/1fr;grid-template-areas:"head" "qq" "ans" "pl"}
.qt-manga .q-v-ask[data-m=media]{grid-template:60px minmax(0,1fr) 58px/minmax(0,1fr) 400px;grid-template-areas:"head head" "med qq" "pl pl"}
.qt-manga .q-v-reveal{grid-template:60px auto minmax(0,1fr) 100px/570px minmax(0,1fr);grid-template-areas:"head head" "qq qq" "rows res" "host host"}
/* Сакура: одна ось по центру */
.qt-sakura .q-v-ask{grid-template:52px auto minmax(0,1fr) auto 58px/1fr;grid-template-areas:"head" "qq" "med" "ans" "pl";gap:18px}
.qt-sakura .q-v-ask[data-m=ans]{grid-template:52px auto minmax(0,1fr) 58px/1fr;grid-template-areas:"head" "qq" "ans" "pl"}
.qt-sakura .q-v-ask[data-m=media]{grid-template:52px auto minmax(0,1fr) 58px/1fr;grid-template-areas:"head" "qq" "med" "pl"}
.qt-sakura .q-v-reveal{grid-template:52px auto minmax(0,1fr) 96px/minmax(0,1fr) minmax(0,1fr);grid-template-areas:"head head" "qq qq" "res rows" "host host"}
/* Аркада: уровень сверху, окно диалога снизу */
.qt-arcade .q-v-ask{grid-template:56px minmax(0,1fr) auto 54px/minmax(0,1fr) minmax(0,1fr);grid-template-areas:"head head" "med ans" "qq qq" "pl pl";gap:26px 32px}
.qt-arcade .q-v-ask[data-m=ans]{grid-template-areas:"head head" "ans ans" "qq qq" "pl pl"}
.qt-arcade .q-v-ask[data-m=media]{grid-template-areas:"head head" "med med" "qq qq" "pl pl"}
.qt-arcade .q-v-reveal{grid-template:52px auto minmax(0,1fr) 118px/minmax(0,1fr) 570px;grid-template-areas:"head head" "qq qq" "res rows" "host host";gap:20px 34px}
/* Мацури: вопрос на полотнище, ответы рядом */
.qt-matsuri .q-v-ask{grid-template:60px minmax(0,1fr) 58px/360px 330px minmax(0,1fr);grid-template-areas:"qq head head" "qq med ans" "pl pl pl";column-gap:36px}.qt-matsuri .q-v-ask[data-m=both] .q-a-choice{grid-template-columns:1fr}
.qt-matsuri .q-v-ask[data-m=ans]{grid-template:60px minmax(0,1fr) 58px/360px minmax(0,1fr);grid-template-areas:"qq head" "qq ans" "pl pl"}
.qt-matsuri .q-v-ask[data-m=media]{grid-template:60px minmax(0,1fr) 58px/360px minmax(0,1fr);grid-template-areas:"qq head" "qq med" "pl pl"}
.qt-matsuri .q-v-reveal{grid-template:56px auto minmax(0,1fr) 96px/minmax(0,1fr) 570px;grid-template-areas:"head head" "qq qq" "res rows" "host host"}

/* ===== Голограмма ===== */
.qt-holo{--cut:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
.qt-holo :is(.q-op,.q-pp,.q-chip,.q-lt,.q-face,.q-plate,.q-send,.q-alt){clip-path:var(--cut)}.qt-holo :is(.q-chip,.q-lt,.q-row .q-chip){--cut:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px)}
.qt-holo :is(.q-op){background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 24%,var(--panel)),var(--panel) 60%)}.qt-holo .q-res .is-ok{background:var(--ok)}
.qt-holo :is(.q-med,.q-row,.q-lost .q-box,.q-a-pt .q-art,.q-a-text .q-art,.q-lead){--b:var(--accent);background:linear-gradient(var(--b),var(--b)) 0 0/26px 3px,linear-gradient(var(--b),var(--b)) 0 0/3px 26px,linear-gradient(var(--b),var(--b)) 100% 100%/26px 3px,linear-gradient(var(--b),var(--b)) 100% 100%/3px 26px,color-mix(in srgb,var(--panel) 90%,transparent);background-repeat:no-repeat}
.qt-holo .q-med:not(.q-med-audio),.qt-holo :is(.q-a-pt,.q-a-text) .q-art{padding:9px}.qt-holo .q-med-video .q-track{left:9px;right:9px;bottom:9px}
.qt-holo .q-row.is-ok{--b:var(--ok)}.qt-holo .q-row.is-no{--b:var(--no)}
.qt-holo .q-art::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,#060c1630 0 1px,transparent 1px 4px);pointer-events:none}
.qt-holo .q-tm{width:84px;height:84px;margin:-12px 0}.qt-holo .q-tm i{position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--accent) calc(var(--k)*360deg),color-mix(in srgb,var(--accent) 18%,transparent) 0);-webkit-mask:radial-gradient(circle,transparent 33px,#000 34px);mask:radial-gradient(circle,transparent 33px,#000 34px)}
.qt-holo .q-big,.qt-holo .q-title h1{text-shadow:0 0 50px color-mix(in srgb,var(--accent) 55%,transparent)}.qt-holo .is-res i{border-width:1px}
.qt-holo .q-think .q-face{animation:q-glitch 3s steps(1) infinite}@keyframes q-glitch{0%,92%,100%{transform:none}94%{transform:translateX(7px)}96%{transform:translateX(-5px)}}

/* ===== Манга ===== */
.qt-manga :is(h1,h2,h3,.q-qn b,.q-chip,.q-cost b){text-transform:uppercase}
.qt-manga :is(.q-op,.q-pp,.q-med,.q-face,.q-row,.q-lead,.q-lost .q-box,.q-plate,.q-a-pt .q-art,.q-a-text .q-art,.q-step>div,.q-alt){border:4px solid var(--line)}
.qt-manga :is(.q-med,.q-lost .q-box,.q-v-ask .q-op,.q-lead){box-shadow:8px 8px 0 var(--line)}
.qt-manga .q-v-ask .q-qq{align-self:stretch;display:flex;flex-direction:column;justify-content:center;position:relative;padding:18px 34px;background:#fff;border:5px solid var(--line);border-radius:46px/40px;z-index:1}
.qt-manga .q-v-ask .q-qq::after{content:"";position:absolute;left:-19px;top:calc(50% - 16px);width:32px;height:32px;background:#fff;border:solid var(--line);border-width:0 0 5px 5px;transform:rotate(45deg) skew(14deg,14deg);z-index:-1}
.qt-manga .q-v-ask .q-qq h1{font-size:calc(min(var(--fs),46px)*var(--size))}.qt-manga .q-v-ask[data-m=both] .q-qq h1{font-size:calc(40px*var(--size))}.qt-manga .q-v-ask .q-qq p{margin-top:6px!important;font-size:23px}
.qt-manga .q-v-ask[data-m=ans] .q-qq{padding:14px 44px;border-radius:40px/50%}.qt-manga .q-v-ask[data-m=ans] .q-qq::after{left:110px;top:auto;bottom:-19px;border-width:0 5px 5px 0}
.qt-manga .q-v-ask[data-m=media] .q-qq{background:#fff}.qt-manga .q-v-ask[data-m=media] .q-qq::after{display:none}
.qt-manga .q-v-ask .q-med{transform:rotate(-1.4deg);margin:6px 6px 12px 0}.qt-manga .q-v-ask[data-m=ans]{row-gap:34px}
.qt-manga .q-art>svg{filter:grayscale(1) brightness(1.75) contrast(1.05)}.qt-manga .q-pic svg{filter:grayscale(1) contrast(1.2)}
.qt-manga .q-art::after{content:"";position:absolute;inset:0;background:radial-gradient(#111 24%,transparent 26%) 0 0/7px 7px;opacity:.16;pointer-events:none}
.qt-manga .q-lt{background:var(--line);color:#fff;transform:skewX(-8deg)}.qt-manga .q-op:nth-child(even) .q-lt{background:var(--accent)}.qt-manga .q-res .q-op:nth-child(even) .q-lt{background:color-mix(in srgb,var(--ink) 25%,#fff)}.qt-manga .q-res .is-ok .q-lt{background:#fff!important;color:var(--ok)}
.qt-manga .q-cost b{color:var(--accent)}.qt-manga .q-tm{width:118px;height:92px;margin:-16px -8px}.qt-manga .q-tm i{position:absolute;inset:0;background:var(--line);clip-path:polygon(50% 0,59% 18%,76% 6%,77% 25%,97% 23%,86% 40%,100% 52%,84% 60%,94% 80%,74% 77%,68% 97%,54% 82%,40% 100%,33% 80%,12% 90%,18% 68%,0 62%,14% 47%,1% 30%,22% 28%,22% 8%,40% 20%)}.qt-manga .q-tm b{color:#fff}.qt-manga .q-tm.is-low i{background:var(--accent)}.qt-manga .q-tm.is-low b{color:#fff}
.qt-manga .q-qn{background:var(--line);color:#fff;padding:7px 26px 7px 52px;margin-left:-52px;clip-path:polygon(0 0,100% 0,calc(100% - 20px) 100%,0 100%)}.qt-manga .q-qn span{color:#d9d9d5}
.qt-manga .q-chip{transform:skewX(-6deg)}.qt-manga .q-v-reveal .q-qq h1{display:inline;background:linear-gradient(transparent 62%,#c91d2938 0)}
.qt-manga .q-bub{position:relative;align-self:center;padding:12px 28px;background:#fff;border:4px solid var(--line);border-radius:34px}.qt-manga .q-bub::before{content:"";position:absolute;left:-15px;top:calc(50% - 12px);width:24px;height:24px;background:#fff;border:solid var(--line);border-width:0 0 4px 4px;transform:rotate(45deg) skew(12deg,12deg)}
.qt-manga .q-title h1,.qt-manga .q-think h2{-webkit-text-stroke:0;color:var(--accent)}.qt-manga .q-bz b{border:6px solid var(--line)}.qt-manga .q-bz i{border-color:var(--line)}.qt-manga .q-wave i{background:var(--line)}.qt-manga .q-wave i:nth-child(5n){background:var(--accent)}
.qt-manga .q-scale>i{background:#fff;border-width:4px}.qt-manga .q-track{border:0;background:#ccc}.qt-manga .is-res u{border:3px solid var(--line)}

/* ===== Сакура ===== */
.qt-sakura :is(.q-op,.q-pp,.q-chip){border-radius:999px}.qt-sakura :is(.q-row,.q-lead,.q-lost .q-box,.q-plate){border-radius:28px}.qt-sakura .q-lt,.qt-sakura .q-face{border-radius:50%}
.qt-sakura :is(.q-op,.q-row,.q-lead,.q-med,.q-lost .q-box){box-shadow:0 10px 30px rgba(122,44,76,.14)}
.qt-sakura .q-v-ask .q-qq,.qt-sakura .q-v-reveal .q-qq,.qt-sakura .q-v-judge .q-qq{text-align:center;justify-self:center;max-width:1060px}.qt-sakura .q-v-ask .q-qq p{margin-top:6px!important}
.qt-sakura .q-med{justify-self:center;width:470px;border-radius:230px 230px 26px 26px;overflow:hidden;border:8px solid var(--panel)}.qt-sakura .q-v-ask[data-m=media] .q-med{width:800px;border-radius:400px 400px 28px 28px}.qt-sakura .q-v-ask[data-t=point] .q-med{width:640px;border-radius:26px}.qt-sakura .q-med-audio{padding:30px 110px 22px}.qt-sakura .q-v-ask[data-m=media] .q-med-audio{border-radius:200px;width:1000px;height:290px;align-self:center;padding:30px 130px 26px}
.qt-sakura .q-v-ask[data-m=both] .q-a-choice{grid-template-columns:repeat(4,1fr)}.qt-sakura .q-v-ask[data-m=both] .q-op{height:76px;font-size:25px}
.qt-sakura .q-a-choice:not(.q-res),.qt-sakura .q-a-multi:not(.q-res),.qt-sakura .q-a-match{align-content:center}.qt-sakura .q-a-choice .q-op,.qt-sakura .q-a-multi .q-op{min-height:76px}.qt-sakura .q-res .q-op{min-height:0}
.qt-sakura .q-a-pics .q-op,.qt-sakura .q-a-order .q-op{border-radius:150px 150px 28px 28px}.qt-sakura .q-a-pics .q-op{padding-top:44px}.qt-sakura .q-a-pics .q-lt{left:50%;margin-left:-21px}.qt-sakura .q-res.q-a-pics .q-op{border-radius:26px;padding-top:10px}.qt-sakura .q-res.q-a-pics .q-lt{left:12px;margin:0}
.qt-sakura .q-head{position:relative}.qt-sakura .q-head::after{content:"";position:absolute;left:0;right:0;bottom:-9px;height:2px;background:var(--line)}.qt-sakura .q-tm{position:static;display:block}.qt-sakura .q-tm i{position:absolute;z-index:1;left:0;bottom:-10px;height:4px;width:calc(var(--k)*100%);background:var(--accent);border-radius:4px;transition:width 1s linear}.qt-sakura .q-tm i::after{content:"";position:absolute;right:-13px;top:-8px;width:24px;height:18px;border-radius:80% 0 80% 0;background:#d8557f}
.qt-sakura .q-bub p{font:700 32px/1.12 var(--head)}.qt-sakura .q-by{border-radius:99px}.qt-sakura .q-scale>i,.qt-sakura .q-track,.qt-sakura .q-track i,.qt-sakura .q-wave i,.qt-sakura .q-lead .q-bar,.qt-sakura .q-lead .q-bar i{border-radius:99px;overflow:hidden}
.qt-sakura .q-title{text-align:center}.qt-sakura .q-v-intro .q-facts{justify-content:center;text-align:center}.qt-sakura .q-step>div{border-radius:200px 200px 0 0}.qt-sakura .q-a-pt .q-art,.qt-sakura .q-a-text .q-art{border-radius:28px;border:7px solid var(--panel)}.qt-sakura .is-res u{border-radius:99px}.qt-sakura .q-dotsb i{border-radius:80% 0 80% 0}.qt-sakura .q-alt{border-radius:99px}

/* ===== Аркада ===== */
.qt-arcade{--e:0 -4px var(--line),0 4px var(--line),-4px 0 var(--line),4px 0 var(--line)}
.qt-arcade :is(.q-op,.q-pp,.q-chip,.q-lt,.q-med,.q-face,.q-row,.q-lead,.q-lost .q-box,.q-plate,.q-a-pt .q-art,.q-a-text .q-art,.q-step>div,.q-alt){box-shadow:var(--e)}
.qt-arcade .q-v-ask .q-qq,.qt-arcade .q-host{position:relative;align-self:stretch;margin:0 5px;padding:18px 30px;background:#1b1b4b;color:#fff;box-shadow:0 0 0 5px #fff,0 0 0 10px #1b1b4b}
.qt-arcade .q-v-ask .q-qq p{color:#c9d2ff;margin-top:6px!important}.qt-arcade .q-v-ask .q-qq::after{content:"";position:absolute;right:22px;bottom:18px;border:11px solid transparent;border-top-color:#ffd43b;border-bottom:0;animation:a-blink 1s steps(1) infinite}
.qt-arcade .q-v-ask .q-qq h1{font-size:calc(min(var(--fs),50px)*var(--size))}.qt-arcade .q-host{padding:10px 18px}.qt-arcade .q-bub small{color:#ffd43b}.qt-arcade .q-host .qt-main{margin:0 5px}
.qt-arcade .q-v-ask .q-op{transition:none}.qt-arcade .q-lt{background:#ffd43b;color:var(--ink)}.qt-arcade .q-cost b{color:var(--ink)}.qt-arcade .q-cost span,.qt-arcade .q-qn span,.qt-arcade .q-tm-no{color:var(--ink)}
.qt-arcade .q-cost{background:#ffd43b;padding:3px 16px;box-shadow:var(--e)}
.qt-arcade .q-qn{background:#fff;padding:3px 16px;box-shadow:var(--e);margin-left:4px}
.qt-arcade .q-tm{width:250px;height:44px;margin-right:4px;background:#1b1b4b;box-shadow:var(--e);justify-items:end;padding-right:10px}.qt-arcade .q-tm i{position:absolute;left:4px;top:4px;bottom:4px;width:calc(var(--k)*182px);background:repeating-linear-gradient(90deg,#4fd06a 0 14px,#1b1b4b 14px 18px)}.qt-arcade .q-tm b{color:#fff}.qt-arcade .q-tm.is-low i{background:repeating-linear-gradient(90deg,#ff5a5a 0 14px,#1b1b4b 14px 18px)}.qt-arcade .q-tm.is-low b{color:#ffd43b}
.qt-arcade .q-v-reveal .q-qq h1,.qt-arcade .q-v-judge .q-qq h1,.qt-arcade .q-title,.qt-arcade .q-v-score .q-qn{paint-order:stroke fill}.qt-arcade .q-v-reveal .q-qq h1,.qt-arcade .q-v-judge .q-qq h1,.qt-arcade .q-think h2,.qt-arcade .q-facts li b,.qt-arcade .q-facts li,.qt-arcade .q-think p,.qt-arcade .q-title p,.qt-arcade .q-step>span,.qt-arcade .q-who p{color:var(--ink);paint-order:stroke fill;-webkit-text-stroke:6px #ffffffd9}
.qt-arcade .q-title h1,.qt-arcade .q-v-final .q-title h1{color:#ffd43b;-webkit-text-stroke:14px var(--line);paint-order:stroke fill}.qt-arcade .q-big{color:#ffd43b;-webkit-text-stroke:14px var(--line);paint-order:stroke fill}.qt-arcade .q-a-num .q-big small{-webkit-text-stroke:6px #fff}
.qt-arcade .q-dot,.qt-arcade .q-bz b,.qt-arcade .q-bz i,.qt-arcade .q-a-pt u{border-radius:0}.qt-arcade .q-bz b{box-shadow:var(--e),inset 0 -12px #0003}.qt-arcade .q-bz i{border-color:var(--line);animation-timing-function:steps(6)}.qt-arcade .q-a-pt .q-art em{border-radius:0}
.qt-arcade .q-wave i,.qt-arcade .q-fly{animation-timing-function:steps(4)}.qt-arcade .q-a-choice:not(.q-res){gap:24px}.qt-arcade .q-a-choice:not(.q-res),.qt-arcade .q-a-pics:not(.q-res),.qt-arcade .q-a-multi:not(.q-res),.qt-arcade .q-a-match,.qt-arcade .q-med{margin:4px}.qt-arcade .q-rows,.qt-arcade .q-table{gap:20px}.qt-arcade .q-res.q-a-multi{gap:14px}.qt-arcade .q-res.q-a-pics,.qt-arcade .q-a-pairs,.qt-arcade .q-a-rank{gap:20px}.qt-arcade .q-v-ask .q-op:first-child .q-lt{animation:a-blink 1.4s steps(1) infinite}
.qt-arcade .q-scale>i{border-width:4px;background:#fff}.qt-arcade .q-pp:not(.is-in){background:#fff}.qt-arcade .q-scale>span{color:var(--ink);background:#ffffffd9;padding:0 8px}.qt-arcade .is-enter .q-op{animation-timing-function:steps(5)}

/* ===== Мацури ===== */
.qt-matsuri .qt-page{padding-top:54px}
.qt-matsuri :is(.q-op,.q-row,.q-lead,.q-med,.q-lost .q-box,.q-plate,.q-a-pt .q-art,.q-a-text .q-art){border:2px solid var(--line);border-radius:16px}.qt-matsuri .q-art{border-radius:13px}
.qt-matsuri .q-v-ask .q-qq{align-self:stretch;position:relative;margin-top:-26px;padding:52px 26px 40px;display:flex;flex-direction:column;justify-content:center;text-align:center;background:linear-gradient(#16040a 0 14px,transparent 14px),repeating-linear-gradient(90deg,#0000 0 118px,#0002 118px 120px),linear-gradient(#b3261e,#8f1a1c);clip-path:polygon(0 0,100% 0,100% 100%,67.200% 100%,66.700% calc(100% - 46px),66.200% 100%,33.800% 100%,33.300% calc(100% - 46px),32.800% 100%,0 100%)}
.qt-matsuri .q-v-ask .q-qq h1{font-size:min(calc(min(var(--fs),49px)*var(--size)),calc(400px/var(--lw,8)));color:#fff1dc}.qt-matsuri .q-v-ask .q-qq p{color:#ffd9a8}
.qt-matsuri .q-lt{border-radius:50%;box-shadow:inset 0 0 0 3px #2e100455}.qt-matsuri .q-v-ask .q-op{background:linear-gradient(#e9b872,#c98a3e);color:#2a0a14;border:0;border-radius:8px;box-shadow:inset 0 0 0 3px #7c4a1c,0 8px 18px #0006}.qt-matsuri .q-v-ask .q-op .q-lt{background:#7a1a1c;color:#fff1dc}
.qt-matsuri .q-v-ask .q-op::before{content:"";position:absolute;left:50%;top:-9px;width:26px;height:12px;margin-left:-13px;border-radius:7px 7px 0 0;background:#a5321f}
.qt-matsuri :is(.q-pp,.q-chip){border-radius:15px/50%}.qt-matsuri .q-pp{border:2px solid var(--line)}.qt-matsuri .q-pp.is-in{border-color:#fff1dc;box-shadow:0 0 26px rgba(255,194,74,.4)}
.qt-matsuri .q-tm{width:66px;height:82px;margin:-12px 6px}.qt-matsuri .q-tm i{position:absolute;inset:0;border-radius:26px/34px;border:3px solid #ffb45c;background:repeating-linear-gradient(transparent 0 9px,#78140a59 9px 11px),linear-gradient(to top,#ff9a3c calc(var(--k)*100%),#48141f 0);box-shadow:0 0 30px rgba(255,140,60,calc(var(--k)*.8));animation:m-sway 3.6s ease-in-out infinite;transform-origin:50% -10px}.qt-matsuri .q-tm b{color:#fff;text-shadow:0 0 6px #2a0a14,0 0 6px #2a0a14,0 2px 3px #2a0a14}
.qt-matsuri .q-face{border-radius:34%/42%;border:3px solid #ffb45c;box-shadow:0 0 24px rgba(255,140,60,.4)}.qt-matsuri .q-bz b{box-shadow:0 0 60px rgba(255,170,60,.6)}
.qt-matsuri .q-wave i{border-radius:9px;background:linear-gradient(#ffe6a3,#ff7a3c)}.qt-matsuri .q-title h1,.qt-matsuri .q-big{text-shadow:0 0 60px rgba(255,150,50,.6)}.qt-matsuri .q-by{border-radius:7px}.qt-matsuri .q-step>div{border-radius:16px 16px 0 0}.qt-matsuri .is-res u{border-radius:9px}.qt-matsuri .q-scale>i,.qt-matsuri .q-track,.qt-matsuri .q-track i,.qt-matsuri .q-lead .q-bar,.qt-matsuri .q-lead .q-bar i{border-radius:9px;overflow:hidden}.qt-matsuri .q-alt{border-radius:22px/50%}.qt-matsuri .q-dotsb i{border-radius:40%}

/* ===== Телефон ===== */
.q-ph{position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;padding:16px 16px 18px}
.q-ptop{display:flex;align-items:center;gap:12px;font-weight:700;flex:none;min-height:32px}.q-ptop>b{font:700 calc(24px*var(--size))/1 var(--head)}.q-ptop small{font-size:.65em;color:var(--muted)}.q-pc{font-size:17px}.q-pc em{color:var(--no);margin-left:8px}.q-ptop .q-pt{margin-left:auto;font:700 calc(26px*var(--size))/1 var(--head)}
.q-pbar{flex:none;height:6px;margin-top:-4px;background:color-mix(in srgb,var(--ink) 16%,transparent);overflow:hidden}.q-pbar i{display:block;height:100%;background:var(--accent);transform-origin:0 50%;transition:transform 1s linear}
.q-ptxt{font-size:calc(23px*var(--size))!important;line-height:1.18!important;margin:4px 0 2px!important;flex:none;text-wrap:balance}
.q-f{flex:1;min-height:0;overflow-y:auto;scrollbar-width:none;padding:5px}.q-f .q-op{width:100%;border:0;min-height:62px;font-size:20px;text-align:left;padding:8px 16px;gap:14px}.q-f .q-lt{width:38px;height:38px;font-size:calc(20px*var(--size))}
.q-f-list{display:flex;flex-direction:column;gap:12px;justify-content:flex-end}.q-f-list>:first-child{margin-top:auto}.q-f-multi .q-op{min-height:58px}
.qt .q-f .q-op.is-on{background:var(--accent);color:var(--on-accent)}.qt .q-f .q-op.is-on .q-lt{background:var(--on-accent);color:var(--accent)}
.q-f-multi .q-lt,.q-f-order .q-lt{background:color-mix(in srgb,var(--ink) 14%,transparent)!important;color:inherit!important}.qt .q-f-order .is-on .q-lt,.qt .q-f-multi .is-on .q-lt{background:var(--on-accent)!important;color:var(--accent)!important}
.q-f-pics{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-content:end}.q-f-pics .q-op{flex-direction:column;justify-content:center;text-align:center;font-size:17px;height:186px;gap:8px;padding:12px 8px;position:relative}.q-f-pics .q-lt{position:absolute;left:8px;top:8px}.q-f-pics .q-pic{margin-top:26px}.q-f-pics .q-pic svg{height:92px}
.q-note{font-size:16px;color:var(--muted);text-align:center;font-weight:700}
.q-f-text{display:flex;flex-direction:column;gap:18px;justify-content:center}.q-f-text label span{display:flex;justify-content:space-between;font-size:17px;font-weight:700;margin-bottom:8px}.q-f-text label em{color:var(--muted)}.q-f-text input{width:100%;height:64px;padding:0 18px;font:700 22px "Douga Manrope";color:var(--ink);background:var(--panel);border:3px solid var(--line);border-radius:var(--r);outline:0}.q-f-text input:focus{border-color:var(--accent)}.q-f-text input::placeholder{color:var(--muted);font-weight:500}.q-first{font:700 calc(32px*var(--size))/1.1 var(--head);text-align:center;color:var(--accent)}
.q-f-match{display:flex;flex-direction:column;gap:14px;justify-content:space-between}.q-slots{display:grid;gap:9px}.q-slot{display:grid;gap:3px;min-height:70px;align-content:center;padding:8px 14px;text-align:left;background:var(--panel);border:3px solid transparent;border-radius:var(--r)}.q-slot span{font-size:16px;color:var(--muted);font-weight:700}.q-slot strong{font-size:19px;min-height:1.3em}.q-slot:not(.is-full) strong{color:var(--accent);font-size:17px}.q-slot.is-cur{border-color:var(--accent)}
.q-tray{display:grid;grid-template-columns:1fr 1fr;gap:9px}.q-tray button{min-height:58px;padding:6px 8px;font-size:17px;font-weight:700;line-height:1.1;background:var(--accent);color:var(--on-accent);border:0;border-radius:var(--r)}.qt .q-tray .is-used{background:color-mix(in srgb,var(--ink) 12%,transparent);color:var(--muted)}
.q-f-num{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}.q-f-num output{font:700 calc(130px*var(--size))/1 var(--head);color:var(--accent)}.q-f-num small{font-size:22px;font-weight:700}.q-stp{display:flex;gap:12px;align-items:center;width:100%;margin-top:30px}.q-stp button{width:62px;height:62px;flex:none;font-size:34px;line-height:1;background:var(--panel);border:2px solid var(--line);border-radius:var(--r)}.q-stp input{flex:1;min-width:0;height:44px;accent-color:var(--accent)}
.q-f-pt{display:flex;flex-direction:column;justify-content:center;gap:14px}.q-f-pt .q-art{height:auto;aspect-ratio:16/10;cursor:crosshair;border:3px solid var(--line);overflow:hidden}
.q-f-buzz{display:grid;place-content:center;justify-items:center;gap:26px}.q-f-buzz button{position:relative;width:290px;height:290px;border-radius:50%;border:0;background:var(--accent);color:var(--on-accent);box-shadow:0 14px 0 color-mix(in srgb,var(--accent) 60%,#000)}.q-f-buzz button:active{transform:translateY(10px);box-shadow:0 4px 0 color-mix(in srgb,var(--accent) 60%,#000)}.q-f-buzz b{font:700 calc(54px*var(--size))/1 var(--head)}
.qt.qt-phone .q-send{flex:none;min-height:66px;width:100%;font-size:calc(24px*var(--size))}.qt-phone .q-quiet{align-self:center;min-height:44px;padding:0 18px;background:none;border:0;font-weight:700;font-size:16px;color:var(--ink)!important;text-decoration:underline;text-underline-offset:4px}.qt-phone .q-quiet:disabled{visibility:hidden}
.q-ph-msg .q-msg,.q-ph-res .q-msg{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px}.q-ph .q-msg h1{font-size:calc(40px*var(--size))}.q-ph .q-msg p{font-size:18px;color:var(--muted);font-weight:700;max-width:300px}.q-ph .q-msg .q-mine{font-size:22px;color:var(--ink)}
.q-okm{font-size:70px;color:var(--accent)}.q-ph-res .q-msg h1{font-size:calc(96px*var(--size))}.q-ph-res.is-no .q-msg h1{color:var(--no)}.q-ph-res.is-ok .q-msg h1{color:var(--ok)}
.q-right{flex:none;padding:14px 18px;background:var(--panel);border-radius:var(--r)}.q-right small{font-size:15px;color:var(--muted);font-weight:700}.q-right strong{display:block;font-size:19px;line-height:1.35}.qt-phone .q-sum{display:flex;justify-content:space-between;flex:none;padding:6px 18px 0;font-size:20px!important;font-weight:700}
.qt-phone .q-sum b{font:700 calc(30px*var(--size))/1 var(--head)}.q-me{text-align:center;padding-top:12px}
/* облики на телефоне */
.qt-phone.qt-sakura{--r:22px}.qt-phone.qt-matsuri{--r:12px}.qt-phone.qt-holo .q-f .q-op{clip-path:var(--cut)}.qt-phone.qt-sakura .q-f-pics .q-op{border-radius:26px;padding:12px 8px}.qt-phone.qt-sakura .q-f-pics .q-lt{left:8px;margin:0}.qt-phone.qt-sakura .q-f .q-op{box-shadow:0 5px 16px rgba(122,44,76,.12)}
.qt-phone.qt-manga .q-f .q-op,.qt-phone.qt-manga :is(.q-slot,.q-right,.q-tray button,.q-stp button,.q-f-text input){border:3px solid var(--line)}.qt-phone.qt-manga .q-f .q-op{box-shadow:4px 4px 0 var(--line)}.qt-phone.qt-manga .q-slot.is-cur{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}.qt-phone.qt-manga .q-f-buzz button{border:6px solid var(--line);box-shadow:0 14px 0 var(--line)}.qt-phone.qt-manga .q-send{border-width:4px;box-shadow:none}.qt-phone.qt-manga .q-tray .is-used{border-style:dashed}
.qt-phone.qt-arcade{--e:0 -3px var(--line),0 3px var(--line),-3px 0 var(--line),3px 0 var(--line)}.qt-phone.qt-arcade :is(.q-slot,.q-right,.q-tray button,.q-stp button,.q-f-text input,.q-pbar){box-shadow:var(--e);border-color:transparent}.qt-phone.qt-arcade .q-slot.is-cur{background:#ffd43b}.qt-phone.qt-arcade .q-slot.is-cur :is(span,strong){color:var(--ink)}.qt-phone.qt-arcade .q-f-buzz button{border-radius:0;width:250px;height:250px;box-shadow:var(--e),inset 0 -14px #0003}.qt-phone.qt-arcade .q-pbar{margin:0 3px;background:#fff}.qt-phone.qt-arcade .q-send.qt-main{width:calc(100% - 10px)!important}.qt-phone.qt-arcade :is(.q-note,.q-msg p){color:var(--ink);background:#ffffffd9;padding:4px 10px;align-self:center}.qt-phone.qt-arcade .q-f-num .q-stp button{background:#fff}.qt-phone.qt-arcade .q-first{color:var(--accent);-webkit-text-stroke:6px #fff;paint-order:stroke fill}.qt-phone.qt-arcade .q-f-num output{-webkit-text-stroke:12px #fff;paint-order:stroke fill}.qt-phone.qt-arcade .q-sum{background:#ffffffd9;padding:8px 14px}
.qt-phone.qt-matsuri .q-f .q-op{border-color:#8f3a38}.qt-phone.qt-matsuri .q-slot:not(.is-cur){border-color:var(--line)}
@media(prefers-reduced-motion:reduce){.qt .q-tm i{animation:none}}

.qt *{font-variant-numeric:lining-nums!important}
.q-res .is-ok .q-dot{box-shadow:0 0 0 2px var(--on-tone)}
.qt-sakura .q-res.q-a-choice .q-op{border-radius:32px}
.qt-arcade .q-v-ask[data-m=media] :is(.q-med-video,.q-med-street){justify-self:center;width:620px}
.qt-manga .q-a-match>div{gap:12px}.qt-manga .q-a-match .q-op{border-width:3px;box-shadow:5px 5px 0 var(--line)}.qt-manga .q-a-match .q-lt{width:40px;height:40px}
.q-res.q-a-text .q-art+.q-plate{padding:12px 22px}.q-res.q-a-text .q-art+.q-plate h2{font-size:calc(31px*var(--size))}.qt-holo .q-res.q-a-text .q-art+.q-plate h2,.qt-matsuri .q-res.q-a-text .q-art+.q-plate h2{font-size:27px}
.qt-phone .q-sum span{font:700 20px "Douga Manrope"}
.qt .g-menu .g-act.is-main{font-size:21px}
.q-fix{grid-template-columns:minmax(0,1fr)}.q-fx,.q-fx>div{min-width:0}
`;
