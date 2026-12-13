import { useEffect, useRef, useState } from "react"

import { playSound, SOUND_THEMES, type SoundThemeName } from "../lib/audio-utils"
import {
  formatCombinedAmount,
  isBitcoinCurrency,
  type CurrencyMetadata,
} from "../lib/currency-utils"
import type { PaymentData } from "../lib/hooks/useBlinkWebSocket"
import { useTheme } from "../lib/hooks/useTheme"
import {
  formatBitcoinAmount,
  formatNumber,
  DEFAULT_AMOUNT_DISPLAY,
  type AmountDisplayPreference,
  type BitcoinFormatPreference,
  type NumberFormatPreference,
} from "../lib/number-format"

import { DocumentIcon, SuccessIcon } from "./ui/icons"

interface PaymentAnimationProps {
  show: boolean
  payment: PaymentData | null
  onHide: () => void
  soundEnabled?: boolean
  soundTheme?: SoundThemeName
  // Formatting preferences (so amounts render nicely + honor user settings)
  amountDisplay?: AmountDisplayPreference
  numberFormat?: NumberFormatPreference
  bitcoinFormat?: BitcoinFormatPreference
  currencies?: CurrencyMetadata[]
  // Optional "Print Receipt" action. When provided (and printAvailable), a
  // Print Receipt button is shown. Printing is always manual (button tap).
  onPrintReceipt?: (payment: PaymentData) => Promise<void> | void
  printAvailable?: boolean
}

/**
 * Auto-scale the primary amount font so long values don't overflow on small
 * POS screens. Mirrors the approach used in POS.tsx.
 */
function getPrimaryFontSizeClass(text: string): string {
  const len = text.length
  if (len <= 8) return "text-6xl"
  if (len <= 12) return "text-5xl"
  if (len <= 18) return "text-4xl"
  if (len <= 26) return "text-3xl"
  return "text-2xl"
}

export default function PaymentAnimation({
  show,
  payment,
  onHide,
  soundEnabled = true,
  soundTheme = "success",
  amountDisplay = DEFAULT_AMOUNT_DISPLAY,
  numberFormat = "auto",
  bitcoinFormat = "sats",
  currencies = [],
  onPrintReceipt,
  printAvailable = false,
}: PaymentAnimationProps) {
  const soundPlayedRef = useRef<boolean>(false)
  const [printState, setPrintState] = useState<"idle" | "printing" | "done" | "error">(
    "idle",
  )
  const [printError, setPrintError] = useState<string>("")
  const { isBlinkClassic } = useTheme()

  // Play sound when animation shows (uses shared audio utility for iOS compatibility)
  useEffect(() => {
    if (show && soundEnabled && !soundPlayedRef.current) {
      soundPlayedRef.current = true
      const themeConfig = SOUND_THEMES[soundTheme] || SOUND_THEMES.success
      playSound(themeConfig.payment, 0.7)
    }

    // Reset state when animation is hidden
    if (!show) {
      soundPlayedRef.current = false
      setPrintState("idle")
      setPrintError("")
    }
  }, [show, soundEnabled, soundTheme])

  if (!show) return null

  const handleDone = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    onHide()
  }

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only stop propagation; do NOT dismiss on overlay click (prevents accidental
    // dismissals while still allowing the buttons to work).
    e.stopPropagation()
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation()
  }

  const handlePrint = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (!payment || !onPrintReceipt || printState === "printing") return
    try {
      setPrintState("printing")
      setPrintError("")
      await onPrintReceipt(payment)
      setPrintState("done")
    } catch (err: unknown) {
      setPrintState("error")
      setPrintError(err instanceof Error ? err.message : "Printing failed")
    }
  }

  // ---------------------------------------------------------------------------
  // Derive the formatted amounts
  // ---------------------------------------------------------------------------

  // Only treat the payment as sats-denominated when it's actually Bitcoin.
  // `payment.amount` is the settlement amount in MINOR units of `currency`
  // (sats for BTC, cents for USD), so it must NOT be rendered as sats for fiat.
  const isBtc =
    payment?.satAmount !== undefined ||
    (!!payment?.currency && isBitcoinCurrency(payment.currency))
  const sats = isBtc ? (payment?.satAmount ?? payment?.amount) : undefined
  const hasFiat =
    payment?.displayAmount !== undefined &&
    !!payment?.displayCurrency &&
    !isBitcoinCurrency(payment.displayCurrency)

  // Primary / secondary amount strings, ordered by the amount-display preference.
  let primaryAmount = ""
  let secondaryAmount = ""

  if (payment) {
    const satsStr =
      typeof sats === "number"
        ? formatBitcoinAmount(sats, bitcoinFormat, numberFormat)
        : ""
    const fiatStr = hasFiat
      ? formatCombinedAmount(
          undefined,
          payment.displayAmount,
          payment.displayCurrency,
          amountDisplay,
          numberFormat,
          bitcoinFormat,
          currencies,
        )
      : ""

    if (hasFiat && satsStr) {
      // Both fiat and sats available - order by preference.
      if (amountDisplay === "sats-primary") {
        primaryAmount = satsStr
        secondaryAmount = fiatStr
      } else {
        primaryAmount = fiatStr
        secondaryAmount = satsStr
      }
    } else if (hasFiat) {
      // Fiat-only (e.g. USD settlement): show the formatted fiat amount.
      primaryAmount = fiatStr
    } else if (satsStr) {
      // Bitcoin-only payment.
      primaryAmount = satsStr
    } else {
      // Last-resort fallback: label the raw amount with its currency code
      // rather than implying sats.
      primaryAmount = `${payment.amount}${payment.currency ? ` ${payment.currency}` : ""}`
    }
  }

  // Tip line (only when a tip was actually applied)
  let tipLine = ""
  if (payment?.tipAmount && payment.tipAmount > 0) {
    const tipCurrency = payment.tipCurrency
    const tipValue =
      tipCurrency && !isBitcoinCurrency(tipCurrency)
        ? formatCombinedAmount(
            undefined,
            payment.tipAmount,
            tipCurrency,
            "fiat-primary",
            numberFormat,
            bitcoinFormat,
            currencies,
          )
        : `${formatNumber(payment.tipAmount, numberFormat, 0)} sats`
    const pct =
      payment.tipPercent && payment.tipPercent > 0 ? ` (${payment.tipPercent}%)` : ""
    tipLine = `incl. ${tipValue} tip${pct}`
  }

  const showPrintButton = printAvailable && !!onPrintReceipt

  const printLabel =
    printState === "printing"
      ? "Printing…"
      : printState === "done"
        ? "Printed ✓"
        : printState === "error"
          ? "Retry print"
          : "Print receipt"

  if (isBlinkClassic) {
    // App-style "Payment received" (Blink themes): full-screen staticSuccess
    // green, white badge, details card, black Done, then Print receipt.
    return (
      <div
        className={`payment-overlay ${show ? "active" : ""}`}
        onClick={handleOverlayClick}
        onTouchStart={handleTouchStart}
        style={{
          background: "#00A700",
          // dvh keeps Done and Print receipt at the visible bottom on mobile
          // browsers, where 100vh runs under the toolbar.
          height: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          fontFamily: "'Source Sans Pro', sans-serif",
        }}
      >
        <div className="flex-1 flex flex-col items-center justify-center px-5 text-white text-center">
          <SuccessIcon size={80} className="text-white mb-4" />
          <div className="text-bk-h2 font-bold mb-2">Payment received</div>

          {payment && (
            <div className="w-full max-w-md">
              <div
                className={`${primaryAmount.length <= 8 ? "text-[64px]" : getPrimaryFontSizeClass(primaryAmount)} font-bold leading-tight break-words`}
              >
                {primaryAmount}
              </div>
              {secondaryAmount && (
                <div className="text-bk-p1 mt-1">{secondaryAmount}</div>
              )}
              {tipLine && <div className="text-bk-p3 mt-1 opacity-90">{tipLine}</div>}

              {(payment.merchant || payment.memo) && (
                <div className="mt-6 rounded-xl px-[14px] bg-white/[0.14] divide-y divide-white/25 text-left">
                  {payment.merchant && (
                    <div className="flex items-center justify-between gap-3 py-[14px] text-bk-p3">
                      <span>Paid to</span>
                      <span className="font-bold truncate">@{payment.merchant}</span>
                    </div>
                  )}
                  {payment.memo && (
                    <div className="flex items-start justify-between gap-3 py-[14px] text-bk-p3">
                      <span className="shrink-0">Memo</span>
                      <span className="font-bold text-right break-words min-w-0">
                        {payment.memo}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 w-full max-w-md mx-auto flex flex-col gap-1">
          <button
            onClick={handleDone}
            className="w-full h-[50px] rounded-full bg-black text-white text-bk-button font-bold active:opacity-80"
          >
            Done
          </button>
          {showPrintButton && (
            <button
              onClick={handlePrint}
              disabled={printState === "printing"}
              className="w-full h-[50px] rounded-full text-white text-bk-button font-bold flex items-center justify-center gap-2 active:bg-white/10 disabled:opacity-60"
            >
              <DocumentIcon size={20} />
              {printLabel}
            </button>
          )}
          {printState === "error" && printError && (
            <div className="text-white text-center text-bk-p3 opacity-90">
              {printError}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`payment-overlay ${show ? "active" : ""}`}
      onClick={handleOverlayClick}
      onTouchStart={handleTouchStart}
      style={{
        backgroundColor: "rgba(34, 197, 94, 0.95)",
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
      }}
    >
      {/* Main content area */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        {/* Checkmark */}
        <img src="/checkmark.png" alt="Success" className="w-[100px] h-[100px] mb-6" />

        {/* Payment info */}
        <div
          className="text-white text-center w-full max-w-md"
          style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
        >
          <div className="text-2xl font-semibold mb-4 opacity-95">Payment Received</div>

          {payment && (
            <>
              {/* Primary amount */}
              <div
                className={`${getPrimaryFontSizeClass(primaryAmount)} font-bold leading-tight break-words`}
              >
                {primaryAmount}
              </div>

              {/* Secondary amount */}
              {secondaryAmount && (
                <div className="text-xl font-medium mt-1 opacity-80">
                  {secondaryAmount}
                </div>
              )}

              {/* Tip line */}
              {tipLine && <div className="text-base mt-2 opacity-80">{tipLine}</div>}

              {/* Merchant */}
              {payment.merchant && (
                <div className="text-sm mt-3 opacity-75">Paid to @{payment.merchant}</div>
              )}

              {/* Memo */}
              {payment.memo && (
                <div className="text-sm mt-4 opacity-75 max-w-md mx-auto break-words">
                  {payment.memo}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="px-6 pb-10 pt-6 w-full space-y-3">
        {showPrintButton && (
          <button
            onClick={handlePrint}
            disabled={printState === "printing"}
            className="w-full h-14 bg-transparent border-2 border-white hover:bg-white/10 text-white rounded-lg text-lg font-semibold transition-colors disabled:opacity-60"
            style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
          >
            {printState === "printing"
              ? "Printing…"
              : printState === "done"
                ? "Printed ✓"
                : printState === "error"
                  ? "Retry Print"
                  : "Print Receipt"}
          </button>
        )}

        {printState === "error" && printError && (
          <div className="text-white text-center text-sm opacity-90">{printError}</div>
        )}

        <button
          onClick={handleDone}
          className="w-full h-14 bg-white hover:bg-gray-100 text-green-600 rounded-lg text-xl font-semibold transition-colors shadow-lg"
          style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
        >
          Done
        </button>
      </div>
    </div>
  )
}
