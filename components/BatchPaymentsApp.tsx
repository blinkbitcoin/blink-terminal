/**
 * App-style batch payments for the Blink themes.
 *
 * Takes BatchPayments' state and handlers and renders every step it has:
 * upload, validating, review, confirm, executing and results. Only the
 * presentation differs (Figma "Batch payments"); the retro themes keep
 * BatchPayments' own markup. Each step is a scrolling body with its actions
 * pinned to the bottom.
 */
import React, { type JSX } from "react"

import type {
  BatchStepValue,
  ExecutionResults,
  FeeSummary,
  ProgressState,
  ValidationResults,
} from "./BatchPayments"
import {
  Card,
  ErrorBox,
  PrimaryButton,
  Row,
  ScreenHeader,
  SecondaryButton,
  SectionLabel,
} from "./ui/AppStyle"
import {
  CheckCircleIcon,
  DocumentIcon,
  LightningIcon,
  SuccessIcon,
  WarningIcon,
} from "./ui/icons"

export interface BatchPaymentsAppProps {
  steps: {
    UPLOAD: BatchStepValue
    VALIDATING: BatchStepValue
    REVIEW: BatchStepValue
    CONFIRM: BatchStepValue
    EXECUTING: BatchStepValue
    RESULTS: BatchStepValue
  }
  currentStep: BatchStepValue
  setCurrentStep: (step: BatchStepValue) => void
  csvContent: string
  fileName: string
  error: string
  progress: ProgressState
  simulatedProgress: number
  validationResults: ValidationResults | null
  feeSummary: FeeSummary | null
  executionResults: ExecutionResults | null
  balanceSats: number | null
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  handleDrop: (event: React.DragEvent<HTMLDivElement>) => void
  handleDragOver: (event: React.DragEvent<HTMLDivElement>) => void
  handleDownloadTemplate: () => void
  handleValidate: () => void
  handleExecute: () => void
  handleDownloadResults: () => void
  handleReset: () => void
  onClose?: () => void
  hideHeader?: boolean
}

/** Body that scrolls, with the step's actions pinned to the bottom. */
function StepLayout({
  header,
  children,
  footer,
}: {
  header?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div
      className="h-full flex flex-col bg-bk-bg"
      style={{ fontFamily: "'Source Sans Pro', sans-serif" }}
    >
      {header}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-4">{children}</div>
      {footer && (
        <div className="shrink-0 px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-1">
          {footer}
        </div>
      )}
    </div>
  )
}

function StatTile({
  value,
  label,
  valueClass,
}: {
  value: React.ReactNode
  label: string
  valueClass: string
}) {
  return (
    <div className="bg-bk-surface rounded-xl py-2.5 text-center">
      <div className={`text-bk-h1 font-bold ${valueClass}`}>{value}</div>
      <div className="text-bk-p4 text-bk-muted">{label}</div>
    </div>
  )
}

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="w-full bg-bk-surface rounded-full h-2 overflow-hidden">
      <div
        className="h-full bg-bk-accent rounded-full transition-all duration-300 ease-out"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

export default function BatchPaymentsApp(
  props: BatchPaymentsAppProps,
): JSX.Element | null {
  const {
    steps: STEPS,
    currentStep,
    setCurrentStep,
    csvContent,
    fileName,
    error,
    progress,
    simulatedProgress,
    validationResults,
    feeSummary,
    executionResults,
    balanceSats,
    fileInputRef,
    onFileInputChange,
    handleDrop,
    handleDragOver,
    handleDownloadTemplate,
    handleValidate,
    handleExecute,
    handleDownloadResults,
    handleReset,
    onClose,
    hideHeader,
  } = props

  // Standalone use (no overlay around it) gets its own header.
  const header =
    !hideHeader && onClose ? (
      <ScreenHeader title="Batch Payments" onBack={onClose} />
    ) : undefined

  const renderStepIndicator = (): JSX.Element => {
    const items = [
      { key: STEPS.UPLOAD, label: "Upload" },
      { key: STEPS.REVIEW, label: "Review" },
      { key: STEPS.CONFIRM, label: "Confirm" },
      { key: STEPS.RESULTS, label: "Results" },
    ]
    const currentIndex = items.findIndex(
      (s) =>
        s.key === currentStep ||
        (currentStep === STEPS.VALIDATING && s.key === STEPS.UPLOAD) ||
        (currentStep === STEPS.EXECUTING && s.key === STEPS.CONFIRM),
    )
    return (
      <div className="flex items-start justify-center mb-5">
        {items.map((step, index) => (
          <div key={step.key} className="flex items-start">
            <div className="flex flex-col items-center gap-1 w-14">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-bk-p3 font-bold ${
                  index < currentIndex
                    ? "bg-bk-success text-white"
                    : index === currentIndex
                      ? "bg-bk-accent text-black"
                      : "bg-bk-surface text-bk-muted"
                }`}
              >
                {index < currentIndex ? "✓" : index + 1}
              </div>
              <span
                className={`text-bk-p4 ${index === currentIndex ? "text-bk-text font-bold" : "text-bk-muted"}`}
              >
                {step.label}
              </span>
            </div>
            {index < items.length - 1 && (
              <div
                className={`w-6 h-[2px] mt-[13px] ${
                  index < currentIndex ? "bg-bk-success" : "bg-bk-neutral"
                }`}
              />
            )}
          </div>
        ))}
      </div>
    )
  }

  const stepTitle = (title: string) => (
    <h2 className="text-bk-h2 font-bold text-bk-text mb-4">{title}</h2>
  )

  // ── Upload ──────────────────────────────────────────────────────
  if (currentStep === STEPS.UPLOAD) {
    return (
      <StepLayout
        header={header}
        footer={
          <>
            <SecondaryButton onClick={handleDownloadTemplate}>
              Download Template
            </SecondaryButton>
            <PrimaryButton onClick={handleValidate} disabled={!csvContent}>
              Validate Recipients
            </PrimaryButton>
          </>
        }
      >
        {renderStepIndicator()}

        {/* Hidden file input - kept outside the drop zone so its click does
            not bubble back into the drop zone's onClick (infinite loop). */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={onFileInputChange}
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
          className="hidden"
        />

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-xl border-2 border-dashed bg-bk-surface px-6 py-8 flex flex-col items-center justify-center text-center cursor-pointer active:bg-bk-pressed ${
            csvContent ? "border-bk-success" : "border-bk-accent"
          }`}
        >
          {csvContent ? (
            <>
              <CheckCircleIcon size={40} className="text-bk-success mb-3" />
              <p className="text-bk-p2 font-bold text-bk-text mb-1 break-all">
                {fileName}
              </p>
              <p className="text-bk-p3 text-bk-muted">Click to replace</p>
            </>
          ) : (
            <>
              <DocumentIcon size={40} className="text-bk-accent mb-3" />
              <p className="text-bk-p2 font-bold text-bk-text mb-1">
                Drop CSV file here or click to upload
              </p>
              <p className="text-bk-p3 text-bk-muted max-w-sm">
                Supports Blink usernames, Lightning Addresses, and LNURLs
              </p>
            </>
          )}
        </div>

        {error && <ErrorBox className="mt-4">{error}</ErrorBox>}
      </StepLayout>
    )
  }

  // ── Validating ──────────────────────────────────────────────────
  if (currentStep === STEPS.VALIDATING) {
    const estimatedRecipients = Math.max(1, csvContent.split("\n").length - 1)
    return (
      <StepLayout header={header}>
        <div className="h-full min-h-[360px] flex flex-col items-center justify-center">
          <div className="w-full max-w-sm text-center">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-bk-surface flex items-center justify-center animate-pulse">
              <LightningIcon size={40} className="text-bk-accent" />
            </div>
            <h2 className="text-bk-h2 font-bold text-bk-text mb-2">
              Validating Recipients
            </h2>
            <p className="text-bk-p2 text-bk-muted mb-6">
              Checking {estimatedRecipients} recipients...
            </p>
            <ProgressBar percent={Math.round(simulatedProgress)} />
            <p className="text-bk-p3 text-bk-muted mt-3">
              {Math.round(simulatedProgress)}% complete
            </p>
          </div>
        </div>
      </StepLayout>
    )
  }

  // ── Review ──────────────────────────────────────────────────────
  if (currentStep === STEPS.REVIEW && validationResults) {
    const { summary, results } = validationResults
    const validResults = results.filter((r) => r.valid)
    const invalidResults = results.filter((r) => !r.valid)

    return (
      <StepLayout
        header={header}
        footer={
          <>
            {error && <ErrorBox className="mb-2">{error}</ErrorBox>}
            <PrimaryButton
              onClick={() => setCurrentStep(STEPS.CONFIRM)}
              disabled={summary.valid === 0}
            >
              Continue with {summary.valid} recipients
            </PrimaryButton>
            <SecondaryButton onClick={handleReset}>Back</SecondaryButton>
          </>
        }
      >
        {stepTitle("Validation Results")}
        {renderStepIndicator()}

        <div className="grid grid-cols-3 gap-2 mb-3">
          <StatTile value={summary.valid} label="Valid" valueClass="text-bk-success" />
          <StatTile value={summary.invalid} label="Invalid" valueClass="text-bk-error" />
          <StatTile value={summary.total} label="Total" valueClass="text-bk-text" />
        </div>

        <div className="flex gap-4 text-bk-p3 text-bk-muted mb-4">
          <span>Blink: {summary.byType.BLINK || 0}</span>
          <span>Lightning: {summary.byType.LN_ADDRESS || 0}</span>
          <span>LNURL: {summary.byType.LNURL || 0}</span>
        </div>

        {invalidResults.length > 0 && (
          <div className="mb-4">
            <SectionLabel className="text-bk-error">
              Invalid Recipients ({invalidResults.length})
            </SectionLabel>
            <Card>
              {invalidResults.map((r, i) => (
                <div key={i} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-bk-p3 text-bk-text break-all flex-1 min-w-0">
                      {r.normalized || r.recipient}
                    </span>
                    <span className="text-bk-p3 text-bk-muted shrink-0">
                      {r.amount} {r.currency}
                    </span>
                  </div>
                  <p className="text-bk-p4 text-bk-error mt-1">
                    {r.error?.message || "Validation failed"}
                  </p>
                </div>
              ))}
            </Card>
          </div>
        )}

        {validResults.length > 0 && (
          <div>
            <SectionLabel className="text-bk-success">
              Valid Recipients ({validResults.length})
            </SectionLabel>
            <Card>
              {validResults.slice(0, 20).map((r, i) => (
                <div key={i} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`shrink-0 px-2 py-[1px] rounded-full border text-bk-p4 font-bold ${
                          r.type === "BLINK"
                            ? "border-bk-accent text-bk-accent"
                            : "border-bk-muted text-bk-muted"
                        }`}
                      >
                        {r.type === "BLINK" ? "Blink" : "LN"}
                      </span>
                      <span className="font-mono text-bk-p3 text-bk-text break-all">
                        {r.normalized || r.recipient}
                      </span>
                    </div>
                    <span className="text-bk-p3 font-bold text-bk-text shrink-0">
                      {(r.amountSats || 0).toLocaleString()} sats
                    </span>
                  </div>
                  {r.memo && (
                    <p className="text-bk-p4 text-bk-muted mt-1 truncate">{r.memo}</p>
                  )}
                </div>
              ))}
            </Card>
            {validResults.length > 20 && (
              <p className="text-bk-p3 text-bk-muted text-center py-2">
                ... and {validResults.length - 20} more
              </p>
            )}
          </div>
        )}
      </StepLayout>
    )
  }

  // ── Confirm ─────────────────────────────────────────────────────
  if (currentStep === STEPS.CONFIRM && feeSummary) {
    const insufficientBalance =
      balanceSats !== null &&
      balanceSats !== undefined &&
      balanceSats < feeSummary.grandTotalSats

    return (
      <StepLayout
        header={header}
        footer={
          <>
            {error && <ErrorBox className="mb-2">{error}</ErrorBox>}
            <PrimaryButton onClick={handleExecute} disabled={insufficientBalance}>
              Send {feeSummary.grandTotalSats.toLocaleString()} sats
            </PrimaryButton>
            <SecondaryButton onClick={() => setCurrentStep(STEPS.REVIEW)}>
              Back
            </SecondaryButton>
          </>
        }
      >
        {stepTitle("Confirm Payment")}
        {renderStepIndicator()}

        <SectionLabel>Payment Summary</SectionLabel>
        <Card>
          <Row
            title={`Blink Users (${feeSummary.breakdown.intraLedger.count})`}
            value="0 sats fee"
          />
          <Row
            title={`External (${feeSummary.breakdown.external.count})`}
            value={`~${feeSummary.breakdown.external.feesSats.toLocaleString()} sats fee`}
          />
          <Row
            title="Total Amount"
            value={`${feeSummary.totalAmountSats.toLocaleString()} sats`}
          />
          <Row
            title="Network Fees (est.)"
            value={`${feeSummary.totalFeesSats.toLocaleString()} sats`}
          />
          <Row
            title="Total Cost"
            titleClassName="font-bold"
            value={
              <span className="text-bk-p2 font-bold text-bk-accent">
                {feeSummary.grandTotalSats.toLocaleString()} sats
              </span>
            }
          />
          {balanceSats !== null && balanceSats !== undefined && (
            <Row
              title="Your Balance"
              value={
                <span
                  className={`font-bold ${insufficientBalance ? "text-bk-error" : "text-bk-success"}`}
                >
                  {balanceSats.toLocaleString()} sats
                </span>
              }
            />
          )}
          {balanceSats !== null && balanceSats !== undefined && !insufficientBalance && (
            <Row
              title="After Payment"
              titleClassName="text-bk-muted"
              value={`${(balanceSats - feeSummary.grandTotalSats).toLocaleString()} sats`}
            />
          )}
        </Card>

        {insufficientBalance && balanceSats !== null && (
          <ErrorBox className="mt-4">
            Insufficient balance. You need{" "}
            {(feeSummary.grandTotalSats - balanceSats).toLocaleString()} more sats.
          </ErrorBox>
        )}

        <p className="mt-4 text-bk-p4 text-bk-muted text-center">
          Fees are estimated. Actual fees may vary based on Lightning network conditions.
        </p>
      </StepLayout>
    )
  }

  // ── Executing ───────────────────────────────────────────────────
  if (currentStep === STEPS.EXECUTING) {
    const displayProgress = Math.round(simulatedProgress)
    const circumference = 2 * Math.PI * 56
    return (
      <StepLayout header={header}>
        <div className="h-full min-h-[420px] flex flex-col items-center justify-center">
          <div className="w-full max-w-sm text-center">
            <div className="relative w-36 h-36 mx-auto mb-6">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  strokeWidth="8"
                  fill="none"
                  className="stroke-bk-surface"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - displayProgress / 100)}
                  className="stroke-bk-accent transition-all duration-300 ease-out"
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-bk-h1 font-bold text-bk-text">
                  {displayProgress}%
                </span>
                <span className="text-bk-p4 text-bk-muted">
                  {progress.total} payments
                </span>
              </div>
            </div>
            <h2 className="text-bk-h2 font-bold text-bk-text mb-2">Sending Payments</h2>
            <p className="text-bk-p2 text-bk-muted animate-pulse mb-4">
              {displayProgress < 30 && "Initiating payments..."}
              {displayProgress >= 30 &&
                displayProgress < 60 &&
                "Processing transactions..."}
              {displayProgress >= 60 && displayProgress < 85 && "Almost there..."}
              {displayProgress >= 85 && "Finalizing..."}
            </p>
            <ProgressBar percent={displayProgress} />
            <p className="text-bk-p4 text-bk-muted mt-6">
              Please wait, do not close this window
            </p>
          </div>
        </div>
      </StepLayout>
    )
  }

  // ── Results ─────────────────────────────────────────────────────
  if (currentStep === STEPS.RESULTS && executionResults) {
    const { summary, results } = executionResults
    const failedResults = results.filter((r) => !r.success)
    const allOk = summary.failed === 0

    return (
      <StepLayout
        header={header}
        footer={
          <>
            <PrimaryButton onClick={handleReset}>New Batch</PrimaryButton>
            <SecondaryButton onClick={handleDownloadResults}>
              Download Report
            </SecondaryButton>
          </>
        }
      >
        {stepTitle("Batch Complete")}
        {renderStepIndicator()}

        <div className="bg-bk-surface rounded-xl p-6 text-center mb-3">
          {allOk ? (
            <SuccessIcon size={56} className="mx-auto mb-3 text-bk-success" />
          ) : (
            <WarningIcon size={56} className="mx-auto mb-3 text-bk-warning" />
          )}
          <h2 className="text-bk-h2 font-bold text-bk-text mb-1">
            {allOk
              ? "All Payments Successful!"
              : `${summary.successful} of ${summary.totalRecipients} Successful`}
          </h2>
          <p className="text-bk-p3 text-bk-muted">
            Total sent: {summary.totalSentSats.toLocaleString()} sats
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <StatTile
            value={summary.successful}
            label="Successful"
            valueClass="text-bk-success"
          />
          <StatTile value={summary.failed} label="Failed" valueClass="text-bk-error" />
        </div>

        {failedResults.length > 0 && (
          <>
            <SectionLabel className="text-bk-error">
              Failed Payments ({failedResults.length})
            </SectionLabel>
            <Card>
              {failedResults.map((r, i) => (
                <div key={i} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-bk-p3 text-bk-text break-all flex-1 min-w-0">
                      {r.normalized || r.recipient}
                    </span>
                    <span className="text-bk-p3 text-bk-muted shrink-0">
                      {(r.amountSats || 0).toLocaleString()} sats
                    </span>
                  </div>
                  <p className="text-bk-p4 text-bk-error mt-1">
                    {r.error?.message || "Payment failed"}
                  </p>
                </div>
              ))}
            </Card>
          </>
        )}
      </StepLayout>
    )
  }

  return null
}
