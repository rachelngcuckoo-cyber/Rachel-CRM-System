
import { supabase } from './supabase';
import type { ConsultantProfile } from './types';

export async function loadCloudProfile(): Promise<ConsultantProfile | null> {
  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    name: data.full_name ?? '',
    title: data.position ?? '',
    consultantCode: data.consultant_code ?? '',
    phone: data.phone ?? '',
    email: data.email ?? user.email ?? '',
    company: data.company ?? '',
    signature: data.signature ?? '',
    avatarUrl: data.avatar_url ?? '',
  };
}

export async function saveCloudProfile(
  profile: ConsultantProfile
): Promise<void> {
  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      full_name: profile.name,
      position: profile.title,
      consultant_code: profile.consultantCode,
      phone: profile.phone,
      email: profile.email,
      company: profile.company,
      signature: profile.signature,
      avatar_url: profile.avatarUrl,
    }, {
      onConflict: 'id',
    });

  if (error) throw error;
}
