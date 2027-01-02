/**
 * Serves the built client, so browser and API share one address (ADR-0014).
 *
 * @packageDocumentation
 */
import express, { Router } from 'express';
import { join } from 'node:path';
import { NotFoundError } from '../errors.js';

/**
 * Creates the routes for the files of the client. Every other address answers with the start page,
 * because the client decides what to show there; that makes links to inner pages and reloading work.
 *
 * @param directory - Folder with the built client.
 * @returns Express router; mount it after the API.
 */
export function webApp(directory: string): Router {
  const router = Router();
  // The names of these files contain a hash of their content, so they never change.
  router.use(
    '/assets',
    express.static(join(directory, 'assets'), { immutable: true, maxAge: '1y', index: false }),
    () => {
      // After an update, an old page may ask for old files: the start page is no answer to that.
      throw new NotFoundError();
    },
  );
  // `no-cache` lets the browser keep the file, but makes it ask whether it is still current.
  const noCache = { 'Cache-Control': 'no-cache' };
  router.use(
    express.static(directory, { index: false, setHeaders: (res) => void res.set(noCache) }),
  );
  router.get('/{*path}', (_req, res) => {
    res.set(noCache).sendFile('index.html', { root: directory, cacheControl: false });
  });
  return router;
}
