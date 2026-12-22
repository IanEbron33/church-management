import type { ReactNode } from "react";

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-sm font-medium text-church-navy"
      >
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

export const inputClassName =
  "min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-church-navy placeholder:text-slate-400 transition-colors focus:border-church-sky focus:outline-none focus:ring-2 focus:ring-church-sky/20 disabled:bg-slate-50 disabled:text-slate-400";

export const textareaClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-church-navy placeholder:text-slate-400 transition-colors focus:border-church-sky focus:outline-none focus:ring-2 focus:ring-church-sky/20";
