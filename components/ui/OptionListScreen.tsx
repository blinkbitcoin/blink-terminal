/**
 * App-style option list (Blink themes): header, optional intro, then one or
 * more labelled cards of rows; the selected row shows a green check-circle.
 *
 * Shared by the public and signed-in overlays (Theme, Sound effects, Regional,
 * ...) so both versions render identically.
 */
import React from "react"

import { Card, Row, Screen, ScreenHeader, SectionLabel } from "./AppStyle"

export interface OptionItem {
  key: string
  title: React.ReactNode
  subtitle?: React.ReactNode
  value?: React.ReactNode
  leading?: React.ReactNode
  selected?: boolean
  onSelect?: () => void
  testId?: string
}

export interface OptionSection {
  key: string
  label?: React.ReactNode
  items: OptionItem[]
  footer?: React.ReactNode
}

export default function OptionListScreen({
  title,
  onBack,
  intro,
  sections,
  children,
}: {
  title: React.ReactNode
  onBack: () => void
  intro?: React.ReactNode
  sections: OptionSection[]
  /** Extra content rendered below the sections (inputs, notes). */
  children?: React.ReactNode
}) {
  return (
    <Screen header={<ScreenHeader title={title} onBack={onBack} />} bodyClassName="pt-2">
      <div style={{ fontFamily: "'Source Sans Pro', sans-serif" }}>
        {intro && <p className="text-bk-p3 text-bk-muted mb-4">{intro}</p>}
        <div className="flex flex-col gap-4">
          {sections.map((section) => (
            <div key={section.key}>
              {section.label && <SectionLabel>{section.label}</SectionLabel>}
              <Card>
                {section.items.map((item) => (
                  <Row
                    key={item.key}
                    onClick={item.onSelect}
                    icon={item.leading}
                    title={item.title}
                    subtitle={item.subtitle}
                    value={item.value}
                    selected={item.selected}
                    aria-pressed={item.onSelect ? !!item.selected : undefined}
                    data-testid={item.testId}
                  />
                ))}
              </Card>
              {section.footer}
            </div>
          ))}
          {children}
        </div>
      </div>
    </Screen>
  )
}
