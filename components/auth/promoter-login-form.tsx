'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { login } from '@/lib/actions';
import { ForgotPasswordForm } from './forgot-password-form';
import { MESSAGES } from '@/lib/messages';

const loginSchema = z.object({
  email: z.string().email(MESSAGES.auth.invalidEmail),
  password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function PromoterLoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);

    const result = await login(data);

    if (!result.success) {
      setServerError(result.error ?? MESSAGES.auth.loginFailed);
      return;
    }

    router.push(result.homePath ?? '/promotor');
    router.refresh();
  };

  return (
    <>
      {showForgotPassword ? (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setShowForgotPassword(false)}
            className="text-sm text-fg-muted hover:text-fg"
          >
            ← Voltar para Login
          </button>
          <ForgotPasswordForm />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {serverError && (
            <div className="rounded-md border border-danger bg-danger-soft px-4 py-3 text-sm text-on-danger-soft">
              {serverError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-fg">
                Email do Promotor
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                className="mt-1 block w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-fg shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/40"
                {...register('email')}
              />
              {errors.email && <p className="mt-1 text-sm text-danger">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-fg">
                Senha
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="mt-1 block w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-fg shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/40"
                {...register('password')}
              />
              {errors.password && (
                <p className="mt-1 text-sm text-danger">{errors.password.message}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowForgotPassword(true)}
              className="text-sm text-fg-muted hover:text-fg"
            >
              Esqueci minha senha
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-primary px-4 py-2 font-extrabold text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-surface-muted uppercase tracking-wide"
          >
            {isSubmitting ? 'Entrando...' : 'Entrar'}
          </button>

          <div className="space-y-2 text-center text-sm text-fg-muted">
            <p>
              Novo promotor?{' '}
              <Link href="/signup" className="font-semibold text-fg underline underline-offset-4">
                Criar conta
              </Link>
            </p>
            <p>
              Acesso para comercial?{' '}
              <Link href="/login" className="font-semibold text-fg underline underline-offset-4">
                Login unificado
              </Link>
            </p>
          </div>
        </form>
      )}
    </>
  );
}
