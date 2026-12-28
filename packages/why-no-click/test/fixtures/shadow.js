const root = document.querySelector("x-card").attachShadow({ mode: "open" });
const sheet = new CSSStyleSheet();
sheet.replaceSync(".wrap{position:relative;width:300px}button{width:160px;height:44px}.veil{position:absolute;inset:0}");
root.adoptedStyleSheets = [sheet];
for (const [tag, name] of [["div", "wrap"], ["button", ""], ["div", "veil"]]) {
  const el = document.createElement(tag);
  if (tag === "button") { el.id = "target"; el.textContent = "Buy"; }
  el.className = name;
  if (name === "wrap") root.append(el); else root.firstChild.append(el);
}
