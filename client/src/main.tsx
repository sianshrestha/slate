/**
 * Entry point: starts the app in the browser.
 *
 * @packageDocumentation
 */
// First, because it must run before the schemas are created.
import './lib/zodConfig';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './app/routes';
import { createQueryClient } from './lib/queryClient';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no element with the ID "root".');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </QueryClientProvider>
  </StrictMode>,
);
