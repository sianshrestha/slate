/**
 * Login page.
 *
 * @packageDocumentation
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@slate/shared';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { Button } from '../../components/ui/button';
import { FormError, PasswordField, TextField } from '../../components/ui/field';
import { showError } from '../../lib/formErrors';
import { AuthPage } from './AuthPage';
import { DemoHint } from './DemoHint';
import { useLogin } from './useAuth';

/**
 * E-mail address and password. After the login the guard opens the page the user wanted.
 *
 * @returns The page.
 */
export function LoginPage() {
  const login = useLogin();
  // Which page to open afterwards; the other form must not lose it.
  const state: unknown = useLocation().state;
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values);
    } catch (error) {
      showError(form, error);
    }
  });

  return (
    <AuthPage
      title="Log in"
      footer={
        <>
          New to Slate?{' '}
          <Link to="/register" state={state} className="text-accent-ink underline">
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <FormError message={errors.root?.message} />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" variant="primary" pending={isSubmitting}>
          Log in
        </Button>
      </form>
      <DemoHint
        pending={isSubmitting}
        onUse={(demo) => {
          form.reset(demo);
          void submit();
        }}
      />
    </AuthPage>
  );
}
