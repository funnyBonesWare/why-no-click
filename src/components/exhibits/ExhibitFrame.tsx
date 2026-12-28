import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

export type ExhibitPhase = "broken" | "revealing" | "peeling" | "fixed";

const REVEAL_MS = 750;
const PEEL_MS = 700;

/** State for one exhibit: broken, being fixed, or fixed, plus its result text. */
export function useExhibit() {
  const [phase, setPhase] = useState<ExhibitPhase>("broken");
  const [result, setResult] = useState("");
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  useEffect(() => clearTimers, []);

  const applyFix = () => {
    if (phase !== "broken") return;
    setResult("");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("fixed");
      return;
    }
    setPhase("revealing");
    timers.current = [
      window.setTimeout(() => setPhase("peeling"), REVEAL_MS),
      window.setTimeout(() => setPhase("fixed"), REVEAL_MS + PEEL_MS),
    ];
  };

  const breakAgain = () => {
    clearTimers();
    setPhase("broken");
    setResult("");
  };

  return { phase, fixed: phase === "fixed", result, setResult, applyFix, breakAgain };
}

export type ExhibitState = ReturnType<typeof useExhibit>;

type ExhibitFrameProps = {
  bench: ExhibitState;
  number: number;
  complaint: string;
  color: "yellow" | "pink" | "green" | "blue" | "purple" | "orange";
  tilt: string;
  /** The one line that changed. Shown only after the fix is applied. */
  changed: string;
  className?: string;
  children: ReactNode;
};

export function ExhibitFrame({
  bench,
  number,
  complaint,
  color,
  tilt,
  changed,
  className = "",
  children,
}: ExhibitFrameProps) {
  const labelId = useId();
  const busy = bench.phase === "revealing" || bench.phase === "peeling";

  return (
    <article
      className={`exhibit ${className}`}
      data-phase={bench.phase}
      aria-labelledby={labelId}
      style={{ "--tilt": tilt, "--i": number - 1 } as CSSProperties}
    >
      <p className="exhibit__label" id={labelId}>
        <span className="exhibit__number">No. {number}</span>
        {complaint}
      </p>

      <div className={`exhibit__card exhibit__card--${color}`}>
        {children}
        <p
          className={`exhibit__result ${bench.result ? "" : "exhibit__result--empty"}`}
          role="status"
          aria-live="polite"
        >
          {bench.result || "No response yet."}
        </p>
      </div>

      <div className="exhibit__side">
        <button
          type="button"
          className="exhibit__fix"
          aria-describedby={labelId}
          aria-disabled={busy}
          onClick={bench.fixed ? bench.breakAgain : bench.applyFix}
        >
          {bench.fixed ? "Break it again" : "Apply the fix"}
        </button>
      </div>

      <p className="exhibit__changed" aria-live="polite">
        {bench.fixed ? (
          <span className="exhibit__changed-inner">
            The one line that changed:
            <code>{changed}</code>
          </span>
        ) : null}
      </p>
    </article>
  );
}
