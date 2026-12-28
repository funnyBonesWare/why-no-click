import { FUNCTION_CALL, SCRIPT_TAG } from "@/lib/snippets";
import { useBookmarklet } from "@/lib/useBookmarklet";

import { CopyButton } from "./CopyButton";

const ways = [
  {
    id: "bookmarklet",
    name: "Bookmarklet",
    text: "Drag the tape strip at the top to your bookmarks bar, or copy this as a bookmark's address. Click it on any page.",
  },
  {
    id: "script-tag",
    name: "Script tag",
    text: "Add this to a page while you debug. Take it out before you ship.",
    code: SCRIPT_TAG,
  },
  {
    id: "function-call",
    name: "Function call",
    text: "Run this in the console or in a browser test. Pass the element that will not click.",
    code: FUNCTION_CALL,
  },
];

export function Worksheet() {
  const bookmarklet = useBookmarklet();

  return (
    <section aria-labelledby="ways-heading" className="mx-auto max-w-[1240px] px-5 sm:px-8">
      <h2 id="ways-heading" className="text-[clamp(2.5rem,6vw,5rem)]">
        Three ways to use it
      </h2>
      <ol className="mt-10 border-2 border-ink bg-paper shadow-[6px_7px_0_var(--bench-shadow)]">
        {ways.map((way, index) => {
          // The bookmarklet is the whole tool, so only its opening is shown. Copy takes all of it.
          const code = way.code ?? bookmarklet;
          const shown = way.code ?? `${bookmarklet.slice(0, 96) || "javascript:"}…`;
          return (
          <li
            key={way.id}
            id={way.id}
            className="grid gap-x-10 gap-y-5 border-ink p-5 not-last:border-b-2 sm:p-8 lg:grid-cols-[17rem_minmax(0,1fr)]"
          >
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
              <span
                aria-hidden="true"
                className="font-display text-6xl leading-[0.8] font-extrabold tracking-tighter"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-2xl">{way.name}</h3>
                <p className="mt-2 text-base">{way.text}</p>
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <pre className="min-w-0 border-2 border-ink bg-bench p-3 text-[0.8125rem] leading-relaxed wrap-anywhere whitespace-pre-wrap">
                <code>{shown}</code>
              </pre>
              <CopyButton text={code} label={way.name.toLowerCase()} />
            </div>
          </li>
          );
        })}
      </ol>
    </section>
  );
}
