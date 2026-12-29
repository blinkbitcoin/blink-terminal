/**
 * App-style transaction history for the Blink themes.
 *
 * Takes the same props as TransactionsView and keeps every state it has:
 * recent, the "not available" notice for receive-only wallets, search, the
 * date filter with its stats, month groups, the filtered list and paging.
 * Only the presentation differs; the retro themes keep TransactionsView's own
 * markup.
 */
import React from "react"

import { getTransactionLabel, type TransactionRecord } from "./TransactionDetail"
import type { MonthData, TransactionsViewProps } from "./TransactionsView"
import { Card, Chip, SectionLabel } from "./ui/AppStyle"
import {
  CaretDownIcon,
  CloseIcon,
  ExportIconIcon,
  FunnelIcon,
  InfoIcon,
  ReceiveIcon,
  SearchIcon,
  SendIcon,
} from "./ui/icons"

/** Hex colour for a transaction label dot (shared with TransactionsView). */
export const getLabelColorHex = (color: string): string => {
  const colorMap: Record<string, string> = {
    gray: "#6b7280",
    blue: "#3b82f6",
    purple: "#a855f7",
    orange: "#f97316",
    cyan: "#06b6d4",
    green: "#22c55e",
    red: "#ef4444",
    pink: "#ec4899",
    amber: "#f59e0b",
  }
  return colorMap[color] || "#6b7280"
}

function TxRow({
  tx,
  onSelect,
}: {
  tx: TransactionRecord
  onSelect: (tx: TransactionRecord) => void
}) {
  const received = tx.direction === "RECEIVE"
  const label = getTransactionLabel(tx.id)
  const memo = tx.memo && tx.memo !== "-" ? tx.memo : null
  const status = tx.status && tx.status !== "SUCCESS" ? tx.status : null
  return (
    <button
      type="button"
      onClick={() => onSelect(tx)}
      className="w-full flex items-center gap-3 py-[14px] text-left active:bg-bk-pressed"
    >
      <span
        className={`shrink-0 w-9 h-9 rounded-full bg-bk-pressed flex items-center justify-center ${
          received ? "text-bk-success" : "text-bk-accent"
        }`}
      >
        {received ? <ReceiveIcon size={18} /> : <SendIcon size={18} />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 text-bk-p2 text-bk-text">
          {label.id !== "none" && (
            <span
              className="shrink-0 w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: getLabelColorHex(label.color) }}
              aria-hidden="true"
            />
          )}
          <span className="truncate">{memo ?? (received ? "Received" : "Sent")}</span>
        </span>
        <span className="block text-bk-p4 text-bk-muted truncate">
          {tx.date}
          {status && ` · ${status}`}
        </span>
      </span>
      <span
        className={`shrink-0 text-bk-p2 font-bold ${received ? "text-bk-success" : "text-bk-text"}`}
      >
        {tx.amount}
      </span>
    </button>
  )
}

function TxCard({
  txs,
  onSelect,
}: {
  txs: TransactionRecord[]
  onSelect: (tx: TransactionRecord) => void
}) {
  return (
    <Card>
      {txs.map((tx) => (
        <TxRow key={tx.id} tx={tx} onSelect={onSelect} />
      ))}
    </Card>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-bk-surface p-5 text-center text-bk-p3 text-bk-muted flex flex-col items-center gap-3">
      {children}
    </div>
  )
}

function Spinner() {
  return (
    <Notice>
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-bk-accent border-t-transparent" />
      <p>Searching...</p>
    </Notice>
  )
}

export default function TransactionsViewApp({
  transactions,
  filteredTransactions,
  activeBlinkAccount,
  activeNpubCashWallet,
  activeNWC,
  dateFilterActive,
  selectedDateRange,
  pastTransactionsLoaded,
  isSearchingTx,
  isSearchLoading,
  txSearchQuery,
  txSearchInput,
  txSearchInputRef,
  loadingMore,
  hasMoreTransactions,
  expandedMonths,
  setSelectedTransaction,
  setShowDateRangeSelector,
  setShowExportOptions,
  setIsSearchingTx,
  setTxSearchInput,
  handleClearDateFilter,
  handleTxSearchClick,
  handleTxSearchClose,
  handleTxSearchKeyDown,
  handleTxSearchSubmit,
  loadMoreMonths,
  toggleMonth,
  getFilteredStats,
  getDisplayTransactions,
  getMonthGroups,
  filterTransactionsBySearch,
}: TransactionsViewProps) {
  const isLnAddressWallet = activeBlinkAccount?.type === "ln-address"
  const isNpubCashWallet = activeNpubCashWallet?.type === "npub-cash" && !activeNWC
  const walletDoesNotSupportHistory = isLnAddressWallet || isNpubCashWallet
  const walletType = isLnAddressWallet ? "Blink Lightning Address" : "npub.cash"

  const historyNotAvailable = (
    <Notice>
      <InfoIcon size={28} className="text-bk-accent" />
      <div>
        <h3 className="text-bk-p1 font-bold text-bk-text mb-1">
          Transaction History Not Available
        </h3>
        <p>
          {walletType} wallets are designed for receiving payments only and do not provide
          transaction history.
          {isLnAddressWallet &&
            " To view transaction history, please use a Blink API Key wallet."}
        </p>
      </div>
    </Notice>
  )

  const noSearchResults = (
    <Notice>
      <p>No transactions match &quot;{txSearchQuery}&quot;</p>
      <Chip onClick={handleTxSearchClose}>Clear Search</Chip>
    </Notice>
  )

  const resultsCount = (count: number) => (
    <p className="text-bk-p3 text-bk-accent">
      Found {count} result
      {count !== 1 ? "s" : ""} for &quot;{txSearchQuery}&quot;
    </p>
  )

  const renderPast = () => {
    if (!pastTransactionsLoaded) {
      return (
        <p className="text-bk-p3 text-bk-text">
          Click &quot;Show&quot; to select a date range and view transactions
        </p>
      )
    }
    if (dateFilterActive && filteredTransactions.length === 0) {
      return (
        <Notice>
          <p>
            No transactions found for {selectedDateRange?.label || "selected date range"}
          </p>
          <Chip onClick={() => setShowDateRangeSelector(true)}>Try Different Range</Chip>
        </Notice>
      )
    }
    if (isSearchLoading) return <Spinner />
    if (dateFilterActive && filteredTransactions.length > 0) {
      const displayTxs = getDisplayTransactions()
      if (displayTxs.length === 0 && txSearchQuery) return noSearchResults
      return (
        <div className="flex flex-col gap-2">
          {txSearchQuery && resultsCount(displayTxs.length)}
          <TxCard txs={displayTxs} onSelect={setSelectedTransaction} />
        </div>
      )
    }

    const monthGroups = getMonthGroups()
    const filteredMonthGroups: Record<string, MonthData> = {}
    Object.entries(monthGroups).forEach(([monthKey, monthData]) => {
      const filteredTxs = filterTransactionsBySearch(
        monthData.transactions,
        txSearchQuery,
      )
      if (filteredTxs.length > 0) {
        filteredMonthGroups[monthKey] = { ...monthData, transactions: filteredTxs }
      }
    })
    const monthKeys = Object.keys(filteredMonthGroups)
    if (monthKeys.length === 0 && txSearchQuery) return noSearchResults
    if (monthKeys.length === 0) {
      if (walletDoesNotSupportHistory) return historyNotAvailable
      return <Notice>No past transactions available</Notice>
    }
    const totalSearchResults = txSearchQuery
      ? Object.values(filteredMonthGroups).reduce(
          (sum, m) => sum + m.transactions.length,
          0,
        )
      : 0
    return (
      <div className="flex flex-col gap-3">
        {txSearchQuery && resultsCount(totalSearchResults)}
        {monthKeys.map((monthKey) => {
          const monthData = filteredMonthGroups[monthKey]
          const isExpanded = expandedMonths.has(monthKey)
          const count = monthData.transactions.length
          return (
            <div key={monthKey} className="rounded-xl bg-bk-surface px-[14px]">
              <button
                type="button"
                onClick={() => toggleMonth(monthKey)}
                aria-expanded={isExpanded}
                className="w-full flex items-center gap-3 py-[14px] text-left"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-bk-p2 font-bold text-bk-text">
                    {monthData.label}
                  </span>
                  <span className="block text-bk-p4 text-bk-muted">
                    {count} transaction{count !== 1 ? "s" : ""}
                  </span>
                </span>
                <CaretDownIcon
                  size={16}
                  className={`shrink-0 text-bk-accent transition-transform ${isExpanded ? "rotate-180" : ""}`}
                />
              </button>
              {isExpanded && (
                <div className="border-t border-bk-neutral divide-y divide-bk-neutral month-group-content">
                  {monthData.transactions.map((tx) => (
                    <TxRow key={tx.id} tx={tx} onSelect={setSelectedTransaction} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  // Bottom row: same rules as the retro view.
  const displayTxCount = dateFilterActive
    ? filteredTransactions.length
    : transactions.length
  const showBottomFilterExport = displayTxCount > 5
  const showMoreButton = pastTransactionsLoaded && hasMoreTransactions

  return (
    <div className="max-w-2xl mx-auto w-full flex flex-col gap-6 pb-6">
      {/* Most recent */}
      <section>
        <SectionLabel>Most recent transactions</SectionLabel>
        {walletDoesNotSupportHistory && transactions.length === 0 ? (
          historyNotAvailable
        ) : transactions.length > 0 ? (
          <TxCard txs={transactions.slice(0, 5)} onSelect={setSelectedTransaction} />
        ) : null}
      </section>

      {/* Past */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3 min-h-[30px]">
          <span className="text-bk-p3 text-bk-muted shrink-0">
            {dateFilterActive ? "Filtered transactions" : "Past transactions"}
          </span>
          {transactions.length > 0 && !isSearchingTx && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              <Chip onClick={() => setShowDateRangeSelector(true)} disabled={loadingMore}>
                <FunnelIcon size={14} />
                Filter
              </Chip>
              <Chip onClick={txSearchQuery ? handleTxSearchClose : handleTxSearchClick}>
                {isSearchLoading ? (
                  <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-black border-t-transparent" />
                ) : txSearchQuery ? (
                  <>
                    <span className="truncate max-w-[80px]">
                      &quot;{txSearchQuery}&quot;
                    </span>
                    <CloseIcon size={14} />
                  </>
                ) : (
                  <>
                    <SearchIcon size={14} />
                    Search
                  </>
                )}
              </Chip>
              <Chip onClick={() => setShowExportOptions(true)}>
                <ExportIconIcon size={14} />
                Export
              </Chip>
            </div>
          )}
        </div>

        {transactions.length > 0 && isSearchingTx && (
          <div className="h-12 rounded-lg bg-bk-surface border border-bk-accent flex items-center">
            <button
              type="button"
              onClick={() => {
                setIsSearchingTx(false)
                setTxSearchInput("")
              }}
              className="px-3 h-full text-bk-muted"
              aria-label="Cancel search"
            >
              <CloseIcon size={18} />
            </button>
            <input
              ref={txSearchInputRef}
              type="text"
              value={txSearchInput}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setTxSearchInput(e.target.value)
              }
              onKeyDown={handleTxSearchKeyDown}
              placeholder="Search memo, amount, username..."
              autoFocus
              className="flex-1 min-w-0 bg-transparent text-bk-p2 text-bk-text placeholder:text-bk-muted focus:outline-none"
            />
            <button
              type="button"
              onClick={handleTxSearchSubmit}
              disabled={!txSearchInput.trim()}
              className="px-3 h-full text-bk-accent disabled:opacity-40"
              aria-label="Search"
            >
              <SearchIcon size={18} />
            </button>
          </div>
        )}

        {dateFilterActive && selectedDateRange && (
          <div>
            <Chip
              onClick={handleClearDateFilter}
              aria-label={`Clear ${selectedDateRange.label}`}
            >
              <span>{selectedDateRange.label}</span>
              <CloseIcon size={14} />
            </Chip>
          </div>
        )}

        {dateFilterActive &&
          filteredTransactions.length > 0 &&
          (() => {
            const stats = getFilteredStats()
            const currency = filteredTransactions[0]?.settlementCurrency || "BTC"
            const fmt = (amount: number): string => {
              if (currency === "BTC") return `${Math.abs(amount).toLocaleString()} sats`
              if (currency === "USD") return `$${(Math.abs(amount) / 100).toFixed(2)}`
              return `${Math.abs(amount).toLocaleString()} ${currency}`
            }
            const tile = (
              label: string,
              value: React.ReactNode,
              sub: React.ReactNode,
              tone: string,
            ) => (
              <div className="rounded-xl bg-bk-surface p-3 text-center">
                <div className="text-bk-p4 text-bk-muted">{label}</div>
                <div className={`text-bk-p1 font-bold ${tone}`}>{value}</div>
                <div className="text-bk-p4 text-bk-muted">{sub}</div>
              </div>
            )
            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {tile(
                  "Received",
                  fmt(stats.totalReceived),
                  `${stats.receiveCount} transactions`,
                  "text-bk-success",
                )}
                {tile(
                  "Sent",
                  fmt(stats.totalSent),
                  `${stats.sendCount} transactions`,
                  "text-bk-error",
                )}
                {tile(
                  "Net",
                  `${stats.netAmount >= 0 ? "+" : "-"}${fmt(stats.netAmount)}`,
                  "",
                  stats.netAmount >= 0 ? "text-bk-success" : "text-bk-error",
                )}
                {tile("Total", stats.transactionCount, "transactions", "text-bk-text")}
              </div>
            )
          })()}

        {renderPast()}

        {(showBottomFilterExport || showMoreButton) && (
          <div className="flex flex-col items-center gap-2 pt-2">
            <div className="flex gap-2 justify-center">
              {showBottomFilterExport && (
                <Chip
                  onClick={() => setShowDateRangeSelector(true)}
                  disabled={loadingMore}
                >
                  <FunnelIcon size={14} />
                  Filter
                </Chip>
              )}
              {showMoreButton && (
                <Chip onClick={loadMoreMonths} disabled={loadingMore}>
                  {loadingMore ? (
                    <>
                      <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-black border-t-transparent" />
                      Loading...
                    </>
                  ) : (
                    "More"
                  )}
                </Chip>
              )}
              {showBottomFilterExport && (
                <Chip onClick={() => setShowExportOptions(true)}>
                  <ExportIconIcon size={14} />
                  Export
                </Chip>
              )}
            </div>
            <p className="text-bk-p4 text-bk-muted text-center">
              {dateFilterActive && selectedDateRange
                ? `Showing: ${selectedDateRange.label}`
                : hasMoreTransactions
                  ? `${transactions.length} transactions loaded · More available`
                  : `All ${transactions.length} transactions loaded`}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
