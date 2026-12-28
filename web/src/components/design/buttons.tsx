import Link from "@/components/site/link";
import { ArrowRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export type ButtonTone = "primary" | "pandan" | "dark" | "outline";
export type ButtonSize = "md" | "lg";

const TONE: Record<ButtonTone, string> = {
  primary: "bg-marigold-400 text-gula-900 hover:bg-marigold-300",
  pandan: "bg-pandan-700 text-white hover:bg-pandan-800",
  dark: "bg-gula-900 text-coconut hover:bg-gula-800 dark:bg-coconut dark:text-gula-900 dark:hover:bg-gula-100",
  outline: "border-2 border-current text-gula-900 hover:bg-gula-900/10 dark:text-coconut dark:hover:bg-coconut/10",
};
const SIZE: Record<ButtonSize, string> = {
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-13 px-7 text-base",
};

const pill = (tone: ButtonTone, size: ButtonSize, className: string) =>
  `pill-button inline-flex items-center justify-center gap-2 rounded-full py-2 text-center font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${TONE[tone]} ${SIZE[size]} ${className}`;

interface Look {
  /** primary: the one main action of a view. The others support it. */
  tone?: ButtonTone;
  size?: ButtonSize;
}

/** A button that does something on this page. */
export function PillButton({ tone = "primary", size = "md", type = "button", className = "", ...props }: Look & ComponentProps<"button">) {
  return <button type={type} className={pill(tone, size, className)} {...props} />;
}

/** The same button for going to another page. */
export function PillLink({ tone = "primary", size = "md", className = "", ...props }: Look & ComponentProps<typeof Link>) {
  return <Link className={pill(tone, size, className)} {...props} />;
}

/** The two-part arrow button: words in a pill, an arrow in a circle. For the way in to a story, business or event. */
export function ArrowLink({ children, icon, className = "", ...props }: { children: ReactNode; icon?: ReactNode } & Omit<ComponentProps<typeof Link>, "children">) {
  return (
    <Link className={`arrow-link group/arrow inline-flex max-w-full items-center font-extrabold ${className}`} {...props}>
      <ArrowLinkFace icon={icon}>{children}</ArrowLinkFace>
    </Link>
  );
}

/** Only the look of ArrowLink, for inside a card that is already one link. */
export function ArrowLinkFace({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <>
      <span className="arrow-link-words inline-flex min-h-11 min-w-0 items-center rounded-full bg-gula-900 px-5 py-2 text-sm text-coconut dark:bg-coconut dark:text-gula-900">{children}</span>
      <span className="arrow-link-circle inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-marigold-400 text-gula-900 transition-transform group-hover/arrow:translate-x-1 motion-reduce:transition-none [&>svg]:size-5">
        {icon ?? <ArrowRight aria-hidden />}
      </span>
    </>
  );
}
