import { ExhibitFrame, useExhibit } from "./ExhibitFrame";

/** A see-through layer lies over the whole ticket. Fix: one class on the layer. */
export function TicketExhibit({ className = "" }: { className?: string }) {
  const bench = useExhibit();

  return (
    <ExhibitFrame
      bench={bench}
      number={1}
      complaint="I pressed Buy eleven times."
      color="yellow"
      tilt="2deg"
      changed="+ .ticket__veil--lifted { display: none; }"
      className={className}
    >
      <div className="ticket">
        <p className="ticket__date">Sat 14 June · Doors 19:30</p>
        <h3 className="ticket__band">The Slow Clocks</h3>
        <p className="ticket__venue">Old Tram Depot, Hall 2</p>
        <div className="ticket__stub">
          <span className="ticket__seat">Standing, one ticket</span>
          <button
            type="button"
            className="bench-button ticket__buy"
            data-pop
            onClick={() => bench.setResult("Ticket booked. See you at the front.")}
          >
            Buy ticket
          </button>
        </div>
        <div className={bench.fixed ? "ticket__veil ticket__veil--lifted" : "ticket__veil"} />
        <span className="blocker-film ticket__film" aria-hidden="true" />
      </div>
    </ExhibitFrame>
  );
}
