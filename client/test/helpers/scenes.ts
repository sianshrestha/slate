/** Scenes and shots as the API returns them. */
import { compareSlateCodes, type SceneWithShots } from '@slate/shared';
import { http, HttpResponse } from 'msw';
import { api } from './api';
import { deutz } from './projects';

const ID = '00000000-0000-4000-8000-0000000000';

export const riverside: SceneWithShots = {
  id: `${ID}04`,
  projectId: deutz.id,
  number: '4',
  setting: 'EXT',
  timeOfDay: 'DAY',
  locationName: 'Rheinboulevard',
  synopsis: 'They sit down by the river.',
  shots: [
    {
      id: `${ID}4a`,
      sceneId: `${ID}04`,
      code: '4A',
      size: 'WS',
      lensMm: 24,
      movement: 'STATIC',
      estMinutes: 30,
      notes: 'Skyline in the back',
      status: 'DONE',
      doneAt: '2026-12-13T08:30:00.000Z',
      scheduledOn: { dayId: `${ID}d1`, date: '2026-12-13' },
    },
    {
      id: `${ID}4b`,
      sceneId: `${ID}04`,
      code: '4B',
      size: 'INSERT',
      lensMm: null,
      movement: 'HANDHELD',
      estMinutes: 15,
      notes: null,
      status: 'PLANNED',
      doneAt: null,
      scheduledOn: null,
    },
  ],
};

/**
 * Lets the API keep the scenes of the project "Last Train to Deutz" and record what it is sent.
 *
 * @param initial - The scenes at the start.
 * @returns The requests so far, e.g. `['DELETE /shots/…', undefined]`.
 */
export function scenesAnswer(...initial: SceneWithShots[]): [string, unknown][] {
  let scenes = initial;
  let created = 0;
  const calls: [string, unknown][] = [];
  const record = async (request: Request) => {
    const text = await request.text();
    const body = text === '' ? undefined : (JSON.parse(text) as Record<string, unknown>);
    calls.push([`${request.method} ${new URL(request.url).pathname.slice(4)}`, body]);
    return body;
  };
  const newId = () => `${ID}f${++created}`;
  const update = (change: (scene: SceneWithShots) => SceneWithShots) => {
    scenes = scenes.map(change);
  };

  api.use(
    http.get('/api/projects/:id/scenes', () => HttpResponse.json(scenes)),
    http.post('/api/projects/:id/scenes', async ({ request }) => {
      const body = (await record(request)) as unknown as SceneWithShots;
      const scene = { ...body, id: newId(), projectId: deutz.id, shots: [] };
      scenes = [...scenes, scene].sort((a, b) => compareSlateCodes(a.number, b.number));
      return HttpResponse.json(scene, { status: 201 });
    }),
    http.patch('/api/scenes/:id', async ({ request, params }) => {
      const body = await record(request);
      update((scene) => (scene.id === params.id ? { ...scene, ...body } : scene));
      return HttpResponse.json(scenes.find((scene) => scene.id === params.id));
    }),
    http.delete('/api/scenes/:id', async ({ request, params }) => {
      await record(request);
      scenes = scenes.filter((scene) => scene.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('/api/scenes/:id/shots', async ({ request, params }) => {
      const body = (await record(request)) as unknown as SceneWithShots['shots'][number];
      const shot = {
        ...body,
        id: newId(),
        sceneId: String(params.id),
        doneAt: null,
        scheduledOn: null,
      };
      update((scene) =>
        scene.id === params.id ? { ...scene, shots: [...scene.shots, shot] } : scene,
      );
      return HttpResponse.json(shot, { status: 201 });
    }),
    http.patch('/api/shots/:id', async ({ request, params }) => {
      const body = await record(request);
      update((scene) => ({
        ...scene,
        shots: scene.shots.map((shot) => (shot.id === params.id ? { ...shot, ...body } : shot)),
      }));
      const changed = scenes.flatMap((scene) => scene.shots).find((shot) => shot.id === params.id);
      return HttpResponse.json(changed);
    }),
    http.delete('/api/shots/:id', async ({ request, params }) => {
      await record(request);
      update((scene) => ({
        ...scene,
        shots: scene.shots.filter((shot) => shot.id !== params.id),
      }));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return calls;
}
