/**
 * BoltcardDetails - Card details modal
 *
 * Shows:
 * - Full card info
 * - Transaction history
 * - Top-up QR code
 * - Edit limits
 * - Disable/wipe actions
 * - Reset card with deeplink QR (spec-compliant)
 */

import { QRCodeSVG } from "qrcode.react"
import { useState, useEffect } from "react"

import { useTheme } from "../../lib/hooks/useTheme"
import {
  formatBitcoinAmount,
  type BitcoinFormatPreference,
} from "../../lib/number-format"
import {
  Card,
  ErrorBox,
  InfoBox,
  Pill,
  PillBar,
  PrimaryButton,
  Row,
  ScreenHeader,
  SecondaryButton,
  SectionLabel,
  Sheet,
  Spinner,
  StatusPill,
} from "../ui/AppStyle"
import {
  ArrowsCounterClockwiseIcon,
  CheckCircleIcon,
  CloseIcon,
  CopyIcon,
  DocumentIcon,
  InfoIcon,
  KeyIcon,
  LockIcon,
  NfcIcon,
  PlusIcon,
  WarningIcon,
} from "../ui/icons"

import BoltcardTopUp from "./BoltcardTopUp"
import {
  CardStatus,
  type BoltcardRecord,
  type BoltcardTransaction,
  type TopUpQRData,
  type CardActionResult,
  type CardUpdatePayload,
  type FetchDetailsResult,
  type FundResult,
} from "./useBoltcards"

// ============================================================================
// Types
// ============================================================================

/** Wipe keys data from the API */
interface WipeKeysData {
  wipeJson?: Record<string, unknown>
  keys?: Record<string, string>
  card?: {
    uid?: string
    version?: number
  }
}

/** Transaction type display info */
interface TransactionTypeInfo {
  label: string
  color: string
  sign: string
}

/** Tab button props (inner component) */
interface TabButtonProps {
  tab: TabValue
  label: string
  icon?: string
}

/** Props for the BoltcardDetails component */
export interface BoltcardDetailsProps {
  card: BoltcardRecord
  onClose: () => void
  onUpdate: (cardId: string, updates: CardUpdatePayload) => Promise<CardActionResult>
  onDisable: (cardId: string) => Promise<CardActionResult>
  onEnable: (cardId: string) => Promise<CardActionResult>
  onWipe: (cardId: string) => Promise<CardActionResult>
  onResetDaily: (cardId: string) => Promise<CardActionResult>
  onFund: (card: BoltcardRecord) => void
  onFundCard: (cardId: string, amount: number, mode?: string) => Promise<FundResult>
  fetchDetails: (cardId: string, includeTopUpQR?: boolean) => Promise<FetchDetailsResult>
  walletBalance?: number
  exchangeRate?: number | null
  bitcoinFormat?: BitcoinFormatPreference
}

/** Tabs for the details view */
const Tabs = {
  DETAILS: "details",
  TOPUP: "topup",
  HISTORY: "history",
  SETTINGS: "settings",
} as const

type TabValue = (typeof Tabs)[keyof typeof Tabs]

// ============================================================================
// Helpers
// ============================================================================

/**
 * Format balance for display using user's bitcoin format preference
 */
function formatBalance(
  balance: number,
  currency: string,
  bitcoinFormat: BitcoinFormatPreference = "sats",
): string {
  if (currency === "USD") {
    return `$${(balance / 100).toFixed(2)}`
  }
  // Always use the user's bitcoin format preference for BTC
  return formatBitcoinAmount(balance, bitcoinFormat)
}

/**
 * Format date for display
 */
function formatDate(dateString: string | number | null | undefined): string {
  if (!dateString) return "Never"
  const date = new Date(dateString)
  return (
    date.toLocaleDateString() +
    " " +
    date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  )
}

/**
 * Get transaction type display
 */
function getTransactionTypeInfo(type: string): TransactionTypeInfo {
  switch (type) {
    case "topup":
      return { label: "Top Up", color: "text-green-500", sign: "+" }
    case "withdraw":
      return { label: "Payment", color: "text-red-500", sign: "-" }
    case "adjust":
      return { label: "Adjustment", color: "text-blue-500", sign: "" }
    case "refund":
      return { label: "Refund", color: "text-green-500", sign: "+" }
    default:
      return { label: type, color: "text-gray-500", sign: "" }
  }
}

/**
 * Generate reset deeplink URL
 * Format: boltcard://reset?url={serverUrl}/api/boltcard/reset/{cardId}
 */
function generateResetDeeplink(cardId: string): string {
  // Get the server URL from environment or current location
  const serverUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_BASE_URL || ""

  const resetUrl = `${serverUrl}/api/boltcard/reset/${cardId}`
  return `boltcard://reset?url=${encodeURIComponent(resetUrl)}`
}

// ============================================================================
// Component
// ============================================================================

/**
 * BoltcardDetails component
 */
export default function BoltcardDetails({
  card: initialCard,
  onClose,
  onUpdate,
  onDisable,
  onEnable,
  onWipe,
  onResetDaily,
  onFund,
  onFundCard,
  fetchDetails,
  walletBalance = 0,
  exchangeRate = null,
  bitcoinFormat = "sats",
}: BoltcardDetailsProps) {
  const { darkMode, isBlinkClassic } = useTheme()
  const [activeTab, setActiveTab] = useState<TabValue>(Tabs.DETAILS)
  const [loading, setLoading] = useState(false)
  const [transactions, setTransactions] = useState<BoltcardTransaction[]>([])
  const [topUpQR, setTopUpQR] = useState<TopUpQRData | null>(null)

  // Local card state to enable immediate UI updates after funding
  const [card, setCard] = useState<BoltcardRecord>(initialCard)

  // Sync local card state when prop changes (e.g., when parent refreshes)
  useEffect(() => {
    setCard(initialCard)
  }, [initialCard])

  // Edit state
  const [_editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(card.name || "")
  const [editMaxTx, setEditMaxTx] = useState(
    card.maxTxAmount
      ? card.walletCurrency === "USD"
        ? (card.maxTxAmount / 100).toString()
        : card.maxTxAmount.toString()
      : "",
  )
  const [editDailyLimit, setEditDailyLimit] = useState(
    card.dailyLimit
      ? card.walletCurrency === "USD"
        ? (card.dailyLimit / 100).toString()
        : card.dailyLimit.toString()
      : "",
  )
  const [error, setError] = useState<string | null>(null)

  // Reset card state
  const [showResetModal, setShowResetModal] = useState(false)
  const [resetDeeplink, setResetDeeplink] = useState<string | null>(null)
  const [_showResetQRCode, setShowResetQRCode] = useState(false)
  const [wipeKeys, setWipeKeys] = useState<WipeKeysData | null>(null)
  const [wipeKeysLoading, setWipeKeysLoading] = useState(false)
  const [wipeKeysError, setWipeKeysError] = useState<string | null>(null)
  const [keysRevealed, setKeysRevealed] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Platform detection for mobile-first UI
  const [isMobile, setIsMobile] = useState(false)
  const [_isAndroidDevice, setIsAndroidDevice] = useState(false)
  const [_isIOSDevice, setIsIOSDevice] = useState(false)

  // Detect mobile on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const ua = navigator.userAgent.toLowerCase()
      const mobile =
        /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua)
      setIsMobile(mobile)
      setIsAndroidDevice(/android/i.test(ua))
      setIsIOSDevice(/iphone|ipad|ipod/i.test(ua))
    }
  }, [])

  // Load card details on mount
  useEffect(() => {
    const loadDetails = async () => {
      if (fetchDetails) {
        setLoading(true)
        const result = await fetchDetails(card.id, true)
        if (result.success) {
          setTransactions(result.transactions || [])
          setTopUpQR(result.topUpQR ?? null)
        }
        setLoading(false)
      }
    }
    loadDetails()
  }, [card.id, fetchDetails])

  /**
   * Handle save settings
   */
  const handleSave = async () => {
    setError(null)
    setLoading(true)

    const updates: CardUpdatePayload = {}

    if (editName !== (card.name || "")) {
      updates.name = editName.trim() || null
    }

    const newMaxTx = editMaxTx
      ? card.walletCurrency === "USD"
        ? Math.round(parseFloat(editMaxTx) * 100)
        : parseInt(editMaxTx)
      : null
    if (newMaxTx !== card.maxTxAmount) {
      updates.maxTxAmount = newMaxTx
    }

    const newDailyLimit = editDailyLimit
      ? card.walletCurrency === "USD"
        ? Math.round(parseFloat(editDailyLimit) * 100)
        : parseInt(editDailyLimit)
      : null
    if (newDailyLimit !== card.dailyLimit) {
      updates.dailyLimit = newDailyLimit
    }

    if (Object.keys(updates).length === 0) {
      setEditing(false)
      setLoading(false)
      return
    }

    const result = await onUpdate(card.id, updates)
    setLoading(false)

    if (result.success) {
      setEditing(false)
    } else {
      setError(result.error || "Failed to update card")
    }
  }

  /**
   * Handle wipe with confirmation
   */
  const handleWipe = async () => {
    if (
      !window.confirm("Are you sure you want to wipe this card? This cannot be undone.")
    ) {
      return
    }

    setLoading(true)
    const result = await onWipe(card.id)
    setLoading(false)

    if (result.success) {
      onClose()
    } else {
      setError(result.error || "Failed to wipe card")
    }
  }

  /**
   * Handle reset card - show reset modal and fetch wipe keys
   */
  const handleShowResetModal = async () => {
    const deeplink = generateResetDeeplink(card.id)
    setResetDeeplink(deeplink)
    setShowResetModal(true)
    setShowResetQRCode(!isMobile)
    setKeysRevealed(false)
    setWipeKeys(null)
    setWipeKeysError(null)

    // Fetch wipe keys from the API
    setWipeKeysLoading(true)
    try {
      const response = await fetch(`/api/boltcard/wipe-keys/${card.id}`, {
        credentials: "include", // Include cookies for session auth
      })

      if (!response.ok) {
        const data = (await response.json()) as {
          message?: string
          error?: string
        }
        throw new Error(data.message || data.error || "Failed to fetch wipe keys")
      }

      const data = (await response.json()) as WipeKeysData
      setWipeKeys(data)
    } catch (err: unknown) {
      console.error("Failed to fetch wipe keys:", err)
      setWipeKeysError((err as Error).message)
    } finally {
      setWipeKeysLoading(false)
    }
  }

  /**
   * Handle opening reset deeplink directly (mobile)
   */
  const _handleOpenResetDeeplink = () => {
    if (resetDeeplink) {
      window.location.href = resetDeeplink
    }
  }

  /**
   * Handle fund from TopUp component (authenticated funding via slider)
   * Uses onFundCard from parent (which uses the useBoltcards hook) to properly
   * update both local and global card state
   */
  const handleFundFromTopUp = async (
    cardId: string,
    newBalance: number,
    mode: string,
  ): Promise<FundResult> => {
    setLoading(true)
    try {
      // Use onFundCard callback which uses the hook's fundCard function
      // This properly updates the cards list in the parent
      if (onFundCard) {
        const result = await onFundCard(cardId, newBalance, mode)

        if (result.success && result.card) {
          // Immediately update local card state for instant UI feedback
          setCard((prev) => ({ ...prev, balance: result.card!.balance }))
        }

        return result
      }

      // Fallback: direct API call if onFundCard not provided
      const response = await fetch("/api/boltcard/fund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, newBalance, mode }),
      })

      const result = (await response.json()) as FundResult

      if (result.success && result.card) {
        // Update local card state for immediate UI feedback
        setCard((prev) => ({ ...prev, balance: result.card!.balance }))
      }

      return result
    } catch (err: unknown) {
      console.error("Fund error:", err)
      return {
        success: false,
        error: (err as Error).message || "Failed to update balance",
      }
    } finally {
      setLoading(false)
    }
  }

  /**
   * Copy key to clipboard
   */
  const handleCopyKey = async (keyName: string, keyValue: string) => {
    try {
      await navigator.clipboard.writeText(keyValue)
      setCopiedKey(keyName)
      setTimeout(() => setCopiedKey(null), 2000)
    } catch (err: unknown) {
      console.error("Failed to copy:", err)
    }
  }

  /**
   * Copy wipe JSON to clipboard
   */
  const handleCopyWipeJson = async () => {
    if (!wipeKeys?.wipeJson) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(wipeKeys.wipeJson, null, 2))
      setCopiedKey("wipeJson")
      setTimeout(() => setCopiedKey(null), 2000)
    } catch (err: unknown) {
      console.error("Failed to copy:", err)
    }
  }

  /**
   * Render tab button
   */
  const TabButton = ({ tab, label }: TabButtonProps) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`flex-1 py-2 text-sm font-medium transition-colors ${
        activeTab === tab
          ? "text-blink-accent border-b-2 border-blink-accent"
          : darkMode
            ? "text-gray-400 hover:text-gray-300"
            : "text-gray-500 hover:text-gray-700"
      }`}
    >
      {label}
    </button>
  )

  /**
   * Render reset modal with wipe keys
   */
  const renderResetModal = () => {
    if (!showResetModal) return null

    const wipeJsonString = wipeKeys?.wipeJson ? JSON.stringify(wipeKeys.wipeJson) : null

    return (
      <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
        <div
          className={`w-full max-w-sm max-h-[90vh] rounded-xl shadow-2xl overflow-hidden flex flex-col ${
            darkMode ? "bg-gray-900" : "bg-white"
          }`}
        >
          {/* Header */}
          <div
            className={`flex-shrink-0 flex items-center justify-between px-4 py-3 border-b ${
              darkMode ? "border-gray-700" : "border-gray-200"
            }`}
          >
            <h3
              className={`text-lg font-bold ${darkMode ? "text-white" : "text-gray-900"}`}
            >
              Reset Card
            </h3>
            <button
              onClick={() => setShowResetModal(false)}
              className={`p-2 -mr-2 rounded-md ${
                darkMode
                  ? "text-gray-400 hover:text-gray-300 hover:bg-gray-800"
                  : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"
              }`}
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Content - Scrollable */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Loading state */}
            {wipeKeysLoading && (
              <div className="text-center py-8">
                <div className="animate-spin w-8 h-8 border-2 border-blink-accent border-t-transparent rounded-full mx-auto mb-3" />
                <p className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
                  Loading wipe keys...
                </p>
              </div>
            )}

            {/* Error state */}
            {wipeKeysError && (
              <div
                className={`p-4 rounded-lg border ${
                  darkMode
                    ? "bg-red-900/10 border-red-500/30"
                    : "bg-red-50 border-red-200"
                }`}
              >
                <h5
                  className={`text-sm font-medium mb-1 ${darkMode ? "text-red-400" : "text-red-700"}`}
                >
                  Failed to load wipe keys
                </h5>
                <p className={`text-xs ${darkMode ? "text-red-300" : "text-red-600"}`}>
                  {wipeKeysError}
                </p>
              </div>
            )}

            {/* Success state with keys */}
            {wipeKeys && !wipeKeysLoading && (
              <>
                {/* Security warning (must acknowledge before revealing keys) */}
                {!keysRevealed ? (
                  <div className="space-y-4">
                    <div
                      className={`p-4 rounded-lg border ${
                        darkMode
                          ? "bg-yellow-900/10 border-yellow-500/30"
                          : "bg-yellow-50 border-yellow-200"
                      }`}
                    >
                      <h5
                        className={`text-sm font-bold mb-2 flex items-center gap-2 ${darkMode ? "text-yellow-400" : "text-yellow-700"}`}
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
                            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                          />
                        </svg>
                        Security Warning
                      </h5>
                      <p
                        className={`text-xs mb-3 ${darkMode ? "text-yellow-300" : "text-yellow-600"}`}
                      >
                        The keys you are about to view are sensitive cryptographic
                        secrets.
                        <strong>
                          {" "}
                          Anyone with access to these keys can reset your card.
                        </strong>
                      </p>
                      <ul
                        className={`text-xs space-y-1 list-disc list-inside ${darkMode ? "text-yellow-300" : "text-yellow-600"}`}
                      >
                        <li>Do not share these keys with anyone</li>
                        <li>Do not screenshot or save them insecurely</li>
                        <li>Close this window after you&apos;re done</li>
                      </ul>
                    </div>

                    <button
                      onClick={() => setKeysRevealed(true)}
                      className="w-full py-3 bg-yellow-500 text-black text-sm font-medium rounded-lg hover:bg-yellow-400 transition-colors"
                    >
                      I Understand, Show Keys
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Card info */}
                    <div
                      className={`p-3 rounded-lg ${darkMode ? "bg-gray-800" : "bg-gray-100"}`}
                    >
                      <div className="flex justify-between text-sm">
                        <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                          Card UID
                        </span>
                        <span
                          className={`font-mono ${darkMode ? "text-white" : "text-gray-900"}`}
                        >
                          {wipeKeys.card?.uid?.toUpperCase() || "Unknown"}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm mt-1">
                        <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                          Key Version
                        </span>
                        <span className={darkMode ? "text-white" : "text-gray-900"}>
                          {wipeKeys.card?.version || 1}
                        </span>
                      </div>
                    </div>

                    {/* Wipe JSON QR Code */}
                    {wipeJsonString && (
                      <div
                        className={`p-4 rounded-lg ${darkMode ? "bg-gray-800" : "bg-gray-100"}`}
                      >
                        <p
                          className={`text-xs text-center mb-3 ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                        >
                          Scan with NFC Programmer app (Reset screen)
                        </p>
                        <div className="flex justify-center mb-3">
                          <div className="p-3 bg-white rounded-lg">
                            <QRCodeSVG
                              value={wipeJsonString}
                              size={180}
                              level="M"
                              includeMargin={false}
                            />
                          </div>
                        </div>
                        <button
                          onClick={handleCopyWipeJson}
                          className={`w-full py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-2 ${
                            copiedKey === "wipeJson"
                              ? "bg-green-500 text-white"
                              : darkMode
                                ? "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                          }`}
                        >
                          {copiedKey === "wipeJson" ? (
                            <>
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
                                  d="M5 13l4 4L19 7"
                                />
                              </svg>
                              Copied!
                            </>
                          ) : (
                            <>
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
                                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                />
                              </svg>
                              Copy Wipe JSON
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Individual keys with copy buttons */}
                    <div
                      className={`rounded-lg overflow-hidden ${darkMode ? "bg-gray-800" : "bg-gray-100"}`}
                    >
                      <div
                        className={`px-3 py-2 ${darkMode ? "bg-gray-700" : "bg-gray-200"}`}
                      >
                        <h5
                          className={`text-xs font-medium ${darkMode ? "text-gray-300" : "text-gray-700"}`}
                        >
                          Individual Keys (for manual entry)
                        </h5>
                      </div>
                      <div className="p-2 space-y-1">
                        {wipeKeys.keys &&
                          Object.entries(wipeKeys.keys).map(([keyName, keyValue]) => (
                            <button
                              key={keyName}
                              onClick={() => handleCopyKey(keyName, keyValue)}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-md transition-colors ${
                                copiedKey === keyName
                                  ? "bg-green-500 text-white"
                                  : darkMode
                                    ? "hover:bg-gray-700"
                                    : "hover:bg-gray-200"
                              }`}
                            >
                              <span
                                className={`text-xs font-bold ${
                                  copiedKey === keyName
                                    ? "text-white"
                                    : darkMode
                                      ? "text-blink-accent"
                                      : "text-blink-accent"
                                }`}
                              >
                                {keyName.toUpperCase()}
                              </span>
                              <span
                                className={`font-mono text-xs ${
                                  copiedKey === keyName
                                    ? "text-white"
                                    : darkMode
                                      ? "text-gray-300"
                                      : "text-gray-700"
                                }`}
                              >
                                {copiedKey === keyName ? "Copied!" : keyValue}
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* Instructions */}
                    <div
                      className={`p-3 rounded-lg ${darkMode ? "bg-gray-800" : "bg-gray-100"}`}
                    >
                      <h5
                        className={`text-xs font-medium mb-2 ${darkMode ? "text-gray-300" : "text-gray-700"}`}
                      >
                        How to Reset:
                      </h5>
                      <ol
                        className={`text-xs space-y-1 list-decimal list-inside ${
                          darkMode ? "text-gray-400" : "text-gray-500"
                        }`}
                      >
                        <li>Open the Bolt Card NFC Programmer app</li>
                        <li>Go to the &quot;Reset&quot; screen</li>
                        <li>Scan the QR code above, OR enter keys manually</li>
                        <li>Tap your card on your phone when prompted</li>
                        <li>Wait for reset to complete</li>
                      </ol>
                    </div>

                    {/* App download links */}
                    <div
                      className={`p-3 rounded-lg border ${
                        darkMode
                          ? "bg-blue-900/10 border-blue-500/30"
                          : "bg-blue-50 border-blue-200"
                      }`}
                    >
                      <p
                        className={`text-xs mb-2 ${darkMode ? "text-blue-300" : "text-blue-700"}`}
                      >
                        Need the NFC Programmer app?
                      </p>
                      <div className="flex gap-2">
                        <a
                          href="https://play.google.com/store/apps/details?id=com.lightningnfcapp"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-3 bg-blink-accent/20 text-blink-accent text-xs font-medium rounded-md text-center hover:bg-blink-accent/30 transition-colors"
                        >
                          Google Play
                        </a>
                        <a
                          href="https://apps.apple.com/app/boltcard-nfc-programmer/id6450968873"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-3 bg-blink-accent/20 text-blink-accent text-xs font-medium rounded-md text-center hover:bg-blink-accent/30 transition-colors"
                        >
                          App Store
                        </a>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            {/* Done button - just closes the modal */}
            <button
              onClick={() => setShowResetModal(false)}
              className={`w-full py-2 text-sm font-medium rounded-md transition-colors ${
                darkMode
                  ? "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
            >
              {keysRevealed ? "I've Reset My Card" : "Close"}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================================================
  // App style (Blink Dark / Blink Light)
  // ==========================================================================

  const appStatusTone: "success" | "warning" | "error" | "muted" =
    card.status === CardStatus.ACTIVE
      ? "success"
      : card.status === CardStatus.PENDING
        ? "warning"
        : card.status === CardStatus.DISABLED
          ? "error"
          : "muted"

  /** Transaction colour in bk tokens (mirrors getTransactionTypeInfo's colours) */
  const appTxColor = (type: string): string => {
    switch (type) {
      case "topup":
      case "refund":
        return "text-bk-success"
      case "withdraw":
        return "text-bk-error"
      case "adjust":
        return "text-bk-accent"
      default:
        return "text-bk-muted"
    }
  }

  /** Right-aligned value for a label/value Row (wraps instead of truncating) */
  const appValue = (value: React.ReactNode, className = "text-bk-muted") => (
    <span
      className={`shrink-0 max-w-[65%] text-right text-bk-p3 break-words ${className}`}
    >
      {value}
    </span>
  )

  const appInputClass =
    "w-full h-[48px] px-[14px] rounded-xl bg-bk-bg border border-bk-neutral text-bk-p2 text-bk-text placeholder:text-bk-muted focus:outline-none focus:border-bk-accent"

  /**
   * Render reset sheet with wipe keys (app style)
   */
  const renderAppResetSheet = () => {
    if (!showResetModal) return null

    const wipeJsonString = wipeKeys?.wipeJson ? JSON.stringify(wipeKeys.wipeJson) : null
    const canRevealKeys = !!wipeKeys && !wipeKeysLoading && !keysRevealed

    return (
      <Sheet
        title={
          <span className="flex items-center gap-3">
            <span className="flex-1 min-w-0">Reset Card</span>
            <button
              onClick={() => setShowResetModal(false)}
              className="-mr-2 p-2 rounded-full text-bk-text active:bg-bk-pressed"
            >
              <CloseIcon size={20} />
            </button>
          </span>
        }
        footer={
          <>
            {canRevealKeys && (
              <PrimaryButton
                onClick={() => setKeysRevealed(true)}
                className="!bg-bk-warning !text-black"
              >
                I Understand, Show Keys
              </PrimaryButton>
            )}
            {/* Done button - just closes the modal */}
            {keysRevealed ? (
              <PrimaryButton onClick={() => setShowResetModal(false)}>
                I&apos;ve Reset My Card
              </PrimaryButton>
            ) : (
              <SecondaryButton onClick={() => setShowResetModal(false)}>
                Close
              </SecondaryButton>
            )}
          </>
        }
      >
        <div className="space-y-4 pb-2">
          {/* Loading state */}
          {wipeKeysLoading && (
            <div className="text-center py-8">
              <Spinner size={32} />
              <p className="text-bk-p3 text-bk-muted mt-3">Loading wipe keys...</p>
            </div>
          )}

          {/* Error state */}
          {wipeKeysError && (
            <ErrorBox>
              <h5 className="font-bold mb-1">Failed to load wipe keys</h5>
              <p className="text-bk-p4">{wipeKeysError}</p>
            </ErrorBox>
          )}

          {/* Success state with keys */}
          {wipeKeys && !wipeKeysLoading && (
            <>
              {/* Security warning (must acknowledge before revealing keys) */}
              {!keysRevealed ? (
                <div className="rounded-xl p-[14px] bg-bk-surface border border-bk-warning">
                  <h5 className="text-bk-p2 font-bold mb-2 flex items-center gap-2 text-bk-warning">
                    <WarningIcon size={20} />
                    Security Warning
                  </h5>
                  <p className="text-bk-p3 mb-3 text-bk-text-2">
                    The keys you are about to view are sensitive cryptographic secrets.
                    <strong className="text-bk-text">
                      {" "}
                      Anyone with access to these keys can reset your card.
                    </strong>
                  </p>
                  <ul className="text-bk-p3 space-y-1 list-disc list-inside text-bk-text-2">
                    <li>Do not share these keys with anyone</li>
                    <li>Do not screenshot or save them insecurely</li>
                    <li>Close this window after you&apos;re done</li>
                  </ul>
                </div>
              ) : (
                <>
                  {/* Card info */}
                  <Card>
                    <Row
                      title="Card UID"
                      trailing={appValue(
                        wipeKeys.card?.uid?.toUpperCase() || "Unknown",
                        "font-mono text-bk-text",
                      )}
                    />
                    <Row
                      title="Key Version"
                      trailing={appValue(wipeKeys.card?.version || 1, "text-bk-text")}
                    />
                  </Card>

                  {/* Wipe JSON QR Code */}
                  {wipeJsonString && (
                    <div>
                      <p className="text-bk-p3 text-center mb-3 text-bk-muted">
                        Scan with NFC Programmer app (Reset screen)
                      </p>
                      <div className="flex justify-center mb-1">
                        <div className="p-5 bg-white rounded-xl">
                          <QRCodeSVG
                            value={wipeJsonString}
                            size={180}
                            level="M"
                            includeMargin={false}
                          />
                        </div>
                      </div>
                      <SecondaryButton
                        onClick={handleCopyWipeJson}
                        className={
                          copiedKey === "wipeJson" ? "!text-bk-success" : undefined
                        }
                      >
                        {copiedKey === "wipeJson" ? (
                          <>
                            <CheckCircleIcon size={20} />
                            Copied!
                          </>
                        ) : (
                          <>
                            <CopyIcon size={20} />
                            Copy Wipe JSON
                          </>
                        )}
                      </SecondaryButton>
                    </div>
                  )}

                  {/* Individual keys with copy buttons */}
                  <div>
                    <SectionLabel>Individual Keys (for manual entry)</SectionLabel>
                    <Card>
                      {wipeKeys.keys &&
                        Object.entries(wipeKeys.keys).map(([keyName, keyValue]) => (
                          <button
                            key={keyName}
                            onClick={() => handleCopyKey(keyName, keyValue)}
                            className="w-full flex items-center gap-3 min-h-[52px] py-3 text-left transition-colors active:bg-bk-pressed"
                          >
                            <span
                              className={`shrink-0 text-bk-p3 font-bold ${
                                copiedKey === keyName
                                  ? "text-bk-success"
                                  : "text-bk-accent"
                              }`}
                            >
                              {keyName.toUpperCase()}
                            </span>
                            <span
                              className={`flex-1 min-w-0 text-right font-mono text-bk-p4 break-all ${
                                copiedKey === keyName
                                  ? "text-bk-success"
                                  : "text-bk-text-2"
                              }`}
                            >
                              {copiedKey === keyName ? "Copied!" : keyValue}
                            </span>
                          </button>
                        ))}
                    </Card>
                  </div>

                  {/* Instructions */}
                  <div>
                    <SectionLabel>How to Reset:</SectionLabel>
                    <Card divided={false} className="py-3">
                      <ol className="text-bk-p3 space-y-1 list-decimal list-inside text-bk-text-2">
                        <li>Open the Bolt Card NFC Programmer app</li>
                        <li>Go to the &quot;Reset&quot; screen</li>
                        <li>Scan the QR code above, OR enter keys manually</li>
                        <li>Tap your card on your phone when prompted</li>
                        <li>Wait for reset to complete</li>
                      </ol>
                    </Card>
                  </div>

                  {/* App download links */}
                  <InfoBox icon={<InfoIcon size={20} />}>
                    <p className="text-bk-p3 mb-2">Need the NFC Programmer app?</p>
                    <div className="flex gap-2">
                      <a
                        href="https://play.google.com/store/apps/details?id=com.lightningnfcapp"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-[30px] rounded-full bg-bk-accent text-black text-bk-p3 font-bold inline-flex items-center justify-center active:opacity-80"
                      >
                        Google Play
                      </a>
                      <a
                        href="https://apps.apple.com/app/boltcard-nfc-programmer/id6450968873"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-[30px] rounded-full bg-bk-accent text-black text-bk-p3 font-bold inline-flex items-center justify-center active:opacity-80"
                      >
                        App Store
                      </a>
                    </div>
                  </InfoBox>
                </>
              )}
            </>
          )}
        </div>
      </Sheet>
    )
  }

  /**
   * Details tab (app style)
   */
  const renderAppDetailsTab = () => {
    const overAllocated = walletBalance < (card.balance || 0)
    const isFrozen = card.status === CardStatus.DISABLED
    const isActive = card.status === CardStatus.ACTIVE
    const hasQuickActions = isActive || isFrozen || !!card.dailyLimit

    return (
      <div className="space-y-5">
        {/* Balance */}
        <div className="text-center pt-2 pb-1">
          <div className="flex justify-center mb-3 text-bk-accent">
            <NfcIcon size={32} />
          </div>
          <p className="text-bk-p3 text-bk-muted">Balance</p>
          <p className="text-[32px] leading-[40px] font-bold text-bk-text mt-1">
            {formatBalance(card.balance || 0, card.walletCurrency, bitcoinFormat)}
          </p>
          {/* Status */}
          <div className="mt-2">
            <StatusPill tone={appStatusTone}>
              {card.status.charAt(0).toUpperCase() + card.status.slice(1)}
            </StatusPill>
          </div>
        </div>

        {/* Underlying Wallet Balance */}
        {walletBalance !== undefined && (
          <div className="space-y-2">
            <Card>
              <Row
                title={
                  <span className={overAllocated ? "text-bk-warning" : undefined}>
                    Underlying {card.walletCurrency} Wallet
                  </span>
                }
                trailing={appValue(
                  formatBalance(walletBalance, card.walletCurrency, bitcoinFormat),
                  `font-bold ${overAllocated ? "text-bk-warning" : "text-bk-text"}`,
                )}
              />
            </Card>
            {overAllocated && (
              <InfoBox icon={<WarningIcon size={20} className="text-bk-warning" />}>
                <span className="text-bk-warning">
                  Card allocation exceeds wallet funds. Card can only spend available
                  wallet funds.
                </span>
              </InfoBox>
            )}
          </div>
        )}

        {/* Card Info */}
        <Card>
          {/* Only show cardUid if available, otherwise show cardIdHash */}
          {card.cardUid ? (
            <Row
              title="Card UID"
              trailing={appValue(card.cardUid.toUpperCase(), "font-mono text-bk-text")}
            />
          ) : (
            card.cardIdHash && (
              <Row
                title="Card ID"
                trailing={appValue(
                  `${card.cardIdHash.slice(0, 12)}...`,
                  "font-mono text-bk-text",
                )}
              />
            )
          )}
          <Row
            title="Currency"
            trailing={appValue(card.walletCurrency, "text-bk-text")}
          />
          {!!card.maxTxAmount && (
            <Row
              title="Max per tx"
              trailing={appValue(
                formatBalance(card.maxTxAmount, card.walletCurrency, bitcoinFormat),
                "font-bold text-bk-text",
              )}
            />
          )}
          {!!card.dailyLimit && (
            <Row
              title="Daily limit"
              trailing={appValue(
                `${formatBalance(card.dailySpent || 0, card.walletCurrency, bitcoinFormat)} / ${formatBalance(card.dailyLimit, card.walletCurrency, bitcoinFormat)}`,
                "font-bold text-bk-text",
              )}
            />
          )}
          <Row title="Created" trailing={appValue(formatDate(card.createdAt))} />
          <Row title="Last used" trailing={appValue(formatDate(card.lastUsedAt))} />
        </Card>

        {/* Quick Actions */}
        {hasQuickActions && (
          <Card>
            {isActive && (
              <Row
                icon={<LockIcon size={24} className="text-bk-error" />}
                title="Disable Card"
                titleClassName="text-bk-error font-bold"
                onClick={() => onDisable(card.id)}
                disabled={loading}
              />
            )}
            {isFrozen && (
              <Row
                icon={<LockIcon size={24} className="text-bk-success" />}
                title="Enable Card"
                titleClassName="text-bk-success font-bold"
                onClick={() => onEnable(card.id)}
                disabled={loading}
              />
            )}
            {!!card.dailyLimit && (
              <Row
                icon={<ArrowsCounterClockwiseIcon size={24} />}
                title="Reset Daily"
                titleClassName="font-bold"
                onClick={() => onResetDaily(card.id)}
                disabled={loading}
              />
            )}
          </Card>
        )}
      </div>
    )
  }

  /**
   * History tab (app style)
   */
  const renderAppHistoryTab = () => {
    if (loading) {
      return (
        <div className="text-center py-8">
          <Spinner size={24} />
        </div>
      )
    }
    if (transactions.length === 0) {
      return (
        <div className="text-center py-8 text-bk-muted">
          <DocumentIcon size={40} className="mx-auto mb-2" />
          <p className="text-bk-p3">No transactions yet</p>
        </div>
      )
    }
    return (
      <Card>
        {transactions.map((tx, index) => {
          const typeInfo = getTransactionTypeInfo(tx.type)
          const color = appTxColor(tx.type)
          return (
            <div key={tx.id || index} className="flex items-start gap-3 py-3">
              <div className="flex-1 min-w-0">
                <span className={`block text-bk-p2 font-bold ${color}`}>
                  {typeInfo.label}
                </span>
                {tx.description && (
                  <p className="text-bk-p4 mt-0.5 text-bk-muted break-words">
                    {tx.description}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <span className={`block text-bk-p2 font-bold ${color}`}>
                  {typeInfo.sign}
                  {formatBalance(Math.abs(tx.amount), card.walletCurrency, bitcoinFormat)}
                </span>
                <p className="text-bk-p4 text-bk-muted">{formatDate(tx.createdAt)}</p>
              </div>
            </div>
          )
        })}
      </Card>
    )
  }

  /**
   * Settings tab (app style)
   */
  const renderAppSettingsTab = () => {
    const isFrozen = card.status === CardStatus.DISABLED
    const isWiped = card.status === CardStatus.WIPED

    return (
      <div className="space-y-5">
        {/* Edit Form */}
        <div>
          <SectionLabel>Card Settings</SectionLabel>
          <Card divided={false} className="py-4 space-y-4">
            <div>
              <label className="block text-bk-p3 mb-1 text-bk-muted">Card Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setEditName(e.target.value)
                }
                placeholder="My Boltcard"
                className={appInputClass}
              />
            </div>

            <div>
              <label className="block text-bk-p3 mb-1 text-bk-muted">
                Max per transaction ({card.walletCurrency === "USD" ? "USD" : "sats"})
              </label>
              <input
                type="number"
                value={editMaxTx}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setEditMaxTx(e.target.value)
                }
                placeholder="No limit"
                min="0"
                step={card.walletCurrency === "USD" ? "0.01" : "1"}
                className={appInputClass}
              />
            </div>

            <div>
              <label className="block text-bk-p3 mb-1 text-bk-muted">
                Daily limit ({card.walletCurrency === "USD" ? "USD" : "sats"})
              </label>
              <input
                type="number"
                value={editDailyLimit}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setEditDailyLimit(e.target.value)
                }
                placeholder="No limit"
                min="0"
                step={card.walletCurrency === "USD" ? "0.01" : "1"}
                className={appInputClass}
              />
            </div>
          </Card>

          {error && <ErrorBox className="mt-3">{error}</ErrorBox>}
        </div>

        {/* Freeze/Unfreeze Card Section */}
        <div>
          <SectionLabel>{isFrozen ? "Unfreeze Card" : "Freeze Card"}</SectionLabel>
          <Card>
            <p className="py-3 text-bk-p3 text-bk-text-2">
              {isFrozen
                ? "This card is currently frozen and cannot be used for payments. Unfreeze it to resume normal operation."
                : "Temporarily freeze this card to prevent any payments. Useful if the card is lost or stolen. You can unfreeze it later."}
            </p>
            <Row
              icon={
                <LockIcon
                  size={24}
                  className={isFrozen ? "text-bk-success" : "text-bk-accent"}
                />
              }
              title={isFrozen ? "Unfreeze Card" : "Freeze Card"}
              titleClassName={`font-bold ${isFrozen ? "text-bk-success" : "text-bk-accent"}`}
              onClick={() => (isFrozen ? onEnable(card.id) : onDisable(card.id))}
              disabled={loading || isWiped}
            />
          </Card>
        </div>

        {/* Reset Card Section */}
        <div>
          <SectionLabel>Reset Card</SectionLabel>
          <Card>
            <p className="py-3 text-bk-p3 text-bk-text-2">
              Get the keys needed to reset your card using the NFC Programmer app.
              You&apos;ll be able to reprogram it afterward or use it with a different
              service.
            </p>
            <Row
              icon={<KeyIcon size={24} className="text-bk-accent" />}
              title={isWiped ? "Card Already Reset" : "Get Reset Keys"}
              titleClassName="font-bold text-bk-accent"
              chevron={!isWiped}
              onClick={handleShowResetModal}
              disabled={loading || isWiped}
            />
          </Card>
        </div>

        {/* Danger Zone */}
        <div>
          <SectionLabel className="text-bk-error">Danger Zone</SectionLabel>
          <Card>
            <p className="py-3 text-bk-p3 text-bk-text-2">
              Wiping a card from the database will permanently delete it and its
              transaction history. This cannot be undone. Use &quot;Reset Card&quot; above
              to also reset the physical card.
            </p>
            <Row
              icon={<WarningIcon size={24} className="text-bk-error" />}
              title="Delete Card from Database"
              titleClassName="font-bold text-bk-error"
              onClick={handleWipe}
              disabled={loading}
            />
          </Card>
        </div>
      </div>
    )
  }

  if (isBlinkClassic) {
    // Primary call to action for the active tab, pinned to the bottom.
    // (The Top Up tab renders its own body and pinned footer.)
    let appFooter: React.ReactNode = null
    if (activeTab === Tabs.DETAILS && onFund && card.status !== CardStatus.WIPED) {
      appFooter = (
        <PrimaryButton onClick={() => onFund(card)}>
          <PlusIcon size={20} />
          Fund Card
        </PrimaryButton>
      )
    } else if (activeTab === Tabs.SETTINGS) {
      appFooter = (
        <PrimaryButton onClick={handleSave} disabled={loading}>
          {loading ? "Saving..." : "Save Changes"}
        </PrimaryButton>
      )
    }

    const appTabs: Array<{ tab: TabValue; label: string }> = [
      { tab: Tabs.DETAILS, label: "Details" },
      { tab: Tabs.TOPUP, label: "Top Up" },
      { tab: Tabs.HISTORY, label: "History" },
      { tab: Tabs.SETTINGS, label: "Settings" },
    ]

    return (
      <>
        <div className="fixed inset-0 z-50 bg-bk-bg flex flex-col">
          {/* Header */}
          <ScreenHeader title={card.name || "Boltcard"} onBack={onClose} />

          {/* Tabs */}
          <PillBar className="shrink-0 px-5 !pt-0 pb-3">
            {appTabs.map(({ tab, label }) => (
              <Pill
                key={tab}
                active={activeTab === tab}
                onClick={() => setActiveTab(tab)}
              >
                {label}
              </Pill>
            ))}
          </PillBar>

          {/* Top Up Tab (own scrolling body and pinned footer) */}
          {activeTab === Tabs.TOPUP ? (
            <BoltcardTopUp
              card={card}
              topUpQR={topUpQR}
              walletBalance={walletBalance}
              onFund={handleFundFromTopUp}
              exchangeRate={exchangeRate}
              loading={loading}
              bitcoinFormat={bitcoinFormat}
            />
          ) : (
            <>
              {/* Content */}
              <div className="flex-1 overflow-y-auto px-5 pb-4">
                <div className="max-w-md mx-auto w-full pt-2">
                  {activeTab === Tabs.DETAILS && renderAppDetailsTab()}
                  {activeTab === Tabs.HISTORY && renderAppHistoryTab()}
                  {activeTab === Tabs.SETTINGS && renderAppSettingsTab()}
                </div>
              </div>

              {/* Pinned actions */}
              {appFooter && (
                <div className="shrink-0 px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))]">
                  <div className="max-w-md mx-auto w-full flex flex-col gap-1">
                    {appFooter}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Reset Sheet */}
        {renderAppResetSheet()}
      </>
    )
  }

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center">
        <div
          className={`w-full sm:max-w-md max-h-[90vh] sm:max-h-[85vh] sm:mx-4 sm:rounded-xl shadow-2xl overflow-hidden flex flex-col ${
            darkMode ? "bg-black" : "bg-white"
          }`}
        >
          {/* Header */}
          <div
            className={`flex items-center justify-between px-4 py-3 border-b ${
              darkMode ? "border-gray-700" : "border-gray-200"
            }`}
          >
            <h2
              className={`text-lg font-bold ${darkMode ? "text-white" : "text-gray-900"}`}
            >
              {card.name || "Boltcard"}
            </h2>
            <button
              onClick={onClose}
              className={`p-2 -mr-2 rounded-md ${
                darkMode
                  ? "text-gray-400 hover:text-gray-300 hover:bg-gray-800"
                  : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"
              }`}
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Tabs */}
          <div
            className={`flex border-b ${darkMode ? "border-gray-700" : "border-gray-200"}`}
          >
            <TabButton tab={Tabs.DETAILS} label="Details" />
            <TabButton tab={Tabs.TOPUP} label="Top Up" />
            <TabButton tab={Tabs.HISTORY} label="History" />
            <TabButton tab={Tabs.SETTINGS} label="Settings" />
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {/* Details Tab */}
            {activeTab === Tabs.DETAILS && (
              <div className="space-y-4">
                {/* Balance Card */}
                <div
                  className={`p-4 rounded-xl ${
                    darkMode
                      ? "bg-gradient-to-br from-gray-800 to-gray-900"
                      : "bg-gradient-to-br from-gray-100 to-gray-200"
                  }`}
                >
                  <p
                    className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                  >
                    Balance
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span
                      className={`text-3xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}
                    >
                      {formatBalance(
                        card.balance || 0,
                        card.walletCurrency,
                        bitcoinFormat,
                      )}
                    </span>
                  </div>

                  {/* Status */}
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        card.status === CardStatus.ACTIVE
                          ? "bg-green-500"
                          : card.status === CardStatus.PENDING
                            ? "bg-yellow-500"
                            : card.status === CardStatus.DISABLED
                              ? "bg-red-500"
                              : "bg-gray-500"
                      }`}
                    />
                    <span
                      className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {card.status.charAt(0).toUpperCase() + card.status.slice(1)}
                    </span>
                  </div>

                  {/* Fund Card Button */}
                  {onFund && card.status !== CardStatus.WIPED && (
                    <button
                      onClick={() => onFund(card)}
                      className="w-full mt-4 py-2.5 text-sm font-medium bg-blink-accent text-black rounded-lg hover:bg-blink-accent/90 transition-colors flex items-center justify-center gap-2"
                    >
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
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                      Fund Card
                    </button>
                  )}
                </div>

                {/* Underlying Wallet Balance */}
                {walletBalance !== undefined && (
                  <div
                    className={`p-3 rounded-lg border ${
                      walletBalance < (card.balance || 0)
                        ? darkMode
                          ? "bg-orange-900/10 border-orange-500/30"
                          : "bg-orange-50 border-orange-200"
                        : darkMode
                          ? "bg-blue-900/10 border-blue-500/30"
                          : "bg-blue-50 border-blue-200"
                    }`}
                  >
                    <div className="flex justify-between items-baseline">
                      <span
                        className={`text-xs ${
                          walletBalance < (card.balance || 0)
                            ? darkMode
                              ? "text-orange-400"
                              : "text-orange-600"
                            : darkMode
                              ? "text-blue-400"
                              : "text-blue-600"
                        }`}
                      >
                        Underlying {card.walletCurrency} Wallet
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          walletBalance < (card.balance || 0)
                            ? darkMode
                              ? "text-orange-300"
                              : "text-orange-700"
                            : darkMode
                              ? "text-blue-300"
                              : "text-blue-700"
                        }`}
                      >
                        {formatBalance(walletBalance, card.walletCurrency, bitcoinFormat)}
                      </span>
                    </div>
                    {walletBalance < (card.balance || 0) && (
                      <p
                        className={`text-xs mt-1 ${darkMode ? "text-orange-400" : "text-orange-600"}`}
                      >
                        Card allocation exceeds wallet funds. Card can only spend
                        available wallet funds.
                      </p>
                    )}
                  </div>
                )}

                {/* Card Info */}
                <div
                  className={`rounded-lg p-3 space-y-2 ${darkMode ? "bg-gray-900" : "bg-gray-50"}`}
                >
                  {/* Only show cardUid if available, otherwise show cardIdHash */}
                  {card.cardUid ? (
                    <div className="flex justify-between text-sm">
                      <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                        Card UID
                      </span>
                      <span
                        className={`font-mono ${darkMode ? "text-white" : "text-gray-900"}`}
                      >
                        {card.cardUid.toUpperCase()}
                      </span>
                    </div>
                  ) : (
                    card.cardIdHash && (
                      <div className="flex justify-between text-sm">
                        <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                          Card ID
                        </span>
                        <span
                          className={`font-mono text-xs ${darkMode ? "text-white" : "text-gray-900"}`}
                        >
                          {card.cardIdHash.slice(0, 12)}...
                        </span>
                      </div>
                    )
                  )}
                  <div className="flex justify-between text-sm">
                    <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                      Currency
                    </span>
                    <span className={darkMode ? "text-white" : "text-gray-900"}>
                      {card.walletCurrency}
                    </span>
                  </div>
                  {card.maxTxAmount && (
                    <div className="flex justify-between text-sm">
                      <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                        Max per tx
                      </span>
                      <span className={darkMode ? "text-white" : "text-gray-900"}>
                        {formatBalance(
                          card.maxTxAmount,
                          card.walletCurrency,
                          bitcoinFormat,
                        )}
                      </span>
                    </div>
                  )}
                  {card.dailyLimit && (
                    <div className="flex justify-between text-sm">
                      <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                        Daily limit
                      </span>
                      <span className={darkMode ? "text-white" : "text-gray-900"}>
                        {formatBalance(
                          card.dailySpent || 0,
                          card.walletCurrency,
                          bitcoinFormat,
                        )}{" "}
                        /{" "}
                        {formatBalance(
                          card.dailyLimit,
                          card.walletCurrency,
                          bitcoinFormat,
                        )}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                      Created
                    </span>
                    <span className={darkMode ? "text-white" : "text-gray-900"}>
                      {formatDate(card.createdAt)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
                      Last used
                    </span>
                    <span className={darkMode ? "text-white" : "text-gray-900"}>
                      {formatDate(card.lastUsedAt)}
                    </span>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex gap-2">
                  {card.status === CardStatus.ACTIVE && (
                    <button
                      onClick={() => onDisable(card.id)}
                      disabled={loading}
                      className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                        darkMode
                          ? "bg-red-900/20 text-red-400 hover:bg-red-900/30"
                          : "bg-red-50 text-red-600 hover:bg-red-100"
                      }`}
                    >
                      Disable Card
                    </button>
                  )}
                  {card.status === CardStatus.DISABLED && (
                    <button
                      onClick={() => onEnable(card.id)}
                      disabled={loading}
                      className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                        darkMode
                          ? "bg-green-900/20 text-green-400 hover:bg-green-900/30"
                          : "bg-green-50 text-green-600 hover:bg-green-100"
                      }`}
                    >
                      Enable Card
                    </button>
                  )}
                  {card.dailyLimit && (
                    <button
                      onClick={() => onResetDaily(card.id)}
                      disabled={loading}
                      className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                        darkMode
                          ? "bg-gray-800 text-gray-300 hover:bg-gray-700"
                          : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                      }`}
                    >
                      Reset Daily
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Top Up Tab */}
            {activeTab === Tabs.TOPUP && (
              <BoltcardTopUp
                card={card}
                topUpQR={topUpQR}
                walletBalance={walletBalance}
                onFund={handleFundFromTopUp}
                exchangeRate={exchangeRate}
                loading={loading}
                bitcoinFormat={bitcoinFormat}
              />
            )}

            {/* History Tab */}
            {activeTab === Tabs.HISTORY && (
              <div className="space-y-2">
                {loading ? (
                  <div className="text-center py-8">
                    <div
                      className={`animate-spin w-6 h-6 border-2 border-blink-accent border-t-transparent rounded-full mx-auto`}
                    />
                  </div>
                ) : transactions.length === 0 ? (
                  <div
                    className={`text-center py-8 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
                  >
                    <svg
                      className="w-10 h-10 mx-auto mb-2 opacity-50"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                      />
                    </svg>
                    <p className="text-sm">No transactions yet</p>
                  </div>
                ) : (
                  transactions.map((tx, index) => {
                    const typeInfo = getTransactionTypeInfo(tx.type)
                    return (
                      <div
                        key={tx.id || index}
                        className={`p-3 rounded-lg ${darkMode ? "bg-gray-900" : "bg-gray-50"}`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <span className={`text-sm font-medium ${typeInfo.color}`}>
                              {typeInfo.label}
                            </span>
                            {tx.description && (
                              <p
                                className={`text-xs mt-0.5 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
                              >
                                {tx.description}
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <span className={`font-medium ${typeInfo.color}`}>
                              {typeInfo.sign}
                              {formatBalance(
                                Math.abs(tx.amount),
                                card.walletCurrency,
                                bitcoinFormat,
                              )}
                            </span>
                            <p
                              className={`text-xs ${darkMode ? "text-gray-500" : "text-gray-400"}`}
                            >
                              {formatDate(tx.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {/* Settings Tab */}
            {activeTab === Tabs.SETTINGS && (
              <div className="space-y-4">
                {/* Edit Form */}
                <div
                  className={`rounded-lg p-3 ${darkMode ? "bg-gray-900" : "bg-gray-50"}`}
                >
                  <h4
                    className={`text-sm font-medium mb-3 ${darkMode ? "text-white" : "text-gray-900"}`}
                  >
                    Card Settings
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <label
                        className={`block text-xs mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                      >
                        Card Name
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setEditName(e.target.value)
                        }
                        placeholder="My Boltcard"
                        className={`w-full px-3 py-2 rounded-md border text-sm ${
                          darkMode
                            ? "bg-gray-800 border-gray-600 text-white placeholder-gray-500"
                            : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"
                        } focus:outline-none focus:ring-2 focus:ring-blink-accent focus:border-transparent`}
                      />
                    </div>

                    <div>
                      <label
                        className={`block text-xs mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                      >
                        Max per transaction (
                        {card.walletCurrency === "USD" ? "USD" : "sats"})
                      </label>
                      <input
                        type="number"
                        value={editMaxTx}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setEditMaxTx(e.target.value)
                        }
                        placeholder="No limit"
                        min="0"
                        step={card.walletCurrency === "USD" ? "0.01" : "1"}
                        className={`w-full px-3 py-2 rounded-md border text-sm ${
                          darkMode
                            ? "bg-gray-800 border-gray-600 text-white placeholder-gray-500"
                            : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"
                        } focus:outline-none focus:ring-2 focus:ring-blink-accent focus:border-transparent`}
                      />
                    </div>

                    <div>
                      <label
                        className={`block text-xs mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                      >
                        Daily limit ({card.walletCurrency === "USD" ? "USD" : "sats"})
                      </label>
                      <input
                        type="number"
                        value={editDailyLimit}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setEditDailyLimit(e.target.value)
                        }
                        placeholder="No limit"
                        min="0"
                        step={card.walletCurrency === "USD" ? "0.01" : "1"}
                        className={`w-full px-3 py-2 rounded-md border text-sm ${
                          darkMode
                            ? "bg-gray-800 border-gray-600 text-white placeholder-gray-500"
                            : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"
                        } focus:outline-none focus:ring-2 focus:ring-blink-accent focus:border-transparent`}
                      />
                    </div>
                  </div>

                  {error && <p className="text-sm text-red-500 mt-2">{error}</p>}

                  <button
                    onClick={handleSave}
                    disabled={loading}
                    className="w-full mt-3 py-2 bg-blink-accent text-black text-sm font-medium rounded-md hover:bg-blink-accent/90 disabled:opacity-50 transition-colors"
                  >
                    {loading ? "Saving..." : "Save Changes"}
                  </button>
                </div>

                {/* Freeze/Unfreeze Card Section */}
                <div
                  className={`rounded-lg p-3 border ${
                    card.status === CardStatus.DISABLED
                      ? darkMode
                        ? "bg-blue-900/10 border-blue-500/30"
                        : "bg-blue-50 border-blue-200"
                      : darkMode
                        ? "bg-yellow-900/10 border-yellow-500/30"
                        : "bg-yellow-50 border-yellow-200"
                  }`}
                >
                  <h4
                    className={`text-sm font-medium mb-2 ${
                      card.status === CardStatus.DISABLED
                        ? darkMode
                          ? "text-blue-400"
                          : "text-blue-700"
                        : darkMode
                          ? "text-yellow-400"
                          : "text-yellow-700"
                    }`}
                  >
                    {card.status === CardStatus.DISABLED
                      ? "Unfreeze Card"
                      : "Freeze Card"}
                  </h4>
                  <p
                    className={`text-xs mb-3 ${
                      card.status === CardStatus.DISABLED
                        ? darkMode
                          ? "text-blue-300"
                          : "text-blue-600"
                        : darkMode
                          ? "text-yellow-300"
                          : "text-yellow-600"
                    }`}
                  >
                    {card.status === CardStatus.DISABLED
                      ? "This card is currently frozen and cannot be used for payments. Unfreeze it to resume normal operation."
                      : "Temporarily freeze this card to prevent any payments. Useful if the card is lost or stolen. You can unfreeze it later."}
                  </p>
                  <button
                    onClick={() =>
                      card.status === CardStatus.DISABLED
                        ? onEnable(card.id)
                        : onDisable(card.id)
                    }
                    disabled={loading || card.status === CardStatus.WIPED}
                    className={`w-full py-2 text-sm font-medium rounded-md transition-colors ${
                      card.status === CardStatus.DISABLED
                        ? darkMode
                          ? "bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 disabled:opacity-50"
                          : "bg-blue-100 text-blue-700 hover:bg-blue-200 disabled:opacity-50"
                        : darkMode
                          ? "bg-yellow-900/30 text-yellow-400 hover:bg-yellow-900/50 disabled:opacity-50"
                          : "bg-yellow-100 text-yellow-700 hover:bg-yellow-200 disabled:opacity-50"
                    }`}
                  >
                    {card.status === CardStatus.DISABLED
                      ? "Unfreeze Card"
                      : "Freeze Card"}
                  </button>
                </div>

                {/* Reset Card Section */}
                <div
                  className={`rounded-lg p-3 border ${
                    darkMode
                      ? "bg-orange-900/10 border-orange-500/30"
                      : "bg-orange-50 border-orange-200"
                  }`}
                >
                  <h4
                    className={`text-sm font-medium mb-2 ${darkMode ? "text-orange-400" : "text-orange-700"}`}
                  >
                    Reset Card
                  </h4>
                  <p
                    className={`text-xs mb-3 ${darkMode ? "text-orange-300" : "text-orange-600"}`}
                  >
                    Get the keys needed to reset your card using the NFC Programmer app.
                    You&apos;ll be able to reprogram it afterward or use it with a
                    different service.
                  </p>
                  <button
                    onClick={handleShowResetModal}
                    disabled={loading || card.status === CardStatus.WIPED}
                    className={`w-full py-2 text-sm font-medium rounded-md transition-colors ${
                      darkMode
                        ? "bg-orange-900/30 text-orange-400 hover:bg-orange-900/50 disabled:opacity-50"
                        : "bg-orange-100 text-orange-700 hover:bg-orange-200 disabled:opacity-50"
                    }`}
                  >
                    {card.status === CardStatus.WIPED
                      ? "Card Already Reset"
                      : "Get Reset Keys"}
                  </button>
                </div>

                {/* Danger Zone */}
                <div
                  className={`rounded-lg p-3 border ${
                    darkMode
                      ? "bg-red-900/10 border-red-500/30"
                      : "bg-red-50 border-red-200"
                  }`}
                >
                  <h4
                    className={`text-sm font-medium mb-2 ${darkMode ? "text-red-400" : "text-red-700"}`}
                  >
                    Danger Zone
                  </h4>
                  <p
                    className={`text-xs mb-3 ${darkMode ? "text-red-300" : "text-red-600"}`}
                  >
                    Wiping a card from the database will permanently delete it and its
                    transaction history. This cannot be undone. Use &quot;Reset Card&quot;
                    above to also reset the physical card.
                  </p>
                  <button
                    onClick={handleWipe}
                    disabled={loading}
                    className={`w-full py-2 text-sm font-medium rounded-md transition-colors ${
                      darkMode
                        ? "bg-red-900/30 text-red-400 hover:bg-red-900/50"
                        : "bg-red-100 text-red-700 hover:bg-red-200"
                    }`}
                  >
                    Delete Card from Database
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reset Modal */}
      {renderResetModal()}
    </>
  )
}
