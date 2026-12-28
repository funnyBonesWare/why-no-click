import { ExhibitFrame, useExhibit } from "./ExhibitFrame";

/** The sticky header covers the top of the Reply button. Fix: drop one class on the list. */
export function MessagesExhibit({ className = "" }: { className?: string }) {
  const bench = useExhibit();

  return (
    <ExhibitFrame
      bench={bench}
      number={6}
      complaint="Reply only works if I aim low."
      color="orange"
      tilt="-3deg"
      changed="- .messages__items--pulled-up { margin-top: -30px; }"
      className={className}
    >
      <div className="messages">
        <div className="messages__list" tabIndex={0} role="group" aria-label="Team chat messages">
          <div className="messages__header">
            <div className="messages__bar">
              <span>Team chat</span>
              <span>Today</span>
            </div>
            <span className="blocker-film messages__film" aria-hidden="true" />
          </div>
          <ul
            className={
              bench.fixed ? "messages__items" : "messages__items messages__items--pulled-up"
            }
          >
            <li className="messages__item">
              <p>
                <span className="messages__name">Priya</span>
                <br />
                Can you look at the invoice page before lunch?
              </p>
              <button
                type="button"
                className="bench-button messages__reply"
                data-pop
                onClick={() => bench.setResult("Reply started. Priya is waiting.")}
              >
                Reply
              </button>
            </li>
            <li className="messages__item">
              <p>
                <span className="messages__name">Tom</span>
                <br />
                Standup moved to the small room.
              </p>
            </li>
            <li className="messages__item">
              <p>
                <span className="messages__name">Ines</span>
                <br />
                The staging build is green again.
              </p>
            </li>
            <li className="messages__item">
              <p>
                <span className="messages__name">Priya</span>
                <br />
                Thank you. Cake is in the kitchen.
              </p>
            </li>
          </ul>
        </div>
      </div>
    </ExhibitFrame>
  );
}
