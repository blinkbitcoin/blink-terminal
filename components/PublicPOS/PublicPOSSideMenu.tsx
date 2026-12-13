import Link from "next/link"

import { type Theme, THEME_LABELS } from "../../lib/hooks/useTheme"
import { FORMAT_LABELS, type NumberFormatPreference } from "../../lib/number-format"
import { Card, Row, RowLink, ScreenHeader, SectionLabel } from "../ui/AppStyle"
import {
  BellIcon,
  BrushIcon,
  CurrencyCircleDollarIcon,
  GlobeIcon,
  QrCodeIcon,
  ReplaceIcon,
  UserIcon,
} from "../ui/icons"

/**
 * PublicPOSSideMenu - Side menu overlay for PublicPOSDashboard
 *
 * Simplified menu with: Sign in, Switch Account, Theme, Display Currency,
 * Regional, Paycodes, Sound Effects
 */

interface PublicPOSSideMenuProps {
  onClose: () => void
  theme: Theme
  onShowThemeCycle: () => void
  displayCurrency: string
  numberFormat: NumberFormatPreference
  soundEnabled: boolean
  soundTheme: string
  onShowCurrencySettings: () => void
  onShowRegionalSettings: () => void
  onShowPaycode: () => void
  onShowSoundSettings: () => void
  getSubmenuBgClasses: () => string
  getSubmenuHeaderClasses: () => string
  getMenuTileClasses: () => string
}

export default function PublicPOSSideMenu({
  onClose,
  theme,
  onShowThemeCycle,
  displayCurrency,
  numberFormat,
  soundEnabled,
  soundTheme,
  onShowCurrencySettings,
  onShowRegionalSettings,
  onShowPaycode,
  onShowSoundSettings,
  getSubmenuBgClasses,
  getSubmenuHeaderClasses,
  getMenuTileClasses,
}: PublicPOSSideMenuProps) {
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

  if (theme === "blink-classic-dark" || theme === "blink-classic-light") {
    // App-style menu (Blink themes): grouped cards with section labels.
    return (
      <div className="fixed inset-0 bg-bk-bg z-50 overflow-y-auto">
        <div
          className="min-h-screen"
          style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
        >
          <ScreenHeader title="Menu" onBack={onClose} className="sticky top-0 z-10" />
          <div className="max-w-md mx-auto px-5 pt-2 pb-8 flex flex-col gap-4">
            <Card>
              <RowLink
                href="/signin"
                icon={<UserIcon size={18} className="text-bk-accent" />}
                title="Sign in to Blink Bitcoin Terminal"
                titleClassName="text-bk-accent"
                subtitle="Access full features"
                chevron
              />
              <RowLink
                href="/setuppwa"
                icon={<ReplaceIcon size={18} />}
                title="Switch account"
                subtitle="Use different Blink username"
                chevron
              />
            </Card>

            <div>
              <SectionLabel>Preferences</SectionLabel>
              <Card>
                <Row
                  onClick={() => {
                    onShowThemeCycle()
                    onClose()
                  }}
                  icon={<BrushIcon size={18} />}
                  title="Theme"
                  value={THEME_LABELS[theme as Theme]}
                  chevron
                />
                <Row
                  onClick={onShowCurrencySettings}
                  icon={<CurrencyCircleDollarIcon size={18} />}
                  title="Display currency"
                  value={displayCurrency}
                  chevron
                />
                <Row
                  onClick={onShowRegionalSettings}
                  icon={<GlobeIcon size={18} />}
                  title="Regional"
                  value={FORMAT_LABELS[numberFormat]}
                  chevron
                />
                <Row
                  onClick={onShowSoundSettings}
                  icon={<BellIcon size={18} />}
                  title="Sound effects"
                  value={soundLabel}
                  chevron
                />
              </Card>
            </div>

            <div>
              <SectionLabel>Ways to get paid</SectionLabel>
              <Card>
                <Row
                  onClick={onShowPaycode}
                  icon={<QrCodeIcon size={18} />}
                  title="Paycodes"
                  chevron
                />
              </Card>
            </div>
          </div>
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
        {/* Menu Header */}
        <div className={`${getSubmenuHeaderClasses()} sticky top-0 z-10`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button
                onClick={onClose}
                className="flex items-center text-gray-700 dark:text-white hover:text-blink-accent"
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
            {/* Profile - Links to sign in */}
            <Link
              href="/signin"
              className={`block w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center bg-blink-accent/20`}
                >
                  <svg
                    className="w-5 h-5 text-blink-accent"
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
                <div className="flex-1">
                  <p className="text-base font-medium text-blink-accent">
                    Sign in to Blink Bitcoin Terminal
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Access full features
                  </p>
                </div>
                <span className="text-gray-400">›</span>
              </div>
            </Link>

            {/* Switch Account - Go to /setuppwa to choose different username */}
            <Link
              href="/setuppwa"
              className={`block w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center bg-gray-500/20`}
                >
                  <svg
                    className="w-5 h-5 text-gray-500 dark:text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-base font-medium text-gray-900 dark:text-white">
                    Switch Account
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Use different Blink username
                  </p>
                </div>
                <span className="text-gray-400">›</span>
              </div>
            </Link>

            {/* Theme Selection — opens the selectable theme-cycle overlay */}
            <button
              onClick={() => {
                onShowThemeCycle()
                onClose()
              }}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Theme
                </span>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <span>{THEME_LABELS[theme as Theme]}</span>
                </div>
              </div>
            </button>

            {/* Display Currency */}
            <button
              onClick={onShowCurrencySettings}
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
              onClick={onShowRegionalSettings}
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

            {/* Paycodes */}
            <button
              onClick={onShowPaycode}
              className={`w-full rounded-lg p-4 ${getMenuTileClasses()} transition-colors`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Paycodes
                </span>
                <span className="text-gray-400">›</span>
              </div>
            </button>

            {/* Sound Effects */}
            <button
              onClick={onShowSoundSettings}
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
          </div>
        </div>
      </div>
    </div>
  )
}
