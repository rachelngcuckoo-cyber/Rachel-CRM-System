export type NavSection =
  | 'home'
  | 'customers'
  | 'orders'
  | 'birthdays'
  | 'templates'
  | 'settings';

export type AppLanguage = 'zh' | 'en';

export type CustomerSubView =
  | 'all'
  | 'non_installed'
  | 'installed'
  | 'obligation_ended'
  | 'contract_ended';

export type TemplateKey =
  | 'template_1'
  | 'template_2'
  | 'birthday_wish'
  | 'service_month'
  | 'obligation_ended'
  | 'contract_ended';

export type SettingsTab = 'consultant' | 'import_export' | 'json_backup';

export type CustomerSegment = 'Individual' | 'Corporate';

export type CustomerIdType = 'Identity Card' | 'Passport' | 'Business SSM';

export type OrderInstallStatus = 'Installed' | 'Non-Installed';

export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Installed'
  | 'Service Due'
  | 'Obligation Ended'
  | 'Contract Ended'
  | 'Cancelled';

export type OrderPlanType = 'Rental' | 'Outright' | 'Service Plan';

export interface Customer {
  id: string;
  name: string;
  idType?: CustomerIdType;
  idNumber?: string;
  picName?: string;
  phone: string;
  phone2?: string;
  phone3?: string;
  officePhone?: string;
  email: string;
  birthdayReminderNotified?: Record<string, string>;
  birthday: string; // YYYY-MM-DD
  address: string; // Residential Address
  installationAddress?: string;
  installationState?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  emergencyContactRelationship?: string;
  segment: CustomerSegment;
  notes: string;
  createdAt: string; // YYYY-MM-DD
}

export interface Order {
  id: string;
  customerId: string;
  installStatus?: OrderInstallStatus;
  productName: string; // Product Model
  productSerialNumber?: string;
  promotionCode?: string;
  salesOrderKeyInDate?: string; // YYYY-MM-DD
  salesOrderNetDate?: string; // YYYY-MM-DD
  obligationMonths?: number;
  contractMonths?: number;
  planType: OrderPlanType;
  monthlyFee: number;
  orderDate: string; // YYYY-MM-DD
  installDate: string; // YYYY-MM-DD
  serviceCycleMonths: number;
  serviceScheduleConfigured?: boolean;
  freeServiceMonths?: number;
  serviceReminderNotified?: Record<string, string>;
  nextServiceDate: string; // YYYY-MM-DD
  obligationEndDate: string; // YYYY-MM-DD
  contractEndDate: string; // YYYY-MM-DD
  obligationNotifiedAt?: string; // ISO timestamp when Obligation notice was sent
  contractNotifiedAt?: string; // ISO timestamp when Contract notice was sent
  status: OrderStatus;
  trackingNote: string;
}

export interface MessageTemplate {
  key: TemplateKey;
  name: string;
  categoryLabel: string;
  description: string;
  content: string;
  updatedAt: string;
}

export interface ConsultantProfile {
  name: string;
  title: string;
  consultantCode: string;
  phone: string;
  email: string;
  company: string;
  signature: string;
  avatarUrl: string;
}

export interface CRMSystemState {
  customers: Customer[];
  orders: Order[];
  templates: MessageTemplate[];
  consultant: ConsultantProfile;
}

export interface CRMBackupPayload extends CRMSystemState {
  version: string;
  exportedAt: string;
  appName: 'CRM SYSTEM';
}

export interface ImportantPendingItem {
  id: string;
  category: 'obligation' | 'contract' | 'service' | 'pending_order' | 'birthday';
  title: string;
  subtitle: string;
  targetSection: NavSection;
  customer?: Customer;
  orderId?: string;
  templateKey?: TemplateKey;
}

