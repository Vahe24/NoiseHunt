
import {
  LayoutDashboard,
  FileUp,
  Activity,
  ListFilter,
  SlidersHorizontal,
  Users,
  FileChartColumn,
  Settings,
} from 'lucide-react'

export const navigation = [
  {
    label: 'WORKSPACE',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        icon: LayoutDashboard,
      },
      {
        id: 'data-import',
        label: 'Data Import',
        icon: FileUp,
      },
    ],
  },
  {
    label: 'ANALYTICS',
    items: [
      {
        id: 'alert-analytics',
        label: 'Alert Analytics',
        icon: Activity,
      },
      {
        id: 'rule-analytics',
        label: 'Rule Analytics',
        icon: ListFilter,
      },
    ],
  },
  {
    label: 'OPTIMIZATION',
    items: [
      {
        id: 'optimization',
        label: 'Optimization Lab',
        icon: SlidersHorizontal,
      },
      {
        id: 'workload',
        label: 'SOC Workload',
        icon: Users,
      },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      {
        id: 'reports',
        label: 'Reports',
        icon: FileChartColumn,
      },
      {
        id: 'settings',
        label: 'Settings',
        icon: Settings,
      },
    ],
  },
] as const

export type PageId =
  (typeof navigation)[number]['items'][number]['id']
