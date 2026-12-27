/** The mocked API. A test adds the answers it needs with `api.use(...)`. */
import { setupServer } from 'msw/node';

export const api = setupServer();
