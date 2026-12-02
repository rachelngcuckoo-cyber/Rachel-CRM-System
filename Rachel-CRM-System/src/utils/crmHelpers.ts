import {
  AppLanguage,
  Customer,
  CustomerSubView,
  Order,
  OrderStatus,
} from '../types';

export interface StatusMeta {
  label: string;
  textColor: string;
  dotColor: string;
  rowBgTint: string;
}

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Pending',
  'Processing',
  'Installed',
  'Service Due',
  'Obligation Ended',
  'Contract Ended',
  'Cancelled',
];

export function getOrderStatusMeta(
  status: OrderStatus,
  language: AppLanguage = 'zh'
): StatusMeta {
  const isEn = language === 'en';
  switch (status) {
    case 'Installed':
      return {
        label: isEn ? 'Installed' : '正常使用中 (Installed)',
        textColor: 'text-emerald-700',
        dotColor: 'text-emerald-600',
        rowBgTint: 'bg-emerald-50/40',
      };
    case 'Processing':
      return {
        label: isEn ? 'Processing' : '备货/安排中 (Processing)',
        textColor: 'text-blue-700',
        dotColor: 'text-blue-600',
        rowBgTint: 'bg-blue-50/40',
      };
    case 'Pending':
      return {
        label: isEn ? 'Pending' : '待确认 (Pending)',
        textColor: 'text-slate-700',
        dotColor: 'text-slate-500',
        rowBgTint: 'bg-slate-50',
      };
    case 'Service Due':
      return {
        label: isEn ? 'Service Due' : '本月需保养 (Service Due)',
        textColor: 'text-amber-700',
        dotColor: 'text-amber-600',
        rowBgTint: 'bg-amber-50/50',
      };
    case 'Obligation Ended':
      return {
        label: isEn ? 'Obligation Ended' : 'Obligation 到期 (Obligation Ended)',
        textColor: 'text-orange-700',
        dotColor: 'text-orange-600',
        rowBgTint: 'bg-orange-50/50',
      };
    case 'Contract Ended':
      return {
        label: isEn ? 'Contract Ended' : '合约已到期 (Contract Ended)',
        textColor: 'text-red-700',
        dotColor: 'text-red-600',
        rowBgTint: 'bg-red-50/50',
      };
    case 'Cancelled':
      return {
        label: isEn ? 'Cancelled' : '已取消 (Cancelled)',
        textColor: 'text-slate-500',
        dotColor: 'text-slate-400',
        rowBgTint: 'bg-slate-50',
      };
  }
}

export function parseMonthDay(dateStr: string): {
  year: number;
  month: number; // 1-12
  day: number;
} | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return { year: parts[0], month: parts[1], day: parts[2] };
}

export function isBirthdayInMonth(
  birthday: string,
  targetMonth1Based: number
): boolean {
  const parsed = parseMonthDay(birthday);
  if (!parsed) return false;
  return parsed.month === targetMonth1Based;
}

export function getBirthdayTiming(
  birthday: string,
  refDate: Date
): {
  state: 'today' | 'upcoming' | 'passed';
  day: number;
  turningAge: number | null;
  diffDays: number;
} {
  const parsed = parseMonthDay(birthday);
  const currentDay = refDate.getDate();
  const currentYear = refDate.getFullYear();

  if (!parsed) {
    return { state: 'upcoming', day: 0, turningAge: null, diffDays: 0 };
  }

  const diffDays = parsed.day - currentDay;
  const turningAge =
    parsed.year > 1900 && parsed.year <= currentYear
      ? currentYear - parsed.year
      : null;

  if (diffDays === 0) {
    return { state: 'today', day: parsed.day, turningAge, diffDays: 0 };
  }
  if (diffDays > 0) {
    return { state: 'upcoming', day: parsed.day, turningAge, diffDays };
  }
  return { state: 'passed', day: parsed.day, turningAge, diffDays };
}

export function serviceMonth(order: Order, refDate = new Date()): string {
  if (!order.serviceScheduleConfigured) return (order.nextServiceDate || '').slice(0, 7);
  const cycle = order.serviceCycleMonths;
  const base = order.installDate || order.salesOrderNetDate || '';
  if (![4, 6, 12].includes(cycle) || !/^\d{4}-\d{2}/.test(base) || order.installStatus === 'Non-Installed' || order.status === 'Cancelled') return '';
  const start = Number(base.slice(0,4))*12 + Number(base.slice(5,7))-1;
  const now = refDate.getFullYear()*12 + refDate.getMonth();
  const offset = Math.max(1, Math.ceil((now-start)/cycle))*cycle;
  if (order.planType === 'Outright' && (!order.freeServiceMonths || offset > order.freeServiceMonths)) return '';
  const due = start + offset;
  return `${Math.floor(due/12)}-${String(due%12+1).padStart(2,'0')}`;
}
export function formatServiceMonth(value: string): string {
  if (!/^\d{4}-\d{2}/.test(value)) return '';
  return new Date(Number(value.slice(0,4)), Number(value.slice(5,7))-1, 1).toLocaleDateString('en-GB', {month:'long',year:'numeric'});
}
export function packageExpiry(order: Pick<Order,'installDate'|'salesOrderNetDate'|'freeServiceMonths'>): string {
  const base = order.installDate || order.salesOrderNetDate || '';
  return base && order.freeServiceMonths ? formatServiceMonth(addMonthsToDate(base, order.freeServiceMonths)) : '';
}

export function isOrderServiceDueThisMonth(
  order: Order,
  refDate: Date
): boolean {
  if (order.status === 'Cancelled' || order.status === 'Contract Ended') {
    return false;
  }
  if (order.serviceScheduleConfigured) return serviceMonth(order, refDate) === `${refDate.getFullYear()}-${String(refDate.getMonth()+1).padStart(2,'0')}`;
  if (order.status === 'Service Due') return true;
  const parsed = parseMonthDay(order.nextServiceDate);
  if (!parsed) return false;
  return (
    parsed.year === refDate.getFullYear() &&
    parsed.month === refDate.getMonth() + 1
  );
}

export function isOrderObligationEndingOrEnded(
  order: Order,
  refDate: Date
): boolean {
  if (order.planType === 'Outright') return false;
  if (order.status === 'Cancelled' || order.status === 'Contract Ended') {
    return false;
  }
  if (order.status === 'Obligation Ended') return true;
  const parsed = parseMonthDay(order.obligationEndDate);
  if (!parsed) return false;
  const end = new Date(parsed.year, parsed.month - 1, parsed.day);
  const diffDays = Math.ceil(
    (end.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  return diffDays <= 30;
}

export function isOrderContractEndingOrEnded(
  order: Order,
  refDate: Date
): boolean {
  if (order.planType === 'Outright') return false;
  if (order.status === 'Cancelled') return false;
  if (order.status === 'Contract Ended') return true;
  const parsed = parseMonthDay(order.contractEndDate);
  if (!parsed) return false;
  const end = new Date(parsed.year, parsed.month - 1, parsed.day);
  const diffDays = Math.ceil(
    (end.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  return diffDays <= 30;
}

export function getCustomerInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'C';
  return clean.slice(0, 1).toUpperCase();
}

export function countCustomerOrders(
  customer: Customer,
  orders: Order[]
): number {
  return orders.filter((o) => o.customerId === customer.id).length;
}

export function extractBirthdayFromIC(icNumber: string): string {
  const digits = icNumber.replace(/\D/g, '');
  if (digits.length < 6) return '';

  const yy = Number(digits.slice(0, 2));
  const mm = Number(digits.slice(2, 4));
  const dd = Number(digits.slice(4, 6));

  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return '';

  const currentYY = new Date().getFullYear() % 100;
  const fullYear = yy <= currentYY ? 2000 + yy : 1900 + yy;

  const candidate = new Date(fullYear, mm - 1, dd);
  if (
    candidate.getFullYear() !== fullYear ||
    candidate.getMonth() !== mm - 1 ||
    candidate.getDate() !== dd
  ) {
    return '';
  }

  return `${fullYear}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

export function addMonthsToDate(dateStr: string, months: number): string {
  const parsed = parseMonthDay(dateStr);
  if (!parsed || !Number.isFinite(months) || months <= 0) return '';

  const targetMonthIndex = parsed.month - 1 + Math.round(months);
  const targetYear = parsed.year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  const lastDayOfTargetMonth = new Date(
    targetYear,
    normalizedMonth + 1,
    0
  ).getDate();
  const clampedDay = Math.min(parsed.day, lastDayOfTargetMonth);

  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export interface PeriodExpiryBadge {
  label: string;
  textClass: string;
  isExpired: boolean;
}

export function getOrderPeriodStatus(
  order: Order,
  refDate: Date = new Date(),
  language: AppLanguage = 'zh'
): {
  obligation: PeriodExpiryBadge;
  contract: PeriodExpiryBadge;
} {
  const isEn = language === 'en';
  const todayMidnight = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate()
  );

  const evaluateDate = (
    dateStr: string,
    forcedEnded: boolean
  ): PeriodExpiryBadge => {
    if (forcedEnded) {
      return {
        label: isEn ? 'Expired' : '已到期',
        textClass: 'text-red-700 font-semibold',
        isExpired: true,
      };
    }
    const parsed = parseMonthDay(dateStr);
    if (!parsed) {
      return {
        label: isEn ? 'Not Set' : '未设置',
        textClass: 'text-slate-400',
        isExpired: false,
      };
    }
    const endMidnight = new Date(parsed.year, parsed.month - 1, parsed.day);
    const diffDays = Math.ceil(
      (endMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays <= 0) {
      return {
        label: isEn ? 'Expired' : '已到期',
        textClass: 'text-red-700 font-semibold',
        isExpired: true,
      };
    }
    if (diffDays <= 30) {
      return {
        label: isEn ? `Due in ${diffDays}d` : `即将到期 (${diffDays}天)`,
        textClass: 'text-amber-700 font-medium',
        isExpired: false,
      };
    }
    return {
      label: isEn ? 'Active' : '未到期',
      textClass: 'text-emerald-700',
      isExpired: false,
    };
  };

  return {
    obligation: evaluateDate(
      order.obligationEndDate,
      order.status === 'Obligation Ended'
    ),
    contract: evaluateDate(
      order.contractEndDate,
      order.status === 'Contract Ended'
    ),
  };
}

export function customerMatchesSubView(
  customer: Customer,
  orders: Order[],
  subView: CustomerSubView,
  refDate: Date = new Date()
): boolean {
  if (subView === 'all') return true;
  const custOrders = orders.filter((o) => o.customerId === customer.id);
  if (custOrders.length === 0) return false;

  switch (subView) {
    case 'non_installed':
      return custOrders.some(
        (o) =>
          o.installStatus === 'Non-Installed' ||
          (!o.installStatus &&
            (o.status === 'Pending' || o.status === 'Processing'))
      );
    case 'installed':
      return custOrders.some(
        (o) =>
          o.installStatus === 'Installed' ||
          o.status === 'Installed' ||
          o.status === 'Service Due'
      );
    case 'obligation_ended':
      return custOrders.some((o) =>
        isOrderObligationEndingOrEnded(o, refDate)
      );
    case 'contract_ended':
      return custOrders.some((o) => isOrderContractEndingOrEnded(o, refDate));
  }
}

