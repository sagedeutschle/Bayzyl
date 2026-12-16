export const style=`
#casino .cs-room.ft-open{height:100dvh!important;min-height:0!important;max-height:none;padding:0;border:0;border-radius:0}
#casino .cs-room.ft-open>:not(.ft,.cs-world){display:none!important}
#casino .cs-room.ft-open .cs-world{opacity:1;filter:none;transition:none}
#casino .ft{position:absolute;inset:0;z-index:8;isolation:isolate;overflow:hidden;--edge:#ffe1a758;--panel:#0c1022f7;--mint:#80f6d5;background:linear-gradient(#020615ab,transparent 20% 72%,#030517ca);font:500 15px/1.35 var(--body);color:#fff7e9}
.ft *{box-sizing:border-box}
#casino .ft [hidden]{display:none!important}
.ft .ft-surface{position:absolute;inset:0;touch-action:none;cursor:grab}
.ft .ft-top,.ft .ft-moves,.ft .ft-choice,.ft .ft-tools,.ft .ft-seats{display:flex;align-items:center;gap:8px}
.ft .ft-top{position:absolute;top:max(12px,env(safe-area-inset-top));left:2%;right:2%;justify-content:space-between;pointer-events:none}
.ft .ft-top>*{pointer-events:auto}
.ft .ft-top strong{font:800 clamp(18px,2vw,28px)/1 var(--title);text-transform:uppercase;letter-spacing:.035em;text-shadow:0 1px 4px #000;background:#100d1fc9;padding:9px 15px;border-radius:9px}
#casino .ft button.ft-key,.ft input,.ft select{padding:9px 14px;border-radius:8px;background:#0e1229f5;color:#fff5dd;border:1px solid var(--edge);font:670 15px/1.25 var(--body);min-height:42px;touch-action:manipulation}
#casino .ft button.ft-key:is(:hover,:focus-visible){border-color:var(--mint);color:var(--mint)}
#casino .ft button.ft-key[aria-pressed=true]{color:var(--mint);background:#173e42;border-color:var(--mint)}
#casino .ft button.ft-primary{background:var(--mint);color:#061a1c;border-color:#baffee;font-weight:800;box-shadow:0 3px 16px #56eec326}
#casino .ft button.ft-primary:is(:hover,:focus-visible){background:#c9fff0;color:#061a1c}
#casino .ft button:disabled{opacity:.54}
.ft .ft-tools{flex-wrap:nowrap}
.ft .ft-panel,.ft .ft-help{background:var(--panel);border:1px solid var(--edge);border-radius:17px;box-shadow:0 20px 70px #03020ad9;padding:22px;color:#fbf6ef}
.ft .ft-panel{position:absolute;top:53%;right:4%;width:min(362px,92vw);max-height:calc(90dvh - 74px);overflow:auto;transform:translateY(-50%);display:grid;gap:15px}
#casino .ft .ft-panel h2,.ft .ft-help h2{font:800 31px/1 var(--title);letter-spacing:.025em;text-transform:uppercase;color:var(--gold)}
#casino .ft .ft-panel p,.ft .ft-help p{font-size:14px;color:#e0dbe5}
.ft .ft-panel label,.ft .ft-names{display:grid;gap:7px;min-width:0}
.ft .ft-names{grid-template-columns:1fr 1fr;gap:9px}
.ft .ft-names:has(:only-child){grid-template-columns:1fr}
.ft .ft-panel input{width:100%;min-width:0;padding:9px 11px;background:#191c32;border-color:#f3eaff38}
.ft .ft-panel .ft-choice>*{flex:1}
.ft .ft-panel .ft-number{display:grid;grid-template-columns:1fr 1fr;gap:14px}
#casino .ft select{background:#191c32;border:1px solid var(--edge);border-radius:7px;padding:8px;width:100%;min-height:39px}
.ft .ft-bar{position:absolute;bottom:max(2.8%,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);max-width:97%;width:max-content;display:grid;justify-items:center;gap:9px}
.ft .ft-seats{background:#090c1bef;border-radius:12px;max-width:100%;gap:0;overflow:hidden;box-shadow:0 4px 18px #0303177a}
.ft button.ft-seat{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:7px;padding:6px 17px;text-align:center;border-top:3px solid var(--seat);min-width:0;font-size:14px}
.ft .ft-seat b,.ft .ft-seat span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ft .ft-seat span{grid-column:1/-1}
.ft .ft-seat b{color:var(--seat)}
.ft .ft-seat small{font-size:12px;white-space:nowrap}
.ft .ft-seat em{font-style:normal}
.ft button.ft-seat:is(:hover,:focus-visible){box-shadow:inset 0 0 0 2px var(--seat)}
.ft .ft-seat[data-lit=true]{background:#ffffff15}
.ft .ft-moves{background:var(--panel);border:1px solid var(--edge);border-radius:13px;padding:7px 9px 7px 15px;max-width:100%;flex-wrap:wrap;justify-content:center}
.ft .ft-moves strong{font-size:17px;margin-right:7px}
.ft .ft-alert{position:absolute;left:50%;top:17%;transform:translateX(-50%);background:#561931;border:1px solid #ff7498;border-radius:8px;padding:10px 15px;z-index:9;width:max-content;max-width:90%;pointer-events:none}
.ft .ft-help{width:min(368px,92vw);overflow-wrap:anywhere}
.ft .ft-help p{margin:16px 0;white-space:pre-line;line-height:1.65}
.ft .ft-help .ft-choice{justify-content:end}
.ft .ft-flat{position:absolute;inset:0;background:radial-gradient(ellipse,#135758 0%,#043039 55%,#09172b 70%);display:grid;place-content:center;text-align:center;gap:10px;font-size:clamp(16px,3vw,28px);pointer-events:none}
.ft:has(.ft-flat:not([hidden])) .ft-seats{display:none}
@media(min-height:531px){#casino .ft .ft-roster{display:none}}
.ft:has(.ft-panel:not([hidden])) .ft-roster{display:none}
@media(max-width:760px){
  .ft .ft-panel{right:50%;transform:translate(50%,-50%)}
  .ft .ft-top{gap:4px}.ft .ft-tools{gap:4px}
  .ft button.ft-seat{grid-template-columns:minmax(0,1fr);padding:4px;font-size:12px;flex:1}
  .ft .ft-seats{width:min(96vw,440px)}
  .ft .ft-seat .ft-cards{display:none}
  .ft .ft-top strong{position:absolute;top:49px;left:50%;transform:translateX(-50%);font-size:18px;white-space:nowrap;padding:7px 11px}
  .ft:has(.ft-panel:not([hidden])) .ft-top strong{display:none}
  #casino .ft .ft-top button.ft-key{font-size:12px;min-height:38px;padding:6px 7px;white-space:nowrap}
  #casino .ft .ft-tools button.ft-key:nth-child(2){display:none}
  .ft .ft-moves{padding:6px 8px}
  .ft .ft-moves strong{font-size:15px;text-align:center;overflow-wrap:anywhere;margin:0}
  .ft .ft-moves strong:has(~button+button){flex-basis:100%}
}
@media(max-height:530px){
  .ft .ft-top{top:5px}.ft .ft-bar{bottom:4px;gap:3px}
  .ft .ft-top strong{position:static;transform:none;font-size:15px;padding:5px}
  .ft .ft-seats{display:none}
  .ft .ft-panel{top:56%;max-height:calc(100dvh - 62px);padding:13px;gap:10px}
  #casino .ft button.ft-key{font-size:13px;padding:5px 9px;min-height:33px}
  .ft .ft-moves{padding:3px 6px}.ft .ft-moves strong{font-size:14px}
  .ft .ft-moves strong:has(~button+button){flex-basis:auto}
  .ft .ft-flat{font-size:15px;gap:3px}
}
@media(max-width:370px){
  #casino .ft .ft-top button.ft-key{padding:5px 4px}
}
@media(max-height:530px) and (max-width:570px){
  .ft .ft-top strong{position:absolute;top:43px;transform:translateX(-50%)}
}
`;
