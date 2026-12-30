import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from './helpers/api';
import { cologne, colognePlains, dayAnswer, sunday } from './helpers/days';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

const LIST = `/projects/${deutz.id}/days`;
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
const setTime = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const placeField = () => screen.getByRole('combobox', { name: 'Place for sun and weather' });

/**
 * Lets the API find two towns called Cologne.
 *
 * @returns What was searched so far.
 */
function placesAnswer(): string[] {
  const searched: string[] = [];
  api.use(
    http.get('/api/places', ({ request }) => {
      const query = new URL(request.url).searchParams.get('q') ?? '';
      searched.push(query);
      return HttpResponse.json(query.startsWith('Col') ? [cologne, colognePlains] : []);
    }),
  );
  return searched;
}

beforeEach(() => {
  loggedInAs(mira);
  projectsAnswer(deutz);
});

describe('list of shoot days', () => {
  it('T-UI-30 is reached from the project and leads to the day', async () => {
    dayAnswer('4A', '4B');
    const router = renderApp(`/projects/${deutz.id}`);
    await userEvent.click(await screen.findByRole('link', { name: 'Shoot days' }));
    const link = await screen.findByRole('link', { name: 'Sun 13 Dec' });
    expect(link.closest('li')).toHaveTextContent(
      'Sun 13 DecDeutz station, main entranceCall 08:002 shots',
    );
    await userEvent.click(link);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Sun 13 Dec');
    expect(router.state.location.pathname).toBe(`${LIST}/${sunday.id}`);
  });

  it('T-UI-31 says what to do without a day', async () => {
    api.use(http.get('/api/projects/:id/days', () => HttpResponse.json([])));
    renderApp(LIST);
    expect(await screen.findByText('No shoot days yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Add shoot day' })).toHaveLength(1);
  });
});

describe('dialog for a shoot day', () => {
  it('T-UI-32 adds a day with a place from the search and opens it', async () => {
    const calls = dayAnswer();
    api.use(http.get('/api/projects/:id/days', () => HttpResponse.json([])));
    const searched = placesAnswer();
    const router = renderApp(LIST);
    await click('Add shoot day');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-01-05' } });
    await userEvent.type(screen.getByLabelText('Meeting point'), 'Kiosk');
    await userEvent.type(placeField(), 'Cologne');
    expect(
      await screen.findByRole('option', { name: 'Cologne, Minnesota, United States' }),
    ).toBeInTheDocument();
    // One search for the whole word, not one for each letter.
    expect(searched).toEqual(['Cologne']);
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{Enter}');
    expect(placeField()).toHaveValue('Cologne, North Rhine-Westphalia, Germany');
    expect(calls).toEqual([]);
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Add shoot day' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`${LIST}/${sunday.id}`));
    expect(calls).toEqual([
      [
        `POST ${LIST}`,
        {
          date: '2027-01-05',
          callTime: '08:00',
          shootingStarts: '09:00',
          plannedWrap: null,
          locationLabel: 'Kiosk',
          place: {
            name: 'Cologne, North Rhine-Westphalia, Germany',
            latitude: cologne.latitude,
            longitude: cologne.longitude,
            timezone: 'Europe/Berlin',
          },
        },
      ],
    ]);
  });

  it('T-UI-33 does not accept a place that is only typed', async () => {
    const calls = dayAnswer();
    placesAnswer();
    renderApp(`${LIST}/${sunday.id}`);
    await click('Edit day');
    expect(placeField()).toHaveValue('Cologne');
    await userEvent.type(placeField(), ' Süd');
    expect(await screen.findByText('Searching …')).toBeInTheDocument();
    await click('Save changes');
    await waitFor(() => expect(placeField()).toHaveAccessibleDescription(/Choose a place\./));
    expect(calls).toEqual([]);
  });

  it('T-UI-34 chooses with the mouse, and says when nothing is found', async () => {
    dayAnswer();
    placesAnswer();
    renderApp(`${LIST}/${sunday.id}`);
    await click('Edit day');
    await userEvent.clear(placeField());
    await userEvent.type(placeField(), 'Xyz');
    expect(await screen.findByText('No place found. Try the nearest town.')).toBeInTheDocument();
    await userEvent.clear(placeField());
    await userEvent.type(placeField(), 'Col');
    await userEvent.click(await screen.findByRole('option', { name: /Minnesota/ }));
    expect(placeField()).toHaveValue('Cologne, Minnesota, United States');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('T-UI-35 starts a further day with the values of the last one', async () => {
    dayAnswer();
    renderApp(LIST);
    await click('Add shoot day');
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-14');
    expect(screen.getByLabelText('Meeting point')).toHaveValue('Deutz station, main entrance');
    expect(placeField()).toHaveValue('Cologne');
  });

  it('T-UI-36 refuses a start before the call, and shows a changed day', async () => {
    const calls = dayAnswer('4A');
    renderApp(`${LIST}/${sunday.id}`);
    await click('Edit day');
    setTime('Shooting starts', '07:30');
    await click('Save changes');
    await waitFor(() =>
      expect(screen.getByLabelText('Shooting starts')).toHaveAccessibleDescription(
        'Shooting cannot start before the call time.',
      ),
    );
    expect(calls).toEqual([]);
    setTime('Shooting starts', '11:00');
    setTime('Planned wrap (optional)', '');
    await click('Save changes');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls[0]?.[1]).toMatchObject({ shootingStarts: '11:00', plannedWrap: null });
    expect(screen.getByText(/wrap ≈/)).toHaveTextContent('1 shot · 30 min · wrap ≈ 11:30');
    expect(screen.queryByText('Planned wrap')).not.toBeInTheDocument();
  });

  it('T-UI-37 deletes a day after a question', async () => {
    const calls = dayAnswer('4A');
    const router = renderApp(`${LIST}/${sunday.id}`);
    await click('Delete day');
    expect(calls).toEqual([]);
    const buttons = screen.getAllByRole('button', { name: 'Delete day' });
    await userEvent.click(buttons.at(-1) as HTMLElement);
    expect(await screen.findByText('No shoot days yet')).toBeInTheDocument();
    expect(calls).toEqual([[`DELETE /days/${sunday.id}`, undefined]]);
    expect(router.state.location.pathname).toBe(LIST);
  });

  it('T-UI-38 shows "not found" for an unknown day', async () => {
    dayAnswer();
    renderApp(`${LIST}/00000000-0000-4000-8000-0000000000ff`);
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});
