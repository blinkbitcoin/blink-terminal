/**
 * App-style Regional settings (Blink themes), shared by the public POS
 * (PublicPOSRegionalOverlay) and the signed-in dashboard
 * (Settings/RegionalSettingsOverlay). Same options and setters as both
 * overlays; only the presentation is new.
 */
import {
  FORMAT_OPTIONS,
  FORMAT_LABELS,
  FORMAT_DESCRIPTIONS,
  getFormatPreview,
  BITCOIN_FORMAT_OPTIONS,
  BITCOIN_FORMAT_LABELS,
  BITCOIN_FORMAT_DESCRIPTIONS,
  getBitcoinFormatPreview,
  NUMPAD_LAYOUT_OPTIONS,
  NUMPAD_LAYOUT_LABELS,
  NUMPAD_LAYOUT_DESCRIPTIONS,
  AMOUNT_DISPLAY_OPTIONS,
  AMOUNT_DISPLAY_LABELS,
  AMOUNT_DISPLAY_DESCRIPTIONS,
  type NumberFormatPreference,
  type BitcoinFormatPreference,
  type NumpadLayoutPreference,
  type AmountDisplayPreference,
} from "../../lib/number-format"
import {
  ORANGE_PILL_OPTIONS,
  ORANGE_PILL_LABELS,
  ORANGE_PILL_DESCRIPTIONS,
  type OrangePillMode,
} from "../../lib/orangepill"

import { Card, Row, SectionLabel } from "./AppStyle"
import { CheckCircleIcon } from "./icons"
import OptionListScreen from "./OptionListScreen"

export interface RegionalSettingsScreenProps {
  onClose: () => void
  numberFormat: NumberFormatPreference
  setNumberFormat: (format: NumberFormatPreference) => void
  bitcoinFormat: BitcoinFormatPreference
  setBitcoinFormat: (format: BitcoinFormatPreference) => void
  numpadLayout: NumpadLayoutPreference
  setNumpadLayout: (layout: NumpadLayoutPreference) => void
  amountDisplay: AmountDisplayPreference
  setAmountDisplay: (preference: AmountDisplayPreference) => void
  orangePillMode: OrangePillMode
  setOrangePillMode: (mode: OrangePillMode) => void
  orangePillStaticUrl: string
  setOrangePillStaticUrl: (url: string) => void
}

export default function RegionalSettingsScreen({
  onClose,
  numberFormat,
  setNumberFormat,
  bitcoinFormat,
  setBitcoinFormat,
  numpadLayout,
  setNumpadLayout,
  amountDisplay,
  setAmountDisplay,
  orangePillMode,
  setOrangePillMode,
  orangePillStaticUrl,
  setOrangePillStaticUrl,
}: RegionalSettingsScreenProps) {
  const btcPreview = getBitcoinFormatPreview(bitcoinFormat, numberFormat)
  const keypadRows =
    numpadLayout === "telephone"
      ? [
          ["1", "2", "3"],
          ["4", "5", "6"],
          ["7", "8", "9"],
          ["", "0", ""],
        ]
      : [
          ["7", "8", "9"],
          ["4", "5", "6"],
          ["1", "2", "3"],
          ["", "0", ""],
        ]

  return (
    <OptionListScreen
      title="Regional"
      onBack={onClose}
      sections={[
        {
          key: "number-format",
          label: "Number format",
          items: FORMAT_OPTIONS.map((format) => ({
            key: format,
            title: FORMAT_LABELS[format],
            subtitle: FORMAT_DESCRIPTIONS[format],
            selected: numberFormat === format,
            onSelect: () => setNumberFormat(format),
          })),
        },
        {
          key: "preview",
          label: "Preview",
          items: [
            { key: "btc", title: "Bitcoin", value: btcPreview },
            {
              key: "usd",
              title: "USD",
              value: `$${getFormatPreview(numberFormat).decimal}`,
            },
          ],
        },
        {
          key: "bitcoin-format",
          label: "Bitcoin format",
          items: BITCOIN_FORMAT_OPTIONS.map((format) => ({
            key: format,
            title: BITCOIN_FORMAT_LABELS[format],
            subtitle: BITCOIN_FORMAT_DESCRIPTIONS[format],
            value: getBitcoinFormatPreview(format, numberFormat),
            selected: bitcoinFormat === format,
            onSelect: () => setBitcoinFormat(format),
          })),
        },
        {
          key: "amount-display",
          label: "Amount display",
          items: AMOUNT_DISPLAY_OPTIONS.map((preference) => ({
            key: preference,
            title: AMOUNT_DISPLAY_LABELS[preference],
            subtitle: AMOUNT_DISPLAY_DESCRIPTIONS[preference],
            value:
              preference === "sats-primary"
                ? `${btcPreview} ($1.00)`
                : `$1.00 (${btcPreview})`,
            selected: amountDisplay === preference,
            onSelect: () => setAmountDisplay(preference),
          })),
        },
        {
          key: "numpad-layout",
          label: "Numpad layout",
          items: NUMPAD_LAYOUT_OPTIONS.map((layout) => ({
            key: layout,
            title: NUMPAD_LAYOUT_LABELS[layout],
            subtitle: NUMPAD_LAYOUT_DESCRIPTIONS[layout],
            selected: numpadLayout === layout,
            onSelect: () => setNumpadLayout(layout),
          })),
          footer: (
            <div className="mt-2 bg-bk-surface rounded-xl p-[14px] flex justify-center">
              <div className="grid grid-cols-3 gap-1.5 text-center" aria-hidden="true">
                {keypadRows.map((row, r) =>
                  row.map((digit, c) => (
                    <div
                      key={`${r}-${c}`}
                      className={`w-8 h-8 flex items-center justify-center rounded-md text-bk-p3 font-bold ${
                        digit ? "border border-bk-neutral text-bk-text" : ""
                      }`}
                    >
                      {digit}
                    </div>
                  )),
                )}
              </div>
            </div>
          ),
        },
        {
          key: "orange-pill",
          label: "Bitcoin education on receipts",
          items: ORANGE_PILL_OPTIONS.map((mode) => ({
            key: mode,
            title: ORANGE_PILL_LABELS[mode],
            subtitle: ORANGE_PILL_DESCRIPTIONS[mode],
            selected: orangePillMode === mode,
            onSelect: () => setOrangePillMode(mode),
          })),
          footer:
            orangePillMode === "static" ? (
              <div className="mt-3">
                <SectionLabel>QR destination URL</SectionLabel>
                <input
                  type="url"
                  inputMode="url"
                  value={orangePillStaticUrl}
                  onChange={(e) => setOrangePillStaticUrl(e.target.value)}
                  placeholder="https://www.blink.sv/en/blog/articles"
                  className="w-full h-12 px-[14px] rounded-lg bg-bk-surface text-bk-p2 text-bk-text placeholder:text-bk-muted border border-transparent focus:border-bk-accent focus:outline-none"
                />
                <p className="text-bk-p4 text-bk-muted mt-1">
                  Leave blank to use the Blink blog.
                </p>
              </div>
            ) : undefined,
        },
      ]}
    >
      <div>
        <SectionLabel>Language</SectionLabel>
        <Card>
          <Row
            title="English"
            subtitle="More languages coming soon"
            trailing={<CheckCircleIcon size={20} className="shrink-0 text-bk-success" />}
            className="opacity-60"
          />
        </Card>
      </div>
    </OptionListScreen>
  )
}
