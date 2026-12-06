import { useMemo } from 'react'
import {
  Activity,
  ListFilter,
  Copy,
  Zap,
  TrendingDown,
} from 'lucide-react'

import MetricCard from '../../components/ui/MetricCard'
import SeverityChart from '../../components/charts/SeverityChart'
import AlertVolumeChart from '../../components/charts/AlertVolumeChart'
import TopRulesTable from './TopRulesTable'
import { useDashboardAnalytics } from '../../hooks/useDashboardAnalytics'
import type { AlertFilters, TimeRange } from '../../types/filters'
import type { Severity } from '../../types/alert'

interface OverviewPageProps {
  timeRange: string
  severity: string
}

function normalizeTimeRange(value: string): TimeRange {
  switch (value) {
    case '24h':
    case '7d':
    case '30d':
    case 'all':
      return value
    default:
      return '7d'
  }
}

function normalizeSeverity(value: string): Severity[] {
  switch (value) {
    case 'Critical':
    case 'High':
    case 'Medium':
    case 'Low':
    case 'Info':
    case 'Unknown':
      return [value]
    default:
      return []
  }
}

export default function OverviewPage({
  timeRange,
  severity,
}: OverviewPageProps) {
  const filters = useMemo<AlertFilters>(() => ({
    timeRange: normalizeTimeRange(timeRange),
    severities: normalizeSeverity(severity),
  }), [timeRange, severity])

  const volumeInterval = filters.timeRange === '24h'
    ? 'hour'
    : 'day'

  const {
    activeDataset,
    analytics,
    isLoading,
    error,
  } = useDashboardAnalytics(filters, volumeInterval)

  if (error) {
    return (
      <section className="rounded-md border border-border bg-surface p-8">
        <h2 className="text-base font-semibold">
          Unable to calculate analytics
        </h2>
        <p role="alert" className="mt-2 text-sm text-critical">
          {error}
        </p>
      </section>
    )
  }

  if (isLoading || !activeDataset || !analytics) {
    return (
      <section className="rounded-md border border-border bg-surface p-8">
        <p className="text-sm text-text-secondary">
          {isLoading ? 'Loading analytics...' : 'No analytics available.'}
        </p>
      </section>
    )
  }

  const {
    metrics,
    alertVolume,
    severityDistribution,
    topRules,
    filteredAlerts,
    duplicates,
    originalAlertCount,
    filteredAlertCount,
  } = analytics

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
        <span className="h-2 w-2 rounded-full bg-primary" />
        <span>
          {activeDataset.metadata.name}
          {activeDataset.metadata.isDemo ? ' — Synthetic Data' : ''}
        </span>
        <span>·</span>
        <span>
          {filteredAlertCount.toLocaleString('en-US')} of{' '}
          {originalAlertCount.toLocaleString('en-US')} alerts
        </span>
        <span>· UTC</span>
      </div>

      {filteredAlertCount === 0 && (
        <section className="rounded-md border border-border bg-surface p-4 text-sm text-text-secondary">
          No alerts match the selected filters. Try changing the time range or severity.
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          title="Total Alerts"
          value={metrics.totalAlerts.toLocaleString('en-US')}
          description="Matching alerts"
          icon={Activity}
        />

        <MetricCard
          title="Active Rules"
          value={metrics.activeRules}
          description="Unique detection rules"
          icon={ListFilter}
        />

        <MetricCard
          title="Duplicate Candidates"
          value={metrics.duplicateCandidates.toLocaleString('en-US')}
          description="Potential duplicates"
          icon={Copy}
          variant="primary"
        />

        <MetricCard
          title="Alert Storms"
          value={metrics.alertStorms}
          description="Detected alert bursts"
          icon={Zap}
          variant="warning"
        />

        <MetricCard
          title="Potential Reduction"
          value={`${metrics.potentialReduction.toFixed(1)}%`}
          description="Simulated grouping estimate"
          icon={TrendingDown}
          variant="success"
        />
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <AlertVolumeChart data={alertVolume} />
        </div>

        <div className="min-w-0">
          <SeverityChart data={severityDistribution} />
        </div>
      </div>

      <TopRulesTable
        data={topRules}
        filteredAlerts={filteredAlerts}
        duplicateGroups={duplicates.groups}
        key={JSON.stringify([activeDataset.metadata.id, timeRange, severity])}
      />
    </div>
  )
}
