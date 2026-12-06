
export function getChartTheme() {
  const styles = getComputedStyle(document.documentElement)

  function token(name: string) {
    return styles.getPropertyValue(name).trim()
  }

  const isLight =
    document.documentElement.getAttribute('data-theme') === 'light'

  return {
    isLight,

    background: token('--nh-background'),
    surface: token('--nh-surface'),
    surfaceHover: token('--nh-surface-hover'),
    sidebar: token('--nh-sidebar'),
    border: token('--nh-border'),

    primary: token('--nh-primary'),
    textPrimary: token('--nh-text-primary'),
    textSecondary: token('--nh-text-secondary'),

    critical: token('--nh-critical'),
    high: token('--nh-high'),
    medium: token('--nh-medium'),
    low: token('--nh-low'),
    info: token('--nh-info'),
    success: token('--nh-success'),

    chartArea: isLight
      ? 'rgba(124, 58, 237, 0.08)'
      : 'rgba(139, 92, 246, 0.10)',

    zoomFiller: isLight
      ? 'rgba(124, 58, 237, 0.12)'
      : 'rgba(139, 92, 246, 0.15)',

    zoomBackground: isLight
      ? '#eef0f5'
      : '#14151b',

    zoomDataLine: isLight
      ? '#a78bfa'
      : '#55516e',

    zoomDataArea: isLight
      ? '#ddd6fe'
      : '#343047',
  }
}
