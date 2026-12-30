import { describe, expect, it } from 'vitest';
import {
  compareSlateCodes,
  createProjectSchema,
  createSceneSchema,
  createShotSchema,
  updateProjectSchema,
  updateShotSchema,
} from '../src/index.js';

const scene = { number: '4', setting: 'EXT', timeOfDay: 'DAY', locationName: 'Rheinboulevard' };
const shot = { code: '4A', size: 'WS', estMinutes: 30 };

describe('scene numbers and shot codes', () => {
  it.each([
    ['4a', '4A'],
    [' 12-b ', '12-B'],
    ['A4', 'A4'],
  ])('stores "%s" as "%s"', (input, stored) => {
    expect(createSceneSchema.parse({ ...scene, number: input }).number).toBe(stored);
    expect(createShotSchema.parse({ ...shot, code: input }).code).toBe(stored);
  });

  it.each(['', '  ', '-4', '4 A', '4ä', '12345678901'])('rejects "%s"', (input) => {
    expect(createShotSchema.safeParse({ ...shot, code: input }).success).toBe(false);
  });

  it('sorts them the way a crew reads them', () => {
    expect(['10', '4B', '4', '2', '4A', '10A'].sort(compareSlateCodes)).toEqual([
      '2',
      '4',
      '4A',
      '4B',
      '10',
      '10A',
    ]);
  });
});

describe('text fields', () => {
  it('stores an empty optional text as null', () => {
    expect(createProjectSchema.parse({ title: ' Deutz ', logline: '  ' })).toEqual({
      title: 'Deutz',
      logline: null,
    });
  });

  it('rejects NUL characters, which PostgreSQL cannot store', () => {
    expect(createProjectSchema.safeParse({ title: 'a\0b' }).success).toBe(false);
  });
});

describe('patches', () => {
  it('contain only the fields that were sent, without defaults', () => {
    expect(updateShotSchema.parse({ status: 'DONE' })).toEqual({ status: 'DONE' });
  });

  it.each([{}, { unknown: 1 }])('reject %o because nothing would change', (body) => {
    expect(updateProjectSchema.safeParse(body).success).toBe(false);
  });
});

describe('shot numbers', () => {
  it.each([
    ['estMinutes', 1, true],
    ['estMinutes', 480, true],
    ['estMinutes', 481, false],
    ['estMinutes', 1.5, false],
    ['estMinutes', '30', false],
    ['lensMm', null, true],
    ['lensMm', 0, false],
    ['lensMm', 2001, false],
  ])('%s = %o: accepted = %s', (field, value, accepted) => {
    expect(createShotSchema.safeParse({ ...shot, [field]: value }).success).toBe(accepted);
  });

  it.each([undefined, null, Number.NaN, 2.5, 481])('say what to enter instead of %o', (value) => {
    const result = createShotSchema.safeParse({ ...shot, estMinutes: value });
    expect(result.error?.issues[0]?.message).toBe('Enter 1 to 480 minutes.');
  });
});
