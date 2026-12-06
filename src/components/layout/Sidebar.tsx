
import { GitFork, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { navigation } from '../../app/navigation'
import type { PageId } from '../../app/navigation'

interface SidebarProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
  collapsed: boolean
  onToggle: () => void
}

export default function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggle,
}: SidebarProps) {
  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-border bg-sidebar transition-[width] duration-200 ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        {!collapsed && (
          <div className="text-xl font-bold tracking-tight">
            <span className="border-b-2 border-primary">N</span>
            oiseHunt
          </div>
        )}

        <button
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text-primary"
        >
          {collapsed ? (
            <PanelLeftOpen size={18} />
          ) : (
            <PanelLeftClose size={18} />
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {navigation.map((group) => (
          <div key={group.label} className="mb-6">
            {!collapsed && (
              <p className="mb-2 px-3 text-[10px] font-semibold tracking-widest text-text-secondary">
                {group.label}
              </p>
            )}

            {group.items.map((item) => {
              const Icon = item.icon
              const active = activePage === item.id

              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`mb-1 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? 'bg-primary/15 text-primary'
                      : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <a
          href="https://github.com/Vahe24/NoiseHunt"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="NoiseHunt on GitHub"
          className="flex items-center gap-3 text-sm text-text-secondary hover:text-text-primary"
        >
          <GitFork size={18} className="shrink-0" />
          {!collapsed && <span>GitHub Repository</span>}
        </a>

        {!collapsed && (
          <div className="mt-4 font-mono text-[10px] text-text-secondary">
            <p>Development Build</p>
            <p className="mt-1">Developed by Vahe24</p>
          </div>
        )}
      </div>
    </aside>
  )
}
