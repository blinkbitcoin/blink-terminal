/**
 * PercentSettingsOverlay - Menu for Tip % and Commission % sub-settings
 * Extracted from Dashboard.js
 */
import { useTheme } from "../../lib/hooks/useTheme"
import { Card, Screen, ScreenHeader } from "../ui/AppStyle"
import { CaretRightIcon, PercentIcon, VoucherIcon } from "../ui/icons"

interface TipProfile {
  id: string
  name: string
  tipOptions: number[]
}

interface PercentSettingsOverlayProps {
  activeTipProfile: TipProfile | null
  commissionEnabled: boolean
  commissionPresets: number[]
  /** True when the active receive wallet is a self-custodial (Spark) LN address.
      Tips can't be forwarded for such wallets, so Tip % Settings is disabled.
      Commission % Settings stays available (it's tied to the voucher sending
      wallet, unrelated to the Spark receive wallet). */
  isSparkLnAddress: boolean
  setShowPercentSettings: (show: boolean) => void
  setShowTipProfileSettings: (show: boolean) => void
  setShowCommissionSettings: (show: boolean) => void
  getSubmenuBgClasses: () => string
  getSubmenuHeaderClasses: () => string
  getSelectionTileClasses: () => string
}

export default function PercentSettingsOverlay({
  activeTipProfile,
  commissionEnabled,
  commissionPresets,
  isSparkLnAddress,
  setShowPercentSettings,
  setShowTipProfileSettings,
  setShowCommissionSettings,
  getSubmenuBgClasses,
  getSubmenuHeaderClasses,
  getSelectionTileClasses,
}: PercentSettingsOverlayProps) {
  const { isBlinkClassic } = useTheme()

  if (isBlinkClassic) {
    const rowClass =
      "w-full flex items-center gap-3 min-h-[52px] py-[14px] text-left transition-colors active:bg-bk-pressed disabled:opacity-40 disabled:cursor-not-allowed"
    return (
      <Screen
        header={
          <ScreenHeader title="% Settings" onBack={() => setShowPercentSettings(false)} />
        }
        bodyClassName="pt-2"
      >
        <div style={{ fontFamily: "'Source Sans Pro', sans-serif" }}>
          <Card>
            {/* Tip % Settings - disabled for self-custodial (Spark) receive
                wallets (tips can't be forwarded). */}
            <button
              type="button"
              onClick={() => {
                if (isSparkLnAddress) return
                setShowPercentSettings(false)
                setShowTipProfileSettings(true)
              }}
              disabled={isSparkLnAddress}
              aria-disabled={isSparkLnAddress}
              className={rowClass}
            >
              <PercentIcon size={24} className="shrink-0 text-bk-text" />
              <span className="flex-1 min-w-0">
                <span className="block text-bk-p2 text-bk-text">Tip % Settings</span>
                <span className="block text-bk-p4 text-bk-muted">
                  {isSparkLnAddress
                    ? "Not available for self-custodial Lightning address wallets"
                    : "Configure tip percentages for POS payments"}
                </span>
              </span>
              <span className="shrink-0 text-bk-p3 text-bk-muted">
                {activeTipProfile?.name || "Custom"}
              </span>
              {!isSparkLnAddress && (
                <CaretRightIcon size={16} className="shrink-0 text-bk-accent" />
              )}
            </button>

            {/* Commission % Settings */}
            <button
              type="button"
              onClick={() => {
                setShowPercentSettings(false)
                setShowCommissionSettings(true)
              }}
              className={rowClass}
            >
              <VoucherIcon size={24} className="shrink-0 text-bk-text" />
              <span className="flex-1 min-w-0">
                <span className="block text-bk-p2 text-bk-text">
                  Commission % Settings
                </span>
                <span className="block text-bk-p4 text-bk-muted">
                  Configure commission for voucher creation
                </span>
              </span>
              <span className="shrink-0 max-w-[40%] truncate text-bk-p3 text-bk-muted">
                {commissionEnabled ? `${commissionPresets.join("%, ")}%` : "Disabled"}
              </span>
              <CaretRightIcon size={16} className="shrink-0 text-bk-accent" />
            </button>
          </Card>
        </div>
      </Screen>
    )
  }

  return (
    <div className={`fixed inset-0 ${getSubmenuBgClasses()} z-50 overflow-y-auto`}>
      <div
        className="min-h-screen"
        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
      >
        {/* Header */}
        <div className={`${getSubmenuHeaderClasses()} sticky top-0 z-10`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button
                onClick={() => setShowPercentSettings(false)}
                className="flex items-center text-gray-700 dark:text-white hover:text-blink-accent dark:hover:text-blink-accent"
              >
                <span className="text-2xl mr-2">&#8249;</span>
                <span className="text-lg">Back</span>
              </button>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                % Settings
              </h1>
              <div className="w-16"></div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-md mx-auto px-4 py-6">
          <div className="space-y-4">
            {/* Tip % Settings - disabled for self-custodial (Spark) receive
                wallets (tips can't be forwarded). */}
            <button
              onClick={() => {
                if (isSparkLnAddress) return
                setShowPercentSettings(false)
                setShowTipProfileSettings(true)
              }}
              disabled={isSparkLnAddress}
              aria-disabled={isSparkLnAddress}
              className={`w-full p-4 rounded-lg border-2 transition-all ${getSelectionTileClasses()} ${
                isSparkLnAddress ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                    Tip % Settings
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {isSparkLnAddress
                      ? "Not available for self-custodial Lightning address wallets"
                      : "Configure tip percentages for POS payments"}
                  </p>
                </div>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{activeTipProfile?.name || "Custom"}</span>
                  {!isSparkLnAddress && <span className="ml-1">&#8250;</span>}
                </div>
              </div>
            </button>

            {/* Commission % Settings */}
            <button
              onClick={() => {
                setShowPercentSettings(false)
                setShowCommissionSettings(true)
              }}
              className={`w-full p-4 rounded-lg border-2 transition-all ${getSelectionTileClasses()}`}
            >
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <h3 className="text-lg font-semibold text-purple-600 dark:text-purple-400 mb-1">
                    Commission % Settings
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Configure commission for voucher creation
                  </p>
                </div>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>
                    {commissionEnabled ? `${commissionPresets.join("%, ")}%` : "Disabled"}
                  </span>
                  <span className="ml-1">&#8250;</span>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
