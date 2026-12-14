import React from "react"

import { THEMES, type Theme } from "../lib/hooks/useTheme"
import type { NumpadLayoutPreference } from "../lib/number-format"

import { BackspaceIcon as BlinkBackspaceIcon } from "./ui/icons"

type ButtonType =
  | "digit"
  | "plus"
  | "clear"
  | "backspace"
  | "decimal"
  | "currencyToggle"
  | "ok"
type AccentColor = "blue" | "purple"
type VoucherCurrencyMode = "BTC" | "USD"

interface NumpadProps {
  theme?: Theme
  layout?: NumpadLayoutPreference
  onDigitPress: (digit: string) => void
  onClear: () => void
  onBackspace: () => void
  onPlusPress?: () => void
  onOkPress: () => void
  okDisabled?: boolean
  okLabel?: string
  decimalDisabled?: boolean
  plusDisabled?: boolean
  accentColor?: AccentColor
  showPlus?: boolean
  showCurrencyToggle?: boolean
  voucherCurrencyMode?: VoucherCurrencyMode
  onCurrencyToggle?: () => void
}

export default function Numpad({
  theme = THEMES.DARK,
  layout = "calculator",
  onDigitPress,
  onClear,
  onBackspace,
  onPlusPress,
  onOkPress,
  okDisabled = false,
  okLabel = "OK",
  decimalDisabled = false,
  plusDisabled = false,
  accentColor = "blue",
  showPlus = true,
  showCurrencyToggle = false,
  voucherCurrencyMode = "BTC",
  onCurrencyToggle,
}: NumpadProps) {
  const isBlinkClassicDark = theme === THEMES.BLINK_CLASSIC_DARK
  const isBlinkClassicLight = theme === THEMES.BLINK_CLASSIC_LIGHT
  const isBlinkClassic = isBlinkClassicDark || isBlinkClassicLight

  // Base button styles for different themes
  const getButtonClasses = (type: ButtonType = "digit"): string => {
    if (isBlinkClassic) {
      // App-style keypad (Blink library "keyboard", style=POS): 1px neutral
      // border, 12px radius, 54px tall keys, 28px bold digits; C and backspace
      // in the accent; pressed keys use surfacePressed. Colours come from the
      // bk-* tokens, so Blink Dark and Blink Light share one branch.
      const baseClassic =
        "h-[54px] md:h-16 bg-transparent border border-bk-neutral active:bg-bk-pressed hover:border-bk-accent rounded-xl text-[28px] leading-8 font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"

      switch (type) {
        case "digit":
          return `${baseClassic} text-bk-on-bg`
        case "plus":
          return `${baseClassic} text-bk-on-bg flex items-center justify-center`
        case "clear":
          return `${baseClassic} text-bk-accent`
        case "backspace":
          return `${baseClassic} text-bk-accent flex items-center justify-center`
        case "decimal":
          return `${baseClassic} text-bk-on-bg`
        case "currencyToggle": {
          // Voucher keypads: the voucher-currency key sits where "+" usually is.
          const toggleColor =
            voucherCurrencyMode === "BTC" ? "text-bk-accent" : "text-bk-success"
          return `${baseClassic} ${toggleColor} flex items-center justify-center`
        }
        case "ok":
          // OK spans two rows (row-span-2): 2 × 54px keys + the 8px gap.
          return "h-[116px] md:h-[136px] bg-transparent border border-bk-neutral active:bg-bk-pressed hover:border-bk-accent rounded-xl text-[24px] leading-8 font-bold transition-colors text-bk-on-bg disabled:opacity-40 disabled:cursor-not-allowed row-span-2 flex items-center justify-center"
        default:
          return baseClassic
      }
    }

    // Standard dark/light theme styling
    const colorMap: Record<
      AccentColor,
      {
        border: string
        hoverBorder: string
        text: string
        hoverText: string
        hoverBg: string
      }
    > = {
      blue: {
        border: "border-blue-600 dark:border-blue-500",
        hoverBorder: "hover:border-blue-700 dark:hover:border-blue-400",
        text: "text-blue-600 dark:text-blue-400",
        hoverText: "hover:text-blue-700 dark:hover:text-blue-300",
        hoverBg: "hover:bg-blue-50 dark:hover:bg-blue-900",
      },
      purple: {
        border: "border-purple-400 dark:border-purple-400",
        hoverBorder: "hover:border-purple-500 dark:hover:border-purple-300",
        text: "text-purple-600 dark:text-purple-400",
        hoverText: "hover:text-purple-700 dark:hover:text-purple-300",
        hoverBg: "hover:bg-purple-50 dark:hover:bg-purple-900",
      },
    }

    const colors = colorMap[accentColor] || colorMap.blue
    const baseStandard = `h-16 md:h-20 bg-white dark:bg-black border-2 rounded-lg text-xl md:text-2xl font-normal leading-none tracking-normal transition-colors shadow-md`

    switch (type) {
      case "digit":
        return `${baseStandard} ${colors.border} ${colors.hoverBorder} ${colors.hoverBg} ${colors.text} ${colors.hoverText}`
      case "plus":
        return `${baseStandard} ${colors.border} ${colors.hoverBorder} ${colors.hoverBg} ${colors.text} ${colors.hoverText} disabled:bg-gray-200 dark:disabled:bg-blink-dark disabled:border-gray-400 dark:disabled:border-gray-600 disabled:text-gray-400 dark:disabled:text-gray-500 disabled:cursor-not-allowed flex items-center justify-center`
      case "clear":
        return `${baseStandard} border-red-600 dark:border-red-500 hover:border-red-700 dark:hover:border-red-400 hover:bg-red-50 dark:hover:bg-red-900 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300`
      case "backspace":
        return `${baseStandard} border-orange-500 dark:border-orange-500 hover:border-orange-600 dark:hover:border-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900 text-orange-500 dark:text-orange-400 hover:text-orange-600 dark:hover:text-orange-300 flex items-center justify-center`
      case "decimal":
        return `${baseStandard} ${colors.border} ${colors.hoverBorder} ${colors.hoverBg} ${colors.text} ${colors.hoverText} disabled:bg-gray-200 dark:disabled:bg-blink-dark disabled:border-gray-400 dark:disabled:border-gray-600 disabled:text-gray-400 dark:disabled:text-gray-500 disabled:cursor-not-allowed`
      case "currencyToggle": {
        // Dynamic border and text color based on voucher currency mode
        // Using cyan/teal to avoid conflict with orange (backspace) and green (OK)
        const toggleColorStd =
          voucherCurrencyMode === "BTC"
            ? "border-cyan-500 dark:border-cyan-500 hover:border-cyan-600 dark:hover:border-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-900/30 text-cyan-500 dark:text-cyan-400"
            : "border-teal-500 dark:border-teal-500 hover:border-teal-600 dark:hover:border-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/30 text-teal-500 dark:text-teal-400"
        return `${baseStandard} ${toggleColorStd} flex items-center justify-center`
      }
      case "ok":
        return `h-[136px] md:h-[172px] bg-white dark:bg-black border-2 border-green-600 dark:border-green-500 hover:border-green-700 dark:hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-900 text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 disabled:bg-gray-200 dark:disabled:bg-blink-dark disabled:border-gray-400 dark:disabled:border-gray-600 disabled:text-gray-400 dark:disabled:text-gray-500 rounded-lg text-lg md:text-xl font-normal leading-none tracking-normal transition-colors shadow-md flex items-center justify-center row-span-2`
      default:
        return baseStandard
    }
  }

  // Container background based on theme
  // Note: BC themes use pb-4 only (no top/horizontal padding) to maintain consistent numpad positioning and key widths across all themes
  const getContainerClasses = (): string => {
    if (isBlinkClassic) {
      return "bg-bk-bg pb-4"
    }
    return "" // Standard themes don't need container bg
  }

  const fontStyle: React.CSSProperties = { fontFamily: "'Source Sans Pro', sans-serif" }

  // Backspace icon SVG (Blink themes use the library's "backspace" glyph)
  const BackspaceIcon = () =>
    isBlinkClassic ? (
      <BlinkBackspaceIcon size={26} />
    ) : (
      <svg
        className="w-5 h-5 md:w-6 md:h-6"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={isBlinkClassic ? "1.75" : "2"}
          d="M12 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M3 12l6.414 6.414a2 2 0 001.414.586H19a2 2 0 002-2V7a2 2 0 00-2-2h-8.172a2 2 0 00-1.414.586L3 12z"
        />
      </svg>
    )

  const containerClasses = getContainerClasses()

  // Get digit rows based on layout
  // Calculator: 7-8-9 on top (standard calculator layout)
  // Telephone: 1-2-3 on top (phone/ATM style)
  const digitRows: string[][] =
    layout === "telephone"
      ? [
          ["1", "2", "3"],
          ["4", "5", "6"],
          ["7", "8", "9"],
        ]
      : [
          ["7", "8", "9"],
          ["4", "5", "6"],
          ["1", "2", "3"],
        ]

  return (
    <div className={containerClasses} data-testid="numpad">
      <div
        className={
          isBlinkClassic
            ? "grid grid-cols-4 gap-2 max-w-[330px] md:max-w-md mx-auto"
            : "grid grid-cols-4 gap-3 max-w-sm md:max-w-md mx-auto"
        }
        data-1p-ignore
        data-lpignore="true"
      >
        {/* Row 1: First digit row + Plus/CurrencyToggle */}
        {digitRows[0].map((digit) => (
          <button
            key={digit}
            onClick={() => onDigitPress(digit)}
            className={getButtonClasses("digit")}
            style={fontStyle}
            data-testid={`numpad-${digit}`}
          >
            {digit}
          </button>
        ))}
        {showPlus ? (
          <button
            onClick={onPlusPress}
            disabled={plusDisabled}
            className={getButtonClasses("plus")}
            style={fontStyle}
            data-testid="numpad-plus"
          >
            +
          </button>
        ) : showCurrencyToggle && onCurrencyToggle ? (
          <button
            onClick={onCurrencyToggle}
            className={getButtonClasses("currencyToggle")}
            style={fontStyle}
            data-testid="numpad-currency-toggle"
            title={
              voucherCurrencyMode === "BTC"
                ? "Bitcoin voucher (click to switch to USD)"
                : "USD voucher (click to switch to Bitcoin)"
            }
          >
            {voucherCurrencyMode === "BTC" ? (
              <span
                className={
                  isBlinkClassic
                    ? "text-[12px] md:text-[14px] font-bold leading-tight text-center"
                    : "text-[10px] md:text-xs font-medium leading-tight text-center"
                }
              >
                Bitcoin
                <br />
                Voucher
              </span>
            ) : (
              <span
                className={
                  isBlinkClassic
                    ? "text-[12px] md:text-[14px] font-bold leading-tight text-center"
                    : "text-[10px] md:text-xs font-medium leading-tight text-center"
                }
              >
                Dollar
                <br />
                Voucher
              </span>
            )}
          </button>
        ) : (
          <div></div> // Empty cell when showPlus is false and no toggle
        )}

        {/* Row 2: Second digit row + OK (starts) */}
        {digitRows[1].map((digit) => (
          <button
            key={digit}
            onClick={() => onDigitPress(digit)}
            className={getButtonClasses("digit")}
            style={fontStyle}
            data-testid={`numpad-${digit}`}
          >
            {digit}
          </button>
        ))}
        <button
          onClick={onOkPress}
          disabled={okDisabled}
          className={getButtonClasses("ok")}
          style={fontStyle}
          data-testid="generate-invoice"
        >
          {okLabel}
        </button>

        {/* Row 3: Third digit row, OK (continues via row-span-2) */}
        {digitRows[2].map((digit) => (
          <button
            key={digit}
            onClick={() => onDigitPress(digit)}
            className={getButtonClasses("digit")}
            style={fontStyle}
            data-testid={`numpad-${digit}`}
          >
            {digit}
          </button>
        ))}

        {/* Row 4: C, 0, ., Backspace */}
        <button
          onClick={onClear}
          className={getButtonClasses("clear")}
          style={fontStyle}
          data-testid="clear-button"
        >
          C
        </button>
        <button
          onClick={() => onDigitPress("0")}
          className={getButtonClasses("digit")}
          style={fontStyle}
          data-testid="numpad-0"
        >
          0
        </button>
        <button
          onClick={() => onDigitPress(".")}
          disabled={decimalDisabled}
          className={getButtonClasses("decimal")}
          style={fontStyle}
          data-testid="numpad-decimal"
        >
          .
        </button>
        <button
          onClick={onBackspace}
          className={getButtonClasses("backspace")}
          style={fontStyle}
          data-testid="numpad-backspace"
        >
          <BackspaceIcon />
        </button>
      </div>
    </div>
  )
}
