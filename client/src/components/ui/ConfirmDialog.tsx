/**
 * Asks before something is deleted.
 *
 * @packageDocumentation
 */
import { useState, type ReactNode } from 'react';
import { RequestError } from '../../lib/api';
import { Button } from './button';
import { Dialog } from './dialog';
import { FormError } from './field';

/** Properties of {@link ConfirmDialog}. */
export interface ConfirmDialogProps {
  /** The question, naming what will be deleted. */
  title: string;
  /** What else will be lost. */
  children: ReactNode;
  /** Label of the button that does it, e.g. "Delete project". */
  action: string;
  /** Does it and closes the dialog; the dialog shows the error if it fails. */
  onConfirm: () => Promise<void>;
  /** Closes the dialog without doing anything. */
  onClose: () => void;
}

/**
 * Says what will be lost. "Cancel" comes first, so it has the focus.
 *
 * @param props - Texts and what to do on confirm and close.
 * @returns The dialog.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, children, action, onConfirm, onClose } = props;
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string>();

  const confirm = async () => {
    setPending(true);
    setMessage(undefined);
    try {
      await onConfirm();
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : 'Something went wrong.');
      setPending(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="grid gap-4">
        <FormError message={message} />
        <p className="text-text-secondary">{children}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" pending={pending} onClick={() => void confirm()}>
            {action}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
