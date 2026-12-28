/** The tool touches the DOM, so it is loaded only in the browser, when asked for. */
export async function startTool(): Promise<void> {
  const { start } = await import("why-no-click");
  start();
}
