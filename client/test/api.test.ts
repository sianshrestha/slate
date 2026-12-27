import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { request, RequestError } from '../src/lib/api';
import { api } from './helpers/api';

const thing = z.object({ name: z.string() });

// Runs a call that must fail and returns its error.
async function failure(call: Promise<unknown>): Promise<RequestError> {
  const error = await call.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  if (!(error instanceof RequestError)) throw new Error('Expected a RequestError.');
  return error;
}

describe('request', () => {
  it('returns the checked answer', async () => {
    api.use(http.get('/api/thing', () => HttpResponse.json({ name: 'Slate', secret: 1 })));
    await expect(request('/thing', thing)).resolves.toEqual({ name: 'Slate' });
  });

  it('sends data as JSON and accepts an empty answer', async () => {
    let received: unknown;
    api.use(
      http.patch('/api/thing', async ({ request: sent }) => {
        received = [sent.headers.get('content-type'), await sent.json()];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await request('/thing', z.undefined(), { method: 'PATCH', body: { name: 'New' } });
    expect(received).toEqual(['application/json', { name: 'New' }]);
  });

  it('passes on code, message and invalid fields of a refusal', async () => {
    const details = [{ path: 'title', message: 'Enter a title.' }];
    api.use(
      http.post('/api/thing', () =>
        HttpResponse.json(
          { error: { code: 'VALIDATION_FAILED', message: 'Check your entries.', details } },
          { status: 400 },
        ),
      ),
    );
    const error = await failure(request('/thing', thing, { method: 'POST', body: {} }));
    expect(error).toMatchObject({
      code: 'VALIDATION_FAILED',
      status: 400,
      message: 'Check your entries.',
      details,
    });
  });

  it('gives a neutral message when a proxy answers with its own error page', async () => {
    api.use(http.get('/api/thing', () => HttpResponse.html('<h1>nginx</h1>', { status: 502 })));
    const error = await failure(request('/thing', thing));
    expect(error).toMatchObject({ code: 'INTERNAL', status: 502 });
    expect(error.message).not.toContain('nginx');
  });

  it('rejects an answer of the wrong shape', async () => {
    api.use(http.get('/api/thing', () => HttpResponse.json({ name: 7 })));
    expect((await failure(request('/thing', thing))).code).toBe('INVALID_RESPONSE');
  });

  it('says so when Slate cannot be reached', async () => {
    api.use(http.get('/api/thing', () => HttpResponse.error()));
    expect(await failure(request('/thing', thing))).toMatchObject({ code: 'NETWORK', status: 0 });
  });

  it('does not report a cancelled call as a network problem', async () => {
    api.use(
      http.get('/api/thing', async () => {
        await delay('infinite');
      }),
    );
    const controller = new AbortController();
    const call = request('/thing', thing, { signal: controller.signal });
    controller.abort();
    await expect(call).rejects.toMatchObject({ name: 'AbortError' });
  });
});
