import { useEffect, useState } from "react";

/** The whole tool as a javascript: address. Fetched after load, to keep it out of the page HTML. */
export function useBookmarklet(): string {
  const [code, setCode] = useState("");

  useEffect(() => {
    let live = true;
    void import("../../packages/why-no-click/dist/bookmarklet.txt?raw").then((module) => {
      if (live) setCode(module.default.trim());
    });
    return () => {
      live = false;
    };
  }, []);

  return code;
}
