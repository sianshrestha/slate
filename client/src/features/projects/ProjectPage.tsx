/**
 * Page of one project.
 *
 * @packageDocumentation
 */
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router';
import { NotFoundPage } from '../../app/ErrorPages';
import { PageHeader } from '../../components/PageHeader';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { RequestError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { ProjectDialog } from './ProjectDialog';
import { useDeleteProject, useProject, useUpdateProject } from './useProjects';

/**
 * Title and logline with the actions to change or delete the project, and below them either the scenes
 * or the shoot days.
 *
 * @returns The page.
 */
export function ProjectPage() {
  const { projectId = '' } = useParams();
  const project = useProject(projectId);
  const update = useUpdateProject(projectId);
  const remove = useDeleteProject(projectId);
  const navigate = useNavigate();
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const close = () => {
    setOpen(null);
  };

  if (project.isPending) return <LoadingState label="Loading project" />;
  if (project.isError) {
    const { error } = project;
    if (error instanceof RequestError && error.code === 'NOT_FOUND') return <NotFoundPage />;
    return (
      <ErrorState
        title="The project could not be loaded"
        message={error.message}
        onRetry={() => void project.refetch()}
      />
    );
  }

  const { title, logline } = project.data;
  return (
    <>
      <Link
        to="/projects"
        className="inline-flex min-h-11 items-center rounded-sm text-accent-ink underline"
      >
        All projects
      </Link>
      <PageHeader title={title}>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              setOpen('edit');
            }}
          >
            Edit project
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setOpen('delete');
            }}
          >
            Delete project
          </Button>
        </div>
      </PageHeader>
      {logline !== null && (
        <p className="max-w-prose wrap-anywhere whitespace-pre-line text-text-secondary">
          {logline}
        </p>
      )}
      <nav aria-label="Project" className="mt-6 mb-6 flex gap-2 border-b">
        {[['.', 'Scenes and shots'] as const, ['days', 'Shoot days'] as const].map(
          ([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  '-mb-px flex min-h-11 items-center border-b-2 border-transparent px-2 text-button text-text-secondary hover:text-text',
                  isActive && 'border-accent text-text',
                )
              }
            >
              {label}
            </NavLink>
          ),
        )}
      </nav>
      <Outlet />
      {open === 'edit' && (
        <ProjectDialog
          project={project.data}
          onClose={close}
          onSave={async (values) => {
            await update.mutateAsync(values);
            close();
          }}
        />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title={`Delete “${title}”?`}
          action="Delete project"
          onClose={close}
          onConfirm={async () => {
            await remove.mutateAsync();
            await navigate('/projects', { replace: true });
          }}
        >
          Its scenes, shots and shoot days are deleted too. This cannot be undone.
        </ConfirmDialog>
      )}
    </>
  );
}
