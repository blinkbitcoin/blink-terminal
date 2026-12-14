/**
 * App-style primitives for the Blink Dark / Blink Light themes.
 *
 * These mirror the Blink wallet app's library components (cards, rows, pills,
 * buttons, headers) and read colours from the `bk-*` tokens defined under
 * html.blink-classic-dark / html.blink-classic-light (styles/globals.css).
 * Use them only when `isBlinkClassic` is true; the retro themes keep their
 * existing markup.
 */
import Link from "next/link"
import React from "react"

import { ArrowLeftIcon, CaretRightIcon, CheckCircleIcon } from "./icons"

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

// ─── Layout ───────────────────────────────────────────────────────

/** Surface card: 12px radius, 14px horizontal padding, rows separated by 1px neutral lines. */
export function Card({
  children,
  className,
  divided = true,
}: {
  children: React.ReactNode
  className?: string
  divided?: boolean
}) {
  return (
    <div
      className={cx(
        "bg-bk-surface rounded-xl px-[14px]",
        divided && "divide-y divide-bk-neutral",
        className,
      )}
    >
      {children}
    </div>
  )
}

/** 14px muted label above a card. */
export function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  // A colour in className replaces the muted default (as in Row).
  const hasColour = /\btext-bk-(accent|error|success|warning|text)\b/.test(
    className || "",
  )
  return (
    <div className={cx("text-bk-p3 mb-2", !hasColour && "text-bk-muted", className)}>
      {children}
    </div>
  )
}

/** A selectable or navigable row inside a Card. Renders a <button> when onClick is set. */
export function Row({
  icon,
  title,
  subtitle,
  value,
  chevron = false,
  selected = false,
  trailing,
  onClick,
  titleClassName,
  className,
  disabled,
  ...rest
}: {
  icon?: React.ReactNode
  title: React.ReactNode
  subtitle?: React.ReactNode
  value?: React.ReactNode
  chevron?: boolean
  selected?: boolean
  trailing?: React.ReactNode
  onClick?: () => void
  titleClassName?: string
  className?: string
  disabled?: boolean
} & Omit<React.HTMLAttributes<HTMLElement>, "title" | "onClick">) {
  const content = (
    <>
      {icon && (
        <span className="shrink-0 flex items-center justify-center text-bk-text">
          {icon}
        </span>
      )}
      <span className="flex-1 min-w-0 text-left">
        <span
          className={cx(
            "block text-bk-p2 truncate",
            // A colour in titleClassName replaces the default text colour.
            /\btext-bk-(accent|error|success|muted)\b/.test(titleClassName || "")
              ? undefined
              : "text-bk-text",
            titleClassName,
          )}
        >
          {title}
        </span>
        {subtitle && (
          <span className="block text-bk-p4 text-bk-muted truncate">{subtitle}</span>
        )}
      </span>
      {value !== undefined && value !== null && value !== "" && (
        <span className="shrink-0 text-bk-p3 text-bk-muted max-w-[45%] truncate">
          {value}
        </span>
      )}
      {trailing}
      {selected && <CheckCircleIcon size={20} className="shrink-0 text-bk-success" />}
      {chevron && <CaretRightIcon size={16} className="shrink-0 text-bk-accent" />}
    </>
  )
  const base = cx(
    "w-full flex items-center gap-3 min-h-[52px] py-[14px] transition-colors",
    className,
  )
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cx(base, "active:bg-bk-pressed disabled:opacity-40")}
        {...rest}
      >
        {content}
      </button>
    )
  }
  return (
    <div className={base} {...rest}>
      {content}
    </div>
  )
}

/** A Row that navigates with next/link (same look as an interactive Row). */
export function RowLink({
  href,
  ...rowProps
}: { href: string } & Omit<React.ComponentProps<typeof Row>, "onClick">) {
  return (
    <Link href={href} className="block active:bg-bk-pressed transition-colors">
      <Row {...rowProps} />
    </Link>
  )
}

// ─── Header ───────────────────────────────────────────────────────

/** 60px sub-screen header: back arrow, 20px bold title, optional trailing slot. */
export function ScreenHeader({
  title,
  onBack,
  backLabel = "Back",
  trailing,
  className,
}: {
  title: React.ReactNode
  onBack?: () => void
  backLabel?: string
  trailing?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cx("h-[60px] flex items-center gap-4 px-5 bg-bk-bg shrink-0", className)}
    >
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 p-2 text-bk-text rounded-full active:bg-bk-pressed"
        >
          <ArrowLeftIcon size={24} />
          {/* Text (not aria-label) so both the accessible name and
              `button:has-text("Back")` selectors keep working. */}
          <span className="sr-only">{backLabel}</span>
        </button>
      )}
      <h1 className="flex-1 min-w-0 truncate text-bk-h2 font-bold text-bk-text">
        {title}
      </h1>
      {trailing}
    </div>
  )
}

// ─── Pills, chips, buttons ────────────────────────────────────────

/** Mode pill: 14px bold, 12/6 padding, fully rounded. Active is accent fill. */
export function Pill({
  active,
  children,
  className,
  ...rest
}: {
  active: boolean
  children: React.ReactNode
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        "px-3 py-[6px] rounded-full text-bk-p3 font-bold whitespace-nowrap transition-colors",
        active
          ? "bg-bk-accent text-black"
          : "bg-bk-surface text-bk-text active:bg-bk-pressed",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Row of mode pills, centred. */
export function PillBar({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cx("flex items-center justify-center gap-2 pt-[10px] pb-1", className)}
    >
      {children}
    </div>
  )
}

/** Primary: 50px tall, full width, fully rounded, accent fill, 20px bold. */
export function PrimaryButton({
  children,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "w-full h-[50px] rounded-full bg-bk-accent text-bk-on-accent text-bk-button font-bold flex items-center justify-center gap-2 transition-opacity active:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Secondary: text-only accent action, 20px bold, 50px hit area. */
export function SecondaryButton({
  children,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "w-full h-[50px] rounded-full text-bk-accent text-bk-button font-bold flex items-center justify-center gap-2 active:bg-bk-pressed disabled:opacity-40 disabled:cursor-not-allowed",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Tertiary chip: 30px tall, fully rounded, accent fill, 14px bold. */
export function Chip({
  children,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "h-[30px] px-4 rounded-full bg-bk-accent text-black text-bk-p3 font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Outlined status pill (voucher / Bolt Card status). */
export function StatusPill({
  tone,
  children,
}: {
  tone: "accent" | "success" | "error" | "muted" | "warning"
  children: React.ReactNode
}) {
  const toneClass = {
    accent: "border-bk-accent text-bk-accent",
    success: "border-bk-success text-bk-success",
    error: "border-bk-error text-bk-error",
    muted: "border-bk-muted text-bk-muted",
    warning: "border-bk-warning text-bk-warning",
  }[tone]
  return (
    <span
      className={cx(
        "inline-flex items-center px-2 py-[1px] rounded-full border text-bk-p4 font-bold whitespace-nowrap",
        toneClass,
      )}
    >
      {children}
    </span>
  )
}

/** Info box: surface fill, leading icon, 12px text. */
export function InfoBox({
  icon,
  children,
  className,
}: {
  icon?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cx(
        "bg-bk-surface rounded-xl p-[14px] flex gap-3 text-bk-p4 text-bk-text-2",
        className,
      )}
    >
      {icon && <span className="shrink-0 text-bk-text">{icon}</span>}
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

/** Full-height sub-screen shell: header, scrollable body, optional sticky footer. */
export function Screen({
  header,
  children,
  footer,
  className,
  bodyClassName,
}: {
  header?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <div className={cx("fixed inset-0 z-50 bg-bk-bg flex flex-col", className)}>
      {header}
      <div className={cx("flex-1 overflow-y-auto px-5 pb-6", bodyClassName)}>
        <div className="max-w-md mx-auto w-full">{children}</div>
      </div>
      {footer && (
        <div className="shrink-0 px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-2">
          <div className="max-w-md mx-auto w-full flex flex-col gap-1">{footer}</div>
        </div>
      )}
    </div>
  )
}

/** Accent spinner for loading states. */
export function Spinner({ size = 32, className }: { size?: number; className?: string }) {
  // Coloured by `currentColor`: accent unless className sets a text colour
  // (pass "" to inherit, e.g. inside a PrimaryButton).
  return (
    <span
      className={cx(
        "inline-block shrink-0 animate-spin rounded-full border-[3px] border-current border-t-transparent",
        className === undefined ? "text-bk-accent" : className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  )
}

/** Inline error message: error-tinted surface, 14px text. */
export function ErrorBox({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cx(
        "rounded-xl px-[14px] py-3 text-bk-p3 text-bk-error bg-bk-surface border border-bk-error",
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Selectable tile (paper format, method): surface fill, accent ring when selected. */
export function SelectTile({
  selected,
  title,
  subtitle,
  trailing,
  className,
  ...rest
}: {
  selected: boolean
  title: React.ReactNode
  subtitle?: React.ReactNode
  trailing?: React.ReactNode
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "title">) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "w-full rounded-xl bg-bk-surface p-3 text-left flex items-center gap-2 transition-colors active:bg-bk-pressed disabled:opacity-40",
        selected ? "ring-2 ring-bk-accent" : "ring-1 ring-transparent",
        className,
      )}
      {...rest}
    >
      <span className="flex-1 min-w-0">
        <span
          className={cx(
            "block text-bk-p2 font-bold truncate",
            selected ? "text-bk-accent" : "text-bk-text",
          )}
        >
          {title}
        </span>
        {subtitle && (
          <span className="block text-bk-p4 text-bk-muted truncate">{subtitle}</span>
        )}
      </span>
      {trailing}
    </button>
  )
}

/**
 * Modal sheet: dimmed backdrop, panel rising from the bottom (centred on wide
 * screens), scrollable body and the actions pinned at the panel's bottom.
 */
export function Sheet({
  title,
  children,
  footer,
  className,
}: {
  title?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center">
      <div
        className={cx(
          "w-full max-w-md bg-bk-bg rounded-t-2xl sm:rounded-2xl max-h-[90dvh] flex flex-col ring-1 ring-bk-neutral",
          className,
        )}
        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
      >
        {title && (
          <h3 className="shrink-0 px-5 pt-5 pb-3 text-bk-h2 font-bold text-bk-text">
            {title}
          </h3>
        )}
        <div className={cx("flex-1 overflow-y-auto px-5", !title && "pt-5")}>
          {children}
        </div>
        {footer && (
          <div className="shrink-0 px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-1">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/** The Blink mark used on Setup and Sign in: accent ring with the bitcoin glyph. */
/**
 * The Blink mark from the Brand Book (Figma "Blink", 🎨 Brand page), shipped
 * unchanged. Page 07 of the book sets the variant per background:
 * - Blink Dark: frame "icon-gradient", gradient ring and white ₿ on a black
 *   tile (/logos/blink-icon-brand-dark.svg).
 * - Blink Light: frame "icon", gradient ring and black ₿ on a white tile
 *   (/logos/blink-icon-brand.svg).
 * Each tile matches its theme's background, so the files are used as they are.
 */
export function BlinkMark({ size = 60 }: { size?: number }) {
  // The ring spans 82.7% of the tile, so scale the tile so the ring is
  // `size` pixels wide; the tile's edge blends into the background.
  const tile = Math.round(size / 0.827)
  return (
    <span
      className="inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/blink-icon-brand.svg"
        alt=""
        width={tile}
        height={tile}
        className="max-w-none dark:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/blink-icon-brand-dark.svg"
        alt=""
        width={tile}
        height={tile}
        className="max-w-none hidden dark:block"
      />
    </span>
  )
}
