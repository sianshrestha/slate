/**
 * Start page: the user's projects.
 *
 * @packageDocumentation
 */
import type { ProjectSummary } from '@slate/shared';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { useProjects } from './useProjects';

/**
 * The list of projects, or what stands in for it while there is none.
 *
 * @returns The page.
 */
export function ProjectsPage() {
  const projects = useProjects();
  return (
    <>
      <PageHeader title="Projects" />
      {projects.isPending ? (
        <LoadingState label="Loading projects" />
      ) : projects.isError ? (
        <ErrorState
          title="Projects could not be loaded"
          message={projects.error.message}
          onRetry={() => void projects.refetch()}
        />
      ) : projects.data.length === 0 ? (
        <EmptyState title="No projects yet">Plan your first shoot.</EmptyState>
      ) : (
        <ProjectList projects={projects.data} />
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
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {props.projects.map((project) => (
        <li key={project.id} className="rounded-md border bg-surface p-4 shadow-card">
          <h2 className="text-h3 wrap-anywhere">{project.title}</h2>
          {project.logline !== null && (
            <p className="mt-1 line-clamp-3 wrap-anywhere text-text-secondary">{project.logline}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
