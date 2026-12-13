import { bech32 } from "bech32"
import {
  useState,
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
  useCallback,
} from "react"
import QRCode from "react-qr-code"

import { getEnvironment } from "../lib/config/api"
import { isVoucherPdfEnabled } from "../lib/config/features"
import {
  formatDisplayAmount as formatCurrency,
  isBitcoinCurrency,
  CurrencyMetadata,
} from "../lib/currency-utils"
import { isRedeemedStatus } from "../lib/voucher-expiry"
import {
  appendPage,
  applyFirstPage,
  emptyVoucherList,
  updateVoucher,
  type VoucherListState,
} from "../lib/voucher-pages"

import { ExpiryBadge, formatExpiryDate } from "./ExpirySelector"
import {
  Card,
  ErrorBox,
  Pill,
  PrimaryButton,
  Row,
  SecondaryButton,
  Sheet,
  Spinner,
  StatusPill,
} from "./ui/AppStyle"
import {
  ArrowsCounterClockwiseIcon,
  CloseIcon,
  DownloadIcon,
  VoucherIcon,
  WarningIcon,
} from "./ui/icons"

// =============================================================================
// Types
// =============================================================================

type VoucherStatus = "ACTIVE" | "CLAIMED" | "PAID" | "CANCELLED" | "EXPIRED"
type StatusFilter = "all" | "active" | "expiring" | "claimed" | "cancelled" | "expired"
type CurrencyFilterType = "all" | "BTC" | "USD"

interface VoucherWallet {
  apiKey?: string
  walletId?: string
  username?: string
  [key: string]: unknown
}

interface VoucherStats {
  total: number
  active: number
  claimed: number
  cancelled: number
  expired: number
  expiringSoon: number
}

interface VoucherData {
  id: string
  shortId: string
  amount: number
  displayAmount?: number
  displayCurrency?: string
  commissionPercent?: number
  expiresAt?: number
  createdAt: number
  claimedAt?: number
  cancelledAt?: number
  status: VoucherStatus
  timeRemaining?: number
  walletCurrency?: string
  usdAmountCents?: number | null
  lnurl?: string
}

/** Vouchers per list page (the API default; blink-wip#1617). */
const VOUCHER_PAGE_SIZE = 100

const EMPTY_STATS: VoucherStats = {
  total: 0,
  active: 0,
  claimed: 0,
  cancelled: 0,
  expired: 0,
  expiringSoon: 0,
}

/** The voucher-wallet key a request belongs to; replaced on every key change. */
interface KeyContext {
  apiKey: string | undefined
  controller: AbortController
}

interface VoucherManagerProps {
  voucherWallet: VoucherWallet | null
  displayCurrency: string
  currencies: CurrencyMetadata[]
  darkMode: boolean
  theme: string
  cycleTheme: () => void
  soundEnabled: boolean
  onInternalTransition?: () => void
}

export interface VoucherManagerRef {
  getCurrentStep: () => string
  hasValidAmount: () => boolean
  handleDigitPress: () => void
  handleBackspace: () => void
  handleClear: () => void
  handleSubmit: () => void
  isCommissionDialogOpen: () => boolean
  handleCommissionDialogKey: () => void
}

// =============================================================================
// Component
// =============================================================================

const VoucherManager = forwardRef<VoucherManagerRef, VoucherManagerProps>(
  (
    {
      voucherWallet,
      displayCurrency: _displayCurrency,
      currencies,
      darkMode: _darkMode,
      theme,
      cycleTheme: _cycleTheme,
      soundEnabled: _soundEnabled,
      onInternalTransition,
    },
    ref,
  ) => {
    // Pages of vouchers, newest first (blink-wip#1617): the poll refreshes
    // the first page, "Load older vouchers" appends the next ones.
    const [list, setList] = useState<VoucherListState<VoucherData>>(emptyVoucherList)
    const vouchers = list.vouchers
    const [loadingMore, setLoadingMore] = useState<boolean>(false)
    const [stats, setStats] = useState<VoucherStats>(EMPTY_STATS)
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string>("")
    const [selectedVoucher, setSelectedVoucher] = useState<VoucherData | null>(null)
    const [filter, setFilter] = useState<StatusFilter>("all")
    const [currencyFilter, setCurrencyFilter] = useState<CurrencyFilterType>("all")
    const [cancelling, setCancelling] = useState<boolean>(false)
    const [reissuing, setReissuing] = useState<boolean>(false)

    const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const qrRef = useRef<HTMLDivElement>(null)

    // Vouchers are scoped to (and authorized by) the voucher wallet's API key.
    const voucherApiKey = voucherWallet?.apiKey

    // Every request runs inside the key context it started in. A key change
    // aborts the old context; anything that resolves afterwards for the old
    // context must not touch state (voucher ids are redemption secrets).
    const keyContextRef = useRef<KeyContext>({
      apiKey: undefined,
      controller: new AbortController(),
    })
    const listAbortRef = useRef<AbortController | null>(null)

    const isCurrent = (ctx: KeyContext): boolean =>
      keyContextRef.current === ctx && !ctx.controller.signal.aborted

    // Fetch vouchers. Stable: always uses the CURRENT key context, so a
    // callback from an older render can never send (or accept data for) an
    // old key.
    const fetchVouchers = useCallback(async () => {
      const ctx = keyContextRef.current
      if (!ctx.apiKey) {
        setList(emptyVoucherList())
        setLoading(false)
        return
      }

      // One list request at a time, also aborted when the key context ends.
      listAbortRef.current?.abort()
      const controller = new AbortController()
      listAbortRef.current = controller
      ctx.controller.signal.addEventListener("abort", () => controller.abort(), {
        once: true,
      })
      const isStale = () => controller.signal.aborted || !isCurrent(ctx)

      try {
        setError("")
        const response = await fetch(
          `/api/voucher/list?environment=${encodeURIComponent(getEnvironment())}&limit=${VOUCHER_PAGE_SIZE}`,
          {
            headers: { "x-voucher-api-key": ctx.apiKey },
            signal: controller.signal,
          },
        )
        const data = await response.json()
        if (isStale()) return

        if (data.success) {
          setList((prev) => applyFirstPage(prev, data.vouchers, data.nextCursor ?? null))
          if (data.stats) {
            setStats(data.stats)
          }
        } else {
          setError(data.error || "Failed to load vouchers")
        }
      } catch (err: unknown) {
        if (isStale()) return
        console.error("Error fetching vouchers:", err)
        setError("Failed to load vouchers")
      } finally {
        if (!isStale()) setLoading(false)
      }
    }, [])

    // Load the next (older) page. Same key-context rules as fetchVouchers.
    const loadMore = useCallback(async () => {
      const ctx = keyContextRef.current
      const before = list.nextCursor
      if (!ctx.apiKey || !before || loadingMore) return
      const controller = new AbortController()
      ctx.controller.signal.addEventListener("abort", () => controller.abort(), {
        once: true,
      })
      const isStale = () => controller.signal.aborted || !isCurrent(ctx)
      setLoadingMore(true)
      try {
        const response = await fetch(
          `/api/voucher/list?environment=${encodeURIComponent(getEnvironment())}` +
            `&limit=${VOUCHER_PAGE_SIZE}&before=${encodeURIComponent(before)}`,
          { headers: { "x-voucher-api-key": ctx.apiKey }, signal: controller.signal },
        )
        const data = await response.json()
        if (isStale()) return
        if (data.success) {
          setList((prev) =>
            // A poll or key change may have moved on; only extend from the
            // cursor this page was requested with.
            prev.nextCursor === before
              ? appendPage(prev, data.vouchers, data.nextCursor ?? null)
              : prev,
          )
        } else {
          setError(data.error || "Failed to load more vouchers")
        }
      } catch (err: unknown) {
        if (isStale()) return
        console.error("Error loading more vouchers:", err)
        setError("Failed to load more vouchers")
      } finally {
        if (!isStale()) setLoadingMore(false)
      }
    }, [list.nextCursor, loadingMore])

    // Key change: end the old context, clear wallet-scoped state, load anew.
    useEffect(() => {
      keyContextRef.current.controller.abort()
      keyContextRef.current = { apiKey: voucherApiKey, controller: new AbortController() }
      setList(emptyVoucherList())
      setLoadingMore(false)
      setStats(EMPTY_STATS)
      setSelectedVoucher(null)
      setCancelling(false)
      setError("")
      setLoading(Boolean(voucherApiKey))
      fetchVouchers()
    }, [voucherApiKey, fetchVouchers])

    useEffect(() => () => keyContextRef.current.controller.abort(), [])

    // Expose methods for keyboard navigation
    useImperativeHandle(ref, () => ({
      getCurrentStep: () => "list",
      hasValidAmount: () => false,
      handleDigitPress: () => {},
      handleBackspace: () => {},
      handleClear: () => {
        fetchVouchers()
      },
      handleSubmit: () => {},
      isCommissionDialogOpen: () => false,
      handleCommissionDialogKey: () => {},
    }))

    // Cancel voucher (bound to the key context it started in)
    const cancelVoucher = async (voucherId: string) => {
      const ctx = keyContextRef.current
      if (!voucherId || !ctx.apiKey) return

      setCancelling(true)
      try {
        const response = await fetch("/api/voucher/cancel", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-voucher-api-key": ctx.apiKey,
          },
          body: JSON.stringify({ chargeId: voucherId }),
          signal: ctx.controller.signal,
        })

        const data = await response.json()
        if (!isCurrent(ctx)) return

        if (data.success) {
          setSelectedVoucher(null)
          // The server cancelled exactly this voucher. Reflect it locally:
          // the refresh below covers only the first page, and the voucher
          // may be on an older loaded page (blink-wip#1617).
          setList((prev) =>
            updateVoucher(prev, voucherId, {
              status: "CANCELLED",
              cancelledAt: Date.now(),
              timeRemaining: undefined,
            }),
          )
          // Refresh through the stable fetcher (current key only)
          await fetchVouchers()
        } else {
          setError(data.error || "Failed to cancel voucher")
        }
      } catch (err: unknown) {
        if (!isCurrent(ctx)) return
        console.error("Error cancelling voucher:", err)
        setError("Failed to cancel voucher")
      } finally {
        if (isCurrent(ctx)) setCancelling(false)
      }
    }

    // Encode LNURL
    const encodeLnurl = (url: string): string => {
      try {
        const bytes = new TextEncoder().encode(url)
        const words = bech32.toWords(bytes)
        const encoded = bech32.encode("lnurl", words, 2000)
        return encoded.toUpperCase()
      } catch (error) {
        console.error("Failed to encode LNURL:", error)
        throw error
      }
    }

    // Get QR code as data URL
    const getQrDataUrl = (qrElement: HTMLDivElement | null): Promise<string> => {
      return new Promise((resolve, reject) => {
        if (!qrElement) {
          reject(new Error("QR element not found"))
          return
        }

        const svg = qrElement.querySelector("svg")
        if (!svg) {
          reject(new Error("SVG element not found"))
          return
        }

        const clonedSvg = svg.cloneNode(true) as SVGSVGElement
        clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg")

        const width = 256
        const height = 256
        clonedSvg.setAttribute("width", String(width))
        clonedSvg.setAttribute("height", String(height))

        const svgData = new XMLSerializer().serializeToString(clonedSvg)
        const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" })
        const svgUrl = URL.createObjectURL(svgBlob)

        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement("canvas")
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext("2d")

          ctx!.fillStyle = "#FFFFFF"
          ctx!.fillRect(0, 0, width, height)
          ctx!.drawImage(img, 0, 0, width, height)

          const pngDataUrl = canvas.toDataURL("image/png")
          URL.revokeObjectURL(svgUrl)
          resolve(pngDataUrl)
        }

        img.onerror = () => {
          URL.revokeObjectURL(svgUrl)
          reject(new Error("Failed to load SVG image"))
        }

        img.src = svgUrl
      })
    }

    // Get logo data URL
    const getLogoDataUrl = (): Promise<string | null> => {
      return new Promise((resolve) => {
        const img = new Image()
        img.crossOrigin = "anonymous"
        img.onload = () => {
          const canvas = document.createElement("canvas")
          canvas.width = 300
          canvas.height = 125
          const ctx = canvas.getContext("2d")
          ctx!.fillStyle = "#FFFFFF"
          ctx!.fillRect(0, 0, canvas.width, canvas.height)
          ctx!.drawImage(img, 0, 0, 300, 125)
          resolve(canvas.toDataURL("image/png"))
        }
        img.onerror = () => {
          console.warn("Could not load logo")
          resolve(null)
        }
        img.src = "/blink-logo-black.svg"
      })
    }

    // Generate voucher secret from charge ID
    const generateVoucherSecret = (chargeId: string): string | null => {
      if (!chargeId) return null
      return chargeId.replace(/-/g, "").substring(0, 12)
    }

    // Reissue voucher as PDF with LNURL
    const reissueVoucher = async (voucher: VoucherData) => {
      if (!voucher) return

      setReissuing(true)
      setError("")

      try {
        // Build the LNURL
        const protocol = window.location.protocol
        const host = window.location.host
        const lnurlUrl = `${protocol}//${host}/api/voucher/lnurl/${voucher.id}/${voucher.amount}`
        const lnurl = encodeLnurl(lnurlUrl)

        console.log(
          "📄 Reissuing voucher:",
          voucher.id,
          "LNURL:",
          lnurl.substring(0, 30) + "...",
        )

        // Wait a moment for QR to render
        await new Promise((resolve) => setTimeout(resolve, 100))

        // Get QR code and logo
        const [qrDataUrl, logoDataUrl] = await Promise.all([
          getQrDataUrl(qrRef.current),
          getLogoDataUrl(),
        ])

        if (!qrDataUrl) {
          throw new Error("Could not capture QR code")
        }

        // Build fiat amount string
        let fiatAmount: string | null = null
        if (voucher.displayCurrency && !isBitcoinCurrency(voucher.displayCurrency)) {
          fiatAmount = formatCurrency(
            voucher.displayAmount ?? 0,
            voucher.displayCurrency,
            currencies,
          )
        }

        // Call PDF API with reissue format
        const response = await fetch("/api/voucher/pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vouchers: [
              {
                satsAmount: voucher.amount,
                fiatAmount: fiatAmount,
                qrDataUrl: qrDataUrl,
                logoDataUrl: logoDataUrl,
                identifierCode: voucher.id?.substring(0, 8)?.toUpperCase() || null,
                voucherSecret: generateVoucherSecret(voucher.id),
                commissionPercent: voucher.commissionPercent || 0,
                expiresAt: voucher.expiresAt || null,
                lnurl: lnurl,
                issuedBy: voucherWallet?.username || null,
                // USD voucher fields
                walletCurrency: voucher.walletCurrency || "BTC",
                usdAmountCents: voucher.usdAmountCents || null,
              },
            ],
            format: "reissue",
          }),
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(data.error || data.message || "Failed to generate PDF")
        }

        // Convert base64 to blob and download
        const byteCharacters = atob(data.pdf)
        const byteNumbers = new Array(byteCharacters.length)
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i)
        }
        const byteArray = new Uint8Array(byteNumbers)
        const blob = new Blob([byteArray], { type: "application/pdf" })

        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = `blink-voucher-reissue-${voucher.shortId}.pdf`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)

        console.log("✅ Reissue PDF downloaded successfully")
      } catch (err: unknown) {
        console.error("Reissue error:", err)
        setError((err as Error).message || "Failed to reissue voucher")
      } finally {
        setReissuing(false)
      }
    }

    // Polling (the initial fetch happens in the key-change effect)
    useEffect(() => {
      // Poll every 10 seconds for updates (skipping ticks while hidden)
      pollingIntervalRef.current = setInterval(() => {
        if (document.visibilityState === "hidden") return
        fetchVouchers()
      }, 10000)

      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
        }
      }
    }, [fetchVouchers])

    // Format time remaining (handles longer durations)
    const formatTimeRemaining = (ms: number): string => {
      if (!ms || ms <= 0) return "Expired"

      const minutes = Math.floor(ms / 60000)
      const hours = Math.floor(ms / 3600000)
      const days = Math.floor(ms / 86400000)

      if (days > 0) return `${days}d ${hours % 24}h`
      if (hours > 0) return `${hours}h ${minutes % 60}m`

      const secs = Math.floor((ms % 60000) / 1000)
      return `${minutes}:${secs.toString().padStart(2, "0")}`
    }

    // Format date
    const formatDate = (timestamp: number): string => {
      const date = new Date(timestamp)
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMins = Math.floor(diffMs / 60000)
      const diffHours = Math.floor(diffMs / 3600000)
      const diffDays = Math.floor(diffMs / 86400000)

      if (diffMins < 1) return "Just now"
      if (diffMins < 60) return `${diffMins}m ago`
      if (diffHours < 24) return `${diffHours}h ago`
      if (diffDays < 7) return `${diffDays}d ago`
      return date.toLocaleDateString()
    }

    // Get status color classes
    const getStatusColor = (voucher: VoucherData): string => {
      if (isRedeemedStatus(voucher.status)) return "text-green-600 dark:text-green-400"
      if (voucher.status === "CANCELLED") return "text-gray-500 dark:text-gray-500"
      if (voucher.status === "EXPIRED") return "text-red-600 dark:text-red-400"

      // Active voucher - check expiry time
      if (voucher.timeRemaining && voucher.timeRemaining < 60 * 60 * 1000) {
        return "text-red-600 dark:text-red-400" // Less than 1 hour
      }
      if (voucher.timeRemaining && voucher.timeRemaining < 24 * 60 * 60 * 1000) {
        return "text-yellow-600 dark:text-yellow-400" // Less than 24 hours
      }
      return "text-purple-600 dark:text-purple-400" // Normal active
    }

    // Get status indicator color
    const getStatusDotColor = (voucher: VoucherData): string => {
      if (isRedeemedStatus(voucher.status)) return "bg-green-500"
      if (voucher.status === "CANCELLED") return "bg-gray-400"
      if (voucher.status === "EXPIRED") return "bg-red-500"

      // Active - check expiry
      if (voucher.timeRemaining && voucher.timeRemaining < 60 * 60 * 1000) {
        return "bg-red-500 animate-pulse"
      }
      if (voucher.timeRemaining && voucher.timeRemaining < 24 * 60 * 60 * 1000) {
        return "bg-yellow-500 animate-pulse"
      }
      return "bg-purple-500 animate-pulse"
    }

    // Filter vouchers
    const filteredVouchers = vouchers.filter((v) => {
      // Currency filter
      if (currencyFilter !== "all" && (v.walletCurrency || "BTC") !== currencyFilter) {
        return false
      }
      // Status filter
      if (filter === "all") return true
      if (filter === "active") return v.status === "ACTIVE"
      if (filter === "expiring")
        return (
          v.status === "ACTIVE" &&
          v.timeRemaining &&
          v.timeRemaining < 24 * 60 * 60 * 1000
        )
      if (filter === "claimed") return isRedeemedStatus(v.status)
      if (filter === "cancelled") return v.status === "CANCELLED"
      if (filter === "expired") return v.status === "EXPIRED"
      return true
    })

    // Sort vouchers: most recent activity first, then by soonest expiry for active
    // Activity = claimedAt, cancelledAt, expiresAt (for expired), or expiresAt (soonest first for active)
    const sortedVouchers = [...filteredVouchers].sort((a, b) => {
      // Get the "activity timestamp" for each voucher
      // For non-active: use the timestamp when the status changed (most recent first)
      // For active: use expiresAt (soonest expiry first)
      const getActivityTime = (v: VoucherData): number | null => {
        if (isRedeemedStatus(v.status) && v.claimedAt) return v.claimedAt
        if (v.status === "CANCELLED" && v.cancelledAt) return v.cancelledAt
        if (v.status === "EXPIRED" && v.expiresAt) return v.expiresAt
        // For ACTIVE, we'll handle separately
        return null
      }

      const aActivity = getActivityTime(a)
      const bActivity = getActivityTime(b)

      // If both have activity times (non-active vouchers), sort by most recent first
      if (aActivity && bActivity) {
        return bActivity - aActivity // Most recent first
      }

      // Non-active vouchers come before active vouchers (they have recent activity)
      if (aActivity && !bActivity) return -1
      if (!aActivity && bActivity) return 1

      // Both are active - sort by soonest expiry first
      const aExpiry = a.expiresAt || Infinity
      const bExpiry = b.expiresAt || Infinity
      return aExpiry - bExpiry // Soonest expiry first
    })

    // Render voucher detail modal
    const renderVoucherDetail = () => {
      if (!selectedVoucher) return null

      const canCancel = selectedVoucher.status === "ACTIVE"
      const canReissue = selectedVoucher.status === "ACTIVE"

      // Build LNURL for the hidden QR code
      const protocol = typeof window !== "undefined" ? window.location.protocol : "https:"
      const host = typeof window !== "undefined" ? window.location.host : ""
      const lnurlUrl = `${protocol}//${host}/api/voucher/lnurl/${selectedVoucher.id}/${selectedVoucher.amount}`
      let lnurl = ""
      try {
        lnurl = encodeLnurl(lnurlUrl)
      } catch (e) {
        console.error("Failed to encode LNURL for reissue:", e)
      }

      return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-sm w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                  {selectedVoucher.shortId}
                </div>
                <div className={`text-sm font-medium ${getStatusColor(selectedVoucher)}`}>
                  {selectedVoucher.status}
                </div>
              </div>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
              >
                <svg
                  className="w-5 h-5 text-gray-500"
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

            <div className="space-y-3">
              {/* Voucher Type */}
              <div
                className={`rounded-lg p-3 ${
                  selectedVoucher.walletCurrency === "USD"
                    ? "bg-green-50 dark:bg-green-900/30"
                    : "bg-orange-50 dark:bg-orange-900/30"
                }`}
              >
                <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Voucher Type
                </div>
                <div
                  className={`text-lg font-semibold ${
                    selectedVoucher.walletCurrency === "USD"
                      ? "text-green-600 dark:text-green-400"
                      : "text-orange-500 dark:text-orange-400"
                  }`}
                >
                  {selectedVoucher.walletCurrency === "USD"
                    ? "Dollar Voucher"
                    : "Bitcoin Voucher"}
                </div>
              </div>

              {/* Amount */}
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Amount
                </div>
                {selectedVoucher.walletCurrency === "USD" &&
                selectedVoucher.usdAmountCents ? (
                  <>
                    <div className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                      ${(selectedVoucher.usdAmountCents / 100).toFixed(2)}
                    </div>
                    {selectedVoucher.displayAmount &&
                      selectedVoucher.displayCurrency &&
                      selectedVoucher.displayCurrency !== "USD" && (
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          {formatCurrency(
                            selectedVoucher.displayAmount,
                            selectedVoucher.displayCurrency,
                            currencies,
                          )}
                        </div>
                      )}
                  </>
                ) : (
                  <>
                    <div className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                      {selectedVoucher.amount.toLocaleString()} sats
                    </div>
                    {selectedVoucher.displayAmount && selectedVoucher.displayCurrency && (
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        {formatCurrency(
                          selectedVoucher.displayAmount,
                          selectedVoucher.displayCurrency,
                          currencies,
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Explicit > 0: a bare `0 &&` would render a stray "0". */}
              {(selectedVoucher.commissionPercent ?? 0) > 0 && (
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                  <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                    Commission
                  </div>
                  <div className="text-lg font-medium text-gray-900 dark:text-gray-100">
                    {selectedVoucher.commissionPercent}%
                  </div>
                </div>
              )}

              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Created
                </div>
                <div className="text-sm text-gray-900 dark:text-gray-100">
                  {new Date(selectedVoucher.createdAt).toLocaleString()}
                </div>
              </div>

              {/* Expiry Info */}
              {selectedVoucher.expiresAt && (
                <div
                  className={`rounded-lg p-3 ${
                    selectedVoucher.status === "ACTIVE" &&
                    selectedVoucher.timeRemaining &&
                    selectedVoucher.timeRemaining < 24 * 60 * 60 * 1000
                      ? "bg-yellow-50 dark:bg-yellow-900/30"
                      : "bg-gray-50 dark:bg-gray-800"
                  }`}
                >
                  <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                    {selectedVoucher.status === "ACTIVE" ? "Expires" : "Expired"}
                  </div>
                  <div className="text-sm text-gray-900 dark:text-gray-100">
                    {formatExpiryDate(selectedVoucher.expiresAt)}
                  </div>
                  {selectedVoucher.status === "ACTIVE" &&
                    selectedVoucher.timeRemaining && (
                      <div className="mt-1">
                        <ExpiryBadge
                          expiresAt={selectedVoucher.expiresAt}
                          status={selectedVoucher.status}
                        />
                      </div>
                    )}
                </div>
              )}

              {/* Claimed At */}
              {selectedVoucher.claimedAt && (
                <div className="bg-green-50 dark:bg-green-900/30 rounded-lg p-3">
                  <div className="text-xs text-green-600 dark:text-green-400 mb-1">
                    Claimed
                  </div>
                  <div className="text-sm text-gray-900 dark:text-gray-100">
                    {new Date(selectedVoucher.claimedAt).toLocaleString()}
                  </div>
                </div>
              )}

              {/* Cancelled At */}
              {selectedVoucher.cancelledAt && (
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3">
                  <div className="text-xs text-gray-500 dark:text-gray-500 mb-1">
                    Cancelled
                  </div>
                  <div className="text-sm text-gray-700 dark:text-gray-300">
                    {new Date(selectedVoucher.cancelledAt).toLocaleString()}
                  </div>
                </div>
              )}

              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Voucher ID
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-400 font-mono break-all">
                  {selectedVoucher.id}
                </div>
              </div>

              {/* Hidden QR code for reissue PDF generation */}
              {canReissue && lnurl && (
                <div ref={qrRef} className="hidden">
                  <QRCode value={lnurl} size={256} bgColor="#ffffff" fgColor="#000000" />
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2 mt-4">
                {/* Reissue Button - for active vouchers (needs the disabled voucher PDF route) */}
                {canReissue && isVoucherPdfEnabled() && (
                  <button
                    onClick={() => reissueVoucher(selectedVoucher)}
                    disabled={reissuing}
                    className="w-full px-4 py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    {reissuing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Generating PDF...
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
                            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                          />
                        </svg>
                        Reissue PDF (with LNURL)
                      </>
                    )}
                  </button>
                )}

                {/* Cancel Button */}
                {canCancel && (
                  <button
                    onClick={() => cancelVoucher(selectedVoucher.id)}
                    disabled={cancelling}
                    className="w-full px-4 py-3 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    {cancelling ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Cancelling...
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
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                        Cancel Voucher
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )
    }

    // ─── App style (Blink themes) ─────────────────────────────────────
    // Same data, filters, paging and actions as below; only the presentation
    // differs (Figma "Voucher Manager").
    const isBlinkClassic =
      theme === "blink-classic-dark" || theme === "blink-classic-light"

    const getStatusTone = (
      voucher: VoucherData,
    ): "accent" | "success" | "error" | "muted" | "warning" => {
      if (isRedeemedStatus(voucher.status)) return "success"
      if (voucher.status === "CANCELLED") return "error"
      if (voucher.status === "EXPIRED") return "muted"
      if (voucher.timeRemaining && voucher.timeRemaining < 60 * 60 * 1000) return "error"
      return "accent"
    }

    const voucherAmountLabel = (voucher: VoucherData): string =>
      voucher.walletCurrency === "USD" && voucher.usdAmountCents
        ? `$${(voucher.usdAmountCents / 100).toFixed(2)}`
        : `${voucher.amount.toLocaleString()} sats`

    const renderVoucherDetailApp = () => {
      if (!selectedVoucher) return null

      const canCancel = selectedVoucher.status === "ACTIVE"
      const canReissue = selectedVoucher.status === "ACTIVE"

      // Build LNURL for the hidden QR code
      const protocol = typeof window !== "undefined" ? window.location.protocol : "https:"
      const host = typeof window !== "undefined" ? window.location.host : ""
      const lnurlUrl = `${protocol}//${host}/api/voucher/lnurl/${selectedVoucher.id}/${selectedVoucher.amount}`
      let lnurl = ""
      try {
        lnurl = encodeLnurl(lnurlUrl)
      } catch (e) {
        console.error("Failed to encode LNURL for reissue:", e)
      }

      const isUsd = selectedVoucher.walletCurrency === "USD"
      const expiringSoon =
        selectedVoucher.status === "ACTIVE" &&
        !!selectedVoucher.timeRemaining &&
        selectedVoucher.timeRemaining < 24 * 60 * 60 * 1000

      return (
        <Sheet
          title={
            <span className="flex items-start gap-3">
              <span className="flex-1 min-w-0">
                <span className="block text-bk-p3 font-normal text-bk-muted font-mono">
                  {selectedVoucher.shortId}
                </span>
                <span className="block mt-1">
                  <StatusPill tone={getStatusTone(selectedVoucher)}>
                    {selectedVoucher.status}
                  </StatusPill>
                </span>
              </span>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="-mr-2 p-2 rounded-full text-bk-text active:bg-bk-pressed"
              >
                <CloseIcon size={20} />
                <span className="sr-only">Close</span>
              </button>
            </span>
          }
          footer={
            canReissue || canCancel ? (
              <>
                {/* Reissue - for active vouchers (needs the disabled voucher PDF route) */}
                {canReissue && isVoucherPdfEnabled() && (
                  <PrimaryButton
                    onClick={() => reissueVoucher(selectedVoucher)}
                    disabled={reissuing}
                  >
                    {reissuing ? (
                      <>
                        <Spinner size={20} className="" />
                        Generating PDF...
                      </>
                    ) : (
                      <>
                        <DownloadIcon size={20} />
                        Reissue PDF (with LNURL)
                      </>
                    )}
                  </PrimaryButton>
                )}
                {canCancel && (
                  <button
                    onClick={() => cancelVoucher(selectedVoucher.id)}
                    disabled={cancelling}
                    className="w-full h-[50px] rounded-full bg-bk-error text-white text-bk-button font-bold flex items-center justify-center gap-2 active:opacity-80 disabled:opacity-40"
                  >
                    {cancelling ? (
                      <>
                        <Spinner size={20} className="" />
                        Cancelling...
                      </>
                    ) : (
                      <>
                        <CloseIcon size={20} />
                        Cancel Voucher
                      </>
                    )}
                  </button>
                )}
              </>
            ) : undefined
          }
        >
          <Card className="mb-4">
            <Row
              title="Voucher Type"
              value={
                <span
                  className={`font-bold ${isUsd ? "text-bk-success" : "text-bk-accent"}`}
                >
                  {isUsd ? "Dollar Voucher" : "Bitcoin Voucher"}
                </span>
              }
            />
            <Row
              title="Amount"
              value={
                <span className="block text-right">
                  <span className="block font-bold text-bk-text">
                    {isUsd && selectedVoucher.usdAmountCents
                      ? `$${(selectedVoucher.usdAmountCents / 100).toFixed(2)}`
                      : `${selectedVoucher.amount.toLocaleString()} sats`}
                  </span>
                  {selectedVoucher.displayAmount &&
                    selectedVoucher.displayCurrency &&
                    !(
                      isUsd &&
                      selectedVoucher.usdAmountCents &&
                      selectedVoucher.displayCurrency === "USD"
                    ) && (
                      <span className="block text-bk-p4">
                        {formatCurrency(
                          selectedVoucher.displayAmount,
                          selectedVoucher.displayCurrency,
                          currencies,
                        )}
                      </span>
                    )}
                </span>
              }
            />
            {/* Explicit > 0: a bare `0 &&` would render a stray "0". */}
            {(selectedVoucher.commissionPercent ?? 0) > 0 && (
              <Row title="Commission" value={`${selectedVoucher.commissionPercent}%`} />
            )}
            <Row
              title="Created"
              value={new Date(selectedVoucher.createdAt).toLocaleString()}
            />
            {selectedVoucher.expiresAt && (
              <Row
                title={selectedVoucher.status === "ACTIVE" ? "Expires" : "Expired"}
                titleClassName={expiringSoon ? "text-bk-warning" : undefined}
                value={formatExpiryDate(selectedVoucher.expiresAt)}
                trailing={
                  selectedVoucher.status === "ACTIVE" && selectedVoucher.timeRemaining ? (
                    <ExpiryBadge
                      expiresAt={selectedVoucher.expiresAt}
                      status={selectedVoucher.status}
                      compact
                    />
                  ) : null
                }
              />
            )}
            {selectedVoucher.claimedAt && (
              <Row
                title="Claimed"
                titleClassName="text-bk-success"
                value={new Date(selectedVoucher.claimedAt).toLocaleString()}
              />
            )}
            {selectedVoucher.cancelledAt && (
              <Row
                title="Cancelled"
                titleClassName="text-bk-muted"
                value={new Date(selectedVoucher.cancelledAt).toLocaleString()}
              />
            )}
            <div className="py-[14px]">
              <div className="text-bk-p2 text-bk-text">Voucher ID</div>
              <div className="text-bk-p4 text-bk-muted font-mono break-all">
                {selectedVoucher.id}
              </div>
            </div>
          </Card>

          {/* Hidden QR code for reissue PDF generation */}
          {canReissue && lnurl && (
            <div ref={qrRef} className="hidden">
              <QRCode value={lnurl} size={256} bgColor="#ffffff" fgColor="#000000" />
            </div>
          )}
        </Sheet>
      )
    }

    if (isBlinkClassic) {
      const statTile = (value: number, label: string, valueClass: string) => (
        <div className="bg-bk-surface rounded-xl py-2.5 text-center">
          <div className={`text-bk-h2 font-bold ${valueClass}`}>{value}</div>
          <div className="text-bk-p4 text-bk-muted">{label}</div>
        </div>
      )
      const statusTabs: Array<{ id: StatusFilter; label: string }> = [
        { id: "all", label: "All" },
        { id: "active", label: "Active" },
        { id: "expiring", label: "Expiring" },
        { id: "claimed", label: "Claimed" },
        { id: "cancelled", label: "Cancelled" },
        { id: "expired", label: "Expired" },
      ]

      return (
        <div
          className="h-full flex flex-col bg-bk-bg"
          style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
        >
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            {/* Title */}
            <div className="flex items-baseline gap-2 pt-1 mb-3">
              <h2 className="text-bk-h1 font-bold text-bk-text">Voucher Manager</h2>
              <span className="text-bk-p3 text-bk-muted">
                {stats.total} total voucher{stats.total !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Expiring Soon Banner */}
            {stats.expiringSoon > 0 && (
              <div className="mb-3 rounded-xl border border-bk-accent bg-bk-surface px-[14px] py-2.5 flex items-center gap-3">
                <WarningIcon size={20} className="shrink-0 text-bk-text" />
                <span className="flex-1 text-bk-p3 text-bk-text">
                  {stats.expiringSoon} voucher{stats.expiringSoon !== 1 ? "s" : ""}{" "}
                  expiring within 24 hours
                </span>
                <button
                  onClick={() => setFilter("expiring")}
                  className="shrink-0 h-[30px] px-4 rounded-full bg-bk-accent text-black text-bk-p3 font-bold active:opacity-80"
                >
                  View
                </button>
              </div>
            )}

            {/* Stats Row */}
            <div className="grid grid-cols-4 gap-2 mb-3">
              {statTile(stats.active, "Active", "text-bk-accent")}
              {statTile(stats.claimed, "Claimed", "text-bk-success")}
              {statTile(stats.cancelled, "Cancelled", "text-bk-error")}
              {statTile(stats.expired, "Expired", "text-bk-text")}
            </div>

            {/* Currency Filter Row */}
            <div className="flex flex-wrap gap-2 mb-2">
              {[
                { id: "all" as CurrencyFilterType, label: "All" },
                { id: "BTC" as CurrencyFilterType, label: "Bitcoin" },
                { id: "USD" as CurrencyFilterType, label: "Dollar" },
              ].map((tab) => (
                <Pill
                  key={tab.id}
                  active={currencyFilter === tab.id}
                  onClick={() => {
                    if (onInternalTransition) onInternalTransition()
                    setCurrencyFilter(tab.id)
                  }}
                >
                  {tab.label}
                </Pill>
              ))}
            </div>

            {/* Status Filter Row */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {statusTabs.map((tab) => (
                <Pill
                  key={tab.id}
                  active={filter === tab.id}
                  onClick={() => {
                    if (onInternalTransition) onInternalTransition()
                    setFilter(tab.id)
                  }}
                >
                  {tab.label}
                  {tab.id === "expiring" && stats.expiringSoon > 0 && (
                    <span className="ml-1">({stats.expiringSoon})</span>
                  )}
                </Pill>
              ))}
              {/* Refresh button */}
              <button
                onClick={() => {
                  if (onInternalTransition) onInternalTransition()
                  fetchVouchers()
                }}
                className="w-[30px] h-[30px] rounded-full bg-bk-surface text-bk-text flex items-center justify-center active:bg-bk-pressed"
                title="Refresh"
              >
                <ArrowsCounterClockwiseIcon
                  size={16}
                  className={loading ? "animate-spin" : undefined}
                />
              </button>
            </div>

            {error && <ErrorBox className="mb-3">{error}</ErrorBox>}

            {loading && vouchers.length === 0 ? (
              <div className="flex items-center justify-center h-40">
                <Spinner />
              </div>
            ) : sortedVouchers.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-bk-muted text-center">
                <VoucherIcon size={40} className="mb-2 opacity-60" />
                <div className="text-bk-p2 text-bk-text">
                  {filter === "all" ? "No vouchers yet" : `No ${filter} vouchers`}
                </div>
                <div className="text-bk-p4 mt-1">
                  Create vouchers from the Voucher or Multi-Voucher screens
                </div>
              </div>
            ) : (
              <Card>
                {sortedVouchers.map((voucher) => (
                  <button
                    key={voucher.id}
                    onClick={() => {
                      if (onInternalTransition) onInternalTransition()
                      setSelectedVoucher(voucher)
                    }}
                    className="w-full flex items-center gap-3 py-[14px] text-left active:bg-bk-pressed"
                  >
                    <VoucherIcon size={20} className="shrink-0 text-bk-accent" />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-bk-p2 font-bold text-bk-text truncate">
                          {voucherAmountLabel(voucher)}
                        </span>
                        {/* Explicit > 0: a bare `0 &&` would render a stray "0". */}
                        {(voucher.commissionPercent ?? 0) > 0 && (
                          <span className="text-bk-p4 text-bk-muted">
                            +{voucher.commissionPercent}%
                          </span>
                        )}
                        {/* Currency indicator badge */}
                        <span
                          className={`text-bk-p4 font-bold ${
                            voucher.walletCurrency === "USD"
                              ? "text-bk-success"
                              : "text-bk-accent"
                          }`}
                        >
                          {voucher.walletCurrency === "USD" ? "$" : "₿"}
                        </span>
                      </span>
                      <span className="block text-bk-p4 text-bk-muted font-mono">
                        {voucher.shortId}
                      </span>
                    </span>
                    <span className="shrink-0 flex flex-col items-end gap-1">
                      <StatusPill tone={getStatusTone(voucher)}>
                        {voucher.status}
                      </StatusPill>
                      <span className="text-bk-p4 text-bk-muted">
                        {voucher.status === "ACTIVE" && voucher.timeRemaining
                          ? formatTimeRemaining(voucher.timeRemaining)
                          : isRedeemedStatus(voucher.status) && voucher.claimedAt
                            ? formatDate(voucher.claimedAt)
                            : formatDate(voucher.createdAt)}
                      </span>
                    </span>
                  </button>
                ))}
              </Card>
            )}

            {/* Older pages (blink-wip#1617). Filters apply to loaded vouchers;
                tab counts come from the full stats. */}
            {list.nextCursor && !(loading && vouchers.length === 0) && (
              <div className="pt-3 text-center">
                {(filter !== "all" || currencyFilter !== "all") && (
                  <div className="mb-1 text-bk-p4 text-bk-muted">
                    Showing matches among loaded vouchers. Older vouchers are not loaded
                    yet.
                  </div>
                )}
                <SecondaryButton type="button" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Load older vouchers"}
                </SecondaryButton>
              </div>
            )}
          </div>

          {/* Voucher Detail Modal */}
          {renderVoucherDetailApp()}
        </div>
      )
    }

    return (
      <div
        className="h-full flex flex-col bg-white dark:bg-black"
        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
      >
        {/* Header Stats */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800">
          <div className="text-center mb-3">
            <div className="text-2xl font-semibold text-purple-600 dark:text-purple-400">
              Voucher Manager
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {stats.total} total voucher{stats.total !== 1 ? "s" : ""}
            </div>
          </div>

          {/* Expiring Soon Banner */}
          {stats.expiringSoon > 0 && (
            <div className="mb-3 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700 rounded-lg px-3 py-2 flex items-center gap-2">
              <svg
                className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0"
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
              <span className="text-sm text-yellow-700 dark:text-yellow-300 font-medium">
                {stats.expiringSoon} voucher{stats.expiringSoon !== 1 ? "s" : ""} expiring
                within 24 hours
              </span>
              <button
                onClick={() => setFilter("expiring")}
                className="ml-auto text-xs text-yellow-600 dark:text-yellow-400 hover:underline"
              >
                View
              </button>
            </div>
          )}

          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-2">
              <div className="text-lg font-semibold text-purple-600 dark:text-purple-400">
                {stats.active}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Active</div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-2">
              <div className="text-lg font-semibold text-green-600 dark:text-green-400">
                {stats.claimed}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Claimed</div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
              <div className="text-lg font-semibold text-gray-500 dark:text-gray-400">
                {stats.cancelled}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Cancelled</div>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-2">
              <div className="text-lg font-semibold text-red-600 dark:text-red-400">
                {stats.expired}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Expired</div>
            </div>
          </div>
        </div>

        {/* Currency Filter Row */}
        <div className="px-4 py-2 border-b border-gray-200 dark:border-gray-800">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "all" as CurrencyFilterType, label: "All", color: null },
              { id: "BTC" as CurrencyFilterType, label: "Bitcoin", color: "orange" },
              { id: "USD" as CurrencyFilterType, label: "Dollar", color: "green" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  if (onInternalTransition) onInternalTransition()
                  setCurrencyFilter(tab.id)
                }}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  currencyFilter === tab.id
                    ? tab.color === "orange"
                      ? "bg-orange-500 text-white"
                      : tab.color === "green"
                        ? "bg-green-500 text-white"
                        : "bg-purple-600 text-white"
                    : tab.color === "orange"
                      ? "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 hover:bg-orange-200 dark:hover:bg-orange-900/50"
                      : tab.color === "green"
                        ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filter Tabs - Two rows to avoid horizontal scrolling */}
        <div className="px-4 py-2 border-b border-gray-200 dark:border-gray-800">
          <div className="grid grid-cols-3 gap-2 mb-2">
            {[
              { id: "all" as StatusFilter, label: "All", highlight: false },
              { id: "active" as StatusFilter, label: "Active", highlight: false },
              {
                id: "expiring" as StatusFilter,
                label: "Expiring",
                highlight: stats.expiringSoon > 0,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  if (onInternalTransition) onInternalTransition()
                  setFilter(tab.id)
                }}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filter === tab.id
                    ? tab.highlight
                      ? "bg-yellow-500 text-white"
                      : "bg-purple-600 text-white"
                    : tab.highlight
                      ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-200 dark:hover:bg-yellow-900/50"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                {tab.label}
                {tab.id === "expiring" && stats.expiringSoon > 0 && (
                  <span className="ml-1">({stats.expiringSoon})</span>
                )}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              { id: "claimed" as StatusFilter, label: "Claimed" },
              { id: "cancelled" as StatusFilter, label: "Cancelled" },
              { id: "expired" as StatusFilter, label: "Expired" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  if (onInternalTransition) onInternalTransition()
                  setFilter(tab.id)
                }}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filter === tab.id
                    ? "bg-purple-600 text-white"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                {tab.label}
              </button>
            ))}

            {/* Refresh button */}
            <button
              onClick={() => {
                if (onInternalTransition) onInternalTransition()
                fetchVouchers()
              }}
              className="p-1.5 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex items-center justify-center"
            >
              <svg
                className={`w-4 h-4 text-gray-600 dark:text-gray-400 ${loading ? "animate-spin" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Voucher List */}
        <div className="flex-1 overflow-y-auto px-4 py-2">
          {error && (
            <div className="mb-3 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 px-3 py-2 rounded-lg text-sm">
              {error}
            </div>
          )}

          {loading && vouchers.length === 0 ? (
            <div className="flex items-center justify-center h-40">
              <div className="animate-spin w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full"></div>
            </div>
          ) : sortedVouchers.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-500 dark:text-gray-400">
              <svg
                className="w-12 h-12 mb-2 opacity-50"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z"
                />
              </svg>
              <div className="text-sm">
                {filter === "all" ? "No vouchers yet" : `No ${filter} vouchers`}
              </div>
              <div className="text-xs mt-1">
                Create vouchers from the Voucher or Multi-Voucher screens
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedVouchers.map((voucher) => (
                <button
                  key={voucher.id}
                  onClick={() => {
                    if (onInternalTransition) onInternalTransition()
                    setSelectedVoucher(voucher)
                  }}
                  className="w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-left hover:border-purple-400 dark:hover:border-purple-500 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {/* Status indicator */}
                      <div
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${getStatusDotColor(voucher)}`}
                      ></div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {voucher.walletCurrency === "USD" && voucher.usdAmountCents
                              ? `$${(voucher.usdAmountCents / 100).toFixed(2)}`
                              : `${voucher.amount.toLocaleString()} sats`}
                          </span>
                          {/* Explicit > 0: a bare `0 &&` would render a stray "0". */}
                          {(voucher.commissionPercent ?? 0) > 0 && (
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              +{voucher.commissionPercent}%
                            </span>
                          )}
                          {/* Currency indicator badge */}
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded ${
                              voucher.walletCurrency === "USD"
                                ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                                : "bg-orange-100 dark:bg-orange-900/30 text-orange-500 dark:text-orange-400"
                            }`}
                          >
                            {voucher.walletCurrency === "USD" ? "$" : "₿"}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                          {voucher.shortId}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className={`text-sm font-medium ${getStatusColor(voucher)}`}>
                        {voucher.status}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {voucher.status === "ACTIVE" && voucher.timeRemaining
                          ? formatTimeRemaining(voucher.timeRemaining)
                          : isRedeemedStatus(voucher.status) && voucher.claimedAt
                            ? formatDate(voucher.claimedAt)
                            : formatDate(voucher.createdAt)}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Older pages (blink-wip#1617). Filters apply to loaded vouchers;
              tab counts come from the full stats. */}
          {list.nextCursor && !(loading && vouchers.length === 0) && (
            <div className="py-3 text-center">
              {(filter !== "all" || currencyFilter !== "all") && (
                <div className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                  Showing matches among loaded vouchers. Older vouchers are not loaded
                  yet.
                </div>
              )}
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="px-4 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-purple-400 dark:hover:border-purple-500 disabled:opacity-50"
              >
                {loadingMore ? "Loading…" : "Load older vouchers"}
              </button>
            </div>
          )}
        </div>

        {/* Voucher Detail Modal */}
        {renderVoucherDetail()}
      </div>
    )
  },
)

VoucherManager.displayName = "VoucherManager"
export default VoucherManager
