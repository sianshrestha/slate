/**
 * Addresses of the app and the page behind each one.
 *
 * @packageDocumentation
 */
import { Navigate, type RouteObject } from 'react-router';
import { ProjectPage } from '../features/projects/ProjectPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { AppShell } from './AppShell';
import { CrashPage, NotFoundPage } from './ErrorPages';

/** All routes. A separate list, so tests can open any address without a browser. */
export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <CrashPage />,
    children: [
      { index: true, element: <Navigate to="/projects" replace /> },
      { path: 'projects', element: <ProjectsPage /> },
      { path: 'projects/:projectId', element: <ProjectPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
