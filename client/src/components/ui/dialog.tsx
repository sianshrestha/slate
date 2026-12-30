/**
 * Dialog of the design system.
 *
 * @packageDocumentation
 */
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

/** Properties of {@link Dialog}. */
export interface DialogProps {
  /** Heading and name of the dialog. */
  title: string;
  /** Called when the user closes it with Escape. */
  onClose: () => void;
  /** Content, including the buttons. */
  children: ReactNode;
}

/**
 * A dialog that is open as long as it is rendered: a sheet at the bottom of phones, a centred box
 * on wider screens. The browser's own `dialog` element keeps the focus inside, closes on Escape and
 * gives the focus back afterwards.
 *
 * @param props - Title, content and what to do on Escape.
 * @returns The dialog.
 */
export function Dialog(props: DialogProps) {
  const { title, onClose, children } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Closing before React removes the element is what returns the focus.
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onClose={() => {
        // The event comes late: by now the dialog may have been opened again.
        if (!dialog.current?.open) onClose();
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-lg border bg-surface p-4 text-text shadow-dialog backdrop:bg-backdrop md:my-auto md:max-w-md md:rounded-lg md:p-6"
    >
      <h2 id={heading} className="mb-4 text-h2 wrap-anywhere">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
