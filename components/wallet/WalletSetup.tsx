/**
 * WalletSetup - Unified wallet setup component
 *
 * Allows users to choose between:
 * 1. Blink Lightning Address (recommended - simplest)
 * 2. Blink API key (full features including transaction history)
 * 3. NWC connection (for non-Blink wallets)
 */

import { useState } from "react"

import { useCombinedAuth } from "../../lib/hooks/useCombinedAuth"
import { useTheme } from "../../lib/hooks/useTheme"
import BlinkAccountSetup from "../auth/BlinkAccountSetup"
import { BlinkMark, SecondaryButton, StatusPill } from "../ui/AppStyle"
import { CaretRightIcon, CoinsIcon, KeyIcon } from "../ui/icons"

import { PointCheck, SetupError, SetupPoints, SetupScreen } from "./AppSetupParts"
import BlinkLnAddressSetup from "./BlinkLnAddressSetup"
import NpubCashSetup from "./NpubCashSetup"
import NWCSetup from "./NWCSetup"

type WalletType = "blink-ln-address" | "blink-api-key" | "nwc" | "npub-cash"

interface WalletSetupCompleteData {
  type: string
  connection?: unknown
  walletInfo?: unknown
  account?: unknown
  wallet?: unknown
}

interface WalletSetupProps {
  onComplete?: (data: WalletSetupCompleteData) => void
  onSkip?: () => void
}

interface NWCCompleteData {
  connectionString: string
  label: string
  walletInfo: {
    pubkey: string
    relays: string[]
    capabilities: string[]
  }
}

interface BlinkLnAddressData {
  type: string
  username: string
  walletId: string
  walletCurrency: string
  lightningAddress: string
  label: string
}

interface NpubCashData {
  type: string
  address: string
  localpart: string
  isNpub: boolean
  pubkey: string | undefined
  label: string
}

export default function WalletSetup({ onComplete, onSkip }: WalletSetupProps) {
  const { darkMode, isBlinkClassic } = useTheme()
  const {
    addNWCConnection: addConnection,
    addBlinkLnAddressWallet,
    addNpubCashWallet,
    publicKey,
  } = useCombinedAuth()

  const [walletType, setWalletType] = useState<WalletType | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleNWCComplete = async (nwcData: NWCCompleteData) => {
    setError(null)

    try {
      const result = await (
        addConnection as (
          connectionString: string,
          label: string,
        ) => Promise<{ success: boolean; error?: string; connection?: unknown }>
      )(nwcData.connectionString, nwcData.label)

      if (!result.success) {
        setError(result.error || "Failed to add NWC connection")
        return
      }

      // Success!
      onComplete?.({
        type: "nwc",
        connection: result.connection,
        walletInfo: nwcData.walletInfo,
      })
    } catch (err: unknown) {
      console.error("NWC setup error:", err)
      setError((err as Error).message || "Failed to setup NWC wallet")
    }
  }

  const handleBlinkLnAddressComplete = async (data: BlinkLnAddressData) => {
    setError(null)

    try {
      const result = await (
        addBlinkLnAddressWallet as (data: {
          username: string
          walletId: string
          walletCurrency: string
          lightningAddress: string
          label: string
        }) => Promise<{ success: boolean; error?: string; account?: unknown }>
      )({
        username: data.username,
        walletId: data.walletId,
        walletCurrency: data.walletCurrency,
        lightningAddress: data.lightningAddress,
        label: data.label,
      })

      if (!result.success) {
        setError(result.error || "Failed to add Blink wallet")
        return
      }

      // Success!
      onComplete?.({
        type: "blink-ln-address",
        account: result.account,
      })
    } catch (err: unknown) {
      console.error("Blink LN Address setup error:", err)
      setError((err as Error).message || "Failed to setup Blink wallet")
    }
  }

  const handleBlinkApiKeyComplete = () => {
    onComplete?.({ type: "blink" })
  }

  const handleNpubCashComplete = async (data: NpubCashData) => {
    setError(null)

    try {
      const result = await (
        addNpubCashWallet as (data: {
          lightningAddress: string
          label: string
        }) => Promise<{ success: boolean; error?: string; wallet?: unknown }>
      )({
        lightningAddress: data.address, // Map address to lightningAddress
        label: data.label,
      })

      if (!result.success) {
        setError(result.error || "Failed to add npub.cash wallet")
        return
      }

      // Success!
      onComplete?.({
        type: "npub-cash",
        wallet: result.wallet,
      })
    } catch (err: unknown) {
      console.error("npub.cash setup error:", err)
      setError((err as Error).message || "Failed to setup npub.cash wallet")
    }
  }

  // Show specific setup form if selected
  if (walletType === "nwc") {
    return (
      <NWCSetup onComplete={handleNWCComplete} onCancel={() => setWalletType(null)} />
    )
  }

  if (walletType === "blink-ln-address") {
    return (
      <BlinkLnAddressSetup
        onComplete={handleBlinkLnAddressComplete}
        onCancel={() => setWalletType(null)}
      />
    )
  }

  if (walletType === "blink-api-key" && isBlinkClassic) {
    // The app-style screen has its own header with the back arrow.
    return (
      <BlinkAccountSetup
        onComplete={handleBlinkApiKeyComplete}
        onSkip={onSkip}
        onBack={() => setWalletType(null)}
      />
    )
  }

  if (walletType === "blink-api-key") {
    return (
      <div className="relative">
        <button
          onClick={() => setWalletType(null)}
          className={`absolute top-4 left-4 p-2 rounded-lg transition-colors ${
            darkMode
              ? "text-gray-400 hover:text-white hover:bg-gray-700"
              : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
          }`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
        </button>
        <BlinkAccountSetup onComplete={handleBlinkApiKeyComplete} onSkip={onSkip} />
      </div>
    )
  }

  if (walletType === "npub-cash") {
    return (
      <NpubCashSetup
        onComplete={handleNpubCashComplete}
        onCancel={() => setWalletType(null)}
        userPublicKey={publicKey ?? undefined}
      />
    )
  }

  // Main selection screen
  if (isBlinkClassic) {
    // App style (Blink themes): same four options, copy and handlers as below.
    const options: Array<{
      type: WalletType
      icon: React.ReactNode
      title: string
      badge?: React.ReactNode
      description: string
      features: string[]
    }> = [
      {
        type: "blink-ln-address",
        icon: <BlinkMark size={32} />,
        title: "Blink Lightning Address",
        badge: <StatusPill tone="accent">Recommended</StatusPill>,
        description: "Connect with your Blink username - quick and easy setup",
        features: ["Simple Setup", "No API Key", "Instant"],
      },
      {
        type: "npub-cash",
        icon: <CoinsIcon size={22} className="text-bk-accent" />,
        title: "npub.cash (Cashu)",
        badge: <StatusPill tone="success">New</StatusPill>,
        description: "Receive payments as Cashu ecash tokens",
        features: ["Zero Fees", "Privacy", "No API Key"],
      },
      {
        type: "blink-api-key",
        icon: <KeyIcon size={22} className="text-bk-accent" />,
        title: "Blink API Key",
        description: "Full features including transaction history",
        features: ["Tx History", "Balance", "Full Features"],
      },
      {
        type: "nwc",
        icon: (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nwc_light.svg" alt="NWC" className="w-8 h-8 dark:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nwc_dark.svg" alt="NWC" className="w-8 h-8 hidden dark:block" />
          </>
        ),
        title: "Nostr Wallet Connect",
        description: "Alby, Coinos, Zeus, minibits.cash, etc.",
        features: ["Any NWC Wallet", "Flexible", "Decentralized"],
      },
    ]
    return (
      <SetupScreen
        title="Connect a Wallet"
        subtitle="Choose how you want to receive payments"
        footer={
          onSkip && <SecondaryButton onClick={onSkip}>Skip for now</SecondaryButton>
        }
      >
        {error && <SetupError>{error}</SetupError>}

        <div className="rounded-xl bg-bk-surface px-[14px] divide-y divide-bk-neutral">
          {options.map((option) => (
            <button
              key={option.type}
              type="button"
              onClick={() => setWalletType(option.type)}
              className="w-full flex items-center gap-3 py-[14px] text-left active:bg-bk-pressed"
            >
              <span className="shrink-0 w-11 h-11 rounded-full bg-bk-bg flex items-center justify-center overflow-hidden">
                {option.icon}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="text-bk-p2 font-bold text-bk-text">
                    {option.title}
                  </span>
                  {option.badge}
                </span>
                <span className="block text-bk-p4 text-bk-text-2">
                  {option.description}
                </span>
                <span className="block text-bk-p4 text-bk-muted">
                  {option.features.join(" · ")}
                </span>
              </span>
              <CaretRightIcon size={16} className="shrink-0 text-bk-accent" />
            </button>
          ))}
        </div>

        <SetupPoints
          title="Why connect a wallet?"
          points={[
            { icon: <PointCheck />, text: "Receive payments directly to your wallet" },
            { icon: <PointCheck />, text: "Forward tips to employees" },
            {
              icon: <PointCheck />,
              text: "Track your transactions (API key or NWC only)",
            },
          ]}
        />
      </SetupScreen>
    )
  }

  return (
    <div
      className={`rounded-2xl p-6 ${darkMode ? "bg-gray-800" : "bg-white"} shadow-xl max-w-md mx-auto`}
    >
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 mb-4">
          <svg
            className="w-8 h-8 text-white"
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
        </div>
        <h2 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
          Connect a Wallet
        </h2>
        <p className={`mt-2 ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
          Choose how you want to receive payments
        </p>
      </div>

      {error && (
        <div className="mb-6 p-3 rounded-xl bg-red-500/10 border border-red-500/20">
          <p className="text-sm text-red-500">{error}</p>
        </div>
      )}

      <div className="space-y-4">
        {/* Option 1: Blink Lightning Address (Recommended) */}
        <button
          onClick={() => setWalletType("blink-ln-address")}
          className={`w-full p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02] ${
            darkMode
              ? "border-amber-500/30 bg-amber-900/20 hover:border-amber-500/50 hover:bg-amber-900/30"
              : "border-amber-200 bg-amber-50 hover:border-amber-300 hover:bg-amber-100"
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center p-2 ${
                darkMode ? "bg-gray-600" : "bg-gray-300"
              }`}
            >
              <img
                src={
                  darkMode ? "/logos/blink-icon-dark.svg" : "/logos/blink-icon-light.svg"
                }
                alt="Blink"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className={`font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  Blink Lightning Address
                </h3>
                <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-500 text-black">
                  Recommended
                </span>
              </div>
              <p
                className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-gray-600"}`}
              >
                Connect with your Blink username - quick and easy setup
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {["Simple Setup", "No API Key", "Instant"].map((feature) => (
                  <span
                    key={feature}
                    className={`px-2 py-0.5 rounded text-xs ${
                      darkMode ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {feature}
                  </span>
                ))}
              </div>
            </div>
            <svg
              className={`w-5 h-5 flex-shrink-0 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </div>
        </button>

        {/* Option 2: npub.cash (Cashu) */}
        <button
          onClick={() => setWalletType("npub-cash")}
          className={`w-full p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02] ${
            darkMode
              ? "border-emerald-500/30 bg-emerald-900/20 hover:border-emerald-500/50 hover:bg-emerald-900/30"
              : "border-emerald-200 bg-emerald-50 hover:border-emerald-300 hover:bg-emerald-100"
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
              <span className="text-xl">🥜</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className={`font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  npub.cash (Cashu)
                </h3>
                <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-emerald-500 text-white">
                  New
                </span>
              </div>
              <p
                className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-gray-600"}`}
              >
                Receive payments as Cashu ecash tokens
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {["Zero Fees", "Privacy", "No API Key"].map((feature) => (
                  <span
                    key={feature}
                    className={`px-2 py-0.5 rounded text-xs ${
                      darkMode ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {feature}
                  </span>
                ))}
              </div>
            </div>
            <svg
              className={`w-5 h-5 flex-shrink-0 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </div>
        </button>

        {/* Option 3: Blink API Key */}
        <button
          onClick={() => setWalletType("blink-api-key")}
          className={`w-full p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02] ${
            darkMode
              ? "border-gray-600 bg-gray-700/50 hover:border-gray-500 hover:bg-gray-700"
              : "border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-gray-100"
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center p-2 ${
                darkMode ? "bg-gray-600" : "bg-gray-200"
              }`}
            >
              <img
                src={
                  darkMode ? "/logos/blink-icon-dark.svg" : "/logos/blink-icon-light.svg"
                }
                alt="Blink"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className={`font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                Blink API Key
              </h3>
              <p
                className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-gray-600"}`}
              >
                Full features including transaction history
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {["Tx History", "Balance", "Full Features"].map((feature) => (
                  <span
                    key={feature}
                    className={`px-2 py-0.5 rounded text-xs ${
                      darkMode ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {feature}
                  </span>
                ))}
              </div>
            </div>
            <svg
              className={`w-5 h-5 flex-shrink-0 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </div>
        </button>

        {/* Option 4: NWC */}
        <button
          onClick={() => setWalletType("nwc")}
          className={`w-full p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02] ${
            darkMode
              ? "border-purple-500/30 bg-purple-900/20 hover:border-purple-500/50 hover:bg-purple-900/30"
              : "border-purple-200 bg-purple-50 hover:border-purple-300 hover:bg-purple-100"
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center">
              <img
                src={darkMode ? "/nwc_dark.svg" : "/nwc_light.svg"}
                alt="NWC"
                className="w-12 h-12 object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className={`font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                Nostr Wallet Connect
              </h3>
              <p
                className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-gray-600"}`}
              >
                Alby, Coinos, Zeus, minibits.cash, etc.
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {["Any NWC Wallet", "Flexible", "Decentralized"].map((feature) => (
                  <span
                    key={feature}
                    className={`px-2 py-0.5 rounded text-xs ${
                      darkMode ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {feature}
                  </span>
                ))}
              </div>
            </div>
            <svg
              className={`w-5 h-5 flex-shrink-0 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </div>
        </button>
      </div>

      {/* Skip Option */}
      {onSkip && (
        <div className="mt-6 text-center">
          <button
            onClick={onSkip}
            className={`text-sm ${darkMode ? "text-gray-500 hover:text-gray-400" : "text-gray-400 hover:text-gray-600"}`}
          >
            Skip for now
          </button>
        </div>
      )}

      {/* Info Section */}
      <div
        className={`mt-8 pt-6 border-t ${darkMode ? "border-gray-700" : "border-gray-200"}`}
      >
        <h3
          className={`text-sm font-medium mb-2 ${darkMode ? "text-gray-400" : "text-gray-600"}`}
        >
          Why connect a wallet?
        </h3>
        <ul
          className={`space-y-2 text-sm ${darkMode ? "text-gray-500" : "text-gray-500"}`}
        >
          <li className="flex items-start gap-2">
            <svg
              className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0"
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
            <span>Receive payments directly to your wallet</span>
          </li>
          <li className="flex items-start gap-2">
            <svg
              className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0"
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
            <span>Forward tips to employees</span>
          </li>
          <li className="flex items-start gap-2">
            <svg
              className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0"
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
            <span>Track your transactions (API key or NWC only)</span>
          </li>
        </ul>
      </div>
    </div>
  )
}
