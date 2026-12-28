import { ExhibitFrame, useExhibit } from "./ExhibitFrame";

/** The notice has a transform, so the button's z-index is trapped. Fix: drop one class. */
export function CookieExhibit({ className = "" }: { className?: string }) {
  const bench = useExhibit();

  return (
    <ExhibitFrame
      bench={bench}
      number={2}
      complaint="Accept does nothing. The notice will not go away."
      color="pink"
      tilt="-1.5deg"
      changed="- .cookie__notice--slid-in { transform: translateY(0); }"
      className={className}
    >
      <div className="cookie">
        <h3 className="cookie__shop">Fern &amp; Thread</h3>
        <p className="cookie__nav">Shop / Yarn / Patterns / Basket</p>
        <p className="cookie__copy">Hand dyed wool, posted in paper. New colours every Friday.</p>

        <div className={bench.fixed ? "cookie__notice" : "cookie__notice cookie__notice--slid-in"}>
          <p>We use cookies to remember your basket.</p>
          <button
            type="button"
            className="bench-button cookie__accept"
            data-pop
            onClick={() => bench.setResult("Cookies accepted. Basket remembered.")}
          >
            Accept
          </button>
        </div>

        <div className="cookie__promo">
          <span className="cookie__promo-text">Free delivery this week</span>
          <span className="blocker-film cookie__film" aria-hidden="true" />
        </div>
      </div>
    </ExhibitFrame>
  );
}
