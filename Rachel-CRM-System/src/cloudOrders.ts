import { supabase } from './supabase';
import type { Order } from './types';

async function getUserId(): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error('Not authenticated');

  return user.id;
}

// Load orders from Supabase
export async function loadCloudOrders(): Promise<Order[]> {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row): Order => ({
    id: row.id,
    customerId: row.customer_id,
    installStatus: row.install_status ?? 'Installed',
    productName: row.product_name,
    productSerialNumber: row.product_serial_number ?? '',
    promotionCode: row.promotion_code ?? '',
    salesOrderKeyInDate: row.sales_order_key_in_date ?? '',
    salesOrderNetDate: row.sales_order_net_date ?? '',
    obligationMonths: row.obligation_months ?? undefined,
    contractMonths: row.contract_months ?? undefined,
    planType: row.plan_type ?? 'Rental',
    monthlyFee: Number(row.monthly_fee ?? 0),
    orderDate: row.order_date ?? '',
    installDate: row.install_date ?? '',
    serviceCycleMonths: row.service_cycle_months ?? 0,
    serviceScheduleConfigured:
      row.service_schedule_configured ?? undefined,
    freeServiceMonths: row.free_service_months ?? undefined,
    nextServiceDate: row.next_service_date ?? '',
    obligationEndDate: row.obligation_end_date ?? '',
    contractEndDate: row.contract_end_date ?? '',
    obligationNotifiedAt: row.obligation_notified_at ?? undefined,
    contractNotifiedAt: row.contract_notified_at ?? undefined,
    status: row.status ?? 'Installed',
    trackingNote: row.tracking_note ?? '',
  }));
}

// Convert order into database format
function buildOrderRow(order: Order, userId: string) {
  return {
    owner_id: userId,
    id: order.id,
    customer_id: order.customerId,
    install_status: order.installStatus ?? 'Installed',
    product_name: order.productName,
    product_serial_number:
      order.productSerialNumber || null,
    promotion_code: order.promotionCode || null,
    sales_order_key_in_date:
      order.salesOrderKeyInDate || null,
    sales_order_net_date:
      order.salesOrderNetDate || null,
    obligation_months:
      order.obligationMonths ?? null,
    contract_months:
      order.contractMonths ?? null,
    plan_type: order.planType,
    monthly_fee: order.monthlyFee ?? 0,
    order_date: order.orderDate || null,
    install_date: order.installDate || null,
    service_cycle_months:
      order.serviceCycleMonths ?? null,
    service_schedule_configured:
      order.serviceScheduleConfigured ?? null,
    free_service_months:
      order.freeServiceMonths ?? null,
    next_service_date:
      order.nextServiceDate || null,
    obligation_end_date:
      order.obligationEndDate || null,
    contract_end_date:
      order.contractEndDate || null,
    obligation_notified_at:
      order.obligationNotifiedAt || null,
    contract_notified_at:
      order.contractNotifiedAt || null,
    status: order.status,
    tracking_note: order.trackingNote || '',
    updated_at: new Date().toISOString(),
  };
}

// Temporary compatibility with existing App.tsx
export async function saveCloudOrder(
  order: Order
): Promise<void> {
  const userId = await getUserId();

  const { error } = await supabase
    .from('orders')
    .upsert(
      buildOrderRow(order, userId),
      { onConflict: 'owner_id,id' }
    );

  if (error) throw error;
}

// Insert new order without overwriting existing orders
export async function createCloudOrder(
  order: Order
): Promise<void> {
  const userId = await getUserId();

  const { error } = await supabase
    .from('orders')
    .insert(buildOrderRow(order, userId));

  if (error?.code === '23505') {
    throw new Error('DUPLICATE_ORDER_ID');
  }

  if (error) throw error;
}

// Update existing order only
export async function updateCloudOrder(
  order: Order
): Promise<void> {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from('orders')
    .update(buildOrderRow(order, userId))
    .eq('owner_id', userId)
    .eq('id', order.id)
    .select('id')
    .single();

  if (error) throw error;
  if (!data) throw new Error('Order not found');
}

// Delete an order
export async function deleteCloudOrder(
  orderId: string
): Promise<void> {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from('orders')
    .delete()
    .eq('owner_id', userId)
    .eq('id', orderId)
    .select('id')
    .single();

  if (error) throw error;
  if (!data) throw new Error('Order not found');
}