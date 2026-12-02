import { serviceMonth, formatServiceMonth } from "./crmHelpers";
import { ConsultantProfile, Customer, Order } from '../types';

export interface TemplateRenderContext {
  customer?: Customer | null;
  order?: Order | null;
  consultant: ConsultantProfile;
}

export const TEMPLATE_VARIABLES: Array<{
  token: string;
  label: string;
  labelEn: string;
}> = [
  { token: '{{customer_name}}', label: '顾客姓名', labelEn: 'Customer Name' },
  { token: '{{customer_phone}}', label: '顾客电话', labelEn: 'Customer Phone' },
  { token: '{{product_name}}', label: '产品名称', labelEn: 'Product Model' },
  { token: '{{order_id}}', label: '订单编号', labelEn: 'Order ID' },
  {
    token: '{{next_service_date}}',
    label: '下次保养日期',
    labelEn: 'Next Service Date',
  },
  {
    token: '{{obligation_end_date}}',
    label: 'Obligation 到期日',
    labelEn: 'Obligation End Date',
  },
  {
    token: '{{contract_end_date}}',
    label: '合约到期日',
    labelEn: 'Contract End Date',
  },
  { token: '{{monthly_fee}}', label: '月费金额', labelEn: 'Monthly Fee' },
  {
    token: '{{consultant_name}}',
    label: '顾问姓名',
    labelEn: 'Consultant Name',
  },
  {
    token: '{{consultant_phone}}',
    label: '顾问电话',
    labelEn: 'Consultant Phone',
  },
  {
    token: '{{consultant_code}}',
    label: '顾问编号',
    labelEn: 'Consultant Code',
  },
  {
    token: '{{consultant_company}}',
    label: '所属公司/团队',
    labelEn: 'Company / Team',
  },
  {
    token: '{{consultant_signature}}',
    label: '顾问签名档',
    labelEn: 'Signature',
  },
];

export function renderTemplate(
  rawTemplate: string,
  ctx: TemplateRenderContext
): string {
  const { customer, order, consultant } = ctx;

  const replacements: Record<string, string> = {
    '{{customer_name}}': customer?.name || '尊贵客户',
    '{{customer_phone}}': customer?.phone || '',
    '{{product_name}}': order?.productName || '专属健康设备',
    '{{order_id}}': order?.id || '-',
    '{{next_service_date}}': (order ? formatServiceMonth(serviceMonth(order)) : '') || '近期',
    '{{obligation_end_date}}': order?.obligationEndDate || '近期',
    '{{contract_end_date}}': order?.contractEndDate || '近期',
    '{{monthly_fee}}':
      order && order.monthlyFee > 0 ? `RM ${order.monthlyFee}` : '已结清/买断',
    '{{consultant_name}}': consultant.name || '您的专属顾问',
    '{{consultant_phone}}': consultant.phone || '',
    '{{consultant_email}}': consultant.email || '',
    '{{consultant_code}}': consultant.consultantCode || '',
    '{{consultant_company}}': consultant.company || '',
    '{{consultant_signature}}': consultant.signature || '',
  };

  let output = rawTemplate;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output;
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  // If Malaysian local format starting with 01x, convert leading 0 to 60
  if (digits.startsWith('01') && digits.length >= 9 && digits.length <= 11) {
    return `6${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = normalizePhoneForWhatsApp(phone);
  const encodedMsg = encodeURIComponent(message);
  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedMsg}`;
  }
  return `https://wa.me/?text=${encodedMsg}`;
}
