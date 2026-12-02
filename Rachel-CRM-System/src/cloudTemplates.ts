import { supabase } from './supabase';
import type { MessageTemplate } from './types';

async function getUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('Not authenticated');
  return user.id;
}

export async function loadCloudTemplates(): Promise<MessageTemplate[]> {
  const userId = await getUserId();
  const { data, error } = await supabase
    .from('message_templates')
    .select('*')
    .eq('owner_id', userId);
  if (error) throw error;
  return (data ?? []).map((row): MessageTemplate => ({
    key: row.key,
    name: row.name,
    categoryLabel: row.category_label ?? '',
    description: row.description ?? '',
    content: row.content ?? '',
    updatedAt: row.updated_at,
  }));
}

export async function saveCloudTemplate(template: MessageTemplate): Promise<void> {
  const userId = await getUserId();
  const { error } = await supabase
    .from('message_templates')
    .upsert({
      owner_id: userId,
      key: template.key,
      name: template.name,
      category_label: template.categoryLabel,
      description: template.description,
      content: template.content,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'owner_id,key' });
  if (error) throw error;
}
