import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  Bot,
  Sparkles,
  SlidersHorizontal,
  LineChart,
  Settings,
  PlusCircle,
  LogOut,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../common/BrandLogo';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets & Bills', icon: PieChart },
  { to: '/coach', label: 'AI Money Coach', icon: Bot },
  { to: '/budget-optimizer', label: 'AI Budget Optimizer', icon: Sparkles },
  { to: '/simulator', label: 'Future Planner', icon: SlidersHorizontal },
  { to: '/insights', label: 'Smart Insights', icon: LineChart },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const { openAddTx, notify } = useFinance();
  const { user, logout } = useAuth();
  const displayName = user?.full_name?.trim() || user?.username || 'FinPilot user';
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();

  const handleLogout = async () => {
    await logout();
    notify('You have been logged out safely.', 'success');
  };

  return (
    <aside className="app-sidebar" aria-label="FinPilot sidebar">
      <NavLink to="/" end className="app-sidebar__brand" aria-label="FinPilot overview">
        <BrandLogo size={48} />
        <span className="app-sidebar__brand-copy">
          <span className="topbar-brand__name">
            FinPilot
            <span className="topbar-brand__badge">PRO</span>
          </span>
          <span className="topbar-brand__subtitle">Smart Finance Engine</span>
        </span>
      </NavLink>

      <button type="button" className="app-sidebar__quick-action" onClick={() => openAddTx()}>
        <PlusCircle aria-hidden="true" />
        <span>Add Transaction</span>
      </button>

      <nav className="app-sidebar__nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`}
            >
              <Icon className="sidebar-link__icon" aria-hidden="true" />
              <span>{item.label}</span>
              {(item.to === '/coach' || item.to === '/budget-optimizer') && (
                <span className="sidebar-link__badge" aria-label="AI feature">AI</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="app-sidebar__footer">
        <span className="app-sidebar__user-avatar" aria-hidden="true">{initials || 'FP'}</span>
        <span className="app-sidebar__user-copy">
          <strong>{displayName}</strong>
          <small>Secure Finance Vault</small>
        </span>
        <button type="button" className="topbar-icon-button" aria-label="Log out" title="Log out" onClick={handleLogout}>
          <LogOut aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
