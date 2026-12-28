import { ExhibitFrame, useExhibit } from "./ExhibitFrame";

/** The Save button sits inside a disabled fieldset. Fix: remove the attribute. */
export function AddressExhibit({ className = "" }: { className?: string }) {
  const bench = useExhibit();

  return (
    <ExhibitFrame
      bench={bench}
      number={4}
      complaint="The whole form feels frozen. Save is dead."
      color="blue"
      tilt="-2deg"
      changed="<fieldset disabled>  →  <fieldset>"
      className={className}
    >
      <form
        className="address"
        onSubmit={(event) => {
          event.preventDefault();
          bench.setResult("Address saved. Parcel on its way.");
        }}
      >
        <fieldset className="address__fields" disabled={!bench.fixed}>
          <legend className="address__legend">Delivery address</legend>
          <label className="address__field address__field--wide">
            Street
            <input className="address__input" name="street" defaultValue="12 Kiln Lane" />
          </label>
          <label className="address__field">
            Town
            <input className="address__input" name="town" defaultValue="Bristol" />
          </label>
          <label className="address__field">
            Postcode
            <input className="address__input" name="postcode" defaultValue="BS3 4QA" />
          </label>
          <button type="submit" className="bench-button address__save" data-pop>
            Save address
          </button>
          <span className="blocker-film address__film" aria-hidden="true" />
        </fieldset>
      </form>
    </ExhibitFrame>
  );
}
