
import { useEffect, useState } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import { getChartTheme } from '../../utils/chartTheme'

interface SeverityChartProps {
  data: {
    name: string
    value: number
    color: string
  }[]
}

export default function SeverityChart({
  data,
}: SeverityChartProps) {
  const [colors, setColors] = useState(getChartTheme)

  useEffect(() => {
    const updateTheme = () => {
      setColors(getChartTheme())
    }

    const observer = new MutationObserver(updateTheme)

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    updateTheme()

    return () => observer.disconnect()
  }, [])

  const total = data.reduce(
    (sum, item) => sum + item.value,
    0,
  )

  const option: EChartsOption = {
    backgroundColor: 'transparent',

    textStyle: {
      fontFamily: 'IBM Plex Sans',
      color: colors.textSecondary,
    },

    tooltip: {
      trigger: 'item',
      renderMode: 'richText',
      formatter: '{b}: {c} alerts ({d}%)',

      backgroundColor: colors.surfaceHover,
      borderColor: colors.border,

      textStyle: {
        color: colors.textPrimary,
      },
    },

    title: {
      text: total.toLocaleString('en-US'),
      subtext: 'Total Alerts',
      left: 'center',
      top: '40%',

      textStyle: {
        color: colors.textPrimary,
        fontSize: 26,
        fontWeight: 600,
      },

      subtextStyle: {
        color: colors.textSecondary,
        fontSize: 12,
      },
    },

    series: [
      {
        name: 'Severity',
        type: 'pie',
        radius: ['65%', '85%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        stillShowZeroSum: false,

        itemStyle: {
          borderColor: colors.surface,
          borderWidth: 3,
          borderRadius: 4,
        },

        label: {
          show: false,
        },

        labelLine: {
          show: false,
        },

        emphasis: {
          scale: true,
          scaleSize: 6,
        },

        data: data.map((item) => ({
          name: item.name,
          value: item.value,

          itemStyle: {
            color: item.color,
          },
        })),
      },
    ],
  }

  return (
    <section className="flex h-full min-w-0 flex-col rounded-md border border-border bg-surface p-5">
      <div>
        <h2 className="text-base font-semibold">
          Severity Distribution
        </h2>

        <p className="mt-1 text-xs text-text-secondary">
          Alert breakdown by severity level
        </p>
      </div>

      <ReactECharts
        option={option}
        style={{ height: 210, width: '100%' }}
        notMerge={true}
      />

      <div className="space-y-2">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center gap-2 text-xs"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: item.color }}
            />

            <span className="flex-1 text-text-secondary">
              {item.name}
            </span>

            <span className="font-mono text-text-primary">
              {item.value.toLocaleString('en-US')}
            </span>

            <span className="w-12 text-right font-mono text-text-secondary">
              {total > 0
                ? ((item.value / total) * 100).toFixed(1)
                : '0.0'}%
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
