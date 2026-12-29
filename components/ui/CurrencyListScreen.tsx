/**
 * App-style Display currency list (Blink themes), shared by the public POS
 * (PublicPOSCurrencyOverlay) and the signed-in dashboard
 * (Settings/CurrencySettingsOverlay). Search, favourites and selection behave
 * exactly as in both overlays.
 */
import React from "react"

import { Screen, ScreenHeader } from "./AppStyle"
import { CheckCircleIcon, CloseIcon, SearchIcon } from "./icons"

export interface CurrencyListItem {
  id: string
  baseId?: string
  name?: string
  country?: string
  flag?: string
}

export interface CurrencyListScreenProps {
  onClose: () => void
  displayCurrency: string
  onSelect: (id: string) => void
  currencyFilter: string
  setCurrencyFilter: (value: string) => void
  currencyFilterDebounced: string
  currenciesLoading: boolean
  getAllCurrencies: () => { popular: CurrencyListItem[]; all: CurrencyListItem[] }
  isPopularCurrency: (id: string) => boolean
  addToPopular: (id: string) => void
  removeFromPopular: (id: string) => void
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className="w-4 h-4"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
      />
    </svg>
  )
}

export default function CurrencyListScreen({
  onClose,
  displayCurrency,
  onSelect,
  currencyFilter,
  setCurrencyFilter,
  currencyFilterDebounced,
  currenciesLoading,
  getAllCurrencies,
  isPopularCurrency,
  addToPopular,
  removeFromPopular,
}: CurrencyListScreenProps) {
  const renderRow = (currency: CurrencyListItem) => {
    const selected = displayCurrency === currency.id
    const popular = isPopularCurrency(currency.id)
    return (
      <div key={currency.id} className="flex items-center gap-3 min-h-[52px]">
        <button
          onClick={() => {
            onSelect(currency.id)
            onClose()
          }}
          aria-pressed={selected}
          className="flex-1 min-w-0 flex items-center gap-3 py-[14px] text-left active:bg-bk-pressed"
        >
          {currency.flag && (
            <span className="w-[21px] text-center shrink-0" aria-hidden="true">
              {currency.flag}
            </span>
          )}
          <span className="text-bk-p2 text-bk-text truncate">
            {currency.baseId || currency.id} - {currency.name}
          </span>
        </button>
        <button
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            if (popular) removeFromPopular(currency.id)
            else addToPopular(currency.id)
          }}
          className={`p-1 rounded-full shrink-0 ${popular ? "text-bk-accent" : "text-bk-muted"}`}
          title={popular ? "Remove from favorites" : "Add to favorites"}
        >
          <StarIcon filled={popular} />
        </button>
        {selected && <CheckCircleIcon size={20} className="shrink-0 text-bk-success" />}
      </div>
    )
  }

  let body: React.ReactNode
  if (currenciesLoading) {
    body = <div className="text-center py-4 text-bk-muted">Loading...</div>
  } else {
    const { popular, all } = getAllCurrencies()
    const filterLower = currencyFilterDebounced.toLowerCase().trim()
    const matches = (c: CurrencyListItem): boolean => {
      if (!filterLower) return true
      const id = (c.baseId || c.id || "").toLowerCase()
      const name = (c.name || "").toLowerCase()
      const country = (c.country || "").toLowerCase()
      return (
        id.includes(filterLower) ||
        name.includes(filterLower) ||
        country.includes(filterLower)
      )
    }
    const filteredPopular = popular.filter(matches)
    const filteredAll = all.filter(matches)

    if (filterLower && filteredPopular.length + filteredAll.length === 0) {
      body = (
        <div className="text-center py-8 text-bk-muted">
          No currencies match &quot;{currencyFilterDebounced}&quot;
        </div>
      )
    } else if (filterLower) {
      body = (
        <div className="divide-y divide-bk-neutral">
          {[...filteredPopular, ...filteredAll].map(renderRow)}
        </div>
      )
    } else {
      body = (
        <>
          {filteredPopular.length > 0 && (
            <div className="divide-y divide-bk-neutral border-b-4 border-bk-surface mb-2">
              {filteredPopular.map(renderRow)}
            </div>
          )}
          <div className="divide-y divide-bk-neutral">{filteredAll.map(renderRow)}</div>
        </>
      )
    }
  }

  return (
    <Screen
      header={
        <div className="bg-bk-bg">
          <ScreenHeader title="Display currency" onBack={onClose} />
          <div className="max-w-md mx-auto px-5 pb-3">
            <div className="h-12 bg-bk-surface rounded-lg flex items-center border border-transparent focus-within:border-bk-accent">
              <SearchIcon size={20} className="mx-3 text-bk-text shrink-0" />
              <input
                type="text"
                value={currencyFilter}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setCurrencyFilter(e.target.value)
                }
                placeholder="Search currency, country..."
                className="flex-1 min-w-0 h-full bg-transparent text-bk-p2 text-bk-text placeholder:text-bk-muted focus:outline-none"
              />
              {currencyFilter && (
                <button
                  onClick={() => setCurrencyFilter("")}
                  aria-label="Clear search"
                  className="w-11 h-full flex items-center justify-center text-bk-muted"
                >
                  <CloseIcon size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      }
    >
      <div style={{ fontFamily: "'Source Sans Pro', sans-serif" }}>{body}</div>
    </Screen>
  )
}
