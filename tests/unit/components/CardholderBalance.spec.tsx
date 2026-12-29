/**
 * CardholderBalance and WebNFCBalanceCheck — public Bolt Card balance pages.
 * Each describe pins the theme it covers: the retro markup and the app-style
 * markup (Blink themes) must show the same content and actions.
 *
 * @jest-environment jsdom
 */
import { act, fireEvent, render, screen } from "@testing-library/react"

import CardholderBalance, {
  type CardholderBalanceData,
} from "../../../components/boltcard/CardholderBalance"
import WebNFCBalanceCheck from "../../../components/boltcard/WebNFCBalanceCheck"

let mockIsBlinkClassic = false
jest.mock("../../../lib/hooks/useTheme", () => ({
  useTheme: () => ({ isBlinkClassic: mockIsBlinkClassic }),
}))

const DATA: CardholderBalanceData = {
  card: {
    name: "Front counter",
    status: "ACTIVE",
    currency: "BTC",
    displayBalance: "84,000 sats",
    dailyLimit: 100000,
    dailySpent: 12000,
    dailyRemaining: 88000,
  },
  transactions: [
    { type: "TOPUP", amount: 10000, createdAt: 1765700000000 },
    { type: "WITHDRAW", amount: 2100, createdAt: 1765690000000 },
  ],
  topUp: { lnurl: "LNURL1TEST" },
}

describe.each([
  ["retro", false],
  ["Blink themes", true],
])("CardholderBalance (%s)", (_name, blink) => {
  beforeEach(() => {
    mockIsBlinkClassic = blink
  })

  it("shows the card, balance, daily limit, top-up and activity", () => {
    render(<CardholderBalance data={DATA} />)
    expect(screen.getByText("Front counter")).toBeTruthy()
    expect(screen.getByText("ACTIVE")).toBeTruthy()
    expect(screen.getByText("84,000 sats")).toBeTruthy()
    expect(screen.getByText("12,000 / 100,000 sats")).toBeTruthy()
    expect(screen.getByText("88,000 sats remaining")).toBeTruthy()
    expect(screen.getByText("Top Up")).toBeTruthy()
    expect(screen.getByText("Payment")).toBeTruthy()
    expect(screen.getByText("+10,000 sats")).toBeTruthy()
    expect(screen.getByText("-2,100 sats")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Open Wallet/ }).getAttribute("href")).toBe(
      "lightning:LNURL1TEST",
    )
  })

  it("copies the top-up LNURL", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<CardholderBalance data={DATA} />)
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Copy/ }))
    })
    expect(writeText).toHaveBeenCalledWith("LNURL1TEST")
    expect(screen.getByText("Copied!")).toBeTruthy()
  })

  it("shows the error with the retry hint", () => {
    render(<CardholderBalance error="Card authentication failed" />)
    expect(screen.getByText("Unable to Load Balance")).toBeTruthy()
    expect(screen.getByText("Card authentication failed")).toBeTruthy()
    expect(screen.getByText("Tap your card again to retry")).toBeTruthy()
  })

  it("shows the loading state", () => {
    render(<CardholderBalance loading />)
    expect(screen.getByText("Loading card balance...")).toBeTruthy()
  })
})

describe.each([
  ["retro", false],
  ["Blink themes", true],
])("WebNFCBalanceCheck (%s)", (_name, blink) => {
  beforeEach(() => {
    mockIsBlinkClassic = blink
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
    delete (window as unknown as { NDEFReader?: unknown }).NDEFReader
  })

  it("asks for Android Chrome when Web NFC is missing", () => {
    render(<WebNFCBalanceCheck />)
    act(() => {
      jest.advanceTimersByTime(600)
    })
    expect(screen.getByText("Android Chrome Required")).toBeTruthy()
    expect(
      screen.getByText("On iOS? Ask your card owner for a balance link."),
    ).toBeTruthy()
  })

  it("starts a scan and can cancel it", async () => {
    ;(window as unknown as { NDEFReader: unknown }).NDEFReader = class {
      scan() {
        return Promise.resolve()
      }
    }
    render(<WebNFCBalanceCheck />)
    act(() => {
      jest.advanceTimersByTime(600)
    })
    expect(screen.getByText("Check Your Balance")).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Start NFC Scan" }))
    })
    expect(screen.getByText("Tap Your Card Now")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.getByText("Check Your Balance")).toBeTruthy()
  })

  it("shows the error with a Try Again button", async () => {
    ;(window as unknown as { NDEFReader: unknown }).NDEFReader = class {
      scan() {
        return Promise.reject(new DOMException("denied", "NotAllowedError"))
      }
    }
    render(<WebNFCBalanceCheck />)
    act(() => {
      jest.advanceTimersByTime(600)
    })
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Start NFC Scan" }))
    })
    expect(screen.getByText("Something Went Wrong")).toBeTruthy()
    expect(
      screen.getByText("NFC permission denied. Please allow NFC access and try again."),
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy()
  })
})
