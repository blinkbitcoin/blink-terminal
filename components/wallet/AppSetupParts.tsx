/**
 * App-style building blocks for the wallet-setup flow (Blink Dark / Blink
 * Light only). The retro themes keep each screen's original markup.
 */
import React from "react"

import { ScreenHeader } from "../ui/AppStyle"
import { CheckCircleIcon } from "../ui/icons"

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

/**
 * Full-height setup screen: header with back arrow, scrolling body, and the
 * actions pinned to the bottom. Pass `onSubmit` to make the whole screen one
 * form, so a submit button in the footer submits it.
 */
export function SetupScreen({
  title,
  subtitle,
  onBack,
  onSubmit,
  footer,
  children,
}: {
  title: string
  subtitle?: React.ReactNode
  onBack?: () => void
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void
  footer?: React.ReactNode
  children: React.ReactNode
}) {
  const body = (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto px-5">
        <div className="max-w-md mx-auto w-full pb-4">
          {subtitle && <p className="text-bk-p2 text-bk-text-2 mb-6">{subtitle}</p>}
          <div className="flex flex-col gap-4">{children}</div>
        </div>
      </div>
      {footer && (
        <div className="shrink-0 px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="max-w-md mx-auto w-full flex flex-col gap-1">{footer}</div>
        </div>
      )}
    </>
  )
  return (
    <div className="h-[100dvh] bg-bk-bg flex flex-col">
      <ScreenHeader title={title} onBack={onBack} />
      {onSubmit ? (
        <form
          onSubmit={onSubmit}
          autoComplete="off"
          className="flex-1 min-h-0 flex flex-col"
        >
          {body}
        </form>
      ) : (
        body
      )}
    </div>
  )
}

/** Label + 50px surface field (accent border on focus) + optional hint. */
export function SetupField({
  label,
  hint,
  trailing,
  children,
}: {
  label: React.ReactNode
  hint?: React.ReactNode
  /** Rendered inside the field box, after the input (suffix or paste button). */
  trailing?: React.ReactNode
  /** The <input> or <textarea>; give it `setupInputClass`. */
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-bk-p3 text-bk-text mb-2">{label}</label>
      <div className="min-h-[50px] bg-bk-surface rounded-lg border border-transparent focus-within:border-bk-accent flex items-center pl-[14px] pr-1 gap-1">
        {children}
        {trailing}
      </div>
      {hint && <p className="mt-2 text-bk-p4 text-bk-muted">{hint}</p>}
    </div>
  )
}

/** Class for an <input> placed inside SetupField. */
export const setupInputClass =
  "flex-1 min-w-0 h-[48px] bg-transparent text-bk-p2 text-bk-text placeholder:text-bk-muted focus:outline-none"

/** Class for a <textarea> placed inside SetupField. */
export const setupTextareaClass =
  "flex-1 min-w-0 py-3 bg-transparent text-bk-p3 font-mono text-bk-text placeholder:text-bk-muted focus:outline-none resize-none"

/** Inline accent icon button inside a SetupField (paste). */
export function FieldIconButton({
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "shrink-0 p-2 rounded-full text-bk-accent active:bg-bk-pressed disabled:opacity-40",
        className,
      )}
      {...rest}
    />
  )
}

/** Small spinner; `onAccent` for use inside a PrimaryButton. */
export function SetupSpinner({ onAccent = false }: { onAccent?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-block w-5 h-5 rounded-full border-2 border-t-transparent animate-spin",
        onAccent ? "border-bk-on-accent" : "border-bk-accent",
      )}
    />
  )
}

/** Error card. */
export function SetupError({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-xl bg-bk-surface p-[14px] text-bk-p3 text-bk-error"
    >
      {children}
    </div>
  )
}

/** Validation-success card: green check title, label/value lines, optional note. */
export function SetupSuccess({
  title,
  lines,
  children,
  note,
}: {
  title: string
  lines: Array<{ label: string; value: React.ReactNode }>
  children?: React.ReactNode
  note?: React.ReactNode
}) {
  return (
    <div className="rounded-xl bg-bk-surface px-[14px]">
      <div className="flex items-center gap-2 py-[14px] border-b border-bk-neutral">
        <CheckCircleIcon size={20} className="text-bk-success shrink-0" />
        <span className="text-bk-p2 font-bold text-bk-success">{title}</span>
      </div>
      <div className="divide-y divide-bk-neutral">
        {lines.map((line) => (
          <div key={line.label} className="py-3">
            <div className="text-bk-p4 text-bk-muted">{line.label}</div>
            <div className="text-bk-p3 text-bk-text break-all">{line.value}</div>
          </div>
        ))}
        {children}
        {note && <p className="py-3 text-bk-p4 text-bk-text-2">{note}</p>}
      </div>
    </div>
  )
}

/** Titled card of short points, each with a leading icon (wraps, never truncates). */
export function SetupPoints({
  title,
  points,
}: {
  title: string
  points: Array<{ icon: React.ReactNode; text: React.ReactNode }>
}) {
  return (
    <div>
      <div className="text-bk-p3 text-bk-muted mb-2">{title}</div>
      <div className="rounded-xl bg-bk-surface px-[14px] divide-y divide-bk-neutral">
        {points.map((point, i) => (
          <div key={i} className="flex items-start gap-3 py-3">
            <span className="shrink-0 mt-[1px]">{point.icon}</span>
            <span className="text-bk-p3 text-bk-text">{point.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Green check for SetupPoints. */
export function PointCheck() {
  return <CheckCircleIcon size={18} className="text-bk-success" />
}

/** Thin divider with a centred caption ("or", "or enter manually"). */
export function SetupDivider({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-px bg-bk-neutral" />
      <span className="text-bk-p4 text-bk-muted">{children}</span>
      <div className="flex-1 h-px bg-bk-neutral" />
    </div>
  )
}
