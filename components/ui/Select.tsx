"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import {
  Children,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEventHandler,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils/cn";

type Option = { value: string; label: string; disabled: boolean };

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children" | "size" | "multiple"> {
  /** Styles the visible button; useful for a specialised surface such as the Diary. */
  triggerClassName?: string;
  /** Optional styling for a specialised dropdown surface and its choices. */
  contentClassName?: string;
  itemClassName?: string;
  /** Include the current choice in the trigger's accessible name. */
  includeSelectionInLabel?: boolean;
  children: ReactNode;
}

/**
 * A proper listbox-style select, rather than a browser-owned `<select>` popup. The hidden input
 * keeps ordinary forms and react-hook-form registrations working, while Radix supplies the
 * keyboard navigation, focus management, and outside-click handling.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, triggerClassName, contentClassName, itemClassName, includeSelectionInLabel, children, defaultValue, value, onChange, onBlur, name, id, disabled, required, "aria-label": ariaLabel, "aria-invalid": ariaInvalid },
  forwardedRef,
) {
  const generatedId = useId();
  const buttonId = id ?? `select-${generatedId}`;
  const hiddenInput = useRef<HTMLInputElement>(null);
  const options = useMemo<Option[]>(() =>
    Children.toArray(children).flatMap((child) => {
      if (!isValidElement<{ value?: string; disabled?: boolean; children?: React.ReactNode }>(child) || child.type !== "option") return [];
      // Native <option>s use their text as the submitted value when `value` is omitted.
      // Several established forms intentionally rely on that HTML behaviour.
      const label = String(child.props.children ?? "");
      return [{ value: child.props.value ?? label, label, disabled: Boolean(child.props.disabled) }];
    }),
  [children]);
  const initialValue = typeof defaultValue === "string" || typeof defaultValue === "number" ? String(defaultValue) : options.find((option) => !option.disabled)?.value ?? "";
  const controlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(initialValue);
  const selectedValue = controlled ? String(value ?? "") : uncontrolledValue;
  const selected = options.find((option) => option.value === selectedValue);

  useEffect(() => {
    if (!controlled) setUncontrolledValue(initialValue);
  }, [controlled, initialValue]);

  function setRefs(node: HTMLInputElement | null) {
    hiddenInput.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node as unknown as HTMLSelectElement | null);
    else if (forwardedRef) forwardedRef.current = node as unknown as HTMLSelectElement | null;
  }

  function choose(next: string) {
    if (!controlled) setUncontrolledValue(next);
    const target = hiddenInput.current;
    if (target) target.value = next;
    // RHF and the app's controlled fields only need the standard target/currentTarget value shape.
    onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLSelectElement>);
  }

  return (
    <DropdownMenu.Root>
      <div className={cn("relative", className)}>
        <input ref={setRefs} type="hidden" name={name} value={selectedValue} />
        <DropdownMenu.Trigger asChild disabled={disabled}>
          <button
            id={buttonId}
            type="button"
            aria-label={includeSelectionInLabel && ariaLabel ? `${ariaLabel}: ${selected?.label ?? "Select an option"}` : ariaLabel}
            data-invalid={ariaInvalid ? "true" : undefined}
            data-required={required ? "true" : undefined}
            className={cn(
              "group flex min-h-11 w-full items-center justify-between gap-3 rounded-button border border-brand-dark/15 bg-brand-surface px-4 py-2.5 text-left text-sm text-brand-dark shadow-sm transition-all duration-200 hover:border-brand-secondary/45 hover:shadow-card data-[state=open]:border-brand-secondary data-[state=open]:bg-brand-light data-[state=open]:shadow-card focus-visible:border-brand-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary/30 disabled:cursor-not-allowed disabled:opacity-50",
              triggerClassName,
            )}
            onBlur={onBlur as unknown as FocusEventHandler<HTMLButtonElement>}
          >
            <span className={cn("min-w-0 flex-1 truncate", !selected && "text-brand-placeholder")}>{selected?.label ?? "Select an option"}</span>
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-accent/55 text-brand-secondary-dark transition-transform duration-200 group-data-[state=open]:rotate-180">
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </DropdownMenu.Trigger>
      </div>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={7}
          className={cn("z-[100] max-h-72 min-w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-[1rem] border border-brand-dark/12 bg-brand-light p-1.5 shadow-card", contentClassName)}
        >
          <DropdownMenu.RadioGroup value={selectedValue} onValueChange={choose}>
            {options.map((option, index) => (
              <DropdownMenu.RadioItem
                key={`${option.value}-${index}`}
                value={option.value}
                disabled={option.disabled}
                className={cn("group relative flex min-h-10 cursor-pointer select-none items-center rounded-xl py-2 pl-9 pr-3 text-sm text-brand-dark outline-none transition-colors data-[highlighted]:bg-brand-accent/55 data-[state=checked]:bg-brand-primary data-[state=checked]:font-medium data-[state=checked]:text-brand-on-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45", itemClassName)}
              >
                <DropdownMenu.ItemIndicator className="absolute left-3 inline-flex items-center justify-center">
                  <Check className="h-4 w-4" aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
                <span className="truncate">{option.label}</span>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
});
Select.displayName = "Select";
