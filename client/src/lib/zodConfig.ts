/**
 * Settings for Zod. Must be imported before any schema is created, so before `@slate/shared`.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

// Zod would otherwise try `new Function`, which the content security policy blocks and reports.
z.config({ jitless: true });
