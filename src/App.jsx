import React, { useState } from 'react';
import { EventProvider, useEvents } from './context/EventContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorBanner, ToastBanner } from './components/ui/StateViews';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { CollaborationRoomPage } from './pages/CollaborationRoomPage';
import { SchedulePage } from './pages/SchedulePage';
import { BudgetPage } from './pages/BudgetPage';
import { ChecklistPage } from './pages/ChecklistPage';
import { RiskCenterPage } from './pages/RiskCenterPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function AppRouter() {
  const { activePage, setActivePage, error, setError, toast } = useEvents();
  const [preselectedType, setPreselectedType] = useState(null);

  const handleSelectEventType = (typeId) => {
    setPreselectedType(typeId);
    setActivePage('create');
  };

  if (activePage === 'landing') {
    return (
      <>
        <LandingPage onSelectEventType={handleSelectEventType} />
        <ToastBanner toast={toast} />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'create':
        return <CreateEventPage preselectedType={preselectedType} />;
      case 'collaboration':
        return <CollaborationRoomPage />;
      case 'schedule':
        return <SchedulePage />;
      case 'budget':
        return <BudgetPage />;
      case 'checklist':
        return <ChecklistPage />;
      case 'risks':
        return <RiskCenterPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <AppShell>
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        {renderPage()}
      </AppShell>
      <ToastBanner toast={toast} />
    </>
  );
}

export default function App() {
  return (
    <EventProvider>
      <AppRouter />
    </EventProvider>
  );
}
