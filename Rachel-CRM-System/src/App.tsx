import { serviceMonth, formatServiceMonth } from "./utils/crmHelpers";
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CRMBackupPayload,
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
  DEFAULT_CONSULTANT,
  DEFAULT_TEMPLATES,
  SEED_CUSTOMERS,
  SEED_ORDERS,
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
import { normalizeSegment } from './utils/fileHandlers';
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

function loadInitialState(): CRMSystemState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CRMSystemState>;
      if (
        Array.isArray(parsed.customers) &&
        Array.isArray(parsed.orders) &&
        Array.isArray(parsed.templates) &&
        parsed.consultant
      ) {
        return {
          customers: parsed.customers.map((c) => ({
            ...c,
            segment: normalizeSegment(String(c.segment || ''), c.idType),
          })),
          orders: parsed.orders,
          templates: mergeDefaultTemplates(parsed.templates),
          consultant: parsed.consultant,
        };
      }
    }
    // Migrate consultant & custom templates from v1 while clearing demo customers/orders
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<CRMSystemState>;
      return {
        customers: SEED_CUSTOMERS,
        orders: SEED_ORDERS,
        templates: Array.isArray(legacy.templates)
          ? mergeDefaultTemplates(legacy.templates)
          : DEFAULT_TEMPLATES,
        consultant: legacy.consultant || DEFAULT_CONSULTANT,
      };
    }
  } catch {
    // Fallback to default seed data if storage is unavailable or corrupted
  }
  return {
    customers: SEED_CUSTOMERS,
    orders: SEED_ORDERS,
    templates: DEFAULT_TEMPLATES,
    consultant: DEFAULT_CONSULTANT,
  };
}

function CRMAppContent() {
  const { language, t } = useLanguage();
  const [systemState, setSystemState] =
    useState<CRMSystemState>(loadInitialState);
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

  // Persist to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(systemState));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [systemState]);

  const [referenceDate, setReferenceDate] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => { const now = new Date(); setReferenceDate(prev => prev.toDateString() === now.toDateString() ? prev : now); }, 60000); return () => window.clearInterval(timer); }, []);

  const birthdayCount = useMemo(() => {
    const month = referenceDate.getMonth() + 1;
    return systemState.customers.filter((c) =>
      isBirthdayInMonth(c.birthday, month)
    ).length;
  }, [systemState.customers, referenceDate]);

  const upcomingBirthdayCount = useMemo(() => {
    const month = referenceDate.getMonth() + 1;
    return systemState.customers.filter((c) => {
      if (!isBirthdayInMonth(c.birthday, month)) return false;
      const timing = getBirthdayTiming(c.birthday, referenceDate);
      return timing.state === 'today' || timing.state === 'upcoming';
    }).length;
  }, [systemState.customers, referenceDate]);

  const serviceAlertCount = useMemo(() => {
    return systemState.orders.filter(
      (o) =>
        isOrderServiceDueThisMonth(o, referenceDate) ||
        (isOrderObligationEndingOrEnded(o, referenceDate) &&
          !o.obligationNotifiedAt) ||
        (isOrderContractEndingOrEnded(o, referenceDate) &&
          !o.contractNotifiedAt)
    ).length;
  }, [systemState.orders, referenceDate]);

  const pendingOrderCount = useMemo(() => {
    return systemState.orders.filter(
      (o) => o.status === 'Pending' || o.status === 'Processing'
    ).length;
  }, [systemState.orders]);

  const importantPendingItems = useMemo<ImportantPendingItem[]>(() => {
    const items: ImportantPendingItem[] = [];
    const custMap = new Map<string, Customer>();
    systemState.customers.forEach((c) => custMap.set(c.id, c));

    const month = referenceDate.getMonth() + 1;

    systemState.orders.forEach((o) => {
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

      if (o.status === 'Pending' || o.status === 'Processing') {
        const meta = getOrderStatusMeta(o.status, language);
        items.push({
          id: `ord-${o.id}`,
          category: 'pending_order',
          title: `${custLabel} · ${o.productName}`,
          subtitle: t(
            `${meta.label} · 订单 ${o.id}`,
            `${meta.label} · Order ${o.id}`
          ),
          targetSection: 'orders',
          customer: cust,
          orderId: o.id,
        });
      }
    });

    systemState.customers.forEach((c) => {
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
  }, [systemState.orders, systemState.customers, referenceDate, language, t]);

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
      counts[sub] = systemState.customers.filter((c) =>
        customerMatchesSubView(c, systemState.orders, sub, referenceDate)
      ).length;
    });
    return counts;
  }, [systemState.customers, systemState.orders, referenceDate]);

  // CRUD handlers
  const handleAddCustomer = (customer: Customer, initialOrder?: Order) => {
    setSystemState((prev) => ({
      ...prev,
      customers: [customer, ...prev.customers],
      orders: initialOrder ? [initialOrder, ...prev.orders] : prev.orders,
    }));
    notify(
      initialOrder
        ? t(
            `已添加顾客「${customer.name}」并同步创建订单 ${initialOrder.id}`,
            `Added customer "${customer.name}" and linked order ${initialOrder.id}`
          )
        : t(`已添加顾客「${customer.name}」`, `Added customer "${customer.name}"`)
    );
  };

  const handleUpdateCustomer = (updated: Customer) => {
    setSystemState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === updated.id ? { ...c, ...updated } : c
      ),
    }));
    notify(
      t(
        `已更新顾客「${updated.name}」资料`,
        `Updated customer "${updated.name}"`
      )
    );
  };

  const handleDeleteCustomer = (customerId: string) => {
    setSystemState((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== customerId),
    }));
    notify(t('已删除该顾客记录', 'Deleted customer record'));
  };

  const handleAddOrder = (order: Order) => {
    setSystemState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
    }));
    notify(t(`已创建订单 ${order.id}`, `Created order ${order.id}`));
  };

  const handleUpdateOrder = (updated: Order) => {
    setSystemState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
    }));
    notify(t(`已更新订单 ${updated.id}`, `Updated order ${updated.id}`));
  };

  const handleDeleteOrder = (orderId: string) => {
    setSystemState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== orderId),
    }));
    notify(t(`已删除订单 ${orderId}`, `Deleted order ${orderId}`));
  };

  const handleUpdateTemplate = (updated: MessageTemplate) => {
    setSystemState((prev) => ({
      ...prev,
      templates: prev.templates.map((t) =>
        t.key === updated.key ? updated : t
      ),
    }));
  };

  const handleSaveConsultant = (profile: ConsultantProfile) => {
    setSystemState((prev) => ({
      ...prev,
      consultant: profile,
    }));
  };

  const handleImportCustomers = (
    rows: Customer[],
    mode: 'merge' | 'replace'
  ) => {
    const normalizedRows = rows.map((c) => ({
      ...c,
      segment: normalizeSegment(String(c.segment || ''), c.idType),
    }));
    setSystemState((prev) => {
      if (mode === 'replace') {
        return { ...prev, customers: normalizedRows };
      }
      const map = new Map<string, Customer>();
      prev.customers.forEach((c) => map.set(c.id, c));
      normalizedRows.forEach((c) => map.set(c.id, c));
      return { ...prev, customers: Array.from(map.values()) };
    });
  };

  const handleImportOrders = (rows: Order[], mode: 'merge' | 'replace') => {
    setSystemState((prev) => {
      if (mode === 'replace') {
        return { ...prev, orders: rows };
      }
      const map = new Map<string, Order>();
      prev.orders.forEach((o) => map.set(o.id, o));
      rows.forEach((o) => map.set(o.id, o));
      return { ...prev, orders: Array.from(map.values()) };
    });
  };

  const handleRestoreFullJson = (payload: CRMBackupPayload) => {
    setSystemState({
      customers: payload.customers.map((c) => ({
        ...c,
        segment: normalizeSegment(String(c.segment || ''), c.idType),
      })),
      orders: payload.orders,
      templates: payload.templates,
      consultant: payload.consultant,
    });
  };

  const handleResetToSeedData = () => {
    setSystemState({
      customers: SEED_CUSTOMERS,
      orders: SEED_ORDERS,
      templates: DEFAULT_TEMPLATES,
      consultant: DEFAULT_CONSULTANT,
    });
  };

  const handleMarkOrderNotified = useCallback(
    (orderId: string, templateKey: TemplateKey) => {
      if (
        templateKey !== 'obligation_ended' &&
        templateKey !== 'contract_ended'
      ) {
        return;
      }
      const timestamp = new Date().toISOString();
      setSystemState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          if (templateKey === 'obligation_ended') {
            return { ...o, obligationNotifiedAt: timestamp };
          }
          return { ...o, contractNotifiedAt: timestamp };
        }),
      }));
      notify(
        templateKey === 'obligation_ended'
          ? t(
              '已发送 Obligation 通知，该提醒已自动转入后台',
              'Obligation notice sent — moved to background alerts'
            )
          : t(
              '已发送合约到期通知，该提醒已自动转入后台',
              'Contract expiry notice sent — moved to background alerts'
            )
      );
    },
    [notify, t]
  );

  const handleToggleBackgroundReminder = useCallback(
    (targetId: string, kind: 'birthday' | 'service' | 'obligation' | 'contract', toBackground: boolean, occurrence?: string) => {
      const timestamp = toBackground ? new Date().toISOString() : '';
      setSystemState((prev) => ({
        ...prev,
        customers: kind === 'birthday' && occurrence ? prev.customers.map(c => {
          if (c.id !== targetId) return c;
          const records = { ...c.birthdayReminderNotified };
          if (toBackground) records[occurrence] = timestamp; else delete records[occurrence];
          return { ...c, birthdayReminderNotified: records };
        }) : prev.customers,
        orders: prev.orders.map((o) => {
          if (kind === 'birthday' || o.id !== targetId) return o;
          if (kind === 'service') {
            if (!occurrence) return o;
            const records = { ...o.serviceReminderNotified };
            if (toBackground) records[occurrence] = timestamp; else delete records[occurrence];
            return { ...o, serviceReminderNotified: records };
          }
          if (kind === 'obligation') {
            return { ...o, obligationNotifiedAt: timestamp };
          }
          return { ...o, contractNotifiedAt: timestamp };
        }),
      }));
      notify(
        toBackground
          ? t('已标记为已通知并移至后台提醒', 'Marked notified & moved to background')
          : t('已恢复至前端重点跟进提醒', 'Restored to priority follow-ups')
      );
    },
    [notify, t]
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
              customers={systemState.customers}
              orders={systemState.orders}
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
              onSaveConsultant={handleSaveConsultant}
              onImportCustomers={handleImportCustomers}
              onImportOrders={handleImportOrders}
              onRestoreFullJson={handleRestoreFullJson}
              onResetToSeedData={handleResetToSeedData}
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
        onMarkOrderNotified={handleMarkOrderNotified}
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

export default function App() {
  return (
    <LanguageProvider>
      <CRMAppContent />
    </LanguageProvider>
  );
}
