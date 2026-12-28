import { useEffect, useRef } from "react";

import { startTool } from "@/lib/tool";
import { useBookmarklet } from "@/lib/useBookmarklet";

/** Drag it to install, click it to try. The javascript: address is set after load, because React blocks it in markup. */
export function TapeLink() {
  const link = useRef<HTMLAnchorElement>(null);

  const bookmarklet = useBookmarklet();

  useEffect(() => {
    if (bookmarklet) link.current?.setAttribute("href", bookmarklet);
  }, [bookmarklet]);

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <a
        ref={link}
        href="#bookmarklet"
        className="tape"
        draggable
        onClick={(event) => {
          event.preventDefault();
          void startTool();
        }}
      >
        Why No Click
      </a>
      <span className="hidden text-base italic md:inline">Drag me to your bookmarks bar, or click to try</span>
      <span className="text-base italic md:hidden">
        Tap to try it. Install it from a computer.
      </span>
    </div>
  );
}
