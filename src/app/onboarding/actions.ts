'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/infrastructure/database/server';
import { getSessionUser } from '@/infrastructure/database/auth-session';
import { DatabaseError, UnauthorizedError, ValidationError } from '@/shared/errors';
import { TERMS_VERSION } from '@/config/legal';

export async function completeOnboarding(formData: FormData) {
  if (formData.get('accept') !== 'on') {
    throw new ValidationError('The terms must be accepted to continue.');
  }

  // getSessionUser, not getCurrentUser: this is the step that finishes onboarding,
  // so the onboarding check cannot stand in front of it.
  try {
    await getSessionUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) redirect('/auth/sign-in');
    throw err;
  }
  const supabase = await createClient();

  // One database function writes the consent row and sets onboarded_at together.
  // The profile has no direct update grant, so the gate cannot be passed by hand.
  const { error } = await supabase.rpc('complete_onboarding', { p_terms_version: TERMS_VERSION });
  if (error) {
    console.error('[Onboarding] complete_onboarding failed:', error);
    throw new DatabaseError('Onboarding could not be saved.');
  }

  redirect('/dashboard');
}
