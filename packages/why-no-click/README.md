# why-no-click

Point at a button that will not respond and see what is blocking it, in the page you already have open.

It runs in the current tab, so your login, open menu and scroll position are all still there. No dependencies, no network requests.

## Use it

**Bookmarklet.** Make a bookmark whose address is the contents of `dist/bookmarklet.txt`. Open a page, click the bookmark, then click the thing that will not respond. Click the bookmark again to close.

**Script tag.** Serve `dist/why-no-click.js` with your page while you debug. It starts as soon as it loads.

```html
<script src="/why-no-click.js" defer></script>
```

**From code.**

```ts
import { explain, start, stop } from "why-no-click";

const { clickable, reachable, findings } = explain(document.querySelector("#buy")!);
start(); // open the picker
stop(); // remove it
```

`explain(element)` only reads the page. It does not change attributes, styles, scroll or focus. It returns:

| Field | Meaning |
| --- | --- |
| `clickable` | `"yes"`, `"partly"` or `"no"` |
| `reachable` | share of the element that takes a click, from 0 to 1 |
| `findings` | each with `cause`, `culprit`, `title`, `detail`, `fix` and `certain` |

When nothing is in the way there is a single finding with the cause `"none"`.

## With the keyboard

While picking, Tab or the arrow keys move between buttons and links on screen, Enter picks one, and Escape goes back, then closes.

## What it finds

| Cause | What happened |
| --- | --- |
| `covered` | another element, visible or not, is on top |
| `z-index-trap` | a high z-index is stuck inside a stacking context |
| `pseudo-element` | a `::before` or `::after` is probably on top (not certain) |
| `pointer-events` | `pointer-events: none` |
| `disabled` | the `disabled` attribute, its own or a fieldset's |
| `inert` | `inert`, or an open modal dialog |
| `no-size` | it is zero pixels wide or tall |
| `hidden` | `display`, `visibility` or a closed `<details>` |
| `clipped` | an ancestor's `overflow` cuts it off |
| `off-screen` | outside the window or scrolled away |
| `aria-disabled` | marked disabled, though the browser still sends the click |

## What it cannot tell you

- It does not read your JavaScript. A handler that swallows the event, calls `preventDefault()` or was never attached shows up as "nothing is in the way".
- It cannot see into closed shadow roots or cross-origin iframes.
- Coverage is measured at a grid of points, so a very thin overlap can be missed.
- Some sites and some browsers block bookmarklets.
- It is tested in Chrome only.

## Development

```sh
bun install
bun run typecheck
bun run test   # builds, then runs the tests in an installed Google Chrome
```

## Licence

MIT
