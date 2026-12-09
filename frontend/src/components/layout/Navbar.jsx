import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CircleDollarSign,
  GitFork,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../common/BrandLogo';
import NotificationIcon from '../common/NotificationIcon';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/transactions', label: 'Transactions', icon: CircleDollarSign },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/cashflow', label: 'Cashflow', icon: GitFork },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { notifications = [], openSettings, setTxSearchPrefill, notify } = useFinance();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const avatarRef = useRef(null);
  const searchRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (avatarRef.current && !avatarRef.current.contains(event.target)) {
        setAvatarMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const displayName = user?.full_name?.trim() || user?.username || 'FinPilot user';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    setAvatarMenuOpen(false);
    await logout();
    notify('You have been logged out safely.', 'success');
  };

  const handleQuickSearchSubmit = (event) => {
    event.preventDefault();
    setTxSearchPrefill(quickSearch.trim());
    setSearchOpen(false);
    navigate('/transactions');
  };

  const unreadAlerts = notifications.length > 0
    ? notifications
    : [
        {
          id: 'default-info',
          title: 'Monthly ledger active',
          body: 'Your transactions, analytics, and cashflow forecast are synced.',
        },
      ];

  return (
    <header className="relative z-30">
      <div className="app-topbar" aria-label="FinPilot navigation bar">
        <NavLink to="/" end className="topbar-brand" aria-label="FinPilot Dashboard">
          <BrandLogo size={36} variant="circle" />
          <span className="topbar-brand__name">FinPilot</span>
        </NavLink>

        <nav className="topbar-nav" aria-label="Primary pages">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `topbar-nav-link${isActive ? ' is-active' : ''}`}
              >
                <Icon aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="topbar-actions">
          {/* Quick Search */}
          <div className="relative" ref={searchRef}>
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setNotifOpen(false);
                setAvatarMenuOpen(false);
              }}
              className="topbar-glass-button"
              aria-label="Search transactions"
              aria-expanded={searchOpen}
              title="Search transactions"
            >
              <Search aria-hidden="true" />
            </button>

            {searchOpen && (
              <form onSubmit={handleQuickSearchSubmit} className="topbar-dropdown min-w-[270px] p-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
                  Search Ledger
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Merchant, category, note…"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--color-border)] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
                  >
                    Go
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-pressed={theme === 'dark'}
            className="topbar-glass-button"
          >
            {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>

          {/* Notifications Bell */}
          <div className="relative" ref={notifRef}>
            <NotificationIcon
              count={notifications.length}
              isOpen={notifOpen}
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setSearchOpen(false);
                setAvatarMenuOpen(false);
              }}
            />

            {notifOpen && (
              <div className="topbar-dropdown min-w-[280px] p-3" role="region" aria-label="Notifications">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--color-border)]">
                  <strong className="text-xs font-bold text-[var(--color-text-primary)]">Notifications</strong>
                  <span className="text-[11px] text-[var(--color-text-secondary)]">
                    {notifications.length > 0 ? `${notifications.length} alerts` : 'Up to date'}
                  </span>
                </div>
                <ul className="space-y-2 max-h-60 overflow-y-auto m-0 p-0 list-none">
                  {unreadAlerts.map((item, idx) => (
                    <li
                      key={item.id || idx}
                      className="p-2.5 rounded-xl bg-[var(--surface-raised)] text-xs"
                    >
                      <strong className="block text-[var(--color-text-primary)]">
                        {item.title || 'Finance update'}
                      </strong>
                      <span className="block text-[var(--color-text-secondary)] mt-0.5 leading-snug">
                        {item.body || item.message || String(item)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Avatar Dropdown (Settings + Theme + Logout) */}
          <div className="relative" ref={avatarRef}>
            <button
              type="button"
              onClick={() => {
                setAvatarMenuOpen((prev) => !prev);
                setSearchOpen(false);
                setNotifOpen(false);
              }}
              className="topbar-avatar-button"
              aria-label="Account menu"
              aria-expanded={avatarMenuOpen}
              aria-haspopup="menu"
              title={displayName}
            >
              {initials || 'FP'}
            </button>

            {avatarMenuOpen && (
              <div className="topbar-dropdown" role="menu" aria-label="User menu">
                <div className="topbar-dropdown-header">
                  <strong>{displayName}</strong>
                  <small>{user?.is_demo ? 'Demo session' : user?.email || 'FinPilot Account'}</small>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAvatarMenuOpen(false);
                    openSettings();
                  }}
                  className="topbar-dropdown-item"
                >
                  <Settings aria-hidden="true" />
                  <span>Settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    toggleTheme();
                    setAvatarMenuOpen(false);
                  }}
                  className="topbar-dropdown-item"
                >
                  {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
                  <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                </button>

                <div className="my-1.5 border-t border-[var(--color-border)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="topbar-dropdown-item is-danger"
                >
                  <LogOut aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile Drawer Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="topbar-glass-button topbar-mobile-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Collapsed Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav className="topbar-mobile-drawer" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `topbar-nav-link${isActive ? ' is-active' : ''}`}
              >
                <Icon aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}
    </header>
  );
}
