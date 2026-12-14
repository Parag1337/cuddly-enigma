import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";

import { cn } from "../../utils/cn";

export const inputStyles =
  "h-10 w-full rounded-lg border border-line bg-inset px-3 text-sm text-ink placeholder:text-faint transition-colors focus:border-accent/50 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-55";

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  optional = false,
}: FieldProps) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted"
        >
          {label}
        </label>
        {optional ? (
          <span className="text-[10px] text-faint">Optional</span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p className="mt-1.5 text-[11px] leading-relaxed text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <div className="mt-1.5 text-[11px] leading-relaxed text-faint">
          {hint}
        </div>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid = false, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        inputStyles,
        invalid && "border-danger/50 focus:border-danger/60 focus:ring-danger/15",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  ),
);

Input.displayName = "Input";
