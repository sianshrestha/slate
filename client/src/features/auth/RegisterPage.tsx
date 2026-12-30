/**
 * Registration page.
 *
 * @packageDocumentation
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_LENGTH, registerSchema } from '@slate/shared';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { Button } from '../../components/ui/button';
import { FormError, PasswordField, TextField } from '../../components/ui/field';
import { RequestError } from '../../lib/api';
import { showError } from '../../lib/formErrors';
import { AuthPage } from './AuthPage';
import { useRegister } from './useAuth';

/**
 * Name, e-mail address and password. A new account is logged in at once.
 *
 * @returns The page.
 */
export function RegisterPage() {
  const register = useRegister();
  // Which page to open afterwards; the other form must not lose it.
  const state: unknown = useLocation().state;
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await register.mutateAsync(values);
    } catch (error) {
      if (error instanceof RequestError && error.code === 'CONFLICT') {
        form.setError('email', { message: error.message }, { shouldFocus: true });
      } else {
        showError(form, error);
      }
    }
  });

  return (
    <AuthPage
      title="Create an account"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={state} className="text-accent-ink underline">
            Log in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <FormError message={errors.root?.message} />
        <TextField
          label="Name"
          autoComplete="name"
          error={errors.displayName?.message}
          {...form.register('displayName')}
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_LENGTH.min} characters`}
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" variant="primary" pending={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthPage>
  );
}
