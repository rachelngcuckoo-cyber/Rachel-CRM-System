import React, { useEffect, useState } from 'react';
import {
  Cake,
  ChevronDown,
  ClipboardList,
  FileText,
  Home,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ConsultantProfile,
  CustomerSubView,
  ImportantPendingItem,
  NavSection,
} from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { SidebarMascotDoll } from './SidebarMascotDoll';

interface SidebarProps {
  activeSection: NavSection;
  customerSubView: CustomerSubView;
  customerSubCounts: Record<CustomerSubView, number>;
  onSelectSection: (section: NavSection) => void;
  onSelectCustomerSubView: (subView: CustomerSubView) => void;
  onOpenConsultantSettings: () => void;
  consultant: ConsultantProfile;
  birthdayCount: number;
  upcomingBirthdayCount: number;
  serviceAlertCount: number;
  pendingOrderCount: number;
  importantPendingItems: ImportantPendingItem[];
  onHandlePendingItem: (item: ImportantPendingItem) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: { zh: string; en: string };
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: { zh: '首页', en: 'Home' }, icon: Home },
  { id: 'customers', label: { zh: '顾客名单', en: 'Customers' }, icon: Users },
  {
    id: 'orders',
    label: { zh: '顾客订单追踪', en: 'Order Tracking' },
    icon: ClipboardList,
  },
  {
    id: 'birthdays',
    label: { zh: '本月生日顾客', en: 'Birthdays' },
    icon: Cake,
  },
  {
    id: 'templates',
    label: { zh: '信息模版', en: 'Templates' },
    icon: FileText,
  },
  { id: 'settings', label: { zh: '设置', en: 'Settings' }, icon: Settings },
];

const CUSTOMER_SUB_ITEMS: Array<{
  id: CustomerSubView;
  label: { zh: string; en: string };
}> = [
  { id: 'all', label: { zh: '所有顾客', en: 'All Customers' } },
  { id: 'non_installed', label: { zh: '未安装', en: 'Non-Installed' } },
  { id: 'installed', label: { zh: '已安装', en: 'Installed' } },
  {
    id: 'obligation_ended',
    label: { zh: 'Obligation Period 到期顾客', en: 'Obligation Ended' },
  },
  {
    id: 'contract_ended',
    label: { zh: 'Contract Ended 到期顾客', en: 'Contract Ended' },
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  customerSubView,
  customerSubCounts,
  onSelectSection,
  onSelectCustomerSubView,
  onOpenConsultantSettings,
  consultant,
  birthdayCount,
  upcomingBirthdayCount,
  serviceAlertCount,
  pendingOrderCount,
  importantPendingItems,
  onHandlePendingItem,
  mobileOpen,
  onCloseMobile,
}) => {
  const { language, t } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);
  const [customersExpanded, setCustomersExpanded] = useState(
    activeSection === 'customers'
  );

  useEffect(() => {
    if (activeSection === 'customers') {
      setCustomersExpanded(true);
    }
  }, [activeSection]);

  const handleNav = (id: NavSection) => {
    if (id === 'customers') {
      if (activeSection === 'customers') {
        setCustomersExpanded((prev) => !prev);
      } else {
        setCustomersExpanded(true);
        onSelectSection('customers');
      }
      return;
    }
    onSelectSection(id);
    onCloseMobile();
  };

  const handleSubNav = (subId: CustomerSubView) => {
    onSelectCustomerSubView(subId);
    onSelectSection('customers');
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 select-none">
      {/* Brand Logo */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200 shrink-0 bg-white">
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="CRM SYSTEM 首页"
          className="flex items-center min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <img
            src="/assets/aistudio/CRMSYSTEM_Logo_286ac136.png"
            alt="CRM SYSTEM"
            className="h-10 max-w-[185px] w-auto object-contain"
          />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="关闭导航菜单"
          className="lg:hidden flex items-center justify-center w-11 h-11 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav
        aria-label="主导航菜单"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const count =
            item.id === 'birthdays'
              ? birthdayCount
              : item.id === 'orders'
                ? serviceAlertCount
                : 0;

          if (item.id === 'customers') {
            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNav('customers')}
                  aria-expanded={customersExpanded}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 min-h-[44px] rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate whitespace-nowrap">
                      {item.label[language]}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      customersExpanded ? 'rotate-180' : ''
                    } ${isActive ? 'text-blue-700' : 'text-slate-400'}`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {customersExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{
                        duration: 0.24,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <div className="ml-5 pl-2.5 py-1 border-l border-slate-200 space-y-0.5">
                        {CUSTOMER_SUB_ITEMS.map((sub) => {
                          const subActive =
                            activeSection === 'customers' &&
                            customerSubView === sub.id;
                          const subCount = customerSubCounts[sub.id] ?? 0;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => handleSubNav(sub.id)}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 min-h-[38px] rounded-md text-xs font-medium transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                subActive
                                  ? 'bg-blue-50/90 text-blue-700 font-semibold'
                                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                            >
                              <span className="truncate">
                                {sub.label[language]}
                              </span>
                              <span
                                className={`font-mono tabular-nums shrink-0 ${
                                  subActive ? 'text-blue-700' : 'text-slate-400'
                                }`}
                              >
                                {subCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 min-h-[44px] rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate whitespace-nowrap">
                  {item.label[language]}
                </span>
              </span>
              {count > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    isActive ? 'text-blue-700 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Animated Mascot Doll at bottom of left sidebar */}
      <SidebarMascotDoll
        birthdayCount={upcomingBirthdayCount}
        serviceAlertCount={serviceAlertCount}
        pendingOrderCount={pendingOrderCount}
        importantPendingItems={importantPendingItems}
        onHandlePendingItem={(item) => {
          onHandlePendingItem(item);
          onCloseMobile();
        }}
        onGoToSection={(section) => {
          onSelectSection(section);
          onCloseMobile();
        }}
      />

      {/* Consultant Profile Footer */}
      <div className="p-3 border-t border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenConsultantSettings();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 p-2.5 min-h-[52px] rounded-lg hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
            {consultant.avatarUrl && !imgFailed ? (
              <img
                src={consultant.avatarUrl}
                alt={consultant.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-semibold text-slate-600">
                {(consultant.name || 'C').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {consultant.name || 'Consultant'}
            </div>
            <div className="text-xs text-slate-500 font-mono truncate">
              {consultant.consultantCode || t('顾问设置', 'Consultant Profile')}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent left sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarBody}
      </aside>

      {/* Tablet & Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="导航菜单"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
};
