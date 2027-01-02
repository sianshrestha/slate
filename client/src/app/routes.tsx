/**
 * Addresses of the app and the page behind each one.
 *
 * @packageDocumentation
 */
import { Navigate, type RouteObject } from 'react-router';
import { GuestOnly, RequireLogin } from '../features/auth/guards';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { CallSheetPage } from '../features/callsheet/CallSheetPage';
import { DayList } from '../features/days/DayList';
import { OnSetPage } from '../features/onset/OnSetPage';
import { ProjectPage } from '../features/projects/ProjectPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { SceneList } from '../features/scenes/SceneList';
import { DayPage } from '../features/schedule/DayPage';
import { AppShell } from './AppShell';
import { CrashPage, NotFoundPage } from './ErrorPages';

/** All routes. A separate list, so tests can open any address without a browser. */
export const routes: RouteObject[] = [
  {
    errorElement: <CrashPage />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
        ],
      },
      {
        element: <RequireLogin />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <Navigate to="/projects" replace /> },
              { path: 'projects', element: <ProjectsPage /> },
              {
                path: 'projects/:projectId',
                element: <ProjectPage />,
                children: [
                  { index: true, element: <SceneList /> },
                  { path: 'days', element: <DayList /> },
                ],
              },
              { path: 'projects/:projectId/days/:dayId', element: <DayPage /> },
              { path: 'projects/:projectId/days/:dayId/sheet', element: <CallSheetPage /> },
              { path: 'projects/:projectId/days/:dayId/onset', element: <OnSetPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
