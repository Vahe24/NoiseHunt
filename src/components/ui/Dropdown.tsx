
import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

interface DropdownOption {
  label: string
  value: string
}

interface DropdownProps {
  label: string
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
  icon?: LucideIcon
}

export default function Dropdown({
  label,
  value,
  options,
  onChange,
  icon: Icon,
}: DropdownProps) {
  const [open, setOpen] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listId = useId()

  const selected = options.find(
    (option) => option.value === value,
  )

  function selectOption(nextValue: string) {
    onChange(nextValue)
    setOpen(false)
    buttonRef.current?.focus()
  }

  useEffect(() => {
    function handleOutsideClick(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    document.addEventListener(
      'pointerdown',
      handleOutsideClick,
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsideClick,
      )
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          open && options.length > 0
            ? `${listId}-${focusedIndex}`
            : undefined
        }
        onClick={() => {
          setFocusedIndex(
            Math.max(
              0,
              options.findIndex((option) => option.value === value),
            ),
          )
          setOpen(!open)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            return
          }

          if (event.key === 'Tab') {
            setOpen(false)
            return
          }

          if (options.length === 0) return

          if (
            event.key === 'ArrowDown' ||
            event.key === 'ArrowUp'
          ) {
            event.preventDefault()

            if (!open) {
              setFocusedIndex(
                Math.max(
                  0,
                  options.findIndex((option) => option.value === value),
                ),
              )
              setOpen(true)
              return
            }

            const direction =
              event.key === 'ArrowDown' ? 1 : -1

            setFocusedIndex((current) =>
              (current + direction + options.length) %
              options.length,
            )
          }

          if (
            open &&
            (event.key === 'Enter' || event.key === ' ')
          ) {
            event.preventDefault()
            const option = options[focusedIndex]

            if (option) {
              selectOption(option.value)
            }
          }
        }}
        className={`flex min-w-36 items-center gap-2
          rounded-md border bg-surface px-3 py-2
          text-sm text-text-primary transition-colors
          focus-visible:outline-2
          focus-visible:outline-primary
          ${
            open
              ? 'border-primary'
              : 'border-border hover:border-primary/50'
          }`}
      >
        {Icon && (
          <Icon
            size={16}
            className="shrink-0 text-text-secondary"
          />
        )}

        <span className="flex-1 whitespace-nowrap text-left">
          {selected?.label ?? label}
        </span>

        <ChevronDown
          size={14}
          className={`shrink-0 text-text-secondary
            transition-transform duration-150
            ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-50 mt-1.5
            min-w-full rounded-md border border-border
            bg-surface p-1 shadow-xl"
        >
          {options.map((option, index) => {
            const active = option.value === value

            return (
              <div
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={active}
                onMouseEnter={() => setFocusedIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option.value)}
                className={`flex cursor-pointer items-center
                  justify-between gap-4 whitespace-nowrap
                  rounded px-3 py-2 text-sm transition-colors
                  ${
                    active
                      ? 'bg-primary/15 text-primary'
                      : focusedIndex === index
                        ? 'bg-surface-hover text-text-primary'
                        : 'text-text-secondary'
                  }`}
              >
                <span>{option.label}</span>

                {active && (
                  <Check
                    size={14}
                    className="shrink-0 text-primary"
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
