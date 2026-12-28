# Why No Click

When a button looks right but does nothing, this tool shows web developers which element is blocking the click, in the page they already have open.

![Why No Click explaining a cookie notice: the Accept button has z-index 9999 but is trapped under a promo banner, which is marked with red stripes](docs/demo.png)

**[Try it on six broken buttons](https://why-no-click.sahilsiddiqui.xyz)**. Drag the bookmarklet to your bookmarks bar, open any page, click the bookmark, then click the button that will not respond.

It runs in the page you already have open, so your login, open menu and scroll position stay as they are. It has no dependencies and makes no network requests.

## Usage

This is the `explain()` call from the package, on a button with the id `buy`:

```ts
import { explain } from "./packages/why-no-click/dist/index.js";

const { clickable, reachable, findings } = explain(document.querySelector("#buy")!);
console.log(clickable, reachable, findings[0].title);
```

`explain(element)` only reads the page. It does not change attributes, styles, scroll or focus. `clickable` is `"yes"`, `"partly"` or `"no"`, and `reachable` is the share of the element that takes a click, from 0 to 1. Each finding has a `cause`, a `culprit`, a `title`, a `detail`, a copyable `fix` and a `certain` flag. When nothing is in the way, there is one finding with the cause `"none"`.

## Ways to run it

[The site](https://why-no-click.sahilsiddiqui.xyz) has all three ready to copy, with nothing to build. To host the files yourself, run `bun run build`. The outputs are in `packages/why-no-click/dist/`.

- **Bookmarklet.** Make a bookmark whose address is the contents of `dist/bookmarklet.txt`. Click it on a page to open the picker, and click it again to close. The whole tool is inside the address, so no file is fetched.
- **Script tag.** Serve `dist/why-no-click.js` next to your page and add `<script src="/why-no-click.js" defer></script>`. It starts as soon as it loads.
- **Code.** Call `start()` to open the picker, `stop()` to remove it, or `explain()` as above.

In the picker, Tab or the arrow keys move between buttons and links on the screen, Enter picks one, and Escape goes back, then closes.

## What it checks

- `covered`: another element, visible or not, is on top.
- `z-index-trap`: a high z-index is stuck inside a stacking context such as a transform or opacity.
- `pseudo-element`: a `::before` or `::after` is probably on top. This is marked as not certain.
- `pointer-events`: `pointer-events: none` is set.
- `disabled`: the `disabled` attribute, on the element or on a fieldset.
- `inert`: `inert`, or an open modal dialog that does not contain the element.
- `no-size`, `hidden` and `clipped`: the element has no size, is not rendered, or an ancestor's overflow cuts it off.
- `off-screen`: it is outside the window or scrolled away. The tool says to scroll to it and does not scroll for you.
- `aria-disabled`: marked disabled, but the browser still sends the click. This is marked as not certain.

## Known limits

- It does not read your JavaScript. A handler that swallows the click or calls `preventDefault()` looks like "nothing is in the way".
- It cannot see into closed shadow roots or cross-origin iframes. The picker skips iframes.
- Coverage is measured on a grid of 25 points inside the visible part of the element, so a very thin overlap can be missed.
- Some sites and some browsers block bookmarklets.
- It has been tested in Chrome only.

## How it works

The main choice is to ask the browser where a click would land, rather than model the page's CSS. `explain()` takes a grid of points inside the visible part of the element, calls `elementFromPoint` at each one and goes into open shadow roots. The browser already resolves stacking and most transforms, so the answer about what is on top comes from the browser itself. The tool reads computed styles to explain why that element is there, and works out clipping and rotated boxes itself. The picker needs a different approach, because a covered element or one with `pointer-events: none` never wins a hit test. So it picks the smallest interactive element whose box contains the pointer.

## Contributing

Issues and pull requests are welcome. To work on the site, run `bun install` and then `bun run dev`. The root commands are `bun run test`, which builds and then runs the tests in an installed Google Chrome, and `bun run build`. Each new cause needs a unit test, and a clean button for that cause that must not be flagged.

## Licence

MIT. See [LICENSE](packages/why-no-click/LICENSE).

Built by [Sahil Siddiqui](https://sahilsiddiqui.xyz/), senior frontend developer.
