import { ScrollEffect } from "@/components/motion/scroll-effect";
import Link from "@/components/site/link";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";

/** What we do in one sentence, lighting up word by word. Chinese has no spaces, so there it goes character by character. */
export async function HomePromise() {
  const [lang, t] = await Promise.all([getLang(), getServerT()]);
  const sentence = t("Melaka moves fast. We check the story, watch the roads and know where to eat.");
  const parts = lang === "zh" ? [...sentence] : sentence.split(/(?<= )/);
  return (
    <ScrollEffect effect="words" className="home-promise site-container py-10 sm:py-20">
      <p className="headline text-3xl text-gula-900 sm:text-5xl lg:text-7xl dark:text-coconut">
        <span className="sr-only">{sentence}</span>
        <span aria-hidden>
          {parts.map((part, i) => (
            <span key={i} data-word>
              {part}
            </span>
          ))}
        </span>
      </p>
    </ScrollEffect>
  );
}

/** One half of the closing picture: a stick with three pieces, pointing at the button. */
function Stick({ side, pieces }: { side: "left" | "right"; pieces: [string, string, string] }) {
  return (
    <div data-from={side} className={`absolute top-1/2 w-[calc(50%-4rem)] -translate-y-1/2 ${side === "left" ? "left-0" : "right-0"}`} aria-hidden>
      <svg viewBox="0 0 600 90" className={side === "right" ? "-scale-x-100" : ""}>
        <path className="stroke-gula-200" strokeWidth="10" strokeLinecap="round" d="M0 45h590" />
        {pieces.map((fill, i) => (
          <rect key={i} className={`stroke-gula-900 ${fill}`} strokeWidth="6" x={250 + i * 100} y={i === 1 ? 8 : 11} width="92" height={i === 1 ? 74 : 68} rx="24" />
        ))}
      </svg>
    </div>
  );
}

/** The end of Home: a stick of satay and a stick of cendol meet at "Report It". */
export async function HomeClosing() {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <section className="home-closing overflow-hidden bg-satay-600 py-16 text-center text-coconut sm:py-24" aria-labelledby="home-closing-title">
      <h2 id="home-closing-title" className="headline px-4 text-[clamp(4.5rem,17vw,16rem)] leading-none">
        {tc(t("See it?"))}
      </h2>
      <ScrollEffect effect="meet" className="relative py-6">
        <Stick side="left" pieces={["fill-satay-700", "fill-satay-700", "fill-satay-700"]} />
        <Stick side="right" pieces={["fill-pandan-500", "fill-coconut", "fill-pandan-500"]} />
        <Link href="/report" className="home-closing-report relative mx-auto flex size-30 items-center justify-center rounded-full bg-coconut p-3 text-lg font-extrabold text-gula-900 transition-colors hover:bg-marigold-400 sm:size-34">
          {tc(t("Report it"))}
        </Link>
      </ScrollEffect>
      <p className="px-4 text-lg font-semibold text-balance sm:text-xl">{t("One report from you can help a whole street.")}</p>
    </section>
  );
}
