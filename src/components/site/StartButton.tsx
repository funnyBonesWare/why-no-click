import { startTool } from "@/lib/tool";

export function StartButton() {
  return (
    <button type="button" className="start-button" onClick={() => void startTool()}>
      Start the tool
    </button>
  );
}
