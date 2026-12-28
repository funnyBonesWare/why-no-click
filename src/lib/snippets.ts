export const REPO_URL = "https://github.com/funnyBonesWare/why-no-click";
export const AUTHOR_URL = "https://sahilsiddiqui.xyz";
export const SITE_URL = "https://why-no-click.sahilsiddiqui.xyz/";

export const SCRIPT_TAG = `<script src="${SITE_URL}why-no-click.js" defer></script>`;

export const FUNCTION_CALL = `const { explain } = await import("${SITE_URL}index.js");
explain(document.querySelector("#buy"));`;
