import React from 'react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import ToastContainer from '../common/ToastContainer';
import AddTransactionModal from '../transactions/AddTransactionModal';
import DemoNotice from '../common/DemoNotice';

export default function Layout({ children }) {
  return (
    <div className="app-stage">
      <div className="app-shell">
        <Sidebar />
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
    </div>
  );
}
