import { useEffect, useState } from 'react'
import LandingPage from './features/landing/LandingPage'
import Sidebar from './components/layout/Sidebar'
import Header from './components/layout/Header'
import OverviewPage from './features/overview/OverviewPage'
import DataImportPage from './features/data-import/DataImportPage'
import { navigation } from './app/navigation'
import type { PageId } from './app/navigation'
import { useDatasetStore } from './store/datasetStore'
import type { ValidatedImportResult } from './types/dataQuality'
import { commitImportPreview } from './core/import/commitImport'

function App() {
  const [launched, setLaunched] = useState(false)
  const [activePage, setActivePage] = useState<PageId>('overview')
  const [collapsed, setCollapsed] = useState(false)

  const [timeRange, setTimeRange] = useState('7d')
  const [severity, setSeverity] = useState('all')

  const datasets = useDatasetStore((state) => state.datasets)
  const activeDatasetId = useDatasetStore((state) => state.activeDatasetId)
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset)
  const loadDemoDataset = useDatasetStore((state) => state.loadDemoDataset)
  const isLoading = useDatasetStore((state) => state.isLoading)
  const error = useDatasetStore((state) => state.error)

  const activeDataset = datasets.find(
    (item) => item.metadata.id === activeDatasetId,
  ) ?? null

  const dataset = activeDataset?.metadata.isDemo
    ? 'demo'
    : activeDataset?.metadata.id ?? 'none'

  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    localStorage.getItem('noisehunt-theme') === 'light'
      ? 'light'
      : 'dark',
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('noisehunt-theme', theme)
  }, [theme])

  const pageTitle = navigation
    .flatMap((group) => [...group.items])
    .find((item) => item.id === activePage)?.label

  function handleThemeToggle() {
    setTheme((current) =>
      current === 'dark' ? 'light' : 'dark',
    )
  }

  function handleLaunch() {
    if (!activeDataset) {
      loadDemoDataset()
    }
    setLaunched(true)
  }

  function handleDatasetChange(value: string) {
    if (value === 'none') {
      setActiveDataset(null)
      return
    }

    if (value === 'demo') {
      const existingDemo = datasets.find(
        (item) => item.metadata.isDemo,
      )

      if (existingDemo) {
        setActiveDataset(existingDemo.metadata.id)
      } else {
        loadDemoDataset()
      }
      return
    }

    setActiveDataset(value)
    setTimeRange('all')
    setSeverity('all')
  }

  function handleLoadDemo() {
    loadDemoDataset()
    setTimeRange('7d')
    setSeverity('all')
    setActivePage('overview')
  }

  function handleImport() {
    setActivePage('data-import')
  }

  function handleImportDataset(result: ValidatedImportResult) {
    commitImportPreview(result, useDatasetStore.getState())
    // Show the complete imported dataset, including historical records.
    setTimeRange('all')
    setSeverity('all')
    setActivePage('overview')
  }

  if (!launched) {
    return <LandingPage onLaunch={handleLaunch} />
  }

  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
      />

      <main className="min-w-0 flex-1 overflow-x-hidden p-6">
        <header className="mb-6">
          <p className="mb-2 text-xs text-text-secondary">
            Workspace / {pageTitle}
          </p>

          <h1 className="text-2xl font-semibold">
            {pageTitle}
          </h1>

          <p className="mt-1 text-sm text-text-secondary">
            SIEM Alert Optimization & Detection Analytics
          </p>
        </header>

        {activePage === 'overview' ? (
          <div className="space-y-6">
            <Header
              dataset={dataset}
              timeRange={timeRange}
              severity={severity}
              theme={theme}
              onDatasetChange={handleDatasetChange}
              onTimeRangeChange={setTimeRange}
              onSeverityChange={setSeverity}
              onThemeToggle={handleThemeToggle}
              onLoadDemo={handleLoadDemo}
              onImport={handleImport}
            />

            {activeDataset ? (
              <OverviewPage
                key={activeDataset.metadata.id}
                timeRange={timeRange}
                severity={severity}
              />
            ) : (
              <section className="rounded-md border border-border bg-surface p-12 text-center">
                <h2 className="text-lg font-semibold">
                  {isLoading ? 'Loading Dataset...' : 'No Dataset Selected'}
                </h2>

                <p className="mt-2 text-sm text-text-secondary">
                  Import your SIEM alerts or load a demo dataset
                  to start analyzing.
                </p>

                {error && (
                  <p role="alert" className="mt-3 text-sm text-critical">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleLoadDemo}
                  disabled={isLoading}
                  className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Load Demo Data
                </button>
              </section>
            )}
          </div>
        ) : activePage !== 'data-import' ? (
          <section className="rounded-md border border-border bg-surface p-8">
            <p className="text-sm text-text-secondary">
              {pageTitle} module is under development.
            </p>
          </section>
        ) : null}

        {/* Keep the import draft mounted when navigating between modules. */}
        <div hidden={activePage !== 'data-import'}>
          <DataImportPage onImportDataset={handleImportDataset} />
        </div>
      </main>
    </div>
  )
}

export default App
