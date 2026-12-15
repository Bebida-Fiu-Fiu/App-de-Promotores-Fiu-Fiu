'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { signUp } from '@/lib/actions';
import { MESSAGES } from '@/lib/messages';

const signupSchema = z
  .object({
    fullName: z.string().min(3, 'Digite o nome completo'),
    email: z.string().email(MESSAGES.auth.invalidEmail),
    password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres'),
    confirmPassword: z.string().min(6, 'Confirme a senha'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas precisam ser iguais',
    path: ['confirmPassword'],
  });

type SignupFormData = z.infer<typeof signupSchema>;

export function SignupForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data: SignupFormData) => {
    setServerError(null);

    const result = await signUp(data);

    if (!result.success) {
      setServerError(result.error ?? MESSAGES.auth.signupFailed);
      return;
    }

    router.push(result.homePath ?? '/promotor');
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {serverError && (
        <div className="rounded-md border border-danger bg-danger-soft px-4 py-3 text-sm text-on-danger-soft">
          {serverError}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label htmlFor="fullName" className="block text-sm font-medium text-fg">
            Nome completo
          </label>
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            className="mt-1 block w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-fg shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/40"
            {...register('fullName')}
          />
          {errors.fullName && (
            <p className="mt-1 text-sm text-danger">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-fg">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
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
            autoComplete="new-password"
            className="mt-1 block w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-fg shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/40"
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-sm text-danger">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium text-fg">
            Confirmar senha
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className="mt-1 block w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-fg shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/40"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-sm text-danger">{errors.confirmPassword.message}</p>
          )}
        </div>

      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-full bg-primary px-4 py-2 font-extrabold text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-surface-muted uppercase tracking-wide"
      >
        {isSubmitting ? 'Criando conta...' : 'Criar conta'}
      </button>

      <p className="text-center text-sm text-fg-muted">
        Já tem conta?{' '}
        <Link href="/login" className="font-semibold text-fg underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </form>
  );
}
