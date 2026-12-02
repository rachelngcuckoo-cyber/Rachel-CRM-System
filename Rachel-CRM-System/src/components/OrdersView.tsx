import { serviceMonth, formatServiceMonth, packageExpiry } from "../utils/crmHelpers";
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Columns3,
  Edit3,
  List,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Customer,
  Order,
  OrderInstallStatus,
  OrderPlanType,
  OrderStatus,
  TemplateKey,
} from '../types';
import {
  addMonthsToDate,
  getOrderPeriodStatus,
  getOrderStatusMeta,
  isOrderServiceDueThisMonth,
  ORDER_STATUS_OPTIONS,
  parseMonthDay,
} from '../utils/crmHelpers';
import { OrderKanbanBoard } from './OrderKanbanBoard';
import { useLanguage } from '../i18n/LanguageContext';

interface OrdersViewProps {
  orders: Order[];
  customers: Customer[];
  onAddOrder: (order: Order) => void;
  onUpdateOrder: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenMessageComposer: (
    customer: Customer,
    templateKey: TemplateKey,
    orderId?: string
  ) => void;
  isAddModalOpen: boolean;
  onCloseAddModal: () => void;
  onOpenAddModal: () => void;
  globalSearchQuery?: string;
  onClearGlobalSearch?: () => void;
}

const STATUS_FILTERS: Array<'ALL' | OrderStatus> = [
  'ALL',
  'Pending',
  'Processing',
  'Installed',
  'Service Due',
  'Obligation Ended',
  'Contract Ended',
  'Cancelled',
];

function StatusIcon({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'Installed':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'Service Due':
      return <CalendarClock className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    case 'Obligation Ended':
      return <CalendarClock className="w-3.5 h-3.5 text-orange-600 shrink-0" />;
    case 'Contract Ended':
      return <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />;
    default:
      return <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  }
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  customers,
  onAddOrder,
  onUpdateOrder,
  onDeleteOrder,
  onOpenMessageComposer,
  isAddModalOpen,
  onCloseAddModal,
  onOpenAddModal,
  globalSearchQuery = '',
  onClearGlobalSearch,
}) => {
  const { language, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [dateField, setDateField] = useState<
    'orderDate' | 'nextServiceDate' | 'obligationEndDate' | 'contractEndDate'
  >('orderDate');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [quickPreset, setQuickPreset] = useState<
    'none' | 'pending_today' | 'due_this_month'
  >('none');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const [formState, setFormState] = useState<Omit<Order, 'id'>>({
    customerId: customers[0]?.id || '',
    installStatus: undefined,
    productName: '',
    productSerialNumber: '',
    promotionCode: '',
    salesOrderKeyInDate: '',
    salesOrderNetDate: '',
    obligationMonths: undefined,
    contractMonths: undefined,
    planType: '' as OrderPlanType,
    monthlyFee: 0,
    orderDate: '',
    installDate: '',
    serviceCycleMonths: -1,
    serviceScheduleConfigured: true,
    nextServiceDate: '',
    obligationEndDate: '',
    contractEndDate: '',
    status: 'Processing',
    trackingNote: '',
  });

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    customers.forEach((c) => map.set(c.id, c));
    return map;
  }, [customers]);

  const getStatusSearchAliases = (status: OrderStatus): string => {
    switch (status) {
      case 'Pending':
        return 'pending 待确认';
      case 'Processing':
        return 'processing 进行中 备货 安排中';
      case 'Installed':
        return 'installed 已完成 已安装 正常使用中';
      case 'Service Due':
        return 'service due 待保养 待跟进保养 本月需保养';
      case 'Obligation Ended':
        return 'obligation ended obligation 到期 最低履约到期';
      case 'Contract Ended':
        return 'contract ended 合约已到期 已到期';
      case 'Cancelled':
        return 'cancelled 已取消 取消';
    }
  };

  const orderKpis = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const isInCurrentMonth = (dateStr: string): boolean => {
      const parsed = parseMonthDay(dateStr);
      return Boolean(
        parsed && parsed.year === currentYear && parsed.month === currentMonth
      );
    };

    const isPendingToday = (o: Order): boolean =>
      o.status === 'Pending' ||
      o.status === 'Processing' ||
      (o.status !== 'Cancelled' &&
        o.status !== 'Contract Ended' &&
        (o.nextServiceDate === todayStr ||
          o.obligationEndDate === todayStr ||
          o.contractEndDate === todayStr));

    const isDueThisMonth = (o: Order): boolean => {
      if (o.status === 'Cancelled') return false;
      return (
        isOrderServiceDueThisMonth(o, now) ||
        o.status === 'Obligation Ended' ||
        o.status === 'Contract Ended' ||
        isInCurrentMonth(o.obligationEndDate) ||
        isInCurrentMonth(o.contractEndDate)
      );
    };

    let pendingCount = 0;
    let processingCount = 0;
    let pendingTodayTotal = 0;
    let serviceDueMonthCount = 0;
    let obligationDueMonthCount = 0;
    let contractDueMonthCount = 0;
    let dueThisMonthTotal = 0;
    let installedCount = 0;
    let activeMonthlyRevenue = 0;

    orders.forEach((o) => {
      if (o.status === 'Pending') pendingCount += 1;
      if (o.status === 'Processing') processingCount += 1;
      if (isPendingToday(o)) pendingTodayTotal += 1;

      const srvDue = isOrderServiceDueThisMonth(o, now);
      const oblDue =
        o.status !== 'Cancelled' &&
        (o.status === 'Obligation Ended' ||
          isInCurrentMonth(o.obligationEndDate));
      const ctrDue =
        o.status !== 'Cancelled' &&
        (o.status === 'Contract Ended' || isInCurrentMonth(o.contractEndDate));

      if (srvDue) serviceDueMonthCount += 1;
      if (oblDue) obligationDueMonthCount += 1;
      if (ctrDue) contractDueMonthCount += 1;
      if (isDueThisMonth(o)) dueThisMonthTotal += 1;

      if (o.status === 'Installed') {
        installedCount += 1;
      }
      if (o.status !== 'Cancelled' && o.status !== 'Contract Ended') {
        activeMonthlyRevenue += Number(o.monthlyFee) || 0;
      }
    });

    return {
      totalOrders: orders.length,
      cancelledCount: orders.filter((o) => o.status === 'Cancelled').length,
      pendingCount,
      processingCount,
      pendingTodayTotal,
      serviceDueMonthCount,
      obligationDueMonthCount,
      contractDueMonthCount,
      dueThisMonthTotal,
      installedCount,
      activeMonthlyRevenue,
      isPendingToday,
      isDueThisMonth,
    };
  }, [orders]);

  const searchMatchedOrders = useMemo(() => {
    const localQ = searchQuery.trim().toLowerCase();
    const globalQ = globalSearchQuery.trim().toLowerCase();

    const matchesOrderQuery = (
      o: Order,
      cust: Customer | undefined,
      q: string
    ): boolean => {
      const statusAliases = getStatusSearchAliases(o.status);
      return (
        o.id.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        statusAliases.includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        (o.productSerialNumber?.toLowerCase().includes(q) ?? false) ||
        o.trackingNote.toLowerCase().includes(q) ||
        (cust?.name.toLowerCase().includes(q) ?? false) ||
        (cust?.phone.toLowerCase().includes(q) ?? false) ||
        (cust?.phone2?.toLowerCase().includes(q) ?? false) ||
        (cust?.phone3?.toLowerCase().includes(q) ?? false) ||
        (cust?.officePhone?.toLowerCase().includes(q) ?? false)
      );
    };

    return orders.filter((o) => {
      if (quickPreset === 'pending_today' && !orderKpis.isPendingToday(o)) {
        return false;
      }
      if (quickPreset === 'due_this_month' && !orderKpis.isDueThisMonth(o)) {
        return false;
      }

      // Date range filter
      if (startDate || endDate) {
        const targetDate = o[dateField];
        if (!targetDate) return false;
        if (startDate && targetDate < startDate) return false;
        if (endDate && targetDate > endDate) return false;
      }

      const cust = customerMap.get(o.customerId);
      if (globalQ && !matchesOrderQuery(o, cust, globalQ)) return false;
      if (localQ && !matchesOrderQuery(o, cust, localQ)) return false;
      return true;
    });
  }, [
    orders,
    searchQuery,
    globalSearchQuery,
    customerMap,
    startDate,
    endDate,
    dateField,
    quickPreset,
    orderKpis,
  ]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ALL') return searchMatchedOrders;
    return searchMatchedOrders.filter((o) => o.status === statusFilter);
  }, [searchMatchedOrders, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    globalSearchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    quickPreset !== 'none';

  const applyDatePreset = (daysBack: number | null) => {
    if (daysBack === null) {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - daysBack);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    onClearGlobalSearch?.();
    setStatusFilter('ALL');
    setStartDate('');
    setEndDate('');
    setQuickPreset('none');
  };

  const openEditModal = (order: Order) => {
    setEditingOrder(order);
    setFormState({
      customerId: order.customerId,
      installStatus: order.installStatus,
      productName: order.productName,
      productSerialNumber: order.productSerialNumber || '',
      promotionCode: order.promotionCode || '',
      salesOrderKeyInDate: order.salesOrderKeyInDate || '',
      salesOrderNetDate: order.salesOrderNetDate || '',
      obligationMonths: order.obligationMonths,
      contractMonths: order.contractMonths,
      planType: order.serviceScheduleConfigured ? order.planType : ('' as OrderPlanType),
      monthlyFee: order.monthlyFee,
      orderDate: order.orderDate,
      installDate: order.installDate,
      serviceCycleMonths: order.serviceScheduleConfigured ? order.serviceCycleMonths : -1,
      serviceScheduleConfigured: true,
      freeServiceMonths: order.freeServiceMonths,
      nextServiceDate: order.nextServiceDate,
      obligationEndDate: order.obligationEndDate || '',
      contractEndDate: order.contractEndDate,
      status: order.status,
      trackingNote: order.trackingNote,
    });
    setFormError('');
  };

  const resetAndCloseModal = () => {
    setEditingOrder(null);
    onCloseAddModal();
    setFormState({
      customerId: customers[0]?.id || '',
      installStatus: undefined,
      productName: '',
      productSerialNumber: '',
      promotionCode: '',
      salesOrderKeyInDate: '',
      salesOrderNetDate: '',
      obligationMonths: undefined,
      contractMonths: undefined,
      planType: '' as OrderPlanType,
      monthlyFee: 0,
      orderDate: '',
      installDate: '',
      serviceCycleMonths: -1,
    serviceScheduleConfigured: true,
      nextServiceDate: '',
      obligationEndDate: '',
      contractEndDate: '',
      status: 'Processing',
      trackingNote: '',
    });
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.customerId) {
      setFormError(t('请先选择所属顾客。', 'Please select a customer.'));
      return;
    }
    if (!formState.productName.trim()) {
      setFormError(
        t('请输入产品或服务名称。', 'Please enter a product model or service.')
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const effectiveNetDate =
      formState.installStatus === 'Installed'
        ? formState.salesOrderNetDate || ''
        : '';
    const baseDate =
      effectiveNetDate ||
      formState.salesOrderKeyInDate ||
      formState.orderDate ||
      '';
    const computedObligationEnd =
      formState.obligationEndDate ||
      (baseDate && formState.obligationMonths
        ? addMonthsToDate(baseDate, formState.obligationMonths)
        : '');
    const computedContractEnd =
      formState.contractEndDate ||
      (baseDate && formState.contractMonths
        ? addMonthsToDate(baseDate, formState.contractMonths)
        : '');
    const resolvedOrderDate =
      formState.orderDate || formState.salesOrderKeyInDate || today;

    if (!formState.planType) { setFormError('Select Purchase Type'); return; }
    if (![0,4,6,12].includes(formState.serviceCycleMonths)) { setFormError('Select Service Cycle'); return; }
    if (formState.planType === 'Outright' && formState.serviceCycleMonths > 0 && !(Number(formState.freeServiceMonths)>0)) { setFormError('Enter Free Service Period'); return; }
    const payload = {
      ...editingOrder,
      ...formState,
      installDate: effectiveNetDate || formState.installDate,
      nextServiceDate: effectiveNetDate && formState.serviceCycleMonths>0 ? addMonthsToDate(effectiveNetDate,formState.serviceCycleMonths) : '',
      monthlyFee: formState.planType === 'Outright' ? 0 : formState.monthlyFee,
      obligationMonths: formState.planType === 'Outright' ? undefined : formState.obligationMonths,
      contractMonths: formState.planType === 'Outright' ? undefined : formState.contractMonths,
      productName: formState.productName.trim(),
      productSerialNumber: (formState.productSerialNumber || '').trim(),
      salesOrderNetDate: effectiveNetDate,
      orderDate: resolvedOrderDate,
      obligationEndDate: formState.planType === "Outright" ? "" : computedObligationEnd,
      contractEndDate: formState.planType === "Outright" ? "" : computedContractEnd,
    };

    if (editingOrder) {
      onUpdateOrder({
        id: editingOrder.id,
        ...payload,
      });
    } else {
      const year = new Date().getFullYear();
      const newId = `ORD-${year}-${Date.now().toString().slice(-4)}`;
      onAddOrder({
        id: newId,
        ...payload,
      });
    }
    resetAndCloseModal();
  };

  const getSuggestedTemplateForOrder = (status: OrderStatus): TemplateKey => {
    if (status === 'Service Due') return 'service_month';
    if (status === 'Obligation Ended') return 'obligation_ended';
    if (status === 'Contract Ended') return 'contract_ended';
    return 'template_1';
  };

  const showFormModal = isAddModalOpen || editingOrder !== null;

  return (
    <div className="space-y-5">
      {/* Quick Business KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={clearAllFilters}
          className={`text-left bg-white border border-t-[3px] rounded-xl p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78121C] ${
            !hasActiveFilters
              ? 'border-[#78121C] ring-1 ring-[#78121C]/20'
              : 'border-slate-200 border-t-[#78121C] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">
              {t('总订单数', 'Total Orders')}
            </span>
            <ClipboardList className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#78121C] tabular-nums">
            {orderKpis.totalOrders}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {t('已安装', 'Installed')} {orderKpis.installedCount} ·{' '}
            {t('已取消', 'Cancelled')} {orderKpis.cancelledCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setQuickPreset((prev) =>
              prev === 'pending_today' ? 'none' : 'pending_today'
            );
          }}
          className={`text-left bg-white border border-t-[3px] rounded-xl p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78121C] ${
            quickPreset === 'pending_today'
              ? 'border-[#78121C] ring-1 ring-[#78121C]/20'
              : 'border-slate-200 border-t-[#78121C] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">
              {t('今日待处理订单', 'Pending Today')}
            </span>
            <Clock className="w-4 h-4 text-[#78121C]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#78121C] tabular-nums">
            {orderKpis.pendingTodayTotal}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {t('待确认', 'Pending')} {orderKpis.pendingCount} ·{' '}
            {t('进行中', 'Processing')} {orderKpis.processingCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setQuickPreset((prev) =>
              prev === 'due_this_month' ? 'none' : 'due_this_month'
            );
          }}
          className={`text-left bg-white border border-t-[3px] rounded-xl p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78121C] ${
            quickPreset === 'due_this_month'
              ? 'border-amber-600 ring-1 ring-amber-600/20'
              : 'border-slate-200 border-t-[#78121C] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">
              {t('本月到期订单', 'Due This Month')}
            </span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#78121C] tabular-nums">
            {orderKpis.dueThisMonthTotal}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {t('保养', 'Service')} {orderKpis.serviceDueMonthCount} · Obligation{' '}
            {orderKpis.obligationDueMonthCount} · {t('合约', 'Contract')}{' '}
            {orderKpis.contractDueMonthCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setQuickPreset('none');
            setStatusFilter((prev) =>
              prev === 'Installed' ? 'ALL' : 'Installed'
            );
          }}
          className={`text-left bg-white border border-t-[3px] rounded-xl p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78121C] ${
            statusFilter === 'Installed' && quickPreset === 'none'
              ? 'border-emerald-600 ring-1 ring-emerald-600/20'
              : 'border-slate-200 border-t-[#78121C] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">
              {t('已安装 / 活跃订单', 'Installed / Active')}
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#78121C] tabular-nums">
            {orderKpis.installedCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {t('活跃月费', 'Monthly Fee')} RM{' '}
            {orderKpis.activeMonthlyRevenue.toLocaleString()}
          </div>
        </button>
      </div>

      {/* Search, Date Range Filter, View Mode Switcher & Status Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                '搜索订单号、顾客姓名、电话、序列号或状态...',
                'Search order ID, name, phone, serial no, status...'
              )}
              aria-label={t('搜索订单', 'Search orders')}
              className="w-full min-h-[44px] pl-10 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#78121C] focus:border-[#78121C]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
            <div className="text-xs text-slate-500 tabular-nums">
              {t(
                `共 ${
                  viewMode === 'kanban'
                    ? searchMatchedOrders.length
                    : filteredOrders.length
                } 笔订单（总计 ${orders.length} 笔）`,
                `Showing ${
                  viewMode === 'kanban'
                    ? searchMatchedOrders.length
                    : filteredOrders.length
                } of ${orders.length} orders`
              )}
            </div>

            <div
              role="group"
              aria-label={t('切换订单视图模式', 'Switch order view mode')}
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'list'
                    ? 'bg-[#78121C] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{t('列表视图', 'List View')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'kanban'
                    ? 'bg-[#78121C] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>{t('看板视图', 'Kanban View')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Date Range Filter Row */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{t('日期筛选', 'Date Filter')}</span>
            </div>

            <select
              aria-label={t('选择筛选日期字段', 'Select date field')}
              value={dateField}
              onChange={(e) =>
                setDateField(
                  e.target.value as
                    | 'orderDate'
                    | 'nextServiceDate'
                    | 'obligationEndDate'
                    | 'contractEndDate'
                )
              }
              className="min-h-[40px] px-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#78121C]"
            >
              <option value="orderDate">{t('下单日期', 'Order Date')}</option>
              <option value="nextServiceDate">
                {t('下次保养日', 'Next Service Date')}
              </option>
              <option value="obligationEndDate">
                {t('Obligation 到期日', 'Obligation End Date')}
              </option>
              <option value="contractEndDate">
                {t('合约到期日', 'Contract End Date')}
              </option>
            </select>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label={t('开始日期', 'Start Date')}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[40px] px-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#78121C]"
              />
              <span className="text-xs text-slate-400">{t('至', 'to')}</span>
              <input
                type="date"
                aria-label={t('结束日期', 'End Date')}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="min-h-[40px] px-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#78121C]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyDatePreset(30)}
              className="px-2.5 min-h-[36px] text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              {t('近30天', 'Last 30d')}
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(365)}
              className="px-2.5 min-h-[36px] text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              {t('近1年', 'Last 1y')}
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(null)}
              className="px-2.5 min-h-[36px] text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              {t('全部日期', 'All Dates')}
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-xs font-medium text-[#78121C] bg-[#F9EFF0] hover:bg-[#F1DDE0] rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('重置筛选', 'Reset')}</span>
              </button>
            )}
          </div>
        </div>

        {viewMode === 'list' && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#78121C] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? t('全部状态', 'All Statuses') : st}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Kanban View */}
      {viewMode === 'kanban' ? (
        searchMatchedOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center">
            <p className="text-sm font-medium text-slate-800">
              {t('没有符合当前搜索条件的订单', 'No matching orders found')}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {t(
                '您可以清空搜索词，或点击下方按钮创建新订单。',
                'Clear filters or click below to create a new order.'
              )}
            </p>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="mt-4 inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-white bg-[#78121C] hover:bg-[#5E0D15] rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t('新增订单', 'Add Order')}</span>
            </button>
          </div>
        ) : (
          <OrderKanbanBoard
            orders={searchMatchedOrders}
            customerMap={customerMap}
            onMoveOrderStatus={(order, nextStatus) =>
              onUpdateOrder({ ...order, status: nextStatus })
            }
            onEditOrder={openEditModal}
            onDeleteOrder={(id) => setConfirmDeleteId(id)}
            onOpenMessageComposer={onOpenMessageComposer}
          />
        )
      ) : /* List View Empty State */ filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center">
          <p className="text-sm font-medium text-slate-800">
            {t('没有符合当前条件的订单', 'No matching orders found')}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              '您可以切换状态筛选，或点击下方按钮创建新订单。',
              'Adjust filters or click below to create a new order.'
            )}
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-4 inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-white bg-[#78121C] hover:bg-[#5E0D15] rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('新增订单', 'Add Order')}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table (1024px+) */}
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#78121C] text-xs font-medium text-white">
                    <th className="py-3 px-4">
                      {t('订单编号 / 下单日', 'Order ID / Date')}
                    </th>
                    <th className="py-3 px-4">
                      {t('顾客姓名', 'Customer')}
                    </th>
                    <th className="py-3 px-4">
                      {t('产品与方案', 'Product & Plan')}
                    </th>
                    <th className="py-3 px-4">
                      {t(
                        '保养 / Obligation / 合约到期',
                        'Service / Obligation / Contract'
                      )}
                    </th>
                    <th className="py-3 px-4">
                      {t('当前状态', 'Current Status')}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {t('操作', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredOrders.map((order) => {
                    const cust = customerMap.get(order.customerId);
                    const meta = getOrderStatusMeta(order.status, language);
                    const periodStatus = getOrderPeriodStatus(
                      order,
                      new Date(),
                      language
                    );
                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {order.id}
                          </div>
                          <div className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">
                            {order.orderDate}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-medium text-slate-900">
                            {cust?.name || order.customerId}
                          </div>
                          <div className="font-mono text-xs text-slate-400 mt-0.5">
                            {cust?.phone || ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-[260px]">
                          <div className="font-medium text-slate-900 truncate">
                            {order.productName}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {order.planType} ·{' '}
                            {order.monthlyFee > 0
                              ? `RM ${order.monthlyFee}${t('/月', '/mo')}`
                              : t('买断/无月费', 'Outright / No Fee')}
                            {order.productSerialNumber
                              ? ` · SN: ${order.productSerialNumber}`
                              : ''}
                          </div>
                          {order.trackingNote && (
                            <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                              {order.trackingNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top font-mono text-xs tabular-nums">
                          <div className="text-slate-700">
                            {t('保养：', 'Service: ')}
                            {formatServiceMonth(serviceMonth(order)) || '-'}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            Obligation：{order.obligationEndDate || '-'}
                          </div>
                          <div className="text-slate-400 mt-0.5">
                            {t('合约：', 'Contract: ')}
                            {order.contractEndDate || '-'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center gap-1.5">
                            <StatusIcon status={order.status} />
                            <select
                              aria-label={t(
                                `修改订单 ${order.id} 状态`,
                                `Change status for order ${order.id}`
                              )}
                              value={order.status}
                              onChange={(e) =>
                                onUpdateOrder({
                                  ...order,
                                  status: e.target.value as OrderStatus,
                                })
                              }
                              className={`text-xs font-medium bg-transparent border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#78121C] ${meta.textColor}`}
                            >
                              {ORDER_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="mt-2 space-y-0.5 text-xs whitespace-nowrap">
                            <div>
                              <span className="text-slate-500">
                                Obligation：
                              </span>
                              <span className={periodStatus.obligation.textClass}>
                                {periodStatus.obligation.label}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">
                                Contract Ended：
                              </span>
                              <span className={periodStatus.contract.textClass}>
                                {periodStatus.contract.label}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center justify-end gap-1">
                            {cust && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenMessageComposer(
                                    cust,
                                    getSuggestedTemplateForOrder(order.status),
                                    order.id
                                  )
                                }
                                title={t(
                                  '套用信息模版发送提醒',
                                  'Send Template Notice'
                                )}
                                aria-label={t(
                                  `发送订单 ${order.id} 提醒`,
                                  `Send notice for order ${order.id}`
                                )}
                                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#78121C] hover:bg-[#F9EFF0] transition-colors"
                              >
                                <MessageSquare className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(order)}
                              title={t('编辑订单', 'Edit Order')}
                              aria-label={t(
                                `编辑订单 ${order.id}`,
                                `Edit order ${order.id}`
                              )}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(order.id)}
                              title={t('删除订单', 'Delete Order')}
                              aria-label={t(
                                `删除订单 ${order.id}`,
                                `Delete order ${order.id}`
                              )}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tablet Portrait & Mobile Responsive 2-Column Grid */}
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredOrders.map((order) => {
              const cust = customerMap.get(order.customerId);
              const meta = getOrderStatusMeta(order.status, language);
              const periodStatus = getOrderPeriodStatus(
                order,
                new Date(),
                language
              );
              return (
                <div
                  key={order.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-mono text-slate-400">
                          {order.id} · {order.orderDate}
                        </div>
                        <div className="text-base font-semibold text-slate-900 truncate mt-0.5">
                          {order.productName}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {cust?.name || order.customerId} · {order.planType}
                          {order.monthlyFee > 0
                            ? ` · RM ${order.monthlyFee}${t('/月', '/mo')}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs font-mono text-slate-600 grid grid-cols-2 gap-x-2 gap-y-1 pt-1">
                      <div>
                        {t('下次保养：', 'Service: ')}
                        {formatServiceMonth(serviceMonth(order)) || '-'}
                      </div>
                      <div>Obligation：{order.obligationEndDate || '-'}</div>
                      <div className="col-span-2">
                        {t('合约到期：', 'Contract End: ')}
                        {order.contractEndDate || '-'}
                      </div>
                    </div>

                    {order.trackingNote && (
                      <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        {order.trackingNote}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <StatusIcon status={order.status} />
                        <select
                          aria-label={t(
                            `修改订单 ${order.id} 状态`,
                            `Change status for order ${order.id}`
                          )}
                          value={order.status}
                          onChange={(e) =>
                            onUpdateOrder({
                              ...order,
                              status: e.target.value as OrderStatus,
                            })
                          }
                          className={`min-h-[40px] text-xs font-medium bg-white border border-slate-200 rounded-lg px-2.5 ${meta.textColor}`}
                        >
                          {ORDER_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {cust && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenMessageComposer(
                                cust,
                                getSuggestedTemplateForOrder(order.status),
                                order.id
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 min-h-[40px] text-xs font-medium text-[#78121C] bg-[#F9EFF0] rounded-lg"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{t('通知', 'Notify')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(order)}
                          aria-label={t(
                            `编辑订单 ${order.id}`,
                            `Edit order ${order.id}`
                          )}
                          className="inline-flex items-center justify-center w-10 h-10 text-slate-700 bg-slate-100 rounded-lg"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(order.id)}
                          aria-label={t(
                            `删除订单 ${order.id}`,
                            `Delete order ${order.id}`
                          )}
                          className="inline-flex items-center justify-center w-10 h-10 text-red-600 bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1 border-t border-slate-100">
                      <div>
                        <span className="text-slate-500">Obligation：</span>
                        <span className={periodStatus.obligation.textClass}>
                          {periodStatus.obligation.label}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Contract Ended：</span>
                        <span className={periodStatus.contract.textClass}>
                          {periodStatus.contract.label}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Order Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={
            editingOrder
              ? t('编辑订单', 'Edit Order')
              : t('新增订单', 'Add Order')
          }
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                {editingOrder
                  ? t(
                      `编辑订单 ${editingOrder.id}`,
                      `Edit Order ${editingOrder.id}`
                    )
                  : t('新增订单追踪', 'Add Order')}
              </h2>
              <button
                type="button"
                onClick={resetAndCloseModal}
                aria-label={t('关闭窗口', 'Close')}
                className="flex items-center justify-center w-11 h-11 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {formError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    {t('所属顾客 *', 'Customer *')}
                  </label>
                  <select
                    value={formState.customerId}
                    onChange={(e) =>
                      setFormState({ ...formState, customerId: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  >
                    {customers.length === 0 && (
                      <option value="">
                        {t(
                          '暂无顾客，请先添加顾客',
                          'No customers yet, add one first'
                        )}
                      </option>
                    )}
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    {t('订单状态', 'Order Status')}
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        status: e.target.value as OrderStatus,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  >
                    {ORDER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Product Model *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.productName}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        productName: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Product Serial Number
                  </label>
                  <input
                    type="text"
                    value={formState.productSerialNumber || ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        productSerialNumber: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Promotion Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={formState.promotionCode || ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        promotionCode: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    {t(
                      '安装状态 (Installed / Non-Installed)',
                      'Install Status'
                    )}
                  </label>
                  <select
                    value={formState.installStatus || ''}
                    onChange={(e) => {
                      const nextInstall =
                        (e.target.value as OrderInstallStatus) || undefined;
                      setFormState({
                        ...formState,
                        installStatus: nextInstall,
                        salesOrderNetDate:
                          nextInstall === 'Installed'
                            ? formState.salesOrderNetDate
                            : '',
                      });
                    }}
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  >
                    <option value="">-</option>
                    <option value="Installed">Installed</option>
                    <option value="Non-Installed">Non-Installed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Purchase Type
                  </label>
                  <select
                    value={formState.planType}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        planType: e.target.value as OrderPlanType,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  >
                    <option value="">Select Purchase Type</option><option value="Rental">Rental</option>
                    <option value="Outright">Outright</option>
                    {editingOrder?.planType === "Service Plan" && <option value="Service Plan">Service Plan</option>}
                  </select>
                </div>

                <div hidden={formState.planType === 'Outright'}>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    {t('月费 (RM)', 'Monthly Fee (RM)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={formState.monthlyFee || ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        monthlyFee: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Sales Order Key-in Date
                  </label>
                  <input
                    type="date"
                    value={formState.salesOrderKeyInDate || ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        salesOrderKeyInDate: e.target.value,
                        orderDate: e.target.value || formState.orderDate,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
                <div>
                  <label
                    className={`block text-xs font-medium mb-1.5 ${
                      formState.installStatus === 'Installed'
                        ? 'text-slate-600'
                        : 'text-slate-400'
                    }`}
                  >
                    Sales Order Net Date
                  </label>
                  <input
                    type="date"
                    disabled={formState.installStatus !== 'Installed'}
                    value={formState.salesOrderNetDate || ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        salesOrderNetDate: e.target.value,
                      })
                    }
                    className={`w-full min-h-[44px] px-3 text-sm font-mono border rounded-lg focus:outline-none ${
                      formState.installStatus === 'Installed'
                        ? 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-[#78121C]'
                        : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  />
                </div>
                <div hidden={formState.planType === 'Outright'}>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Obligation Months
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formState.obligationMonths ?? ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        obligationMonths: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
                <div hidden={formState.planType === 'Outright'}>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Contract Months
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formState.contractMonths ?? ''}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        contractMonths: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
<div><label className="block text-xs font-medium mb-1.5">Service Cycle</label><select className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg bg-white" value={formState.serviceCycleMonths === -1 ? "" : String(formState.serviceCycleMonths)} onChange={e => setFormState(p=>({...p,serviceCycleMonths:e.target.value===""?-1:Number(e.target.value)}))}><option value="">Select Service Cycle</option><option value="4">Every 4 Months</option><option value="6">Every 6 Months</option><option value="12">Every 12 Months</option><option value="0">Not Applicable</option></select></div><div hidden={formState.planType !== 'Outright'}><label>Free Service Period (Months)</label><div className="flex gap-2">{[12,24,36,60].map(n=><button type="button" key={n} className="border rounded px-2" onClick={()=>setFormState(p=>({...p,freeServiceMonths:n}))}>{n}m</button>)}</div><input type="number" min="0" className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg bg-white" value={formState.freeServiceMonths??''} onChange={e=>setFormState(p=>({...p,freeServiceMonths:Number(e.target.value)}))}/><p>Expiry: {packageExpiry({...formState,installDate:formState.salesOrderNetDate||formState.installDate})||'—'}</p></div>
                <div hidden={formState.planType === 'Outright'}>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    {t('Obligation 到期日', 'Obligation End Date')}
                  </label>
                  <input
                    type="date"
                    value={formState.obligationEndDate}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        obligationEndDate: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
                <div hidden={formState.planType === 'Outright'}>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    {t('合约到期日 (Contract End)', 'Contract End Date')}
                  </label>
                  <input
                    type="date"
                    value={formState.contractEndDate}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        contractEndDate: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('追踪进度备注', 'Tracking Note')}
                </label>
                <textarea
                  rows={3}
                  value={formState.trackingNote}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      trackingNote: e.target.value,
                    })
                  }
                  className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#78121C]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={resetAndCloseModal}
                  className="px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  {t('取消', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 min-h-[44px] text-sm font-medium text-white bg-[#78121C] hover:bg-[#5E0D15] rounded-lg"
                >
                  {editingOrder
                    ? t('保存订单', 'Save Order')
                    : t('确认创建', 'Create Order')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-label={t('确认删除订单', 'Confirm delete order')}
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              {t(
                `确认删除订单 ${confirmDeleteId}？`,
                `Delete order ${confirmDeleteId}?`
              )}
            </h3>
            <p className="text-sm text-slate-600">
              {t(
                '删除后该订单追踪记录将永久移除，无法撤销。',
                'This order tracking record will be permanently removed and cannot be undone.'
              )}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                {t('取消', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteOrder(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 min-h-[44px] text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                {t('确认删除', 'Confirm Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
