import React from "react"

import type { SoundThemeName } from "../lib/audio-utils"
import type {
  AuthMode,
  CombinedUser,
  LocalBlinkAccount,
  LocalNWCConnection,
  NostrProfile,
} from "../lib/hooks/useCombinedAuth"
import type { SplitProfile } from "../lib/hooks/useSplitProfiles"
import { type Theme, THEME_LABELS } from "../lib/hooks/useTheme"
import type { TipProfile } from "../lib/hooks/useTipSettings"
import type { VoucherWallet } from "../lib/hooks/useVoucherWalletState"
import { FORMAT_LABELS, type NumberFormatPreference } from "../lib/number-format"

import { Card, Row, ScreenHeader, SectionLabel } from "./ui/AppStyle"
import {
  BellIcon,
  BrushIcon,
  CardIcon,
  CurrencyCircleDollarIcon,
  DownloadIcon,
  GlobeIcon,
  ListIconIcon,
  PercentIcon,
  QrCodeIcon,
  ReceiveIcon,
  SendIcon,
  SignOutIcon,
  UserIcon,
  UsersIcon,
} from "./ui/icons"

// ============================================================================
// Component Props
// ============================================================================

interface SideMenuOverlayProps {
  authMode: AuthMode
  nostrProfile: NostrProfile | null
  user: CombinedUser | null
  activeNWC: LocalNWCConnection | null
  activeNpubCashWallet: LocalBlinkAccount | null
  activeBlinkAccount: LocalBlinkAccount | null
  voucherWallet: VoucherWallet | null
  theme: Theme
  displayCurrency: string
  numberFormat: NumberFormatPreference
  activeSplitProfile: SplitProfile | null
  activeTipProfile: TipProfile | null
  isSparkLnAddress: boolean
  soundEnabled: boolean
  soundTheme: SoundThemeName
  showInstallPrompt: boolean
  setSideMenuOpen: (open: boolean) => void
  setShowKeyManagement: (show: boolean) => void
  setShowAccountSettings: (show: boolean) => void
  setShowVoucherWalletSettings: (show: boolean) => void
  setShowThemeCycle: (show: boolean) => void
  setShowCurrencySettings: (show: boolean) => void
  setShowRegionalSettings: (show: boolean) => void
  setShowTipSettings: (show: boolean) => void
  setShowPercentSettings: (show: boolean) => void
  setShowTipProfileSettings: (show: boolean) => void
  setShowSoundThemes: (show: boolean) => void
  setShowPaycode: (show: boolean) => void
  setShowBatchPayments: (show: boolean) => void
  setShowBoltcards: (show: boolean) => void
  handleInstallApp: () => void
  handleLogout: () => void
  getSubmenuBgClasses: () => string
  getSubmenuHeaderClasses: () => string
  getMenuTileClasses: () => string
}

export default function SideMenuOverlay({
  authMode,
  nostrProfile,
  user,
  activeNWC,
  activeNpubCashWallet,
  activeBlinkAccount,
  voucherWallet,
  theme,
  displayCurrency,
  numberFormat,
  activeSplitProfile,
  activeTipProfile,
  isSparkLnAddress,
  soundEnabled,
  soundTheme,
  showInstallPrompt,
  setSideMenuOpen,
  setShowKeyManagement,
  setShowAccountSettings,
  setShowVoucherWalletSettings,
  setShowThemeCycle,
  setShowCurrencySettings,
  setShowRegionalSettings,
  setShowTipSettings,
  setShowPercentSettings,
  setShowTipProfileSettings,
  setShowSoundThemes,
  setShowPaycode,
  setShowBatchPayments,
  setShowBoltcards,
  handleInstallApp,
  handleLogout,
  getSubmenuBgClasses,
  getSubmenuHeaderClasses,
  getMenuTileClasses,
}: SideMenuOverlayProps) {
  // Disable the tip tile for Spark only when it leads directly to tip-only
  // settings. In voucher mode the tile opens a sub-menu that also contains
  // Commission % settings (sending-wallet, unrelated to Spark), so the tile
  // stays enabled and only "Tip % Settings" is disabled deeper in.
  const disableTipTile = isSparkLnAddress && !voucherWallet

  if (theme === "blink-classic-dark" || theme === "blink-classic-light") {
    const receiveWalletLabel = activeNWC
      ? activeNWC.label
      : activeNpubCashWallet
        ? activeNpubCashWallet.label || activeNpubCashWallet.lightningAddress
        : activeBlinkAccount?.label || activeBlinkAccount?.username || "None"
    const soundLabel = !soundEnabled
      ? "None"
      : soundTheme === "success"
        ? "Success"
        : soundTheme === "zelda"
          ? "Zelda"
          : soundTheme === "free"
            ? "Free"
            : soundTheme === "retro"
              ? "Retro"
              : "None"
    const profileName =
      authMode === "nostr"
        ? nostrProfile?.display_name ||
          nostrProfile?.name ||
          user?.username ||
          "Nostr User"
        : user?.username || "User"
    const icon = (node: React.ReactNode) => <span className="text-bk-text">{node}</span>
    const beta = (
      <span className="px-2 py-[2px] rounded-full bg-bk-accent text-black text-bk-p4 font-bold">
        Beta
      </span>
    )
    const sparkNote = "Not available for self-custodial Lightning address wallets"
    return (
      <div
        className="fixed inset-0 bg-bk-bg z-50 overflow-y-auto"
        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
      >
        <ScreenHeader
          title="Menu"
          onBack={() => setSideMenuOpen(false)}
          className="sticky top-0 z-10"
        />
        <div className="max-w-md mx-auto px-5 pt-2 pb-8 flex flex-col gap-4">
          {/* Profile: opens key management for Nostr users */}
          <Card>
            <Row
              icon={
                authMode === "nostr" && nostrProfile?.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={nostrProfile.picture}
                    alt="Profile"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-full bg-bk-accent text-black flex items-center justify-center">
                    <UserIcon size={22} />
                  </span>
                )
              }
              title={profileName}
              titleClassName="font-bold"
              chevron={authMode === "nostr"}
              onClick={
                authMode === "nostr"
                  ? () => {
                      setShowKeyManagement(true)
                      setSideMenuOpen(false)
                    }
                  : undefined
              }
            />
          </Card>

          <div>
            <SectionLabel>Wallets</SectionLabel>
            <Card>
              <Row
                icon={icon(<ReceiveIcon size={20} />)}
                title="Receive wallet"
                value={receiveWalletLabel}
                chevron
                onClick={() => setShowAccountSettings(true)}
              />
              <Row
                icon={icon(<SendIcon size={20} />)}
                title="Sending wallet"
                value={
                  voucherWallet
                    ? voucherWallet.label ||
                      String(voucherWallet.username ?? "") ||
                      "Connected"
                    : "None"
                }
                trailing={beta}
                chevron
                onClick={() => setShowVoucherWalletSettings(true)}
              />
            </Card>
          </div>

          <div>
            <SectionLabel>Preferences</SectionLabel>
            <Card>
              <Row
                icon={icon(<BrushIcon size={20} />)}
                title="Theme"
                value={THEME_LABELS[theme]}
                chevron
                onClick={() => {
                  setShowThemeCycle(true)
                  setSideMenuOpen(false)
                }}
              />
              <Row
                icon={icon(<CurrencyCircleDollarIcon size={20} />)}
                title="Display currency"
                value={displayCurrency}
                chevron
                onClick={() => setShowCurrencySettings(true)}
              />
              <Row
                icon={icon(<GlobeIcon size={20} />)}
                title="Regional"
                value={FORMAT_LABELS[numberFormat]}
                chevron
                onClick={() => setShowRegionalSettings(true)}
              />
              {/* Payment Splits - disabled for self-custodial (Spark) wallets */}
              <Row
                icon={icon(<UsersIcon size={20} />)}
                title="Payment splits"
                subtitle={isSparkLnAddress ? sparkNote : undefined}
                value={activeSplitProfile?.label || "None"}
                chevron={!isSparkLnAddress}
                disabled={isSparkLnAddress}
                aria-disabled={isSparkLnAddress}
                onClick={() => {
                  if (!isSparkLnAddress) setShowTipSettings(true)
                }}
              />
              {/* Tip / Tip & Commission - same Spark rules as the retro tile */}
              <Row
                icon={icon(<PercentIcon size={20} />)}
                title={voucherWallet ? "Tip & Commission Settings" : "Tip Settings"}
                subtitle={disableTipTile ? sparkNote : undefined}
                value={activeTipProfile?.name || "Custom"}
                chevron={!disableTipTile}
                disabled={disableTipTile}
                aria-disabled={disableTipTile}
                onClick={() => {
                  if (disableTipTile) return
                  if (voucherWallet) {
                    setShowPercentSettings(true)
                  } else {
                    setShowTipProfileSettings(true)
                  }
                }}
              />
              <Row
                icon={icon(<BellIcon size={20} />)}
                title="Sound effects"
                value={soundLabel}
                chevron
                onClick={() => setShowSoundThemes(true)}
              />
            </Card>
          </div>

          {(activeBlinkAccount?.username ||
            voucherWallet?.apiKey ||
            authMode === "nostr") && (
            <div>
              <SectionLabel>Tools</SectionLabel>
              <Card>
                {activeBlinkAccount?.username && (
                  <Row
                    icon={icon(<QrCodeIcon size={20} />)}
                    title="Paycodes"
                    chevron
                    onClick={() => {
                      setShowPaycode(true)
                      setSideMenuOpen(false)
                    }}
                  />
                )}
                {voucherWallet?.apiKey && (
                  <Row
                    icon={icon(<ListIconIcon size={20} />)}
                    title="Batch payments"
                    chevron
                    onClick={() => {
                      setShowBatchPayments(true)
                      setSideMenuOpen(false)
                    }}
                  />
                )}
                {authMode === "nostr" && (
                  <Row
                    icon={icon(<CardIcon size={20} />)}
                    title="Boltcards"
                    trailing={beta}
                    chevron
                    onClick={() => {
                      setShowBoltcards(true)
                      setSideMenuOpen(false)
                    }}
                  />
                )}
              </Card>
            </div>
          )}

          <Card>
            {showInstallPrompt && (
              <Row
                icon={<DownloadIcon size={20} className="text-bk-accent" />}
                title="Install App"
                titleClassName="text-bk-accent"
                onClick={() => {
                  handleInstallApp()
                  setSideMenuOpen(false)
                }}
              />
            )}
            <Row
              icon={<SignOutIcon size={20} className="text-bk-error" />}
              title="Sign out"
              titleClassName="text-bk-error"
              onClick={() => {
                handleLogout()
                setSideMenuOpen(false)
              }}
            />
          </Card>
        </div>
      </div>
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
                onClick={() => setSideMenuOpen(false)}
                className="flex items-center text-gray-700 dark:text-white hover:text-blink-accent dark:hover:text-blink-accent"
              >
                <span className="text-2xl mr-2">‹</span>
                <span className="text-lg">Back</span>
              </button>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Menu</h1>
              <div className="w-16"></div>
            </div>
          </div>
        </div>

        {/* Menu Content */}
        <div className="max-w-md mx-auto px-4 py-6">
          <div className="space-y-4">
            {/* Profile Info - Clickable to access Key Management */}
            <button
              onClick={() => {
                if (authMode === "nostr") {
                  setShowKeyManagement(true)
                  setSideMenuOpen(false)
                }
              }}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors ${authMode === "nostr" ? "cursor-pointer" : "cursor-default"}`}
            >
              <div className="flex items-center gap-3">
                {/* Avatar */}
                {authMode === "nostr" && nostrProfile?.picture ? (
                  <img
                    src={nostrProfile.picture}
                    alt="Profile"
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-purple-500/30"
                    onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                      // Fallback to default avatar on error
                      const target = e.currentTarget
                      target.style.display = "none"
                      const nextSibling = target.nextElementSibling as HTMLElement | null
                      if (nextSibling) {
                        nextSibling.style.display = "flex"
                      }
                    }}
                  />
                ) : null}
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    authMode === "nostr" ? "bg-purple-500/20" : "bg-blink-accent/20"
                  }`}
                  style={{
                    display:
                      authMode === "nostr" && nostrProfile?.picture ? "none" : "flex",
                  }}
                >
                  <svg
                    className={`w-5 h-5 ${authMode === "nostr" ? "text-purple-400" : "text-blink-accent"}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-medium text-blink-accent truncate">
                    {authMode === "nostr"
                      ? nostrProfile?.display_name ||
                        nostrProfile?.name ||
                        user?.username ||
                        "Nostr User"
                      : user?.username || "User"}
                  </p>
                </div>
                {/* Key icon indicator for nostr users */}
                {authMode === "nostr" && (
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                      />
                    </svg>
                    <span className="ml-1">›</span>
                  </div>
                )}
              </div>
            </button>

            {/* Receive Wallet */}
            <button
              onClick={() => setShowAccountSettings(true)}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Receive Wallet
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>
                    {activeNWC
                      ? activeNWC.label
                      : activeNpubCashWallet
                        ? activeNpubCashWallet.label ||
                          activeNpubCashWallet.lightningAddress
                        : activeBlinkAccount?.label ||
                          activeBlinkAccount?.username ||
                          "None"}
                  </span>
                  <span className="ml-1">›</span>
                </div>
              </div>
            </button>

            {/* Send Wallet - For voucher feature (requires Blink API key with WRITE scope) */}
            <button
              onClick={() => setShowVoucherWalletSettings(true)}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    Sending Wallet
                  </span>
                  <span className="px-1.5 py-0.5 text-xs font-medium rounded bg-purple-500/20 text-purple-400">
                    Beta
                  </span>
                </div>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>
                    {voucherWallet
                      ? voucherWallet.label ||
                        String(voucherWallet.username ?? "") ||
                        "Connected"
                      : "None"}
                  </span>
                  <span className="ml-1">›</span>
                </div>
              </div>
            </button>

            {/* Theme Selection — opens the selectable theme-cycle overlay */}
            <button
              onClick={() => {
                setShowThemeCycle(true)
                setSideMenuOpen(false)
              }}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Theme
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{THEME_LABELS[theme]}</span>
                </div>
              </div>
            </button>

            {/* Currency Selection */}
            <button
              onClick={() => setShowCurrencySettings(true)}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Display Currency
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{displayCurrency}</span>
                  <span className="ml-1">›</span>
                </div>
              </div>
            </button>

            {/* Regional Settings (Number Format) */}
            <button
              onClick={() => setShowRegionalSettings(true)}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Regional
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{FORMAT_LABELS[numberFormat]}</span>
                  <span className="ml-1">›</span>
                </div>
              </div>
            </button>

            {/* Payment Splits - disabled for self-custodial (Spark) wallets,
                which have no escrow and cannot forward/split tips. */}
            <button
              onClick={() => {
                if (!isSparkLnAddress) setShowTipSettings(true)
              }}
              disabled={isSparkLnAddress}
              aria-disabled={isSparkLnAddress}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors ${
                isSparkLnAddress ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Payment Splits
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{activeSplitProfile?.label || "None"}</span>
                  {!isSparkLnAddress && <span className="ml-1">›</span>}
                </div>
              </div>
              {isSparkLnAddress && (
                <div className="mt-1 text-left text-xs text-gray-500 dark:text-gray-400">
                  Not available for self-custodial Lightning address wallets
                </div>
              )}
            </button>

            {/* Tip Settings / Tip & Commission Settings.
                For self-custodial (Spark) wallets, tips can't be forwarded.
                - Non-voucher: this tile opens tip-only settings → disable it.
                - Voucher: this tile opens a sub-menu containing BOTH Tip % and
                  Commission % settings. Commission is tied to the voucher
                  SENDING wallet (unrelated to the Spark receive wallet), so keep
                  the tile enabled and disable only "Tip % Settings" one level
                  deeper (inside PercentSettingsOverlay). */}
            <button
              onClick={() => {
                if (disableTipTile) return
                if (voucherWallet) {
                  setShowPercentSettings(true)
                } else {
                  setShowTipProfileSettings(true)
                }
              }}
              disabled={disableTipTile}
              aria-disabled={disableTipTile}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors ${
                disableTipTile ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {voucherWallet ? "Tip & Commission Settings" : "Tip Settings"}
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{activeTipProfile?.name || "Custom"}</span>
                  {!disableTipTile && <span className="ml-1">›</span>}
                </div>
              </div>
              {disableTipTile && (
                <div className="mt-1 text-left text-xs text-gray-500 dark:text-gray-400">
                  Not available for self-custodial Lightning address wallets
                </div>
              )}
            </button>

            {/* Sound Effects */}
            <button
              onClick={() => setShowSoundThemes(true)}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Sound Effects
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>
                    {!soundEnabled
                      ? "None"
                      : soundTheme === "success"
                        ? "Success"
                        : soundTheme === "zelda"
                          ? "Zelda"
                          : soundTheme === "free"
                            ? "Free"
                            : soundTheme === "retro"
                              ? "Retro"
                              : "None"}
                  </span>
                  <span className="ml-1">›</span>
                </div>
              </div>
            </button>

            {/* Paycodes (only show if user has active Blink account with username) */}
            {activeBlinkAccount?.username && (
              <button
                onClick={() => {
                  setShowPaycode(true)
                  setSideMenuOpen(false)
                }}
                className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    Paycodes
                  </span>
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                      />
                    </svg>
                    <span className="ml-1">›</span>
                  </div>
                </div>
              </button>
            )}

            {/* Batch Payments (only show if user has Voucher wallet with WRITE API key) */}
            {voucherWallet?.apiKey && (
              <button
                onClick={() => {
                  setShowBatchPayments(true)
                  setSideMenuOpen(false)
                }}
                className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    Batch Payments
                  </span>
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                      />
                    </svg>
                    <span className="ml-1">›</span>
                  </div>
                </div>
              </button>
            )}

            {/* Boltcards (only show for Nostr users) */}
            {authMode === "nostr" && (
              <button
                onClick={() => {
                  setShowBoltcards(true)
                  setSideMenuOpen(false)
                }}
                className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      Boltcards
                    </span>
                    <span className="px-2 py-0.5 text-xs font-medium rounded bg-purple-500/20 text-purple-400">
                      Beta
                    </span>
                  </div>
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                      />
                    </svg>
                    <span className="ml-1">›</span>
                  </div>
                </div>
              </button>
            )}

            {/* Action Buttons */}
            <div className="space-y-3 pt-4">
              {showInstallPrompt && (
                <button
                  onClick={() => {
                    handleInstallApp()
                    setSideMenuOpen(false)
                  }}
                  className="w-full py-3 bg-green-500 hover:bg-green-600 text-white rounded-lg text-base font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                    />
                  </svg>
                  Install App
                </button>
              )}

              <button
                onClick={() => {
                  handleLogout()
                  setSideMenuOpen(false)
                }}
                className="w-full py-3 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-base font-medium transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
