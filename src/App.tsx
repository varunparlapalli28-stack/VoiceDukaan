import { MotionConfig } from 'framer-motion';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { VoiceProvider } from './context/VoiceContext';
import { CreditLedgerPage } from './pages/CreditLedgerPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { InventoryPage } from './pages/InventoryPage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesPage } from './pages/SalesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShowcasePage } from './pages/ShowcasePage';
import { VoiceAssistantPage } from './pages/VoiceAssistantPage';

function ActivePageView() {
  const { activePage } = useApp();

  switch (activePage) {
    case 'showcase':
      return <ShowcasePage />;
    case 'voice':
      return <VoiceAssistantPage />;
    case 'sales':
      return <SalesPage />;
    case 'expenses':
      return <ExpensesPage />;
    case 'credit':
      return <CreditLedgerPage />;
    case 'inventory':
      return <InventoryPage />;
    case 'reports':
      return <ReportsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'dashboard':
    default:
      return <DashboardPage />;
  }
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <VoiceProvider>
          <Layout>
            <ActivePageView />
          </Layout>
        </VoiceProvider>
      </AppProvider>
    </MotionConfig>
  );
}

export default App;
