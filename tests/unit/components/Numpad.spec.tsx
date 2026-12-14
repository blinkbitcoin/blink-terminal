/**
 * Visual/design tests for the Numpad keypad.
 *
 * The Blink themes (blink-classic-*) render the Blink app's POS keypad:
 * 1px neutral-bordered keys, 28px digits, an accent C/backspace and a
 * two-row OK, all coloured through the bk-* theme tokens.
 *
 * @jest-environment jsdom
 */

import { render, screen } from "@testing-library/react"

import Numpad from "../../../components/Numpad"

function renderNumpad(over: Partial<React.ComponentProps<typeof Numpad>> = {}) {
  render(
    <Numpad
      onDigitPress={jest.fn()}
      onClear={jest.fn()}
      onBackspace={jest.fn()}
      onOkPress={jest.fn()}
      onPlusPress={jest.fn()}
      {...over}
    />,
  )
}

describe("Numpad — Blink app-style keypad", () => {
  it("blink-classic-dark: neutral-bordered keys, 28px digits, accent C, two-row OK", () => {
    renderNumpad({ theme: "blink-classic-dark" })

    const ok = screen.getByTestId("generate-invoice")
    expect(ok.className).toContain("border-bk-neutral")
    expect(ok.className).toContain("text-bk-on-bg")
    expect(ok.className).toContain("text-[24px]")
    expect(ok.className).toContain("row-span-2")

    const digit = screen.getByTestId("numpad-1")
    expect(digit.className).toContain("text-[28px]")
    expect(digit.className).toContain("border-bk-neutral")
    expect(digit.className).toContain("active:bg-bk-pressed")

    const clear = screen.getByTestId("clear-button")
    expect(clear.className).toContain("text-bk-accent")
  })

  it("blink-classic-light: same token classes (the light values come from CSS variables)", () => {
    renderNumpad({ theme: "blink-classic-light" })

    const ok = screen.getByTestId("generate-invoice")
    expect(ok.className).toContain("border-bk-neutral")

    const clear = screen.getByTestId("clear-button")
    expect(clear.className).toContain("text-bk-accent")

    const backspace = screen.getByTestId("numpad-backspace")
    expect(backspace.className).toContain("text-bk-accent")
  })

  it("dims OK when disabled", () => {
    renderNumpad({ theme: "blink-classic-dark", okDisabled: true })
    const ok = screen.getByTestId("generate-invoice")
    expect(ok).toBeDisabled()
    expect(ok.className).toContain("disabled:opacity-40")
  })

  it("respects the numpad layout preference (telephone puts 1-2-3 on top)", () => {
    renderNumpad({ theme: "blink-classic-dark", layout: "telephone" })
    // Smoke: all digits + OK still present regardless of order.
    for (const d of ["0", "1", "5", "9"]) {
      expect(screen.getByTestId(`numpad-${d}`)).toBeTruthy()
    }
    expect(screen.getByTestId("generate-invoice")).toBeTruthy()
  })
})
