import { supabase } from './supabase';
import type { Customer } from './types';

async function getUserId(): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error('Not authenticated');

  return user.id;
}

// Load customers from Supabase
export async function loadCloudCustomers(): Promise<Customer[]> {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row): Customer => ({
    id: row.id,
    name: row.name,
    idType: row.id_type ?? undefined,
    idNumber: row.id_number ?? '',
    picName: row.pic_name ?? '',
    phone: row.phone ?? '',
    phone2: row.phone2 ?? '',
    phone3: row.phone3 ?? '',
    officePhone: row.office_phone ?? '',
    email: row.email ?? '',
    birthday: row.birthday ?? '',
    address: row.address ?? '',
    installationAddress: row.installation_address ?? '',
    installationState: row.installation_state ?? '',
    emergencyContactName: row.emergency_contact_name ?? '',
    emergencyContactNumber: row.emergency_contact_number ?? '',
    emergencyContactRelationship:
      row.emergency_contact_relationship ?? '',
    segment: row.segment ?? 'Individual',
    notes: row.notes ?? '',
    createdAt: row.created_at.slice(0, 10),
  }));
}

// Save or update a customer
export async function saveCloudCustomer(
  customer: Customer
): Promise<void> {
  const userId = await getUserId();

  const { error } = await supabase
    .from('customers')
    .upsert(
      {
        owner_id: userId,
        id: customer.id,
        name: customer.name,
        id_type: customer.idType || null,
        id_number: customer.idNumber || null,
        pic_name: customer.picName || null,
        phone: customer.phone || '',
        phone2: customer.phone2 || null,
        phone3: customer.phone3 || null,
        office_phone: customer.officePhone || null,
        email: customer.email || '',
        birthday: customer.birthday || null,
        address: customer.address || '',
        installation_address:
          customer.installationAddress || null,
        installation_state:
          customer.installationState || null,
        emergency_contact_name:
          customer.emergencyContactName || null,
        emergency_contact_number:
          customer.emergencyContactNumber || null,
        emergency_contact_relationship:
          customer.emergencyContactRelationship || null,
        segment: customer.segment || 'Individual',
        notes: customer.notes || '',
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'owner_id,id',
      }
    );

  if (error) throw error;
}

// Delete a customer
export async function deleteCloudCustomer(
  customerId: string
): Promise<void> {
  const userId = await getUserId();

  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('owner_id', userId)
    .eq('id', customerId);

  if (error) throw error;
}