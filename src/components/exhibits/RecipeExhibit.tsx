import { ExhibitFrame, useExhibit } from "./ExhibitFrame";

/** A decorative ::after sheen covers the link. Fix: one class on the card. */
export function RecipeExhibit({ className = "" }: { className?: string }) {
  const bench = useExhibit();

  return (
    <ExhibitFrame
      bench={bench}
      number={5}
      complaint="The recipe link will not open."
      color="purple"
      tilt="1.5deg"
      changed="+ .recipe--sheen-passthrough::after { pointer-events: none; }"
      className={className}
    >
      <div className={bench.fixed ? "recipe recipe--sheen-passthrough" : "recipe"}>
        <p className="recipe__time">35 minutes · Serves 4</p>
        <h3 className="recipe__title">Brown butter leek toast</h3>
        <p className="recipe__text">Soft leeks, sharp cheese, thick bread.</p>
        <a
          href="#recipe"
          className="recipe__link"
          data-pop
          onClick={(event) => {
            event.preventDefault();
            bench.setResult("Recipe opened. Get the pan hot.");
          }}
        >
          Read the recipe
        </a>
        <span className="blocker-film recipe__film" aria-hidden="true" />
      </div>
    </ExhibitFrame>
  );
}
