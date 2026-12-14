/**
 * ThemeCycleOverlay - Selectable theme-cycle overlay (authenticated POS).
 *
 * The Theme menu is a selection list (like Sound Themes): tapping a theme
 * enables it in the logo-tap cycle AND applies it immediately (live preview);
 * tapping an enabled theme removes it from the cycle without switching away.
 * The last enabled theme can't be turned off. The POS logo cycles through only
 * the enabled subset.
 */
import { type Theme, THEME_ORDER, THEME_LABELS } from "../../lib/hooks/useTheme"
import OptionListScreen from "../ui/OptionListScreen"

const THEME_DESCRIPTIONS: Record<Theme, string> = {
  "blink-classic-dark": "Blink dark (default)",
  "blink-classic-light": "Blink light",
  "dark": "Retro terminal, dark",
  "light": "Retro terminal, light",
}

// 22px colour swatch per theme (background half / accent half).
const THEME_SWATCH: Record<Theme, [string, string]> = {
  "blink-classic-dark": ["#000000", "#FFAD0D"],
  "blink-classic-light": ["#FFFFFF", "#FC5805"],
  "dark": ["#000000", "#2563EB"],
  "light": ["#FFFFFF", "#2563EB"],
}

function ThemeSwatch({ id }: { id: Theme }) {
  const [bg, accent] = THEME_SWATCH[id]
  return (
    <span
      className="block w-[22px] h-[22px] rounded-full border border-bk-neutral overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${bg} 50%, ${accent} 50%)` }}
      aria-hidden="true"
    />
  )
}

interface ThemeCycleOverlayProps {
  theme: Theme
  enabledThemes: Theme[]
  setEnabledThemes: (themes: Theme[]) => void
  setTheme: (theme: Theme) => void
  setShowThemeCycle: (show: boolean) => void
  getSubmenuBgClasses: () => string
  getSubmenuHeaderClasses: () => string
  getSelectionTileClasses: () => string
  getSelectionTileActiveClasses: () => string
}

export default function ThemeCycleOverlay({
  theme,
  enabledThemes,
  setEnabledThemes,
  setTheme,
  setShowThemeCycle,
  getSubmenuBgClasses,
  getSubmenuHeaderClasses,
  getSelectionTileClasses,
  getSelectionTileActiveClasses,
}: ThemeCycleOverlayProps) {
  const toggle = (id: Theme): void => {
    const isEnabled = enabledThemes.includes(id)
    if (isEnabled) {
      // Deselect — but never empty the set (keep at least one).
      if (enabledThemes.length <= 1) {
        return
      }
      setEnabledThemes(enabledThemes.filter((t) => t !== id))
      return
    }
    // Select — add to the cycle AND apply immediately (live preview).
    setEnabledThemes([...enabledThemes, id])
    setTheme(id)
  }

  if (theme === "blink-classic-dark" || theme === "blink-classic-light") {
    return (
      <OptionListScreen
        title="Theme"
        onBack={() => setShowThemeCycle(false)}
        intro="Tap the POS logo to cycle through the selected themes."
        sections={[
          {
            key: "themes",
            items: THEME_ORDER.map((id) => ({
              key: id,
              testId: `theme-option-${id}`,
              leading: <ThemeSwatch id={id} />,
              title: (
                <>
                  {THEME_LABELS[id]}
                  {theme === id && (
                    <span className="ml-2 text-bk-p4 text-bk-muted">(active)</span>
                  )}
                </>
              ),
              subtitle: THEME_DESCRIPTIONS[id],
              selected: enabledThemes.includes(id),
              onSelect: () => toggle(id),
            })),
          },
        ]}
      />
    )
  }

  return (
    <div className={`fixed inset-0 ${getSubmenuBgClasses()} z-50 overflow-y-auto`}>
      <div className="min-h-screen">
        {/* Header */}
        <div className={`${getSubmenuHeaderClasses()} sticky top-0 z-10`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button
                onClick={() => setShowThemeCycle(false)}
                className="flex items-center text-gray-700 dark:text-white hover:text-blink-accent dark:hover:text-blink-accent"
              >
                <span className="text-2xl mr-2">‹</span>
                <span className="text-lg">Back</span>
              </button>
              <h1
                className="text-xl font-bold text-gray-900 dark:text-white"
                style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
              >
                Theme
              </h1>
              <div className="w-16"></div>
            </div>
          </div>
        </div>

        {/* Themes List */}
        <div className="max-w-md mx-auto px-4 py-6">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Tap the POS logo to cycle through the selected themes.
          </p>
          <div className="space-y-3">
            {THEME_ORDER.map((id) => {
              const selected = enabledThemes.includes(id)
              return (
                <button
                  key={id}
                  onClick={() => toggle(id)}
                  data-testid={`theme-option-${id}`}
                  className={`w-full p-4 rounded-lg border-2 transition-all ${
                    selected ? getSelectionTileActiveClasses() : getSelectionTileClasses()
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <h3
                        className="text-lg font-semibold text-gray-900 dark:text-white mb-1"
                        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
                      >
                        {THEME_LABELS[id]}
                        {theme === id && (
                          <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                            (active)
                          </span>
                        )}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {THEME_DESCRIPTIONS[id]}
                      </p>
                    </div>
                    {selected && <div className="text-blink-accent text-2xl">✓</div>}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
