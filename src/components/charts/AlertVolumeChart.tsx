
import { useEffect, useState } from 'react'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import { getChartTheme } from '../../utils/chartTheme'

interface AlertVolumeChartProps {
  data: {
    date: string
    alerts: number
  }[]
}

export default function AlertVolumeChart({
  data,
}: AlertVolumeChartProps) {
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

  const option: EChartsOption = {
    backgroundColor: 'transparent',

    textStyle: {
      fontFamily: 'IBM Plex Sans',
      color: colors.textSecondary,
    },

    tooltip: {
      trigger: 'axis',
      renderMode: 'richText',
      backgroundColor: colors.surfaceHover,
      borderColor: colors.border,

      textStyle: {
        color: colors.textPrimary,
      },

      axisPointer: {
        type: 'line',
        lineStyle: {
          color: colors.textSecondary,
          type: 'dashed',
        },
      },
    },

    grid: {
      left: 55,
      right: 24,
      top: 25,
      bottom: 60,
    },

    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: data.map((item) => item.date),

      axisLine: {
        lineStyle: {
          color: colors.border,
        },
      },

      axisTick: {
        show: false,
      },

      axisLabel: {
        color: colors.textSecondary,
      },
    },

    yAxis: {
      type: 'value',
      min: 0,

      axisLabel: {
        color: colors.textSecondary,
      },

      splitLine: {
        lineStyle: {
          color: colors.border,
          type: 'dashed',
        },
      },
    },

    dataZoom: [
      {
        type: 'inside',
        start: 0,
        end: 100,
      },
      {
        type: 'slider',
        height: 18,
        bottom: 8,

        borderColor: colors.border,
        backgroundColor: colors.zoomBackground,
        fillerColor: colors.zoomFiller,

        handleStyle: {
          color: colors.primary,
          borderColor: colors.primary,
        },

        moveHandleStyle: {
          color: colors.textSecondary,
        },

        dataBackground: {
          lineStyle: {
            color: colors.zoomDataLine,
          },
          areaStyle: {
            color: colors.zoomDataArea,
          },
        },

        selectedDataBackground: {
          lineStyle: {
            color: colors.primary,
          },
          areaStyle: {
            color: colors.zoomDataArea,
          },
        },

        textStyle: {
          color: colors.textSecondary,
        },
      },
    ],

    series: [
      {
        name: 'Alerts',
        type: 'line',
        data: data.map((item) => item.alerts),

        smooth: false,
        symbol: 'circle',
        symbolSize: 6,

        lineStyle: {
          color: colors.primary,
          width: 2,
        },

        itemStyle: {
          color: colors.primary,
        },

        areaStyle: {
          color: colors.chartArea,
        },
      },
    ],
  }

  return (
    <section className="flex h-full min-w-0 flex-col rounded-md border border-border bg-surface p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold">
          Alert Volume Over Time
        </h2>

        <p className="mt-1 text-xs text-text-secondary">
          Alert activity across the selected time range
        </p>
      </div>

      <ReactECharts
        option={option}
        style={{ height: 300, width: '100%' }}
        notMerge={true}
      />
    </section>
  )
}
