/**
 * Start page: the user's projects.
 *
 * @packageDocumentation
 */
import type { ProjectSummary } from '@slate/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { countOf, formatDay } from '../../lib/format';
import { ProjectDialog } from './ProjectDialog';
import { useCreateProject, useProjects } from './useProjects';

/**
 * The list of projects, or what stands in for it while there is none.
 *
 * @returns The page.
 */
export function ProjectsPage() {
  const projects = useProjects();
  const create = useCreateProject();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  /**
   * The button to create a project, which has a different place on an empty page.
   *
   * @param className - Its place.
   * @returns The button.
   */
  const newProject = (className: string) => (
    <Button
      variant="primary"
      className={className}
      onClick={() => {
        setCreating(true);
      }}
    >
      <Plus aria-hidden="true" strokeWidth={1.75} className="size-5" />
      New project
    </Button>
  );

  return (
    <>
      <PageHeader title="Projects">
        {/* On phones it floats within reach of the thumb. */}
        {projects.data !== undefined &&
          projects.data.length > 0 &&
          newProject(
            'max-md:fixed max-md:right-4 max-md:bottom-4 max-md:z-10 max-md:shadow-dialog',
          )}
      </PageHeader>
      {projects.isPending ? (
        <LoadingState label="Loading projects" />
      ) : projects.isError ? (
        <ErrorState
          title="Projects could not be loaded"
          message={projects.error.message}
          onRetry={() => void projects.refetch()}
        />
      ) : projects.data.length === 0 ? (
        <EmptyState title="No projects yet">
          <p>Plan your first shoot.</p>
          {newProject('mt-4')}
        </EmptyState>
      ) : (
        <ProjectList projects={projects.data} />
      )}
      {creating && (
        <ProjectDialog
          onClose={() => {
            setCreating(false);
          }}
          onSave={async (values) => {
            const project = await create.mutateAsync(values);
            await navigate(`/projects/${project.id}`);
          }}
        />
      )}
    </>
  );
}

/**
 * Projects as cards: one column on phones, up to three on wide screens.
 *
 * @param props - The projects to show.
 * @param props.projects - Projects in the order of the API.
 * @returns The list.
 */
function ProjectList(props: { projects: ProjectSummary[] }) {
  return (
    <ul className="grid gap-4 max-md:pb-16 md:grid-cols-2 lg:grid-cols-3">
      {props.projects.map((project) => (
        <li
          key={project.id}
          className="relative flex flex-col rounded-md border bg-surface p-4 shadow-card transition-colors duration-150 ease-out hover:border-control-border"
        >
          <h2 className="text-h3 wrap-anywhere">
            {/* The link covers the card, but screen readers hear only the title. */}
            <Link to={`/projects/${project.id}`} className="after:absolute after:inset-0">
              {project.title}
            </Link>
          </h2>
          {project.logline !== null && (
            <p className="mt-1 line-clamp-3 wrap-anywhere text-text-secondary">{project.logline}</p>
          )}
          <p className="mt-auto pt-3 text-body-sm text-text-muted">
            {countOf(project.shotCount, 'shot')}
            {project.nextShootDate !== null && ` · Next shoot ${formatDay(project.nextShootDate)}`}
          </p>
        </li>
      ))}
    </ul>
  );
}
