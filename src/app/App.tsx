import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { AppRoutes } from '@/app/router';
import { MaintenanceOverlay } from '@/components/common/MaintenanceOverlay';

export function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <MaintenanceOverlay />
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;
