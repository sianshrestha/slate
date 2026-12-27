/**
 * Title of a page.
 *
 * @packageDocumentation
 */
import type { ReactNode } from 'react';

/** Properties of {@link PageHeader}. */
export interface PageHeaderProps {
  /** Heading of the page and name of the browser tab. */
  title: string;
  /** Actions beside the title. */
  children?: ReactNode;
}

/**
 * Shows the page's title and sets it as the name of the browser tab.
 *
 * @param props - Title and actions.
 * @returns The header.
 */
export function PageHeader(props: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <title>{`${props.title} · Slate`}</title>
      <h1 className="text-h1-compact md:text-h1">{props.title}</h1>
      {props.children}
    </div>
  );
}
