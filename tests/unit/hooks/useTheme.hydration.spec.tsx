/**
 * useTheme while hydrating server-rendered HTML.
 *
 * The server has no localStorage and renders the default theme (Blink Dark).
 * If the first client render used the saved theme instead, pages that branch
 * on the theme (sign-in, setup, public POS, Bolt Card balance) would render
 * different markup and React would report a hydration mismatch. So until the
 * first effect, useTheme reports the default theme; after it, the saved one.
 *
 * @jest-environment jsdom
 */
import { render } from "@testing-library/react"
import React from "react"
import { renderToString } from "react-dom/server"

import { useTheme, _resetThemeStore } from "../../../lib/hooks/useTheme"

function Probe() {
  const { theme, isBlinkClassic } = useTheme()
  return <span data-theme={theme}>{isBlinkClassic ? "blink" : "retro"}</span>
}

describe("useTheme during hydration", () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem("theme", "dark")
    _resetThemeStore() // a fresh page load: nothing has hydrated yet
  })

  it("renders the default theme before the first effect, as the server does", () => {
    // renderToString runs no effects: this is the first, hydrating render.
    const html = renderToString(<Probe />)
    expect(html).toContain('data-theme="blink-classic-dark"')
    expect(html).toContain("blink")
  })

  it("switches to the saved theme once mounted", () => {
    const { container } = render(<Probe />)
    expect(container.querySelector("span")?.getAttribute("data-theme")).toBe("dark")
    expect(container.textContent).toBe("retro")
  })

  it("gives components mounted after hydration the saved theme on their first render", () => {
    render(<Probe />) // the app has hydrated
    const html = renderToString(<Probe />)
    expect(html).toContain('data-theme="dark"')
    expect(html).toContain("retro")
  })
})
