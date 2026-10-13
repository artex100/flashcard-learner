import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { SettingsProvider, useSettings } from './hooks/useSettings';
import { I18nProvider } from './i18n';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { NewProject } from './pages/NewProject';
import { ProjectPage } from './pages/ProjectPage';
import { ProjectEditor } from './pages/ProjectEditor';
import { StudyPage } from './pages/StudyPage';
import { ResultsPage } from './pages/ResultsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFound } from './pages/NotFound';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'projects/new', element: <NewProject /> },
      { path: 'projects/:id', element: <ProjectPage /> },
      { path: 'projects/:id/edit', element: <ProjectEditor /> },
      { path: 'projects/:id/study', element: <StudyPage /> },
      { path: 'projects/:id/results', element: <ResultsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

function Providers() {
  const { settings } = useSettings();
  return (
    <I18nProvider lang={settings.language}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </I18nProvider>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <Providers />
    </SettingsProvider>
  );
}
