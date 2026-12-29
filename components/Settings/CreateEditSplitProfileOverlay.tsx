/**
 * CreateEditSplitProfileOverlay - Create or edit a split payment profile
 * Extracted from Dashboard.js
 */
import React from "react"

import { getLnAddressDomain } from "../../lib/config/api"
import type {
  SplitProfile,
  SplitRecipient,
  RecipientValidationState,
  RecipientType,
} from "../../lib/hooks/useSplitProfiles"
import { useTheme } from "../../lib/hooks/useTheme"
import { Card, PrimaryButton, Screen, ScreenHeader } from "../ui/AppStyle"
import { CheckCircleIcon, LockIcon } from "../ui/icons"

interface CreateEditSplitProfileOverlayProps {
  darkMode: boolean
  editingSplitProfile: SplitProfile | null
  newSplitProfileLabel: string
  newSplitProfileRecipients: SplitRecipient[]
  newRecipientInput: string
  recipientValidation: RecipientValidationState
  splitProfileError: string | null
  useCustomWeights: boolean
  setShowCreateSplitProfile: (show: boolean) => void
  setShowTipSettings: (show: boolean) => void
  setEditingSplitProfile: (profile: SplitProfile | null) => void
  setNewSplitProfileLabel: (label: string) => void
  setNewSplitProfileRecipients: (
    recipients: SplitRecipient[] | ((prev: SplitRecipient[]) => SplitRecipient[]),
  ) => void
  setNewRecipientInput: (input: string) => void
  setRecipientValidation: (validation: RecipientValidationState) => void
  setSplitProfileError: (error: string | null) => void
  setUseCustomWeights: (use: boolean) => void
  addRecipientToProfile: () => void
  removeRecipientFromProfile: (username: string) => void
  saveSplitProfile: (
    profile: SplitProfile,
    setActive?: boolean,
  ) => Promise<SplitProfile | null>
  getSubmenuBgClasses: () => string
  getSubmenuHeaderClasses: () => string
}

export default function CreateEditSplitProfileOverlay({
  darkMode,
  editingSplitProfile,
  newSplitProfileLabel,
  newSplitProfileRecipients,
  newRecipientInput,
  recipientValidation,
  splitProfileError,
  useCustomWeights,
  setShowCreateSplitProfile,
  setShowTipSettings,
  setEditingSplitProfile,
  setNewSplitProfileLabel,
  setNewSplitProfileRecipients,
  setNewRecipientInput,
  setRecipientValidation: _setRecipientValidation,
  setSplitProfileError,
  setUseCustomWeights,
  addRecipientToProfile,
  removeRecipientFromProfile,
  saveSplitProfile,
  getSubmenuBgClasses,
  getSubmenuHeaderClasses,
}: CreateEditSplitProfileOverlayProps) {
  const lnAddressDomain = getLnAddressDomain()
  const { isBlinkClassic } = useTheme()

  const handleBack = () => {
    setShowCreateSplitProfile(false)
    setEditingSplitProfile(null)
  }

  const changeWeight = (index: number, value: string) => {
    const newWeight = Math.max(1, Math.min(99, parseInt(value) || 1))
    ;(
      setNewSplitProfileRecipients as (
        fn: (prev: SplitRecipient[]) => SplitRecipient[],
      ) => void
    )((prev: SplitRecipient[]) => {
      // Mark this recipient as locked (manually edited)
      const updated = prev.map((r, i) =>
        i === index ? { ...r, weight: newWeight, locked: true } : r,
      )

      // Calculate sum of locked weights (including the one just changed)
      const lockedSum = updated
        .filter((r) => r.locked)
        .reduce((sum, r) => sum + (r.weight || 0), 0)

      // Get unlocked recipients
      const unlockedRecipients = updated.filter((r) => !r.locked)

      // If there are unlocked recipients, distribute remaining weight among them
      if (unlockedRecipients.length > 0) {
        const remainingWeight = Math.max(0, 100 - lockedSum)
        const weightPerUnlocked = remainingWeight / unlockedRecipients.length

        return updated.map((r) => (r.locked ? r : { ...r, weight: weightPerUnlocked }))
      }

      // All recipients are locked, just return updated
      return updated
    })
  }

  const unlockRecipient = (index: number) => {
    ;(
      setNewSplitProfileRecipients as (
        fn: (prev: SplitRecipient[]) => SplitRecipient[],
      ) => void
    )((prev: SplitRecipient[]) => {
      const updated = prev.map((r, i) => (i === index ? { ...r, locked: false } : r))

      // Recalculate: get locked sum and redistribute among unlocked
      const lockedSum = updated
        .filter((r) => r.locked)
        .reduce((sum, r) => sum + (r.weight || 0), 0)

      const unlockedRecips = updated.filter((r) => !r.locked)
      if (unlockedRecips.length > 0) {
        const remainingWeight = Math.max(0, 100 - lockedSum)
        const weightPerUnlocked = remainingWeight / unlockedRecips.length

        return updated.map((r) => (r.locked ? r : { ...r, weight: weightPerUnlocked }))
      }

      return updated
    })
  }

  const toggleCustomWeights = () => {
    if (useCustomWeights) {
      // Switching to even split - reset all weights
      const evenWeight = 100 / newSplitProfileRecipients.length
      ;(
        setNewSplitProfileRecipients as (
          fn: (prev: SplitRecipient[]) => SplitRecipient[],
        ) => void
      )((prev: SplitRecipient[]) => prev.map((r) => ({ ...r, weight: evenWeight })))
    }
    setUseCustomWeights(!useCustomWeights)
  }

  const handleRecipientInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/@blink\.sv$/, "")
    setNewRecipientInput(value)
  }

  const handleRecipientKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && recipientValidation.status === "success") {
      e.preventDefault()
      addRecipientToProfile()
    }
  }

  const handleSave = async () => {
    if (!newSplitProfileLabel.trim()) {
      setSplitProfileError("Please enter a profile name")
      return
    }
    if (newSplitProfileRecipients.length === 0) {
      setSplitProfileError("Please add at least one recipient")
      return
    }

    // Calculate shares based on custom weights or even split
    let recipients: { username: string; type: RecipientType; share: number }[]
    if (useCustomWeights && newSplitProfileRecipients.length > 1) {
      // Validate total weights equal 100%
      const totalWeight = newSplitProfileRecipients.reduce(
        (sum, r) => sum + (r.weight || 0),
        0,
      )
      if (Math.abs(totalWeight - 100) > 0.01) {
        setSplitProfileError(
          `Total split weights must equal 100% (currently ${Math.round(totalWeight)}%)`,
        )
        return
      }

      recipients = newSplitProfileRecipients.map((r) => ({
        username: r.username,
        type: r.type ?? ("blink" as RecipientType),
        share: r.weight || 0,
      }))
    } else {
      // Even split
      const sharePerRecipient = 100 / newSplitProfileRecipients.length
      recipients = newSplitProfileRecipients.map((r) => ({
        username: r.username,
        type: r.type ?? ("blink" as RecipientType),
        share: sharePerRecipient,
      }))
    }

    const profile: SplitProfile = {
      id: editingSplitProfile?.id ?? "",
      label: newSplitProfileLabel.trim(),
      recipients: recipients.map((r) => ({
        ...r,
        weight: r.share ?? 100 / recipients.length,
      })),
      ...(useCustomWeights && newSplitProfileRecipients.length > 1
        ? { useCustomWeights: true }
        : {}),
    }

    const saved = await saveSplitProfile(profile, true)
    if (saved) {
      setShowCreateSplitProfile(false)
      setEditingSplitProfile(null)
      setShowTipSettings(false)
      setUseCustomWeights(false)
    }
  }

  if (isBlinkClassic) {
    const inputClass =
      "w-full h-12 px-[14px] rounded-lg bg-bk-surface text-bk-p2 text-bk-text placeholder:text-bk-muted border focus:border-bk-accent focus:outline-none"
    return (
      <Screen
        header={
          <ScreenHeader
            title={editingSplitProfile ? "Edit Profile" : "New Profile"}
            onBack={handleBack}
          />
        }
        bodyClassName="pt-2"
        footer={
          <PrimaryButton
            onClick={handleSave}
            disabled={
              !newSplitProfileLabel.trim() || newSplitProfileRecipients.length === 0
            }
          >
            {editingSplitProfile ? "Save Changes" : "Create Profile"}
          </PrimaryButton>
        }
      >
        <div
          className="flex flex-col gap-5"
          style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
        >
          {/* Error Message */}
          {splitProfileError && (
            <div className="rounded-xl border border-bk-error p-3">
              <p className="text-bk-p3 text-bk-error">{splitProfileError}</p>
            </div>
          )}

          {/* Profile Label */}
          <div>
            <label className="block text-bk-p3 text-bk-muted mb-2">Profile Name</label>
            <input
              type="text"
              value={newSplitProfileLabel}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setNewSplitProfileLabel(e.target.value)
              }
              placeholder="e.g., Staff Tips, Partner Split"
              className={`${inputClass} border-transparent`}
            />
          </div>

          {/* Recipients */}
          <div>
            <label className="block text-bk-p3 text-bk-muted mb-2">Recipients</label>

            {/* Added Recipients List */}
            {newSplitProfileRecipients.length > 0 && (
              <div className="mb-3">
                <Card>
                  {newSplitProfileRecipients.map((recipient, index) => (
                    <div
                      key={recipient.username}
                      className="flex items-center gap-2 min-h-[52px] py-2"
                    >
                      <span className="flex-1 min-w-0 truncate text-bk-p2 text-bk-text">
                        {recipient.type === "npub_cash"
                          ? recipient.username
                          : `${recipient.username}@${lnAddressDomain}`}
                      </span>
                      {useCustomWeights && (
                        <div className="flex items-center shrink-0">
                          <input
                            type="number"
                            min="1"
                            max="99"
                            value={Math.round(
                              recipient.weight || 100 / newSplitProfileRecipients.length,
                            )}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                              changeWeight(index, e.target.value)
                            }
                            className={`w-14 h-9 px-1 rounded-lg bg-bk-bg text-bk-p2 text-center text-bk-text border focus:outline-none ${
                              recipient.locked ? "border-bk-accent" : "border-bk-neutral"
                            }`}
                          />
                          <span className="ml-1 text-bk-p3 text-bk-muted">%</span>
                          {recipient.locked && (
                            <button
                              type="button"
                              onClick={() => unlockRecipient(index)}
                              className="ml-1 p-1 text-bk-accent rounded-full active:bg-bk-pressed"
                              title="Unlock - allow auto-adjustment"
                            >
                              <LockIcon size={16} />
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removeRecipientFromProfile(recipient.username)}
                        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-bk-error text-2xl leading-none active:bg-bk-pressed"
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  {/* Custom Weights Toggle - only show when 2+ recipients */}
                  {newSplitProfileRecipients.length > 1 && (
                    <div className="flex items-center justify-between gap-3 min-h-[52px] py-2">
                      <span className="text-bk-p2 text-bk-text">
                        Custom split weights
                      </span>
                      <button
                        type="button"
                        onClick={toggleCustomWeights}
                        aria-pressed={useCustomWeights}
                        className={`relative inline-flex h-[30px] w-[50px] shrink-0 items-center rounded-full transition-colors ${
                          useCustomWeights
                            ? "bg-bk-accent"
                            : "bg-bk-muted dark:bg-bk-neutral"
                        }`}
                      >
                        <span
                          className={`inline-block h-[26px] w-[26px] rounded-full bg-white shadow transition-transform ${
                            useCustomWeights ? "translate-x-[22px]" : "translate-x-[2px]"
                          }`}
                        />
                      </button>
                    </div>
                  )}
                </Card>

                {/* Weight Summary */}
                <div className="mt-2 text-bk-p4">
                  {useCustomWeights ? (
                    (() => {
                      const totalWeight = newSplitProfileRecipients.reduce(
                        (sum, r) => sum + (r.weight || 0),
                        0,
                      )
                      const isValid = Math.abs(totalWeight - 100) < 0.01
                      return (
                        <p className={isValid ? "text-bk-success" : "text-bk-error"}>
                          Total: {Math.round(totalWeight)}%{" "}
                          {isValid ? "✓" : `(must equal 100%)`}
                        </p>
                      )
                    })()
                  ) : (
                    <p className="text-bk-muted">
                      Split will be divided evenly (
                      {(100 / newSplitProfileRecipients.length).toFixed(1)}% each)
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Add New Recipient Input */}
            <div className="relative">
              <input
                type="text"
                value={newRecipientInput}
                onChange={handleRecipientInputChange}
                onKeyPress={handleRecipientKeyPress}
                placeholder="Blink username or npub1...@npub.cash"
                className={`${inputClass} pr-10 ${
                  recipientValidation.status === "success"
                    ? "border-bk-success"
                    : recipientValidation.status === "error"
                      ? "border-bk-error"
                      : "border-transparent"
                }`}
              />
              {recipientValidation.isValidating && (
                <div className="absolute right-[14px] top-1/2 -translate-y-1/2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-bk-accent border-t-transparent"></div>
                </div>
              )}
              {recipientValidation.status === "success" && (
                <div className="absolute right-[14px] top-1/2 -translate-y-1/2 text-bk-success">
                  <CheckCircleIcon size={20} />
                </div>
              )}
            </div>
            {recipientValidation.message && recipientValidation.status === "error" && (
              <p className="text-bk-p4 mt-1 text-bk-error">
                {recipientValidation.message}
              </p>
            )}
            {recipientValidation.status === "success" && newRecipientInput && (
              <button
                type="button"
                onClick={addRecipientToProfile}
                className="mt-3 w-full h-11 rounded-full bg-bk-success text-white text-bk-p2 font-bold truncate px-4 active:opacity-80"
              >
                Add{" "}
                {recipientValidation.type === "npub_cash"
                  ? recipientValidation.address
                  : `${newRecipientInput}@${lnAddressDomain}`}
              </button>
            )}
            {newSplitProfileRecipients.length === 0 && (
              <p className="text-bk-p4 mt-2 text-bk-muted">
                Add at least one recipient for the split
              </p>
            )}
          </div>
        </div>
      </Screen>
    )
  }

  return (
    <div className={`fixed inset-0 ${getSubmenuBgClasses()} z-50 overflow-y-auto`}>
      <div
        className="min-h-screen"
        style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
      >
        {/* Header */}
        <div className={`${getSubmenuHeaderClasses()} sticky top-0 z-10`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button
                onClick={handleBack}
                className="flex items-center text-gray-700 dark:text-white hover:text-blink-accent dark:hover:text-blink-accent"
              >
                <span className="text-2xl mr-2">‹</span>
                <span className="text-lg">Back</span>
              </button>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                {editingSplitProfile ? "Edit Profile" : "New Profile"}
              </h1>
              <div className="w-16"></div>
            </div>
          </div>
        </div>

        {/* Form Content */}
        <div className="max-w-md mx-auto px-4 py-6">
          <div className="space-y-4">
            {/* Error Message */}
            {splitProfileError && (
              <div className="p-3 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg">
                <p className="text-sm text-red-700 dark:text-red-400">
                  {splitProfileError}
                </p>
              </div>
            )}

            {/* Profile Label */}
            <div className={`rounded-lg p-4 ${darkMode ? "bg-gray-900" : "bg-gray-50"}`}>
              <label className="block text-sm font-medium text-gray-900 dark:text-white mb-2">
                Profile Name
              </label>
              <input
                type="text"
                value={newSplitProfileLabel}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setNewSplitProfileLabel(e.target.value)
                }
                placeholder="e.g., Staff Tips, Partner Split"
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blink-accent focus:border-transparent"
              />
            </div>

            {/* Recipients */}
            <div className={`rounded-lg p-4 ${darkMode ? "bg-gray-900" : "bg-gray-50"}`}>
              <label className="block text-sm font-medium text-gray-900 dark:text-white mb-2">
                Recipients
              </label>

              {/* Added Recipients List */}
              {newSplitProfileRecipients.length > 0 && (
                <div className="mb-3 space-y-2">
                  {newSplitProfileRecipients.map((recipient, index) => (
                    <div
                      key={recipient.username}
                      className="flex items-center justify-between px-3 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md"
                    >
                      <span className="text-sm text-green-700 dark:text-green-400 flex-1">
                        {recipient.type === "npub_cash"
                          ? recipient.username
                          : `${recipient.username}@${lnAddressDomain}`}
                      </span>
                      {useCustomWeights && (
                        <div className="flex items-center mx-2">
                          <input
                            type="number"
                            min="1"
                            max="99"
                            value={Math.round(
                              recipient.weight || 100 / newSplitProfileRecipients.length,
                            )}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                              changeWeight(index, e.target.value)
                            }
                            className={`w-16 px-2 py-1 text-sm text-center border rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white ${
                              recipient.locked
                                ? "border-blink-accent ring-1 ring-blink-accent/30"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          <span className="ml-1 text-sm text-gray-500 dark:text-gray-400">
                            %
                          </span>
                          {recipient.locked && (
                            <button
                              onClick={() => unlockRecipient(index)}
                              className="ml-1 text-xs text-blink-accent hover:text-blink-accent/70"
                              title="Unlock - allow auto-adjustment"
                            >
                              🔒
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        onClick={() => removeRecipientFromProfile(recipient.username)}
                        className="text-red-500 hover:text-red-700 text-lg font-bold ml-2"
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  {/* Custom Weights Toggle - only show when 2+ recipients */}
                  {newSplitProfileRecipients.length > 1 && (
                    <div className="flex items-center justify-between py-2 mt-2 border-t border-gray-200 dark:border-gray-700">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Custom split weights
                      </span>
                      <button
                        onClick={toggleCustomWeights}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          useCustomWeights
                            ? "bg-blink-accent"
                            : "bg-gray-300 dark:bg-gray-600"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            useCustomWeights ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                  )}

                  {/* Weight Summary */}
                  {useCustomWeights ? (
                    <div className="text-xs mt-1">
                      {(() => {
                        const totalWeight = newSplitProfileRecipients.reduce(
                          (sum, r) => sum + (r.weight || 0),
                          0,
                        )
                        const isValid = Math.abs(totalWeight - 100) < 0.01
                        return (
                          <p
                            className={
                              isValid
                                ? "text-green-600 dark:text-green-400"
                                : "text-red-500 dark:text-red-400"
                            }
                          >
                            Total: {Math.round(totalWeight)}%{" "}
                            {isValid ? "✓" : `(must equal 100%)`}
                          </p>
                        )
                      })()}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Split will be divided evenly (
                      {(100 / newSplitProfileRecipients.length).toFixed(1)}% each)
                    </p>
                  )}
                </div>
              )}

              {/* Add New Recipient Input */}
              <div className="relative">
                <input
                  type="text"
                  value={newRecipientInput}
                  onChange={handleRecipientInputChange}
                  onKeyPress={handleRecipientKeyPress}
                  placeholder="Blink username or npub1...@npub.cash"
                  className={`w-full px-3 py-2 text-sm border rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blink-accent focus:border-transparent ${
                    recipientValidation.status === "success"
                      ? "border-green-500"
                      : recipientValidation.status === "error"
                        ? "border-red-500"
                        : "border-gray-300 dark:border-gray-600"
                  }`}
                />
                {recipientValidation.isValidating && (
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-blink-accent border-t-transparent"></div>
                  </div>
                )}
                {recipientValidation.status === "success" && (
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-green-500">
                    ✓
                  </div>
                )}
              </div>
              {recipientValidation.message && recipientValidation.status === "error" && (
                <p className="text-xs mt-1 text-red-500">{recipientValidation.message}</p>
              )}
              {recipientValidation.status === "success" && newRecipientInput && (
                <button
                  onClick={addRecipientToProfile}
                  className="mt-2 w-full py-2 text-sm font-medium bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors"
                >
                  Add{" "}
                  {recipientValidation.type === "npub_cash"
                    ? recipientValidation.address
                    : `${newRecipientInput}@${lnAddressDomain}`}
                </button>
              )}
              {newSplitProfileRecipients.length === 0 && (
                <p className="text-xs mt-2 text-gray-500 dark:text-gray-400">
                  Add at least one recipient for the split
                </p>
              )}
            </div>

            {/* Save Button */}
            <button
              onClick={handleSave}
              disabled={
                !newSplitProfileLabel.trim() || newSplitProfileRecipients.length === 0
              }
              className="w-full py-3 text-sm font-medium bg-blink-accent text-black rounded-lg hover:bg-blink-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {editingSplitProfile ? "Save Changes" : "Create Profile"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
