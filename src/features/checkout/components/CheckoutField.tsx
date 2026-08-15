import type { InputHTMLAttributes } from "react";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";

export function CheckoutField({
  label,
  error,
  registration,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: FieldError;
  registration: UseFormRegisterReturn;
}) {
  const id = registration.name.replaceAll(".", "-");
  const errorId = `${id}-error`;
  return (
    <div className={props.className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {props.required ? (
          <span className="text-danger" aria-hidden>
            {" "}
            *
          </span>
        ) : null}
      </label>
      <input
        {...props}
        {...registration}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="input-base min-h-11"
      />
      {error ? (
        <p id={errorId} role="alert" className="text-danger mt-1 text-xs">
          {error.message}
        </p>
      ) : null}
    </div>
  );
}
