import { DEMO_LOGIN } from '@slate/shared';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, heldAnswer } from './helpers/api';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira, refused } from './helpers/session';

// Answers a call with an error of the API.
const failWith = (status: number, code: string, message: string, details?: object[]) => () =>
  HttpResponse.json({ error: { code, message, details } }, { status });

async function fillLogin() {
  await userEvent.type(await screen.findByLabelText('E-mail'), 'mira@slate.test');
  await userEvent.type(screen.getByLabelText('Password'), 'correct horse');
}

describe('login', () => {
  it('T-UI-11 leads from a private page to the login and back to that page', async () => {
    loggedInAs(null);
    projectsAnswer(deutz);
    let sent: unknown;
    api.use(
      http.post('/api/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(mira);
      }),
    );
    const router = renderApp(`/projects/${deutz.id}`);
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');

    await fillLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: deutz.title })).toBeVisible();
    expect(router.state.location.pathname).toBe(`/projects/${deutz.id}`);
    expect(screen.getByText('Mira')).toBeInTheDocument();
    expect(sent).toEqual({ email: 'mira@slate.test', password: 'correct horse' });
  });

  it('checks the form before it is sent', async () => {
    loggedInAs(null);
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('E-mail'), 'mira');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    const email = screen.getByLabelText('E-mail');
    await waitFor(() => expect(email).toBeInvalid());
    expect(email).toHaveAccessibleDescription('Enter a valid e-mail address.');
    expect(email).toHaveFocus();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
  });

  it('T-UI-12 shows the reason of a refusal and keeps the entries', async () => {
    loggedInAs(null);
    const message = 'E-mail address or password is incorrect.';
    api.use(http.post('/api/auth/login', failWith(401, 'UNAUTHENTICATED', message)));
    renderApp('/login');
    await fillLogin();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('E-mail')).toHaveValue('mira@slate.test');
  });

  it('sends the form once, however often it is submitted', async () => {
    loggedInAs(null);
    let calls = 0;
    const held = heldAnswer();
    api.use(
      http.post('/api/auth/login', async () => {
        calls += 1;
        await held.answer;
        return refused();
      }),
    );
    renderApp('/login');
    await fillLogin();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Enter}');
    held.release();
    await screen.findByRole('alert');
    expect(calls).toBe(1);
  });

  it('shows and hides the password', async () => {
    loggedInAs(null);
    renderApp('/login');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('is skipped by users who are logged in', async () => {
    loggedInAs(mira);
    projectsAnswer(deutz);
    renderApp('/login');
    expect(await screen.findByText(deutz.title)).toBeVisible();
  });
});

describe('demo account', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('T-UI-92 is shown and opened with one click', async () => {
    loggedInAs(null);
    projectsAnswer(deutz);
    let sent: unknown;
    api.use(
      http.post('/api/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(mira);
      }),
    );
    renderApp('/login');
    expect(await screen.findByText(DEMO_LOGIN.password)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Log in to the demo' }));
    expect(await screen.findByText(deutz.title)).toBeVisible();
    expect(sent).toEqual(DEMO_LOGIN);
  });

  it.each([
    ['not offered by an ordinary build', undefined, 0],
    ['offered by a build for the demo', 'true', 1],
  ])('T-UI-93 is %s', async (_case, flag, expected) => {
    loggedInAs(null);
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_DEMO_LOGIN', flag);
    renderApp('/login');
    await screen.findByLabelText('E-mail');
    expect(screen.queryAllByText('Just looking?')).toHaveLength(expected);
  });
});

describe('registration', () => {
  async function register() {
    await userEvent.type(await screen.findByLabelText('Name'), 'Mira');
    await userEvent.type(screen.getByLabelText('E-mail'), 'mira@slate.test');
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  }

  it('T-UI-13 creates an account and opens the projects', async () => {
    loggedInAs(null);
    projectsAnswer();
    api.use(http.post('/api/auth/register', () => HttpResponse.json(mira, { status: 201 })));
    renderApp('/login');
    await userEvent.click(await screen.findByRole('link', { name: 'Create an account' }));
    await register();
    expect(await screen.findByText('No projects yet')).toBeVisible();
  });

  it('T-UI-14 says beside the address that it is taken', async () => {
    loggedInAs(null);
    const message = 'An account with this e-mail address already exists.';
    api.use(http.post('/api/auth/register', failWith(409, 'CONFLICT', message)));
    renderApp('/register');
    await register();
    const email = screen.getByLabelText('E-mail');
    await waitFor(() => expect(email).toHaveAccessibleDescription(message));
    expect(email).toHaveFocus();
  });

  it('shows what only the server found beside the field', async () => {
    loggedInAs(null);
    const details = [{ path: 'displayName', message: 'Remove the invalid character.' }];
    api.use(http.post('/api/auth/register', failWith(400, 'VALIDATION_FAILED', 'Check.', details)));
    renderApp('/register');
    await register();
    await waitFor(() =>
      expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(
        'Remove the invalid character.',
      ),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('end of the login', () => {
  it('T-UI-15 logs out and forgets the data of the user', async () => {
    loggedInAs(mira);
    projectsAnswer(deutz);
    api.use(http.post('/api/auth/logout', () => new HttpResponse(null, { status: 204 })));
    renderApp('/projects');
    await screen.findByText(deutz.title);
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible();

    // The next user on this device must not see the old list, not even while the new one loads.
    api.use(
      http.post('/api/auth/login', () => HttpResponse.json({ ...mira, displayName: 'Jonas' })),
      http.get('/api/projects', async () => {
        await delay('infinite');
      }),
    );
    await fillLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Loading projects')).toBeInTheDocument();
    expect(screen.queryByText(deutz.title)).not.toBeInTheDocument();
  });

  it('T-UI-16 asks to log in again when the session has expired', async () => {
    loggedInAs(mira);
    api.use(http.get('/api/projects', refused));
    renderApp('/projects');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  it('does not mistake a server that is down for a logout', async () => {
    api.use(http.get('/api/auth/me', () => HttpResponse.error()));
    renderApp('/projects');
    expect(await screen.findByRole('alert')).toHaveTextContent('Slate cannot be reached.');
    expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument();
  });
});
