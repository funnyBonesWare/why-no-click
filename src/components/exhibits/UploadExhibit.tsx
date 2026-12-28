import { ExhibitFrame, useExhibit } from "./ExhibitFrame";

/** The Send button kept its loading class. Fix: remove that class. */
export function UploadExhibit({ className = "" }: { className?: string }) {
  const bench = useExhibit();

  return (
    <ExhibitFrame
      bench={bench}
      number={3}
      complaint="The file is ready. Send ignores me."
      color="green"
      tilt="2.5deg"
      changed="- .upload__send--loading { pointer-events: none; }"
      className={className}
    >
      <div className="upload">
        <h3 className="upload__title">Send a file</h3>
        <div className="upload__row">
          <span className="upload__type">PDF</span>
          <span className="upload__name">holiday-rota.pdf</span>
          <span className="upload__send-wrap">
            <button
              type="button"
              className={
                bench.fixed
                  ? "bench-button upload__send"
                  : "bench-button upload__send upload__send--loading"
              }
              data-pop
              onClick={() => bench.setResult("File sent. Nice work.")}
            >
              Send
            </button>
            <span className="blocker-film upload__film" aria-hidden="true" />
          </span>
        </div>
        <p className="upload__hint">Upload finished. Ready to send.</p>
      </div>
    </ExhibitFrame>
  );
}
