
import type { LucideIcon } from 'lucide-react'

interface MetricCardProps {
  title: string
  value: string | number
  description?: string
  icon: LucideIcon
  variant?: 'default' | 'primary' | 'warning' | 'success' | 'danger'
}

const variantStyles = {
  default: 'text-text-primary',
  primary: 'text-primary',
  warning: 'text-high',
  success: 'text-success',
  danger: 'text-critical',
}

export default function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  variant = 'default',
}: MetricCardProps) {
  return (
    <article className="rounded-md border border-border bg-surface p-4 transition-colors hover:border-primary/40">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-text-secondary">
          {title}
        </h3>

        <Icon
          size={18}
          className={`shrink-0 ${variantStyles[variant]}`}
        />
      </div>

      <div
        className={`mt-4 text-3xl font-semibold tracking-tight tabular-nums ${variantStyles[variant]}`}
      >
        {value}
      </div>

      {description && (
        <p className="mt-2 text-xs text-text-secondary">
          {description}
        </p>
      )}
    </article>
  )
}
