import React from 'react';
import Navbar from './Navbar';
import ToastContainer from '../common/ToastContainer';
import AddTransactionModal from '../transactions/AddTransactionModal';
import SettingsModal from '../settings/SettingsModal';
import DemoNotice from '../common/DemoNotice';

export default function Layout({ children }) {
  return (
    <div className="app-stage">
      <div className="app-shell">
        <div className="app-gradient-band" aria-hidden="true" />
        <div className="app-content">
          <Navbar />
          <div className="app-demo-banner">
            <DemoNotice />
          </div>
          <main className="app-main">
            {children}
          </main>
        </div>
      </div>

      <ToastContainer />
      <AddTransactionModal />
      <SettingsModal />
    </div>
  );
}
