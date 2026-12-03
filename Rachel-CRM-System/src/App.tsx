import { supabase } from './supabase';
import { loadCloudReminders, markCloudReminder, restoreCloudReminder, normalizeReminderDate, type ReminderRecord, type ReminderTarget, type ReminderKind } from './cloudReminders';
import { loadCloudTemplates, saveCloudTemplate } from './cloudTemplates';
import { loadCloudProfile, saveCloudProfile } from './cloudProfile';
import {
  loadCloudCustomers,
  saveCloudCustomer,
  deleteCloudCustomer,
} from './cloudCustomers';
import {
  loadCloudOrders,
  createCloudOrder,
  updateCloudOrder,
  deleteCloudOrder,
} from './cloudOrders';
import { serviceMonth, formatServiceMonth } from "./utils/crmHelpers";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CRMSystemState,
  ConsultantProfile,
  Customer,
  CustomerSubView,
  ImportantPendingItem,
  MessageTemplate,
  NavSection,
  Order,
  SettingsTab,
  TemplateKey,
} from './types';
import {
  DEFAULT_TEMPLATES,
} from './data/seedData';
import {
  customerMatchesSubView,
  getBirthdayTiming,
  getOrderStatusMeta,
  isBirthdayInMonth,
  isOrderContractEndingOrEnded,
  isOrderObligationEndingOrEnded,
  isOrderServiceDueThisMonth,
} from './utils/crmHelpers';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeDashboard } from './components/HomeDashboard';
import { CustomersView } from './components/CustomersView';
import { OrdersView } from './components/OrdersView';
import { BirthdaysView } from './components/BirthdaysView';
import { TemplatesView } from './components/TemplatesView';
import { SettingsView } from './components/SettingsView';
import { MessageComposerModal } from './components/MessageComposerModal';
import { ToastContainer, ToastItem } from './components/Toast';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';

const STORAGE_KEY = 'crm_system_state_v2';
const LEGACY_STORAGE_KEY = 'crm_system_state_v1';

function mergeDefaultTemplates(existing: MessageTemplate[]): MessageTemplate[] {
  const existingMap = new Map(existing.map((t) => [t.key, t]));
  return DEFAULT_TEMPLATES.map((def) => existingMap.get(def.key) || def);
}

function clearLegacyCache() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && [STORAGE_KEY, LEGACY_STORAGE_KEY].some(prefix => key === prefix || key.startsWith(prefix + '_'))) {
      localStorage.removeItem(key);
    }
  }
}

function loadInitialState(): CRMSystemState {
  return {
    customers: [],
    orders: [],
    templates: DEFAULT_TEMPLATES,
    consultant: {
      name: '',
      title: '',
      consultantCode: '',
      phone: '',
      email: '',
      company: '',
      signature: '',
      avatarUrl: '',
    },
  };
}

function reminderDate(kind: ReminderKind, date: string): string {
  // Keep the existing birthday UI key, but store Feb 29 as Feb 28 in non-leap years.
  if (kind === 'birthday' && /^\d{4}-02-29$/.test(date)) {
    const year = Number(date.slice(0, 4));
    if (year % 4 !== 0 || (year % 100 === 0 && year % 400 !== 0)) date = `${year}-02-28`;
  }
  return normalizeReminderDate(kind, date);
}

function CRMAppContent({ userId }: { userId: string }) {
  const { language, t } = useLanguage();
  const [systemState, setSystemState] = useState<CRMSystemState>(loadInitialState);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudError, setCloudError] = useState(false);
  const [reminderRecords, setReminderRecords] = useState<ReminderRecord[]>([]);
  const [remindersReady, setRemindersReady] = useState(false);
  const reminderBusy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setCloudReady(false);
    setCloudError(false);
    setRemindersReady(false);
    async function loadAccount() {
      try {
        clearLegacyCache();
        const [profile, customers, orders, templates, reminders] = await Promise.all([
          loadCloudProfile(), loadCloudCustomers(), loadCloudOrders(),
          loadCloudTemplates(), loadCloudReminders(),
        ]);
        if (cancelled) return;
        setSystemState({ consultant: profile || loadInitialState().consultant,
          customers, orders, templates: mergeDefaultTemplates(templates) });
        setReminderRecords(reminders);
        setRemindersReady(true);
        setCloudReady(true);
      } catch (error) {
        console.error('CRM account load failed:', error);
        if (!cancelled) setCloudError(true);
      }
    }
    void loadAccount();
    return () => { cancelled = true; };
  }, [userId]);
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [customerSubView, setCustomerSubView] =
    useState<CustomerSubView>('all');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('consultant');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Add modals controlled from TopBar CTA or view buttons
  const [addCustomerModalOpen, setAddCustomerModalOpen] = useState(false);
  const [addOrderModalOpen, setAddOrderModalOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [focusedCustomerId, setFocusedCustomerId] = useState<string | null>(
    null
  );

  // Message composer modal state
  const [composerState, setComposerState] = useState<{
    isOpen: boolean;
    customer: Customer | null;
    templateKey: TemplateKey;
    orderId?: string;
  }>({
    isOpen: false,
    customer: null,
    templateKey: 'template_1',
  });

  // Toast notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const [referenceDate, setReferenceDate] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => { const now = new Date(); setReferenceDate(prev => prev.toDateString() === now.toDateString() ? prev : now); }, 60000); return () => window.clearInterval(timer); }, []);

  const reminderCustomers = useMemo(() => systemState.customers.map(c => {
    const key = `${referenceDate.getFullYear()}-${c.birthday.slice(5)}`;
    const records: Record<string, string> = {};
    if (c.birthday) {
      try {
        const date = reminderDate('birthday', key);
        const record = reminderRecords.find(r => r.kind === 'birthday' && r.customerId === c.id && r.orderId === null && r.occurrenceDate === date);
        if (record) records[key] = record.notifiedAt;
      } catch { /* Invalid birthday cannot have a cloud reminder. */ }
    }
    return { ...c, birthdayReminderNotified: records };
  }), [systemState.customers, reminderRecords, referenceDate]);

  const reminderOrders = useMemo(() => systemState.orders.map(o => {
    const records = reminderRecords.filter(r => r.orderId === o.id && r.customerId === o.customerId);
    const serviceKey = (o.serviceScheduleConfigured ? serviceMonth(o, referenceDate) : o.nextServiceDate) || `${referenceDate.getFullYear()}-${String(referenceDate.getMonth()+1).padStart(2, '0')}`;
    const serviceRecords: Record<string, string> = {};
    try {
      const date = reminderDate('service', serviceKey);
      const record = records.find(r => r.kind === 'service' && r.occurrenceDate === date);
      if (record) serviceRecords[serviceKey] = record.notifiedAt;
    } catch { /* Invalid service date. */ }
    return { ...o, serviceReminderNotified: serviceRecords,
      obligationNotifiedAt: records.find(r => r.kind === 'obligation' && r.occurrenceDate === o.obligationEndDate)?.notifiedAt,
      contractNotifiedAt: records.find(r => r.kind === 'contract' && r.occurrenceDate === o.contractEndDate)?.notifiedAt };
  }), [systemState.orders, reminderRecords, referenceDate]);

  const birthdayCount = useMemo(() => {
    const month = referenceDate.getMonth() + 1;
    return reminderCustomers.filter((c) =>
      isBirthdayInMonth(c.birthday, month)
    ).length;
  }, [reminderCustomers, referenceDate]);

  const upcomingBirthdayCount = useMemo(() => {
    const month = referenceDate.getMonth() + 1;
    return reminderCustomers.filter((c) => {
      if (!isBirthdayInMonth(c.birthday, month)) return false;
      const timing = getBirthdayTiming(c.birthday, referenceDate);
      return timing.state === 'today' || timing.state === 'upcoming';
    }).length;
  }, [reminderCustomers, referenceDate]);

  const serviceAlertCount = useMemo(() => {
    return reminderOrders.filter(
      (o) =>
        isOrderServiceDueThisMonth(o, referenceDate) ||
        (isOrderObligationEndingOrEnded(o, referenceDate) &&
          !o.obligationNotifiedAt) ||
        (isOrderContractEndingOrEnded(o, referenceDate) &&
          !o.contractNotifiedAt)
    ).length;
  }, [reminderOrders, referenceDate]);

  const pendingOrderCount = 0;

  const importantPendingItems = useMemo<ImportantPendingItem[]>(() => {
    const items: ImportantPendingItem[] = [];
    const custMap = new Map<string, Customer>();
    reminderCustomers.forEach((c) => custMap.set(c.id, c));

    const month = referenceDate.getMonth() + 1;

    reminderOrders.forEach((o) => {
      const cust = custMap.get(o.customerId);
      const custLabel = cust?.name || o.customerId;

      if (isOrderObligationEndingOrEnded(o, referenceDate) && !o.obligationNotifiedAt) {
        items.push({
          id: `obl-${o.id}`,
          category: 'obligation',
          title: `${custLabel} · ${o.productName}`,
          subtitle: t(
            `Obligation 到期日 ${o.obligationEndDate || '即将到期'} · 订单 ${o.id}`,
            `Obligation ends ${o.obligationEndDate || 'soon'} · Order ${o.id}`
          ),
          targetSection: 'home',
          customer: cust,
          orderId: o.id,
          templateKey: 'obligation_ended',
        });
      }

      if (isOrderContractEndingOrEnded(o, referenceDate) && !o.contractNotifiedAt) {
        items.push({
          id: `ctr-${o.id}`,
          category: 'contract',
          title: `${custLabel} · ${o.productName}`,
          subtitle: t(
            `合约到期日 ${o.contractEndDate || '已到期'} · 订单 ${o.id}`,
            `Contract ends ${o.contractEndDate || 'ended'} · Order ${o.id}`
          ),
          targetSection: 'home',
          customer: cust,
          orderId: o.id,
          templateKey: 'contract_ended',
        });
      }

      if (isOrderServiceDueThisMonth(o, referenceDate)) {
        items.push({
          id: `srv-${o.id}`,
          category: 'service',
          title: `${custLabel} · ${o.productName}`,
          subtitle: t(
            `本月保养到期 (${formatServiceMonth(serviceMonth(o, referenceDate)) || '本月'}) · 订单 ${o.id}`,
            `Service due (${formatServiceMonth(serviceMonth(o, referenceDate)) || 'this month'}) · Order ${o.id}`
          ),
          targetSection: 'home',
          customer: cust,
          orderId: o.id,
          templateKey: 'service_month',
        });
      }


    });

    reminderCustomers.forEach((c) => {
      if (!isBirthdayInMonth(c.birthday, month)) return;
      const timing = getBirthdayTiming(c.birthday, referenceDate);
      if (timing.state !== 'today' && timing.state !== 'upcoming') return;
      items.push({
        id: `bday-${c.id}`,
        category: 'birthday',
        title: c.name,
        subtitle:
          timing.state === 'today'
            ? t(`今日生日 (${c.birthday})`, `Birthday today (${c.birthday})`)
            : t(
                `本月 ${timing.day} 日生日 · 还有 ${timing.diffDays} 天`,
                `Day ${timing.day} this month · in ${timing.diffDays}d`
              ),
        targetSection: 'birthdays',
        customer: c,
        templateKey: 'birthday_wish',
      });
    });

    return items;
  }, [reminderOrders, reminderCustomers, referenceDate, language, t]);

  const customerSubCounts = useMemo<Record<CustomerSubView, number>>(() => {
    const subs: CustomerSubView[] = [
      'all',
      'non_installed',
      'installed',
      'obligation_ended',
      'contract_ended',
    ];
    const counts = {} as Record<CustomerSubView, number>;
    subs.forEach((sub) => {
      counts[sub] = reminderCustomers.filter((c) =>
        customerMatchesSubView(c, reminderOrders, sub, referenceDate)
      ).length;
    });
    return counts;
  }, [reminderCustomers, reminderOrders, referenceDate]);

  // CRUD handlers
  const handleAddCustomer = async (
    customer: Customer,
    initialOrder?: Order
  ) => {
    try {
      await saveCloudCustomer(customer);
      setSystemState((prev) => ({
        ...prev,
        customers: [customer, ...prev.customers.filter((c) => c.id !== customer.id)],
      }));
    } catch (error) {
      console.error('Cloud customer add failed:', error);
      notify(t('顾客资料储存失败，请重试', 'Failed to save customer to cloud. Please try again.'), 'error');
      return;
    }

    if (initialOrder) {
      try {
        await createCloudOrder(initialOrder);
        setSystemState((prev) => ({
          ...prev,
          orders: [initialOrder, ...prev.orders.filter((o) => o.id !== initialOrder.id)],
        }));
      } catch (error) {
        console.error('Initial cloud order add failed:', error);
        const duplicate = error instanceof Error && error.message === 'DUPLICATE_ORDER_ID';
        notify(duplicate
          ? t('顾客已储存，但订单编号重复。请到订单页面使用其他编号新增订单。', 'Customer saved, but order ID already exists. Add an order with a different ID from Orders.')
          : t('顾客已储存，但订单储存未确认。请刷新并检查订单后再重试。', 'Customer saved, but order save was not confirmed. Refresh and check Orders before retrying.'), 'error');
        return;
      }
    }

    notify(initialOrder
      ? t(`已将顾客「${customer.name}」及订单 ${initialOrder.id} 储存至云端`, `Customer "${customer.name}" and order ${initialOrder.id} saved to cloud`)
      : t(`已将顾客「${customer.name}」储存至云端`, `Customer "${customer.name}" saved to cloud`));
  };

  const handleUpdateCustomer = async (updated: Customer) => {
    try {
      const existing = systemState.customers.find(
        (c) => c.id === updated.id
      );

      const customer = {
        ...existing,
        ...updated,
      };

      await saveCloudCustomer(customer);

      setSystemState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === updated.id ? { ...c, ...updated } : c
        ),
      }));

      notify(
        t(
          `已更新顾客「${updated.name}」云端资料`,
          `Customer "${updated.name}" updated in cloud`
        )
      );
    } catch (error) {
      console.error('Cloud customer update failed:', error);

      notify(
        t(
          '顾客资料更新失败，请重试',
          'Failed to update customer in cloud. Please try again.'
        ),
        'error'
      );
    }
  };
   const handleDeleteCustomer = async (customerId: string) => {
    try {
      await deleteCloudCustomer(customerId);

      setSystemState((prev) => ({
        ...prev,
        customers: prev.customers.filter(
          (c) => c.id !== customerId
        ),
        orders: prev.orders.filter(
          (o) => o.customerId !== customerId
        ),
      }));

      notify(
        t(
          '已删除云端顾客记录及本地关联订单',
          'Cloud customer and linked local orders deleted'
        )
      );
    } catch (error) {
      console.error('Cloud customer delete failed:', error);

      notify(
        t(
          '删除顾客资料失败，请重试',
          'Failed to delete customer. Please try again.'
        ),
        'error'
      );
    }
  };
  const handleAddOrder = async (order: Order) => {
    try {
      await createCloudOrder(order);

      setSystemState((prev) => ({
        ...prev,
        orders: [
          order,
          ...prev.orders.filter((o) => o.id !== order.id),
        ],
      }));

      notify(
        t(
          `订单 ${order.id} 已储存至云端`,
          `Order ${order.id} saved to cloud`
        )
      );
    } catch (error) {
      console.error('Cloud order add failed:', error);
      if (error instanceof Error && error.message === 'DUPLICATE_ORDER_ID') {
        notify(t('订单编号已存在，原有订单未被覆盖。', 'Order ID already exists. Existing order was not overwritten.'), 'error');
        return;
      }

      notify(
        t(
          '订单储存失败，请重试',
          'Failed to save order to cloud. Please try again.'
        ),
        'error'
      );
    }
  };

  const handleUpdateOrder = async (updated: Order) => {
    try {
      const existing = systemState.orders.find(
        (o) => o.id === updated.id
      );

      const order = {
        ...existing,
        ...updated,
      };

      await updateCloudOrder(order);

      setSystemState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === updated.id ? { ...o, ...updated } : o
        ),
      }));

      notify(
        t(
          `订单 ${updated.id} 已更新至云端`,
          `Order ${updated.id} updated in cloud`
        )
      );
    } catch (error) {
      console.error('Cloud order update failed:', error);

      notify(
        t(
          '订单更新失败，请重试',
          'Failed to update order in cloud. Please try again.'
        ),
        'error'
      );
    }
  };
 
   const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteCloudOrder(orderId);

      setSystemState((prev) => ({
        ...prev,
        orders: prev.orders.filter(
          (o) => o.id !== orderId
        ),
      }));

      notify(
        t(
          `已删除云端订单 ${orderId}`,
          `Cloud order ${orderId} deleted successfully`
        )
      );
    } catch (error) {
      console.error('Cloud order delete failed:', error);

      notify(
        t(
          '删除订单失败，请重试',
          'Failed to delete order from cloud. Please try again.'
        ),
        'error'
      );
    }
  };

  const handleUpdateTemplate = async (updated: MessageTemplate) => {
    try {
      await saveCloudTemplate(updated);
      setSystemState((prev) => ({
        ...prev,
        templates: prev.templates.map((item) => item.key === updated.key ? updated : item),
      }));
      notify(t('模板已储存至云端', 'Template saved to cloud'));
    } catch (error) {
      console.error('Cloud template save failed:', error);
      notify(t('模板储存失败，请重试', 'Failed to save template to cloud. Please try again.'), 'error');
    }
  };

  const handleSaveConsultant = async (profile: ConsultantProfile) => {
  try {
    await saveCloudProfile(profile);

    setSystemState((prev) => ({
      ...prev,
      consultant: profile,
    }));

    alert('Profile saved to cloud successfully!');
  } catch (error) {
    console.error('Cloud profile save failed:', error);
    alert('Failed to save profile to cloud. Please try again.');
  }
};


  const importCloud = async (customers: Customer[], orders: Order[]) => {
    const { error } = await supabase.rpc('crm_import_data', { p_customers: customers, p_orders: orders });
    if (error) throw new Error(error.message);
    try {
      const [freshCustomers, freshOrders] = await Promise.all([loadCloudCustomers(), loadCloudOrders()]);
      setSystemState(prev => ({ ...prev, customers: freshCustomers, orders: freshOrders }));
    } catch {
      throw new Error('Cloud import committed, but refresh failed. Please refresh the page before retrying.');
    }
  };
  const handleImportCustomers = (rows: Customer[]) => importCloud(rows, []);
  const handleImportOrders = (rows: Order[]) => importCloud([], rows);

  const handleToggleBackgroundReminder = useCallback(
    async (targetId: string, kind: ReminderKind, toBackground: boolean, occurrence?: string) => {
      if (!remindersReady || reminderBusy.current) {
        notify(t('提醒尚未准备好，请稍后重试', 'Reminders not ready. Please try again.'), 'error');
        return;
      }
      reminderBusy.current = true;
      try {
        const order = kind === 'birthday' ? undefined : systemState.orders.find(o => o.id === targetId);
        const customerId = kind === 'birthday' ? targetId : order?.customerId;
        if (!customerId || !systemState.customers.some(c => c.id === customerId)) throw new Error('Missing customer');
        const date = kind === 'obligation' ? order?.obligationEndDate : kind === 'contract' ? order?.contractEndDate : occurrence;
        if (!date) {
          notify(t('请先填写提醒到期日期', 'Please set the reminder due date first.'), 'error');
          return;
        }
        const target: ReminderTarget = { customerId, orderId: order?.id ?? null, kind, occurrenceDate: reminderDate(kind, date) };
        const matches = (r: ReminderRecord) => r.customerId === target.customerId && r.orderId === target.orderId && r.kind === target.kind && r.occurrenceDate === target.occurrenceDate;
        if (toBackground) {
          const record = await markCloudReminder(target);
          setReminderRecords(prev => [...prev.filter(r => !matches(r)), record]);
        } else {
          await restoreCloudReminder(target);
          setReminderRecords(prev => prev.filter(r => !matches(r)));
        }
        notify(toBackground ? t('已标记为已通知并移至后台提醒', 'Marked notified & moved to background') : t('已恢复至前端重点跟进提醒', 'Restored to priority follow-ups'));
      } catch (error) {
        console.error('Cloud reminder update failed:', error);
        notify(t('提醒同步失败，请重试', 'Reminder sync failed. Please try again.'), 'error');
      } finally { reminderBusy.current = false; }
    }, [remindersReady, systemState.customers, systemState.orders, notify, t]
  );

  const openMessageComposer = (
    customer: Customer,
    templateKey: TemplateKey,
    orderId?: string
  ) => {
    setComposerState({
      isOpen: true,
      customer,
      templateKey,
      orderId,
    });
  };

  // TopBar single contextual action per section
  const topBarAction = useMemo(() => {
    if (activeSection === 'customers') {
      return {
        label: t('新增顾客', 'Add Customer'),
        handler: () => setAddCustomerModalOpen(true),
      };
    }
    if (activeSection === 'orders') {
      return {
        label: t('新增订单', 'Add Order'),
        handler: () => setAddOrderModalOpen(true),
      };
    }
    if (activeSection === 'home') {
      return {
        label: t('新增顾客', 'Add Customer'),
        handler: () => {
          setActiveSection('customers');
          setAddCustomerModalOpen(true);
        },
      };
    }
    return undefined;
  }, [activeSection, t]);

  if (!cloudReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center">
        <p className="text-lg font-semibold text-slate-800">
          {cloudError ? t('云端资料读取失败，请重试。', 'Unable to load cloud data. Please retry.') : t('正在读取云端资料…', 'Loading cloud data…')}
        </p>
        {cloudError && <button className="rounded-lg bg-[#79121C] px-5 py-2 text-white" onClick={() => window.location.reload()}>{t('重新读取', 'Retry')}</button>}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        customerSubView={customerSubView}
        customerSubCounts={customerSubCounts}
        onSelectSection={setActiveSection}
        onSelectCustomerSubView={setCustomerSubView}
        onOpenConsultantSettings={() => {
          setSettingsTab('consultant');
          setActiveSection('settings');
        }}
        consultant={systemState.consultant}
        birthdayCount={birthdayCount}
        upcomingBirthdayCount={upcomingBirthdayCount}
        serviceAlertCount={serviceAlertCount}
        pendingOrderCount={pendingOrderCount}
        importantPendingItems={importantPendingItems}
        onHandlePendingItem={(item) => {
          if (item.customer && item.templateKey) {
            openMessageComposer(item.customer, item.templateKey, item.orderId);
          } else if (item.orderId) {
            setActiveSection('orders');
            setGlobalSearchQuery(item.orderId);
          } else {
            setActiveSection(item.targetSection);
          }
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          customerSubView={customerSubView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onPrimaryAction={topBarAction?.handler}
          primaryActionLabel={topBarAction?.label}
          customers={systemState.customers}
          orders={systemState.orders}
          globalSearchQuery={globalSearchQuery}
          onChangeGlobalSearch={setGlobalSearchQuery}
          onSelectCustomer={(customer) => {
            setActiveSection('customers');
            setCustomerSubView('all');
            setFocusedCustomerId(customer.id);
          }}
          onSelectOrder={(order) => {
            setActiveSection('orders');
            setGlobalSearchQuery(order.id);
          }}
          onFilterInCustomers={() => {
            setActiveSection('customers');
            setCustomerSubView('all');
          }}
          onFilterInOrders={() => {
            setActiveSection('orders');
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {activeSection === 'home' && (
            <HomeDashboard
              customers={reminderCustomers}
              orders={reminderOrders}
              consultant={systemState.consultant}
              referenceDate={referenceDate}
              onNavigate={setActiveSection}
              onOpenMessageComposer={openMessageComposer}
              onToggleBackgroundReminder={handleToggleBackgroundReminder}
            />
          )}

          {activeSection === 'customers' && (
            <CustomersView
              customers={systemState.customers}
              orders={systemState.orders}
              activeSubView={customerSubView}
              onChangeSubView={setCustomerSubView}
              onAddCustomer={handleAddCustomer}
              onUpdateCustomer={handleUpdateCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onOpenMessageComposer={openMessageComposer}
              isAddModalOpen={addCustomerModalOpen}
              onCloseAddModal={() => setAddCustomerModalOpen(false)}
              onOpenAddModal={() => setAddCustomerModalOpen(true)}
              globalSearchQuery={globalSearchQuery}
              onClearGlobalSearch={() => setGlobalSearchQuery('')}
              focusedCustomerId={focusedCustomerId}
              onClearFocusedCustomer={() => setFocusedCustomerId(null)}
            />
          )}

          {activeSection === 'orders' && (
            <OrdersView
              orders={systemState.orders}
              customers={systemState.customers}
              onAddOrder={handleAddOrder}
              onUpdateOrder={handleUpdateOrder}
              onDeleteOrder={handleDeleteOrder}
              onOpenMessageComposer={openMessageComposer}
              isAddModalOpen={addOrderModalOpen}
              onCloseAddModal={() => setAddOrderModalOpen(false)}
              onOpenAddModal={() => setAddOrderModalOpen(true)}
              globalSearchQuery={globalSearchQuery}
              onClearGlobalSearch={() => setGlobalSearchQuery('')}
            />
          )}

          {activeSection === 'birthdays' && (
            <BirthdaysView
              customers={systemState.customers}
              orders={systemState.orders}
              referenceDate={referenceDate}
              onOpenMessageComposer={openMessageComposer}
            />
          )}

          {activeSection === 'templates' && (
            <TemplatesView
              templates={systemState.templates}
              customers={systemState.customers}
              orders={systemState.orders}
              consultant={systemState.consultant}
              onUpdateTemplate={handleUpdateTemplate}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              activeTab={settingsTab}
              onChangeTab={setSettingsTab}
              systemState={systemState}
              reminderRecords={reminderRecords}
              remindersReady={remindersReady}
              onSaveConsultant={handleSaveConsultant}
              onImportCustomers={handleImportCustomers}
              onImportOrders={handleImportOrders}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <MessageComposerModal
        isOpen={composerState.isOpen}
        onClose={() =>
          setComposerState((prev) => ({ ...prev, isOpen: false }))
        }
        customer={composerState.customer}
        orders={systemState.orders}
        initialOrderId={composerState.orderId}
        initialTemplateKey={composerState.templateKey}
        templates={systemState.templates}
        consultant={systemState.consultant}
        onCopied={(msg) => notify(msg)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />
    </div>
  );
}

export default function App({ userId }: { userId: string }) {
  return (
    <LanguageProvider>
      <CRMAppContent key={userId} userId={userId} />
    </LanguageProvider>
  );
}
