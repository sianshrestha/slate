/**
 * Contracts of the project endpoints.
 *
 * @packageDocumentation
 */
import { z } from 'zod';
import { optionalText, patchOf, requiredText } from './text.js';

const projectFields = z.object({
  title: requiredText(120, 'Enter a title.'),
  logline: optionalText(500),
});

/** Body of `POST /api/projects`. */
export const createProjectSchema = projectFields.partial({ logline: true });

/** Body of `PATCH /api/projects/:projectId`. Fields that are left out keep their value. */
export const updateProjectSchema = patchOf(projectFields);

/** A project as the API returns it. */
export const projectSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  logline: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

/** An entry of the project list. */
export const projectSummarySchema = projectSchema.extend({
  /** Number of shots in all scenes of the project. */
  shotCount: z.int().nonnegative(),
  /** Date of the next shoot day, today included; `null` if none is planned. */
  nextShootDate: z.iso.date().nullable(),
});

/** Validated data of a new project. */
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
/** Validated changes to a project. */
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
/** A project as the API returns it. */
export type Project = z.infer<typeof projectSchema>;
/** An entry of the project list. */
export type ProjectSummary = z.infer<typeof projectSummarySchema>;
