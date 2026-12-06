
import {
  Database,
  CalendarDays,
  ListFilter,
  Upload,
  Sun,
  Moon,
  GitFork,
} from 'lucide-react'

import Dropdown from '../ui/Dropdown'
import { useDatasetStore } from '../../store/datasetStore'

interface HeaderProps {
  dataset: string
  timeRange: string
  severity: string
  theme: 'dark' | 'light'
  onDatasetChange: (value: string) => void
  onTimeRangeChange: (value: string) => void
  onSeverityChange: (value: string) => void
  onThemeToggle: () => void
  onLoadDemo: () => void
  onImport: () => void
}

const timeRangeOptions = [
  { label: 'Last 24 Hours', value: '24h' },
  { label: 'Last 7 Days', value: '7d' },
  { label: 'Last 30 Days', value: '30d' },
  { label: 'All Time', value: 'all' },
]

const severityOptions = [
  { label: 'All Severities', value: 'all' },
  { label: 'Critical', value: 'Critical' },
  { label: 'High', value: 'High' },
  { label: 'Medium', value: 'Medium' },
  { label: 'Low', value: 'Low' },
  { label: 'Info', value: 'Info' },
  { label: 'Unknown', value: 'Unknown' },
]

export default function Header({
  dataset,
  timeRange,
  severity,
  theme,
  onDatasetChange,
  onTimeRangeChange,
  onSeverityChange,
  onThemeToggle,
  onLoadDemo,
  onImport,
}: HeaderProps) {
  const datasets = useDatasetStore((state) => state.datasets)

  const demoDataset = datasets.find((item) => item.metadata.isDemo)

  // App uses 'demo' and 'none' as special selection values.
  // Imported datasets use their unique metadata IDs.
  const datasetOptions = [
    {
      label: demoDataset
        ? `Demo Dataset (${demoDataset.metadata.totalAlerts.toLocaleString('en-US')})`
        : 'Demo Dataset',
      value: 'demo',
    },
    ...datasets
      .filter((item) => !item.metadata.isDemo)
      .map((item) => ({
        label: `${item.metadata.name} (${item.metadata.totalAlerts.toLocaleString('en-US')})`,
        value: item.metadata.id,
      })),
    { label: 'No Dataset', value: 'none' },
  ]

  return (
    <header className="space-y-4">

      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-end gap-3">

        <button
          type="button"
          onClick={onLoadDemo}
          className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm transition-colors hover:border-primary"
        >
          <Database size={16} className="text-primary" />
          Load Demo Data
        </button>

        <button
          type="button"
          onClick={onImport}
          className="flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Upload size={16} />
          Import Data
        </button>

      </div>

      {/* Dashboard filters */}
      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">

        <Dropdown
          label="Dataset"
          value={dataset}
          options={datasetOptions}
          onChange={onDatasetChange}
          icon={Database}
        />

        <Dropdown
          label="Time Range"
          value={timeRange}
          options={timeRangeOptions}
          onChange={onTimeRangeChange}
          icon={CalendarDays}
        />

        <Dropdown
          label="Severity"
          value={severity}
          options={severityOptions}
          onChange={onSeverityChange}
          icon={ListFilter}
        />

        {/* Theme and GitHub */}
        <div className="ml-auto flex items-center gap-2">

          <button
            type="button"
            onClick={onThemeToggle}
            title="Toggle theme"
            aria-label="Toggle theme"
            className="cursor-pointer rounded-md border border-border bg-surface p-2.5 text-text-secondary transition-colors hover:text-primary"
          >
            {theme === 'dark' ? (
              <Sun size={18} />
            ) : (
              <Moon size={18} />
            )}
          </button>

          <a
            href="https://github.com/Vahe24/NoiseHunt"
            target="_blank"
            rel="noopener noreferrer"
            title="GitHub Repository"
            aria-label="GitHub Repository"
            className="rounded-md border border-border bg-surface p-2.5 text-text-secondary transition-colors hover:text-primary"
          >
            <GitFork size={18} />
          </a>

        </div>
      </div>
    </header>
  )
}
