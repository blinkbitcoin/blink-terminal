import type { ExchangeRateData } from "../../lib/hooks/useExchangeRate"
import { useTheme } from "../../lib/hooks/useTheme"
import type { VoucherWallet } from "../../lib/hooks/useVoucherWalletState"
import type { BitcoinFormatPreference } from "../../lib/number-format"
import { BoltcardSection } from "../boltcard"
import { ScreenHeader } from "../ui/AppStyle"

interface BoltcardsOverlayProps {
  voucherWallet: VoucherWallet | null
  voucherWalletBtcId: string | null
  voucherWalletUsdId: string | null
  voucherWalletBalance: number | null
  voucherWalletUsdBalance: number | null
  exchangeRate: ExchangeRateData | null
  bitcoinFormat: BitcoinFormatPreference
  setShowBoltcards: (show: boolean) => void
  getSubmenuBgClasses: () => string
  getSubmenuHeaderClasses: () => string
}

export default function BoltcardsOverlay({
  voucherWallet,
  voucherWalletBtcId,
  voucherWalletUsdId,
  voucherWalletBalance,
  voucherWalletUsdBalance,
  exchangeRate,
  bitcoinFormat,
  setShowBoltcards,
  getSubmenuBgClasses,
  getSubmenuHeaderClasses,
}: BoltcardsOverlayProps) {
  const { isBlinkClassic } = useTheme()

  if (isBlinkClassic) {
    // App style: full-height screen; BoltcardSection scrolls its list and pins
    // "Add Card" to the bottom.
    return (
      <div
        className="fixed inset-0 z-50 bg-bk-bg flex flex-col"
        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
      >
        <ScreenHeader title="Boltcards" onBack={() => setShowBoltcards(false)} />
        <div className="flex-1 min-h-0 w-full max-w-md mx-auto">
          <BoltcardSection
            voucherWallet={voucherWallet}
            voucherWalletBtcId={voucherWalletBtcId}
            voucherWalletUsdId={voucherWalletUsdId}
            voucherWalletBtcBalance={voucherWalletBalance ?? 0}
            voucherWalletUsdBalance={voucherWalletUsdBalance ?? 0}
            exchangeRate={exchangeRate?.satPriceInCurrency ?? null}
            bitcoinFormat={bitcoinFormat}
          />
        </div>
      </div>
    )
  }

  return (
    <div className={`fixed inset-0 ${getSubmenuBgClasses()} z-50 overflow-y-auto`}>
      <div className="min-h-screen">
        {/* Header */}
        <div className={`${getSubmenuHeaderClasses()} sticky top-0 z-10`}>
          <div className="max-w-md mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setShowBoltcards(false)}
                className="flex items-center text-gray-600 dark:text-gray-400 text-base"
              >
                <svg
                  className="w-6 h-6 mr-1"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                Back
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Boltcards
              </h2>
              <div className="w-16"></div>
            </div>
          </div>
        </div>
        {/* Content */}
        <div className="max-w-md mx-auto px-4 py-6">
          <BoltcardSection
            voucherWallet={voucherWallet}
            voucherWalletBtcId={voucherWalletBtcId}
            voucherWalletUsdId={voucherWalletUsdId}
            voucherWalletBtcBalance={voucherWalletBalance ?? 0}
            voucherWalletUsdBalance={voucherWalletUsdBalance ?? 0}
            exchangeRate={exchangeRate?.satPriceInCurrency ?? null}
            bitcoinFormat={bitcoinFormat}
          />
        </div>
      </div>
    </div>
  )
}
