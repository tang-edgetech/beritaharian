"use client";

import { useEffect, useId, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";

/**
 * The landing popup as readers see it, shared by the website and the admin's live preview.
 * Looks and transitions live in popup.css; the colours, timings and backdrop chosen in the admin arrive as CSS variables.
 *
 * phase: "enter" (just mounted, still hidden) → "open" (shown) → "leave" (hiding). The caller unmounts after `duration`.
 */

export type PopupPhase = "enter" | "open" | "leave";

export interface PopupLook {
  layout: "image" | "image_top" | "image_left" | "text";
  size: "sm" | "md" | "lg" | "full";
  position: "center" | "top" | "bottom" | "bottom_left" | "bottom_right";
  radius: number;
  background: string;
  text_color: string;
  button_color: string;
  button_text_color: string;
  overlay: number;
  overlay_blur: boolean;
  close_style: "inside" | "outside" | "pill";
  transition: string;
  duration: number;
}

export interface PopupContent {
  title: string | null;
  body: string | null;
  button_label: string | null;
  image: { large?: string | null; card?: string | null; alt?: string | null; width?: number | null; height?: number | null } | null;
  is_sponsored: boolean;
}

export interface PopupViewProps {
  content: PopupContent;
  look: PopupLook;
  phase: PopupPhase;
  /** where a tap goes; null = nothing to open */
  href: string | null;
  newTab?: boolean;
  /** whether the close button shows yet (it can wait a few seconds) */
  canClose?: boolean;
  /** inside a box (the admin preview) instead of over the whole window */
  contained?: boolean;
  onClose: () => void;
  onBackdrop?: () => void;
  onAction?: (event: MouseEvent<HTMLAnchorElement>) => void;
  onNeverAgain?: () => void;
  labels: { close: string; sponsored: string; button: string; neverAgain: string; dialog: string };
  /** e.g. a countdown "Closes in 5 s" */
  footnote?: ReactNode;
}

export function PopupView({ content, look, phase, href, newTab, canClose = true, contained, onClose, onBackdrop, onAction, onNeverAgain, labels, footnote }: PopupViewProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const picture = look.layout !== "text" ? content.image?.large ?? content.image?.card ?? null : null;
  const words = look.layout !== "image";
  const linkProps = href ? { href, onClick: onAction, ...(newTab ? { target: "_blank", rel: "noopener sponsored" } : {}) } : null;

  // move focus into the popup when it opens, so keyboard and screen reader users land on it
  useEffect(() => {
    if (phase === "open" && !contained) panel.current?.focus({ preventScroll: true });
  }, [phase, contained]);

  const variables = {
    "--popup-duration": `${look.duration}ms`,
    "--popup-overlay": String(look.overlay / 100),
    "--popup-radius": `${look.radius}px`,
    "--popup-bg": look.background,
    "--popup-text": look.text_color,
    "--popup-button": look.button_color,
    "--popup-button-text": look.button_text_color,
  } as CSSProperties;

  const closeButton = (
    <button type="button" className="cs-popup-close" onClick={onClose} aria-label={labels.close} title={labels.close}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );

  return (
    <div
      className="cs-popup"
      data-phase={phase}
      data-position={look.position}
      data-transition={look.transition}
      data-contained={contained ? "" : undefined}
      data-blur={look.overlay_blur ? "" : undefined}
      style={variables}
    >
      <div className="cs-popup-backdrop" onClick={onBackdrop} aria-hidden="true" />
      <div
        ref={panel}
        className="cs-popup-panel"
        role="dialog"
        aria-modal={contained ? undefined : true}
        aria-labelledby={content.title ? titleId : undefined}
        aria-label={content.title ? undefined : labels.dialog}
        tabIndex={-1}
        data-size={look.size}
        data-layout={look.layout}
        data-close={look.close_style}
      >
        {canClose && look.close_style !== "pill" ? closeButton : null}
        {picture ? (
          <div className="cs-popup-media">
            {linkProps ? (
              <a {...linkProps} className="cs-popup-media-link" aria-label={content.title ?? content.button_label ?? labels.button}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={picture} alt={content.image?.alt ?? ""} width={content.image?.width ?? undefined} height={content.image?.height ?? undefined} />
              </a>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={picture} alt={content.image?.alt ?? ""} width={content.image?.width ?? undefined} height={content.image?.height ?? undefined} />
            )}
          </div>
        ) : null}
        {words || look.close_style === "pill" || content.is_sponsored ? (
          <div className="cs-popup-content">
            {content.is_sponsored ? <span className="cs-popup-sponsored">{labels.sponsored}</span> : null}
            {words && content.title ? (
              <h2 id={titleId} className="cs-popup-title">
                {content.title}
              </h2>
            ) : null}
            {words && content.body ? <p className="cs-popup-body">{content.body}</p> : null}
            {words && linkProps ? (
              <a {...linkProps} className="cs-popup-button">
                {content.button_label || labels.button}
              </a>
            ) : null}
            {look.close_style === "pill" && canClose ? (
              <button type="button" className="cs-popup-pill" onClick={onClose}>
                {labels.close}
              </button>
            ) : null}
            {onNeverAgain ? (
              <button type="button" className="cs-popup-never" onClick={onNeverAgain}>
                {labels.neverAgain}
              </button>
            ) : null}
            {footnote ? <span className="cs-popup-footnote">{footnote}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
