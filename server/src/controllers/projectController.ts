/**
 * HTTP side of the project endpoints.
 *
 * @packageDocumentation
 */
import type {
  CreateProjectInput,
  Project,
  ProjectSummary,
  UpdateProjectInput,
} from '@slate/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/requireAuth.js';
import type { ProjectService } from '../services/projectService.js';
import { idParam, type BodyRequest } from './http.js';

/** Handlers of the project endpoints. */
export interface ProjectController {
  /** `GET /projects` */
  list: (req: Request, res: Response<ProjectSummary[]>) => Promise<void>;
  /** `POST /projects` */
  create: (req: BodyRequest<CreateProjectInput>, res: Response<Project>) => Promise<void>;
  /** `GET /projects/:projectId` */
  get: (req: Request, res: Response<Project>) => Promise<void>;
  /** `PATCH /projects/:projectId` */
  update: (req: BodyRequest<UpdateProjectInput>, res: Response<Project>) => Promise<void>;
  /** `DELETE /projects/:projectId` */
  remove: (req: Request, res: Response) => Promise<void>;
}

/**
 * Creates the project controller.
 *
 * @param projects - Project service.
 * @returns The request handlers.
 */
export function createProjectController(projects: ProjectService): ProjectController {
  return {
    async list(req, res) {
      res.json(await projects.list(currentUserId(req)));
    },
    async create(req, res) {
      res.status(201).json(await projects.create(currentUserId(req), req.body));
    },
    async get(req, res) {
      res.json(await projects.get(currentUserId(req), idParam(req, 'projectId')));
    },
    async update(req, res) {
      res.json(await projects.update(currentUserId(req), idParam(req, 'projectId'), req.body));
    },
    async remove(req, res) {
      await projects.remove(currentUserId(req), idParam(req, 'projectId'));
      res.status(204).end();
    },
  };
}
