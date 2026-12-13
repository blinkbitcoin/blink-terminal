/**
 * App-style POS top bar for the Blink themes: theme brush (left), account name
 * with caret (centre), menu (right), then a row of mode pills.
 *
 * Used by the public POS and the signed-in dashboard so both stay in step.
 * Accessible names are fixed by the callers ("Cycle theme", "Open menu", and
 * the pill aria-labels) because the e2e tests and page objects rely on them.
 */
import React from "react"

import { Pill, PillBar } from "./AppStyle"
import { BrushIcon, CaretDownIcon, MenuIcon } from "./icons"

export interface TopBarPill {
  key: string
  label: string
  ariaLabel: string
  /** Optional 16px icon before the label. */
  icon?: React.ReactNode
  active: boolean
  onClick: () => void
  disabled?: boolean
  title?: string
}

export default function AppTopBar({
  accountName,
  showConnectedDot = false,
  onCycleTheme,
  onOpenMenu,
  pills,
  secondaryPills,
}: {
  accountName?: string | null
  showConnectedDot?: boolean
  onCycleTheme: () => void
  onOpenMenu: () => void
  pills: TopBarPill[]
  /** Optional second row (signed-in voucher modes). */
  secondaryPills?: TopBarPill[]
}) {
  const renderPills = (list: TopBarPill[]) =>
    list.map((p) => (
      <Pill
        key={p.key}
        active={p.active}
        onClick={p.onClick}
        disabled={p.disabled}
        aria-label={p.ariaLabel}
        title={p.title}
        className={`disabled:opacity-40${p.icon ? " inline-flex items-center gap-1" : ""}`}
      >
        {p.icon}
        {p.label}
      </Pill>
    ))

  return (
    <header className="bg-bk-bg sticky top-0 z-40">
      <div className="max-w-md mx-auto px-5">
        <div className="flex items-center pt-[14px] pb-[6px]">
          <button
            type="button"
            onClick={onCycleTheme}
            className="p-1 -ml-1 text-bk-accent rounded-full active:bg-bk-pressed focus:outline-none"
            aria-label="Cycle theme"
          >
            <BrushIcon size={24} />
          </button>

          <div className="flex-1 min-w-0 flex justify-center">
            {accountName && (
              <button
                type="button"
                onClick={onOpenMenu}
                className="flex items-center gap-1 max-w-full px-2 py-1 rounded-full text-bk-text active:bg-bk-pressed"
              >
                {showConnectedDot && (
                  <span
                    className="w-2 h-2 rounded-full bg-bk-success shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="text-bk-p3 truncate">{accountName}</span>
                <CaretDownIcon size={16} className="shrink-0" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenMenu}
            className="p-1 -mr-1 text-bk-accent rounded-full active:bg-bk-pressed focus:outline-none"
            aria-label="Open menu"
          >
            <MenuIcon size={24} />
          </button>
        </div>
        <PillBar>{renderPills(pills)}</PillBar>
        {secondaryPills && secondaryPills.length > 0 && (
          <PillBar className="pt-2">{renderPills(secondaryPills)}</PillBar>
        )}
      </div>
    </header>
  )
}
