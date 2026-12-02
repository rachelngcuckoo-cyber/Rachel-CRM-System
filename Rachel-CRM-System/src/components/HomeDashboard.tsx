import { serviceMonth, formatServiceMonth } from "../utils/crmHelpers";
import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Cake,
  CalendarClock,
  ClipboardList,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  ConsultantProfile,
  Customer,
  CustomerSegment,
  NavSection,
  Order,
  TemplateKey,
} from '../types';
import {
  getBirthdayTiming,
  getOrderStatusMeta,
  isBirthdayInMonth,
  isOrderContractEndingOrEnded,
  isOrderObligationEndingOrEnded,
  isOrderServiceDueThisMonth,
} from '../utils/crmHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface HomeDashboardProps {
  customers: Customer[];
  orders: Order[];
  consultant: ConsultantProfile;
  referenceDate: Date;
  onNavigate: (section: NavSection) => void;
  onOpenMessageComposer: (
    customer: Customer,
    templateKey: TemplateKey,
    orderId?: string
  ) => void;
  onToggleBackgroundReminder?: (
    orderId: string,
    kind: 'birthday' | 'service' | 'obligation' | 'contract',
    toBackground: boolean,
    occurrence?: string
  ) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  customers,
  orders,
  consultant,
  referenceDate,
  onNavigate,
  onOpenMessageComposer,
  onToggleBackgroundReminder,
}) => {
  const { language, t } = useLanguage();
  const currentMonth = referenceDate.getMonth() + 1;
  const formattedToday =
    language === 'en'
      ? referenceDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : `${referenceDate.getFullYear()}年${currentMonth}月${referenceDate.getDate()}日`;

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    customers.forEach((c) => map.set(c.id, c));
    return map;
  }, [customers]);

  const birthdayCustomers = useMemo(() => {
    return customers
      .filter((c) => isBirthdayInMonth(c.birthday, currentMonth))
      .map((c) => ({
        customer: c,
        timing: getBirthdayTiming(c.birthday, referenceDate),
      }))
      .sort((a, b) => a.timing.day - b.timing.day);
  }, [customers, currentMonth, referenceDate]);

  const todayBirthdaysCount = birthdayCustomers.filter(
    (b) => b.timing.state === 'today'
  ).length;

  const serviceDueOrders = useMemo(
    () => orders.filter((o) => isOrderServiceDueThisMonth(o, referenceDate)),
    [orders, referenceDate]
  );

  const obligationEndingOrders = useMemo(
    () =>
      orders.filter((o) => isOrderObligationEndingOrEnded(o, referenceDate)),
    [orders, referenceDate]
  );

  const contractEndingOrders = useMemo(
    () => orders.filter((o) => isOrderContractEndingOrEnded(o, referenceDate)),
    [orders, referenceDate]
  );

  const pendingObligationOrders = useMemo(
    () => obligationEndingOrders.filter((o) => !o.obligationNotifiedAt),
    [obligationEndingOrders]
  );

  const backgroundObligationOrders = useMemo(
    () => obligationEndingOrders.filter((o) => Boolean(o.obligationNotifiedAt)),
    [obligationEndingOrders]
  );

  const pendingContractOrders = useMemo(
    () => contractEndingOrders.filter((o) => !o.contractNotifiedAt),
    [contractEndingOrders]
  );

  const backgroundContractOrders = useMemo(
    () => contractEndingOrders.filter((o) => Boolean(o.contractNotifiedAt)),
    [contractEndingOrders]
  );

  const [reminderFilter, setReminderFilter] = useState('all');
  const [reminderPage, setReminderPage] = useState(1);
  const [showBackgroundReminders, setShowBackgroundReminders] = useState(false);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelled'),
    [orders]
  );

  const monthlyRecurringTotal = useMemo(
    () =>
      activeOrders
        .filter((o) => o.status !== 'Contract Ended')
        .reduce((sum, o) => sum + (Number(o.monthlyFee) || 0), 0),
    [activeOrders]
  );

  const corporateCount = useMemo(
    () => customers.filter((c) => c.segment === 'Corporate').length,
    [customers]
  );

  const individualCount = customers.length - corporateCount;

  const statusBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      Installed: 0,
      Processing: 0,
      Pending: 0,
      'Service Due': 0,
      'Obligation Ended': 0,
      'Contract Ended': 0,
      Cancelled: 0,
    };
    orders.forEach((o) => {
      let effectiveStatus = o.status;
      if (o.status !== 'Cancelled') {
        if (isOrderContractEndingOrEnded(o, referenceDate)) {
          effectiveStatus = 'Contract Ended';
        } else if (isOrderObligationEndingOrEnded(o, referenceDate)) {
          effectiveStatus = 'Obligation Ended';
        } else if (isOrderServiceDueThisMonth(o, referenceDate)) {
          effectiveStatus = 'Service Due';
        }
      }
      counts[effectiveStatus] = (counts[effectiveStatus] || 0) + 1;
    });
    return counts;
  }, [orders, referenceDate]);

  const [chartMode, setChartMode] = React.useState<
    'status' | 'expiry' | 'install' | 'segment'
  >('status');
  const [activeSliceKey, setActiveSliceKey] = React.useState<string | null>(
    null
  );

  const chartSeries = useMemo(() => {
    if (chartMode === 'install') {
      const installed = orders.filter(
        (o) => o.installStatus === 'Installed'
      ).length;
      const nonInstalled = orders.filter(
        (o) => o.installStatus === 'Non-Installed'
      ).length;
      const unspecified = orders.length - installed - nonInstalled;
      return {
        totalLabel: t('订单总数', 'Total Orders'),
        totalValue: orders.length,
        items: [
          {
            key: 'Installed',
            label: t('已安装 (Installed)', 'Installed'),
            count: installed,
            color: '#059669',
            textClass: 'text-emerald-700',
          },
          {
            key: 'Non-Installed',
            label: t('未安装 (Non-Installed)', 'Non-Installed'),
            count: nonInstalled,
            color: '#2563eb',
            textClass: 'text-[#2563eb]',
          },
          {
            key: 'Unspecified',
            label: t('待安排 / 未指定', 'Pending / Unspecified'),
            count: unspecified,
            color: '#94a3b8',
            textClass: 'text-slate-600',
          },
        ],
      };
    }

    if (chartMode === 'expiry') {
      let contractEndedCount = 0;
      let obligationEndedCount = 0;
      let activeWithinPeriodCount = 0;
      let unsetOrCancelledCount = 0;

      orders.forEach((o) => {
        if (o.status === 'Cancelled') {
          unsetOrCancelledCount += 1;
        } else if (isOrderContractEndingOrEnded(o, referenceDate)) {
          contractEndedCount += 1;
        } else if (isOrderObligationEndingOrEnded(o, referenceDate)) {
          obligationEndedCount += 1;
        } else if (o.obligationEndDate || o.contractEndDate) {
          activeWithinPeriodCount += 1;
        } else {
          unsetOrCancelledCount += 1;
        }
      });

      return {
        totalLabel: t('订单总数', 'Total Orders'),
        totalValue: orders.length,
        items: [
          {
            key: 'Obligation Ended',
            label: t('Obligation 到期', 'Obligation Ended'),
            count: obligationEndedCount,
            color: '#ea580c',
            textClass: 'text-orange-700',
          },
          {
            key: 'Contract Ended',
            label: t('合约已到期 (Contract Ended)', 'Contract Ended'),
            count: contractEndedCount,
            color: '#dc2626',
            textClass: 'text-red-700',
          },
          {
            key: 'Active Period',
            label: t('履约期内 (未到期)', 'Active Period'),
            count: activeWithinPeriodCount,
            color: '#059669',
            textClass: 'text-emerald-700',
          },
          {
            key: 'Unset',
            label: t('未设置 / 已取消', 'Not Set / Cancelled'),
            count: unsetOrCancelledCount,
            color: '#94a3b8',
            textClass: 'text-slate-600',
          },
        ],
      };
    }

    if (chartMode === 'segment') {
      const counts: Record<CustomerSegment, number> = {
        Individual: 0,
        Corporate: 0,
      };
      customers.forEach((c) => {
        const seg: CustomerSegment =
          c.segment === 'Corporate' ? 'Corporate' : 'Individual';
        counts[seg] += 1;
      });
      return {
        totalLabel: t('顾客总数', 'Total Customers'),
        totalValue: customers.length,
        items: [
          {
            key: 'Individual',
            label: t('Individual 个人客户', 'Individual'),
            count: counts.Individual,
            color: '#2563eb',
            textClass: 'text-[#2563eb]',
          },
          {
            key: 'Corporate',
            label: t('Corporate 企业客户', 'Corporate'),
            count: counts.Corporate,
            color: '#475569',
            textClass: 'text-slate-700',
          },
        ],
      };
    }

    return {
      totalLabel: t('订单总数', 'Total Orders'),
      totalValue: orders.length,
      items: [
        {
          key: 'Installed',
          label: t('正常使用中 (Installed)', 'Installed'),
          count: statusBreakdown['Installed'] || 0,
          color: '#059669',
          textClass: 'text-emerald-700',
        },
        {
          key: 'Processing',
          label: t('进行中 (Processing)', 'Processing'),
          count: statusBreakdown['Processing'] || 0,
          color: '#2563eb',
          textClass: 'text-[#2563eb]',
        },
        {
          key: 'Pending',
          label: t('待确认 (Pending)', 'Pending'),
          count: statusBreakdown['Pending'] || 0,
          color: '#64748b',
          textClass: 'text-slate-700',
        },
        {
          key: 'Service Due',
          label: t('本月需保养 (Service Due)', 'Service Due'),
          count: statusBreakdown['Service Due'] || 0,
          color: '#d97706',
          textClass: 'text-amber-700',
        },
        {
          key: 'Obligation Ended',
          label: t('Obligation 到期', 'Obligation Ended'),
          count: statusBreakdown['Obligation Ended'] || 0,
          color: '#ea580c',
          textClass: 'text-orange-700',
        },
        {
          key: 'Contract Ended',
          label: t('合约已到期 (Contract Ended)', 'Contract Ended'),
          count: statusBreakdown['Contract Ended'] || 0,
          color: '#dc2626',
          textClass: 'text-red-700',
        },
        ...(statusBreakdown['Cancelled'] > 0
          ? [
              {
                key: 'Cancelled',
                label: t('已取消 (Cancelled)', 'Cancelled'),
                count: statusBreakdown['Cancelled'],
                color: '#cbd5e1',
                textClass: 'text-slate-500',
              },
            ]
          : []),
      ],
    };
  }, [chartMode, orders, customers, statusBreakdown, referenceDate, language]);

  const donutGeometry = useMemo(() => {
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    const total = chartSeries.totalValue;
    let cumulativeFraction = 0;

    const slices = chartSeries.items
      .filter((item) => item.count > 0 && total > 0)
      .map((item) => {
        const fraction = item.count / total;
        const dashLength = fraction * circumference;
        const dashOffset = -cumulativeFraction * circumference;
        cumulativeFraction += fraction;
        return {
          ...item,
          pct: Math.round(fraction * 100),
          dashLength,
          dashOffset,
        };
      });

    return { radius, circumference, slices };
  }, [chartSeries]);

  const focusedSlice = useMemo(
    () =>
      activeSliceKey
        ? chartSeries.items.find((item) => item.key === activeSliceKey) || null
        : null,
    [activeSliceKey, chartSeries.items]
  );

  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate))
      .slice(0, 5);
  }, [orders]);

  // Combined priority follow-up items
  const allFollowUps = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'birthday' | 'service' | 'obligation' | 'contract';
      title: string;
      subtitle: string;
      customer: Customer;
      orderId?: string;
      templateKey: TemplateKey;
      actionLabel: string;
      urgencyRank: number;
      occurrence?: string;
      notifiedDate?: string;
    }> = [];

    birthdayCustomers.forEach(({ customer, timing }) => {
      const occurrence = `${referenceDate.getFullYear()}-${customer.birthday.slice(5)}`;
      const notifiedDate = customer.birthdayReminderNotified?.[occurrence];
      if (timing.state === 'today' || timing.state === 'upcoming' || notifiedDate) {
        items.push({
          id: `bday-${customer.id}`,
          kind: 'birthday',
          occurrence, notifiedDate,
          title: customer.name,
          subtitle:
            timing.state === 'today'
              ? t(
                  `今日生日 (${customer.birthday})`,
                  `Birthday today (${customer.birthday})`
                )
              : t(
                  `本月 ${timing.day} 日生日 · 还有 ${timing.diffDays} 天`,
                  `Day ${timing.day} this month · in ${timing.diffDays}d`
                ),
          customer,
          templateKey: 'birthday_wish',
          actionLabel: t('发送祝福', 'Send Wish'),
          urgencyRank: timing.state === 'today' ? 0 : 2,
        });
      }
    });

    serviceDueOrders.forEach((order) => {
      const cust = customerMap.get(order.customerId);
      if (!cust) return;
      const occurrence = (order.serviceScheduleConfigured ? serviceMonth(order, referenceDate) : order.nextServiceDate) || `${referenceDate.getFullYear()}-${String(currentMonth).padStart(2, '0')}`;
      items.push({
        occurrence, notifiedDate: order.serviceReminderNotified?.[occurrence],
        id: `srv-${order.id}`,
        kind: 'service',
        title: `${cust.name} · ${order.productName}`,
        subtitle: t(
          `保养到期月份 ${formatServiceMonth(serviceMonth(order, referenceDate)) || '本月'} · 编号 ${order.id}`,
          `Service due ${formatServiceMonth(serviceMonth(order, referenceDate)) || 'this month'} · ID ${order.id}`
        ),
        customer: cust,
        orderId: order.id,
        templateKey: 'service_month',
        actionLabel: t('保养提醒', 'Service Notice'),
        urgencyRank: 1,
      });
    });

    pendingObligationOrders.forEach((order) => {
      const cust = customerMap.get(order.customerId);
      if (!cust) return;
      items.push({
        id: `obl-${order.id}`,
        kind: 'obligation',
        title: `${cust.name} · ${order.productName}`,
        subtitle: t(
          `Obligation 到期日 ${order.obligationEndDate || '即将到期'} · 编号 ${order.id}`,
          `Obligation ends ${order.obligationEndDate || 'soon'} · ID ${order.id}`
        ),
        customer: cust,
        orderId: order.id,
        templateKey: 'obligation_ended',
        actionLabel: t('Obligation 通知', 'Obligation Notice'),
        urgencyRank: 1,
      });
    });

    pendingContractOrders.forEach((order) => {
      const cust = customerMap.get(order.customerId);
      if (!cust) return;
      items.push({
        id: `ctr-${order.id}`,
        kind: 'contract',
        title: `${cust.name} · ${order.productName}`,
        subtitle: t(
          `合约到期日 ${order.contractEndDate || '已到期'} · 编号 ${order.id}`,
          `Contract ends ${order.contractEndDate || 'ended'} · ID ${order.id}`
        ),
        customer: cust,
        orderId: order.id,
        templateKey: 'contract_ended',
        actionLabel: t('到期通知', 'Expiry Notice'),
        urgencyRank: 1,
      });
    });

    return items.sort((a, b) => a.urgencyRank - b.urgencyRank);
  }, [
    birthdayCustomers,
    referenceDate, currentMonth,
    serviceDueOrders,
    pendingObligationOrders,
    pendingContractOrders,
    customerMap,
    language,
  ]);

  const followUpQueue = allFollowUps.filter(item => !item.notifiedDate);
  const backgroundQueue = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'birthday' | 'service' | 'obligation' | 'contract';
      title: string;
      subtitle: string;
      notifiedDate: string;
      orderId?: string;
      occurrence?: string;
      customer: Customer;
      templateKey: TemplateKey;
    }> = [];

    backgroundObligationOrders.forEach((order) => {
      const cust = customerMap.get(order.customerId);
      if (!cust) return;
      items.push({
        id: `bg-obl-${order.id}`,
        kind: 'obligation',
        title: `${cust.name} · ${order.productName}`,
        subtitle: t(
          `Obligation 到期日 ${order.obligationEndDate || '即将到期'} · 编号 ${order.id}`,
          `Obligation ends ${order.obligationEndDate || 'soon'} · ID ${order.id}`
        ),
        notifiedDate: (order.obligationNotifiedAt || '').slice(0, 10),
        orderId: order.id,
        customer: cust,
        templateKey: 'obligation_ended',
      });
    });

    backgroundContractOrders.forEach((order) => {
      const cust = customerMap.get(order.customerId);
      if (!cust) return;
      items.push({
        id: `bg-ctr-${order.id}`,
        kind: 'contract',
        title: `${cust.name} · ${order.productName}`,
        subtitle: t(
          `合约到期日 ${order.contractEndDate || '已到期'} · 编号 ${order.id}`,
          `Contract ends ${order.contractEndDate || 'ended'} · ID ${order.id}`
        ),
        notifiedDate: (order.contractNotifiedAt || '').slice(0, 10),
        orderId: order.id,
        customer: cust,
        templateKey: 'contract_ended',
      });
    });

    return items.concat(allFollowUps.filter(item => item.notifiedDate).map(item => ({ ...item, notifiedDate: item.notifiedDate!.slice(0, 10) })));
  }, [backgroundObligationOrders, backgroundContractOrders, customerMap, language, allFollowUps]);
  const visibleQueue = (showBackgroundReminders ? backgroundQueue : followUpQueue).filter(item => reminderFilter === 'all' || item.kind === reminderFilter);
  const pageCount = Math.max(1, Math.ceil(visibleQueue.length / 10));
  const currentPage = Math.min(reminderPage, pageCount);
  const visiblePending = followUpQueue.filter(item => reminderFilter === 'all' || item.kind === reminderFilter).slice((currentPage - 1) * 10, currentPage * 10);
  const visibleBackground = backgroundQueue.filter(item => reminderFilter === 'all' || item.kind === reminderFilter).slice((currentPage - 1) * 10, currentPage * 10);

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#79121C] tracking-tight">
            {t('欢迎回来，', 'Welcome back, ')}
            {consultant.name || 'Consultant'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {formattedToday} · {consultant.company || 'CRM SYSTEM'} ·{' '}
            {t('顾问编号', 'Consultant Code')}{' '}
            <span className="font-mono text-slate-700">
              {consultant.consultantCode || '-'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="px-3.5 min-h-[40px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            {t('管理信息模版', 'Manage Templates')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="px-3.5 min-h-[40px] text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
          >
            {t('查看订单追踪', 'Track Orders')}
          </button>
        </div>
      </div>

      {/* 4-Column Responsive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="text-left bg-white border border-slate-200 border-t-4 border-t-[#79121C] rounded-xl p-5 hover:border-slate-300 hover:border-t-[#79121C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-sm font-medium">
              {t('总顾客名单', 'Total Customers')}
            </span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 text-3xl font-bold text-[#79121C] font-mono tabular-nums">
            {customers.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {`Individual ${individualCount} · Corporate ${corporateCount}`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left bg-white border border-slate-200 border-t-4 border-t-[#79121C] rounded-xl p-5 hover:border-slate-300 hover:border-t-[#79121C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-sm font-medium">
              {t('追踪订单总数', 'Active Orders')}
            </span>
            <ClipboardList className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 text-3xl font-bold text-[#79121C] font-mono tabular-nums">
            {activeOrders.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {t('活跃月费总额', 'Active Monthly Fee')} RM{' '}
            {monthlyRecurringTotal.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left bg-white border border-slate-200 border-t-4 border-t-[#79121C] rounded-xl p-5 hover:border-slate-300 hover:border-t-[#79121C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-sm font-medium">
              {t('保养与合约提醒', 'Service & Contract Alerts')}
            </span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-3 text-3xl font-bold text-[#79121C] font-mono tabular-nums">
            {serviceDueOrders.length +
              pendingObligationOrders.length +
              pendingContractOrders.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {t('待保养', 'Service')} {serviceDueOrders.length} · Obligation{' '}
            {pendingObligationOrders.length} · {t('合约', 'Contract')}{' '}
            {pendingContractOrders.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('birthdays')}
          className="text-left bg-white border border-slate-200 border-t-4 border-t-[#79121C] rounded-xl p-5 hover:border-slate-300 hover:border-t-[#79121C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-sm font-medium">
              {t(`${currentMonth}月生日顾客`, 'Monthly Birthdays')}
            </span>
            <Cake className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-3 text-3xl font-bold text-[#79121C] font-mono tabular-nums">
            {birthdayCustomers.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {t(
              `今日寿星 ${todayBirthdaysCount} 位 · 一键发送祝福`,
              `${todayBirthdaysCount} today · Send birthday wish`
            )}
          </div>
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Priority Follow-up Queue */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#79121C] bg-[#79121C]">
            <div>
              <h3 className="text-base font-semibold text-white">
                {showBackgroundReminders
                  ? t('后台提醒（已发通知）', 'Background Alerts (Notified)')
                  : t('本月重点跟进提醒', 'Priority Follow-ups This Month')}
              </h3>
              <p className="text-xs text-white/85 mt-0.5">
                {showBackgroundReminders
                  ? t(
                      '手动标记已通知的提醒记录',
                      'Manually marked notified alerts'
                    )
                  : t(
                      '汇总本月生日寿星、定期保养到期及未发通知的合约/Obligation到期客户',
                      'Birthdays, service due, and unnotified Obligation / Contract expiries'
                    )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-white/90 tabular-nums">
                {showBackgroundReminders
                  ? t(
                      `${backgroundQueue.length} 项后台`,
                      `${backgroundQueue.length} archived`
                    )
                  : t(
                      `${followUpQueue.length} 项待办`,
                      `${followUpQueue.length} pending`
                    )}
              </span>
              {(backgroundQueue.length > 0 || showBackgroundReminders) && (
                <button
                  type="button"
                  onClick={() => { setShowBackgroundReminders((prev) => !prev); setReminderPage(1); }}
                  className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    showBackgroundReminders
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>
                    {showBackgroundReminders
                      ? t('返回前端待办', 'Back to Follow-ups')
                      : t(
                          `后台提醒 (${backgroundQueue.length})`,
                          `Background (${backgroundQueue.length})`
                        )}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 px-5 py-3 border-b border-slate-100">
            {['all', 'birthday', 'service', 'obligation', 'contract'].map(kind => (
              <button key={kind} type="button" onClick={() => { setReminderFilter(kind); setReminderPage(1); }} className={`px-3 py-2 rounded-lg text-xs font-medium ${reminderFilter === kind ? 'bg-[#79121C] text-white' : 'bg-slate-100 text-slate-700'}`}>{kind[0].toUpperCase() + kind.slice(1)}</button>
            ))}
          </div>
          {showBackgroundReminders ? (
            visibleBackground.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm text-slate-600">
                  {t(
                    '暂无已转入后台的到期提醒记录。',
                    'No notified alerts in background yet.'
                  )}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visibleBackground.map((item) => (
                  <li
                    key={item.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {item.kind === 'obligation' ? (
                          <CalendarClock className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-700 truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono">
                          {item.subtitle} · {t('已通知', 'Notified')}{' '}
                          {item.notifiedDate || t('已记录', 'Logged')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMessageComposer(
                            item.customer,
                            item.templateKey,
                            item.orderId
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t('再次发送', 'Resend')}</span>
                      </button>
                      {onToggleBackgroundReminder && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleBackgroundReminder(
                              item.orderId || item.customer.id,
                              item.kind,
                              false, item.occurrence
                            )
                          }
                          className="inline-flex items-center justify-center gap-1 px-2.5 min-h-[38px] text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('恢复前端', 'Restore')}</span>
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : visiblePending.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-slate-600">
                {t(
                  '本月暂无待处理的保养、到期或生日跟进事项。',
                  'No pending follow-ups for this month.'
                )}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visiblePending.map((item) => (
                <li
                  key={item.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {item.kind === 'birthday' && (
                        <Cake className="w-4 h-4 text-blue-600" />
                      )}
                      {item.kind === 'service' && (
                        <CalendarClock className="w-4 h-4 text-amber-600" />
                      )}
                      {item.kind === 'obligation' && (
                        <CalendarClock className="w-4 h-4 text-orange-600" />
                      )}
                      {item.kind === 'contract' && (
                        <ShieldAlert className="w-4 h-4 text-red-600" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenMessageComposer(
                          item.customer,
                          item.templateKey,
                          item.orderId
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{item.actionLabel}</span>
                    </button>
                    {onToggleBackgroundReminder && (
                        <button
                          type="button"
                          title={t(
                            '标记已通知并移至后台',
                            'Mark notified & move to background'
                          )}
                          aria-label={t(
                            '标记已通知并移至后台',
                            'Mark notified & move to background'
                          )}
                          onClick={() =>
                            onToggleBackgroundReminder(
                              item.orderId || item.customer.id,
                              item.kind,
                              true, item.occurrence
                            )
                          }
                          className="inline-flex items-center justify-center px-2.5 min-h-[40px] text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          {t('已通知', 'Notified')}
                        </button>
                      )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-center gap-3 px-5 py-3 border-t border-slate-100 text-xs">
            <button type="button" disabled={currentPage <= 1} onClick={() => setReminderPage(currentPage - 1)} className="px-3 py-2 rounded bg-slate-100 disabled:opacity-40">{t('上一页', 'Previous')}</button>
            <span>{currentPage} / {pageCount}</span>
            <button type="button" disabled={currentPage >= pageCount} onClick={() => setReminderPage(currentPage + 1)} className="px-3 py-2 rounded bg-slate-100 disabled:opacity-40">{t('下一页', 'Next')}</button>
          </div>
        </section>

        {/* Right Column: Circular Donut Chart Overview & Recent Orders */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#79121C] bg-[#79121C]">
            <h3 className="text-base font-semibold text-white">
              {t('数据分布圆形图表', 'Data Distribution')}
            </h3>
            <button
              type="button"
              onClick={() =>
                onNavigate(chartMode === 'segment' ? 'customers' : 'orders')
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-white hover:text-white/80 whitespace-nowrap"
            >
              <span>
                {chartMode === 'segment'
                  ? t('全部顾客', 'All Customers')
                  : t('全部订单', 'All Orders')}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="px-5 pt-4">
            <div
              role="group"
              aria-label={t('切换圆形图表维度', 'Switch chart dimension')}
              className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'status', label: t('订单状态', 'Status') },
                  { id: 'expiry', label: t('履约到期', 'Obl & Contract') },
                  { id: 'install', label: t('安装进度', 'Install') },
                  { id: 'segment', label: t('顾客分类', 'Segments') },
                ] as const
              ).map((tab) => {
                const active = chartMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setChartMode(tab.id);
                      setActiveSliceKey(null);
                    }}
                    className={`min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#79121C] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-center gap-6">
            {/* Circular Donut Chart */}
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 160 160"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label={t('CRM 数据圆形分布图', 'CRM Data Donut Chart')}
              >
                {/* Background Track */}
                <circle
                  cx="80"
                  cy="80"
                  r={donutGeometry.radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="20"
                />
                {/* Data Slices */}
                {donutGeometry.slices.map((slice) => {
                  const isFocused = activeSliceKey === slice.key;
                  const isDimmed =
                    activeSliceKey !== null && activeSliceKey !== slice.key;
                  return (
                    <circle
                      key={slice.key}
                      cx="80"
                      cy="80"
                      r={donutGeometry.radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={isFocused ? 24 : 20}
                      strokeDasharray={`${slice.dashLength} ${donutGeometry.circumference}`}
                      strokeDashoffset={slice.dashOffset}
                      opacity={isDimmed ? 0.35 : 1}
                      onMouseEnter={() => setActiveSliceKey(slice.key)}
                      onMouseLeave={() => setActiveSliceKey(null)}
                      onClick={() =>
                        setActiveSliceKey((prev) =>
                          prev === slice.key ? null : slice.key
                        )
                      }
                      className="cursor-pointer transition-all duration-200"
                    />
                  );
                })}
              </svg>

              {/* Center Metric Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                <span className="text-[11px] font-medium text-slate-500 leading-tight line-clamp-2">
                  {focusedSlice ? focusedSlice.label : chartSeries.totalLabel}
                </span>
                <span className="text-2xl font-bold text-[#79121C] font-mono tabular-nums mt-0.5">
                  {focusedSlice ? focusedSlice.count : chartSeries.totalValue}
                </span>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {focusedSlice && chartSeries.totalValue > 0
                    ? `${Math.round((focusedSlice.count / chartSeries.totalValue) * 100)}%`
                    : chartSeries.totalValue === 0
                      ? t('暂无数据', 'No Data')
                      : '100%'}
                </span>
              </div>
            </div>

            {/* Interactive Legend */}
            <ul className="flex-1 w-full space-y-1.5">
              {chartSeries.items.map((item) => {
                const pct =
                  chartSeries.totalValue > 0
                    ? Math.round((item.count / chartSeries.totalValue) * 100)
                    : 0;
                const isFocused = activeSliceKey === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveSliceKey(item.key)}
                      onMouseLeave={() => setActiveSliceKey(null)}
                      onClick={() =>
                        setActiveSliceKey((prev) =>
                          prev === item.key ? null : item.key
                        )
                      }
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                        isFocused ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span
                          className={`font-medium truncate ${item.textClass}`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {item.count} ({pct}%)
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="px-5 py-3 bg-slate-50 border-b border-slate-100">
            <span className="text-xs font-medium text-slate-600">
              {t('最近更新订单', 'Recent Orders')}
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {recentOrders.map((order) => {
              const cust = customerMap.get(order.customerId);
              const meta = getOrderStatusMeta(order.status, language);
              return (
                <li
                  key={order.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {cust?.name || order.customerId}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      <span className="font-mono">{order.id}</span> ·{' '}
                      {order.productName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-xs font-medium ${meta.textColor}`}>
                      {order.status}
                    </div>
                    <div className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                      {order.orderDate}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
};
