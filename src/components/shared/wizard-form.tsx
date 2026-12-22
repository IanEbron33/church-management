"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";

export interface WizardStep {
  id: string;
  title: string;
  description?: string;
  content: ReactNode;
  validate?: () => boolean;
}

interface WizardFormProps {
  steps: WizardStep[];
  onSubmit: () => void | Promise<void>;
  submitLabel?: string;
  submitting?: boolean;
  onCancel?: () => void;
}

export function WizardForm({
  steps,
  onSubmit,
  submitLabel = "Save",
  submitting = false,
  onCancel,
}: WizardFormProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const isFirst = currentStep === 0;
  const isLast = currentStep === steps.length - 1;
  const activeStep = steps[currentStep];
  const progressPercent = ((currentStep + 1) / steps.length) * 100;

  const handleNext = () => {
    if (activeStep.validate && !activeStep.validate()) return;
    if (!isLast) setCurrentStep((prev) => prev + 1);
  };

  const handleBack = () => {
    if (!isFirst) setCurrentStep((prev) => prev - 1);
  };

  const handleFinalSubmit = async () => {
    if (activeStep.validate && !activeStep.validate()) return;
    await onSubmit();
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Progress Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-church-sky">
            Step {currentStep + 1} of {steps.length}
          </span>
          <span className="text-church-navy">{activeStep.title}</span>
        </div>

        {/* Visual Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-church-ice">
          <div
            className="h-full rounded-full bg-church-sky transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Step dots (clickable for already visited steps) */}
        <div className="hidden items-center justify-between gap-2 sm:flex">
          {steps.map((step, index) => {
            const done = index < currentStep;
            const active = index === currentStep;
            return (
              <button
                key={step.id}
                type="button"
                disabled={index > currentStep}
                onClick={() => {
                  if (index < currentStep) setCurrentStep(index);
                }}
                className="flex items-center gap-2 text-left disabled:cursor-default"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                    done
                      ? "bg-church-sky text-white"
                      : active
                      ? "bg-church-navy text-white"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span
                  className={`text-xs font-medium ${
                    active ? "text-church-navy" : "text-slate-400"
                  }`}
                >
                  {step.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div
        key={activeStep.id}
        className="animate-fade-up flex flex-col gap-4 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 sm:p-5"
      >
        {activeStep.description && (
          <p className="text-xs text-slate-500 sm:text-sm">
            {activeStep.description}
          </p>
        )}
        {activeStep.content}
      </div>

      {/* Navigation Buttons */}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {isFirst ? (
            onCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                Cancel
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={handleBack}
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-5 text-sm font-medium text-church-navy transition-colors hover:bg-slate-50 sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          )}
        </div>

        {isLast ? (
          <button
            type="button"
            onClick={handleFinalSubmit}
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-6 text-sm font-semibold text-white transition-colors hover:bg-church-navy-dark disabled:opacity-60 sm:w-auto"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>{submitLabel}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-church-sky px-6 text-sm font-semibold text-white transition-colors hover:bg-church-sky-dark sm:w-auto"
          >
            <span>Next</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
