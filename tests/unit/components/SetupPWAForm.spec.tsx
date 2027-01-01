/**
 * SetupPWAForm: a home-screen till installed from the old pay app (same origin
 * once pay.blink.sv serves the terminal) opens the merchant's till, unless the
 * terminal already remembers a username.
 */

import { render, screen } from "@testing-library/react"

const mockPush = jest.fn()
const mockReplace = jest.fn()
jest.mock("next/router", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}))

jest.mock("../../../lib/hooks/useTheme", () => ({
  useTheme: () => ({ theme: "dark", setTheme: jest.fn() }),
  THEMES: { DARK: "dark", LIGHT: "light", BLINK_CLASSIC_DARK: "blink-classic-dark" },
}))

import SetupPWAForm from "../../../components/SetupPWAForm"

const rememberPayTill = (username: string, display: string) => {
  localStorage.setItem("username", username)
  localStorage.setItem("display", display)
}

// jsdom has no matchMedia; the form reads it to detect standalone mode
window.matchMedia = jest.fn(() => ({ matches: false })) as unknown as typeof matchMedia

beforeEach(() => {
  localStorage.clear()
  mockPush.mockClear()
  mockReplace.mockClear()
})

describe("SetupPWAForm with the old pay app's till", () => {
  it("opens pay's till and remembers it when the terminal remembers nothing", () => {
    rememberPayTill("test", "EUR")

    render(<SetupPWAForm />)

    expect(mockReplace).toHaveBeenCalledWith("/test?display=EUR")
    expect(localStorage.getItem("setuppwa-last-username")).toBe("test")
    expect(localStorage.getItem("setuppwa-recent-usernames")).toBe('["test"]')
    // pay's keys stay, so the old app still works on rollback
    expect(localStorage.getItem("username")).toBe("test")
    expect(localStorage.getItem("display")).toBe("EUR")
  })

  it("opens the till without a display when pay remembered none", () => {
    localStorage.setItem("username", "Test")

    render(<SetupPWAForm />)

    expect(mockReplace).toHaveBeenCalledWith("/test")
  })

  it("stays on setup when only the terminal's keys are set", () => {
    localStorage.setItem("setuppwa-last-username", "bitcoinbeachmarketing")
    localStorage.setItem("setuppwa-recent-usernames", '["bitcoinbeachmarketing"]')

    render(<SetupPWAForm />)

    expect(mockReplace).not.toHaveBeenCalled()
    expect(screen.getByText("bitcoinbeachmarketing")).toBeInTheDocument()
  })

  it("lets the terminal's own username win over pay's", () => {
    rememberPayTill("test", "EUR")
    localStorage.setItem("setuppwa-last-username", "bitcoinbeachmarketing")
    localStorage.setItem("setuppwa-recent-usernames", '["bitcoinbeachmarketing"]')

    render(<SetupPWAForm />)

    expect(mockReplace).not.toHaveBeenCalled()
    expect(localStorage.getItem("setuppwa-last-username")).toBe("bitcoinbeachmarketing")
    expect(screen.getByText("bitcoinbeachmarketing")).toBeInTheDocument()
  })

  it("SECURITY: ignores a pay username that is not a Blink username", () => {
    rememberPayTill("//evil.example", "EUR")

    render(<SetupPWAForm />)

    expect(mockReplace).not.toHaveBeenCalled()
    expect(localStorage.getItem("setuppwa-last-username")).toBeNull()
  })

  it("drops a display value that is not a currency code", () => {
    rememberPayTill("test", "EUR&amount=1000")

    render(<SetupPWAForm />)

    expect(mockReplace).toHaveBeenCalledWith("/test")
  })
})
