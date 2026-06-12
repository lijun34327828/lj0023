import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Package,
  BarChart3,
  Zap,
  FileBarChart,
  RefreshCcw,
  Box,
} from 'lucide-react'

const navItems = [
  { path: '/', label: '数据总览', icon: LayoutDashboard },
  { path: '/inventory', label: '概率库存', icon: Package },
  { path: '/analysis', label: '多维分析', icon: BarChart3 },
  { path: '/activity', label: '活动效果', icon: Zap },
  { path: '/reports', label: '报表中心', icon: FileBarChart },
  { path: '/adjustment', label: '盘点修正', icon: RefreshCcw },
]

const pageNames: Record<string, string> = {
  '/': '数据总览仪表盘',
  '/inventory': '概率库存核算',
  '/analysis': '多维经营分析',
  '/activity': '活动效果分析',
  '/reports': '可视化报表中心',
  '/adjustment': '盘点与数据修正',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const currentName = pageNames[location.pathname] || '数据总览'

  return (
    <div className="flex h-screen bg-dark-900 overflow-hidden">
      <aside className="w-56 flex-shrink-0 bg-dark-800 border-r border-dark-600 flex flex-col">
        <div className="h-16 flex items-center px-5 border-b border-dark-600">
          <Box className="w-7 h-7 text-neon-green mr-2" />
          <div>
            <h1 className="text-sm font-bold text-neon-green leading-tight">潮玩盲盒</h1>
            <p className="text-[10px] text-gray-500 leading-tight">数据分析平台</p>
          </div>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto scrollbar-dark">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-neon-green/10 text-neon-green border border-neon-green/20'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-dark-700'
                }`
              }
              end={item.path === '/'}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-dark-600">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-dark-700 flex items-center justify-center text-neon-green text-xs font-bold">
              管
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-gray-300 truncate">运营管理员</p>
              <p className="text-[10px] text-gray-500">管理员</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 flex items-center justify-between px-6 border-b border-dark-600 bg-dark-800/50 backdrop-blur-sm flex-shrink-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-500">首页</span>
            <span className="text-gray-600">/</span>
            <span className="text-gray-200">{currentName}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs text-gray-500">
              {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })}
            </div>
            <div className="w-2 h-2 rounded-full bg-neon-green animate-pulse-neon" title="系统运行正常" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto scrollbar-dark p-6">
          {children}
        </div>
      </main>
    </div>
  )
}
