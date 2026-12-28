import { createFileRoute } from "@tanstack/react-router";

import { AddressExhibit } from "@/components/exhibits/AddressExhibit";
import { CookieExhibit } from "@/components/exhibits/CookieExhibit";
import { MessagesExhibit } from "@/components/exhibits/MessagesExhibit";
import { RecipeExhibit } from "@/components/exhibits/RecipeExhibit";
import { TicketExhibit } from "@/components/exhibits/TicketExhibit";
import { UploadExhibit } from "@/components/exhibits/UploadExhibit";
import { Limits } from "@/components/site/Limits";
import { StartButton } from "@/components/site/StartButton";
import { TapeLink } from "@/components/site/TapeLink";
import { Worksheet } from "@/components/site/Worksheet";
import { AUTHOR_URL, REPO_URL, SITE_URL } from "@/lib/snippets";

const title = "Why is my button not clickable? | Why No Click";
const description =
  "Point at a button that will not click and see what is blocking it: an overlay, z-index, pointer-events, disabled and more. Free.";
const image = `${SITE_URL}og.jpg`;
const imageAlt = "Why No Click explaining a cookie notice: the Accept button has z-index 9999 but is trapped under a promo banner.";

/** Tells search engines what this is and who made it. */
const STRUCTURED_DATA = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Why No Click",
  description,
  url: SITE_URL,
  image,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  sameAs: REPO_URL,
  author: {
    "@type": "Person",
    "@id": `${AUTHOR_URL}/#person`,
    name: "Sahil Siddiqui",
    jobTitle: "Senior Frontend Developer",
    url: `${AUTHOR_URL}/`,
  },
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "theme-color", content: "#E9E6DF" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: SITE_URL },
      { property: "og:image", content: image },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: imageAlt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: image },
      { name: "twitter:image:alt", content: imageAlt },
    ],
    links: [{ rel: "canonical", href: SITE_URL }],
    scripts: [{ type: "application/ld+json", children: STRUCTURED_DATA }],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4 sm:px-8">
        <p className="font-display text-xl font-extrabold tracking-tight">Why No Click</p>
        <nav aria-label="Project links" className="flex items-center gap-x-6 text-base">
          <a href={REPO_URL} className="text-link font-semibold">
            GitHub
          </a>
          <a href={REPO_URL} className="text-link">
            Star on GitHub
          </a>
        </nav>
      </header>

      <main className="pb-28">
        <div className="mx-auto grid max-w-[1240px] gap-x-10 px-5 pt-8 sm:px-8 lg:grid-cols-12 lg:pt-14">
          <section aria-labelledby="hero-heading" className="lg:col-span-7">
            <h1
              id="hero-heading"
              className="text-[clamp(3.25rem,9.4vw,8rem)] leading-[0.86] tracking-[-0.05em]"
            >
              Why won't this button click?
            </h1>
            <p className="mt-7 max-w-[34ch] text-xl sm:text-2xl">
              Point at a button that will not respond and see what is blocking it, inside the page
              you already have open.
            </p>
            <p className="mt-3 text-base">Free and open source. For web developers.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-6">
              <StartButton />
              <TapeLink />
            </div>
          </section>

          <div className="mt-24 lg:col-span-7 lg:row-start-2 lg:mt-28">
            <h2 id="desk-heading" className="text-[clamp(2.75rem,7vw,6rem)]">
              The broken desk
            </h2>
            <p className="mt-5 max-w-[40ch] text-xl">
              Six interfaces came in for repair. Each has one button that does not respond. Try it.
              Then apply the fix and try again.
            </p>
          </div>

          <TicketExhibit className="mt-12 max-w-[30rem] lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:mt-24" />
        </div>

        <section
          aria-labelledby="desk-heading"
          className="mx-auto mt-20 grid max-w-[1240px] gap-x-10 gap-y-20 px-5 sm:px-8 lg:mt-24 lg:grid-cols-12 lg:gap-y-24"
        >
          <CookieExhibit className="max-w-[42rem] lg:col-span-7" />
          <UploadExhibit className="max-w-[30rem] lg:col-span-5 lg:mt-32" />
          <AddressExhibit className="max-w-[33rem] lg:col-span-6 lg:-mt-10" />
          <RecipeExhibit className="max-w-[27rem] lg:col-span-5 lg:col-start-8 lg:mt-20" />
          <MessagesExhibit className="max-w-[36rem] lg:col-span-7 lg:col-start-3" />
        </section>

        <div className="mt-32 lg:mt-44">
          <Worksheet />
        </div>

        <div className="mt-28 lg:mt-40">
          <Limits />
        </div>
      </main>

      <footer className="border-t-2 border-ink">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-6 text-base sm:px-8">
          <a href={AUTHOR_URL} className="text-link">
            Built by Sahil Siddiqui, senior frontend developer
          </a>
          <a href={REPO_URL} className="text-link">
            github.com/funnyBonesWare/why-no-click
          </a>
        </div>
      </footer>
    </div>
  );
}
