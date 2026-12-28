export const css = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  pointer-events: none !important;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
[hidden] { display: none !important; }
.shield, .box, .line, .panel { position: fixed; }
.shield { inset: 0; pointer-events: auto; cursor: crosshair; }
.box, .panel, pre, button { border: 2px solid #1B1A17; border-radius: 6px; }
.box { outline: 2px solid #FFFDF8; }
.culprit { border-color: #E0301E; background: repeating-linear-gradient(45deg, #0000 0 6px, #E0301E55 6px 9px); }
.tag { position: absolute; bottom: 0; padding: 0 6px; background: #E0301E; color: #FFFDF8; font: 700 11px/1.5 system-ui; }
.line { height: 2px; background: #1B1A17; transform-origin: 0 50%; }
.panel, button { background: #FFFDF8; color: #1B1A17; }
.panel {
  right: 8px; bottom: 8px; display: flex; flex-direction: column; gap: 10px;
  width: min(360px, 100% - 16px); max-height: min(85%, 560px); padding: 12px;
  pointer-events: auto; font: 14px/1.45 system-ui, sans-serif;
}
.top { top: 8px; bottom: auto; }
.left { left: 8px; right: auto; }
h2 { font-size: 16px; line-height: 1.3; }
h3 { font-size: 14px; }
.body { display: grid; gap: 10px; overflow: auto; min-height: 0; padding: 3px; overflow-wrap: anywhere; }
article { display: grid; justify-items: start; gap: 6px; padding-top: 10px; border-top: 2px solid #1B1A17; }
.blamed h3 { text-decoration: underline 3px #E0301E; }
i { margin-left: 6px; font-weight: 400; }
pre { justify-self: stretch; padding: 8px; white-space: pre-wrap; }
.body > p, code { font: 12px/1.5 monospace; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button { min-height: 32px; padding: 4px 10px; font: 600 13px system-ui; cursor: pointer; }
button:hover { background: #1B1A17; color: #FFFDF8; }
button:focus-visible { outline: 3px solid #1B1A17; outline-offset: 2px; }
.live { opacity: 0; }
@media (max-width: 500px) {
  .panel { left: 8px; right: 8px; width: auto; max-height: 55%; }
  button { min-height: 44px; }
}
`;
