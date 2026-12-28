import { StartButton } from "./StartButton";

const can = [
  "Which element is on top of your button at the point you clicked.",
  "When a parent traps your z-index in its own stacking context.",
  "When pointer-events is none on the button or on a parent.",
  "When the button, or a fieldset around it, is disabled.",
  "When a pseudo-element such as ::after covers it.",
  "When a sticky or fixed bar covers part of it.",
];

const cannot = [
  "It cannot see inside closed shadow roots.",
  "It cannot see inside cross-origin iframes.",
  "It cannot tell you which JavaScript handler swallowed a click.",
  "Sites with strict security rules may block bookmarklets, so it may not start there.",
];

function PlainList({ items, mark }: { items: string[]; mark: string }) {
  return (
    <ul className="mt-6 border-t-2 border-ink">
      {items.map((item) => (
        <li
          key={item}
          className="grid grid-cols-[1.5rem_minmax(0,1fr)] border-b-2 border-ink py-3 text-lg"
        >
          <span aria-hidden="true" className="font-mono font-semibold">
            {mark}
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

export function Limits() {
  return (
    <section
      aria-label="What the tool can and cannot tell you"
      className="mx-auto max-w-[1240px] px-5 sm:px-8"
    >
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="text-[clamp(2rem,4.5vw,3.5rem)]">What it can tell you</h2>
          <PlainList items={can} mark="+" />
        </div>
        <div className="lg:col-span-5 lg:mt-24">
          <h2 className="text-[clamp(2rem,4.5vw,3.5rem)]">What it cannot</h2>
          <PlainList items={cannot} mark="–" />
        </div>
      </div>
      <div className="mt-16 flex flex-wrap items-center gap-x-6 gap-y-4">
        <StartButton />
        <p className="text-lg">Try it on this page. The desk above is full of broken buttons.</p>
      </div>
    </section>
  );
}
