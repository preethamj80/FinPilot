import React from 'react';
import { Moon, Search, Sun } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useTheme } from '../../context/ThemeContext';
import NotificationIcon from '../common/NotificationIcon';

export default function Navbar() {
  const { user } = useAuth();
  const { notifications = [] } = useFinance();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  const pageTitle = {
    '/': 'Overview',
    '/transactions': 'Transactions',
    '/budgets': 'Budgets & Bills',
    '/coach': 'AI Money Coach',
    '/budget-optimizer': 'AI Budget Optimizer',
    '/simulator': 'Future Planner',
    '/insights': 'Smart Insights',
    '/settings': 'Settings',
  }[location.pathname] || 'FinPilot';

  const displayName = user?.full_name?.trim() || user?.username || 'FinPilot user';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  return (
    <header className="app-topbar" aria-label="FinPilot workspace header">
      <div className="topbar-heading">
        <h1>{pageTitle}</h1>
        <p>Personal finance, clearly in view.</p>
      </div>
      <div className="topbar-actions">
        <span className="topbar-icon" title="Search" aria-label="Search">
          <Search aria-hidden="true" />
        </span>
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          aria-pressed={theme === 'light'}
          className="topbar-icon-button"
        >
          {theme === 'dark' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
        </button>
        <NotificationIcon count={notifications?.length || 0} />
        <span className="topbar-avatar" aria-label={displayName} title={displayName}>{initials || 'FP'}</span>
      </div>
    </header>
  );
}
