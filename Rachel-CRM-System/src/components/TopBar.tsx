import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Globe,
  Menu,
  Plus,
  Search,
  User,
  X,
} from 'lucide-react';
import { Customer, CustomerSubView, NavSection, Order } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { getOrderStatusMeta } from '../utils/crmHelpers';

interface TopBarProps {
  activeSection: NavSection;
  customerSubView?: CustomerSubView;
  onOpenMobileMenu: () => void;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  customers: Customer[];
  orders: Order[];
  globalSearchQuery: string;
  onChangeGlobalSearch: (query: string) => void;
  onSelectCustomer: (customer: Customer) => void;
  onSelectOrder: (order: Order) => void;
  onFilterInCustomers: () => void;
  onFilterInOrders: () => void;
}

const SECTION_TITLES: Record<NavSection, { zh: string; en: string }> = {
  home: { zh: '首页', en: 'Home' },
  customers: { zh: '顾客名单', en: 'Customers' },
  orders: { zh: '顾客订单追踪', en: 'Order Tracking' },
  birthdays: { zh: '本月生日顾客', en: 'Birthdays This Month' },
  templates: { zh: '信息模版', en: 'Message Templates' },
  settings: { zh: '设置', en: 'Settings' },
};

const CUSTOMER_SUB_TITLES: Record<CustomerSubView, { zh: string; en: string }> =
  {
    all: { zh: '所有顾客', en: 'All Customers' },
    non_installed: { zh: '未安装', en: 'Non-Installed' },
    installed: { zh: '已安装', en: 'Installed' },
    obligation_ended: {
      zh: 'Obligation Period 到期顾客',
      en: 'Obligation Period Ended',
    },
    contract_ended: {
      zh: 'Contract Ended 到期顾客',
      en: 'Contract Ended',
    },
  };

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  customerSubView = 'all',
  onOpenMobileMenu,
  onPrimaryAction,
  primaryActionLabel,
  customers,
  orders,
  globalSearchQuery,
  onChangeGlobalSearch,
  onSelectCustomer,
  onSelectOrder,
  onFilterInCustomers,
  onFilterInOrders,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const currentTitle =
    activeSection === 'customers'
      ? `${t('顾客名单', 'Customers')} / ${
          CUSTOMER_SUB_TITLES[customerSubView][language]
        }`
      : SECTION_TITLES[activeSection][language];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    customers.forEach((c) => map.set(c.id, c));
    return map;
  }, [customers]);

  const ordersByCustomer = useMemo(() => {
    const map = new Map<string, Order[]>();
    orders.forEach((o) => {
      const list = map.get(o.customerId) || [];
      list.push(o);
      map.set(o.customerId, list);
    });
    return map;
  }, [orders]);

  const searchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) {
      return {
        matchedCustomers: [] as Array<{
          customer: Customer;
          matchedSerials: string[];
        }>,
        matchedOrders: [] as Array<{
          order: Order;
          customer?: Customer;
        }>,
        totalCustomers: 0,
        totalOrders: 0,
      };
    }

    const allMatchedCustomers: Array<{
      customer: Customer;
      matchedSerials: string[];
    }> = [];

    customers.forEach((c) => {
      const custOrders = ordersByCustomer.get(c.id) || [];
      const matchedSerials = custOrders
        .map((o) => o.productSerialNumber || '')
        .filter((sn) => sn.toLowerCase().includes(q));

      const directMatch =
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.phone2?.toLowerCase().includes(q) ?? false) ||
        (c.phone3?.toLowerCase().includes(q) ?? false) ||
        (c.officePhone?.toLowerCase().includes(q) ?? false) ||
        (c.idNumber?.toLowerCase().includes(q) ?? false) ||
        (c.picName?.toLowerCase().includes(q) ?? false) ||
        c.id.toLowerCase().includes(q) ||
        custOrders.some((o) => o.id.toLowerCase().includes(q));

      if (directMatch || matchedSerials.length > 0) {
        allMatchedCustomers.push({ customer: c, matchedSerials });
      }
    });

    const allMatchedOrders: Array<{
      order: Order;
      customer?: Customer;
    }> = [];

    orders.forEach((o) => {
      const cust = customerMap.get(o.customerId);
      const match =
        (o.productSerialNumber?.toLowerCase().includes(q) ?? false) ||
        o.id.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        (cust?.name.toLowerCase().includes(q) ?? false) ||
        (cust?.phone.toLowerCase().includes(q) ?? false) ||
        (cust?.phone2?.toLowerCase().includes(q) ?? false) ||
        (cust?.phone3?.toLowerCase().includes(q) ?? false) ||
        (cust?.officePhone?.toLowerCase().includes(q) ?? false);

      if (match) {
        allMatchedOrders.push({ order: o, customer: cust });
      }
    });

    return {
      matchedCustomers: allMatchedCustomers.slice(0, 5),
      matchedOrders: allMatchedOrders.slice(0, 5),
      totalCustomers: allMatchedCustomers.length,
      totalOrders: allMatchedOrders.length,
    };
  }, [globalSearchQuery, customers, orders, customerMap, ordersByCustomer]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      setMobileSearchOpen(false);
      return;
    }
    if (e.key === 'Enter' && globalSearchQuery.trim()) {
      e.preventDefault();
      if (activeSection === 'orders') {
        onFilterInOrders();
      } else if (
        searchResults.totalCustomers > 0 ||
        searchResults.totalOrders === 0
      ) {
        onFilterInCustomers();
      } else {
        onFilterInOrders();
      }
      setDropdownOpen(false);
    }
  };

  const showResultsDropdown =
    dropdownOpen && globalSearchQuery.trim().length > 0;

  const renderResultsDropdown = () => {
    if (!showResultsDropdown) return null;
    const { matchedCustomers, matchedOrders, totalCustomers, totalOrders } =
      searchResults;
    const hasResults = totalCustomers > 0 || totalOrders > 0;

    return (
      <div
        role="region"
        aria-label={t('全局搜索结果', 'Global search results')}
        className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50 max-h-[70vh] overflow-y-auto"
      >
        {!hasResults ? (
          <div className="px-4 py-6 text-center text-xs text-slate-500">
            {t(
              `未找到与「${globalSearchQuery.trim()}」匹配的顾客或订单`,
              `No customers or orders matching "${globalSearchQuery.trim()}"`
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {matchedCustomers.length > 0 && (
              <div className="py-1.5">
                <div className="px-3.5 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>
                    {t('顾客名单', 'Customers')} ({totalCustomers})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onFilterInCustomers();
                      setDropdownOpen(false);
                    }}
                    className="text-blue-700 hover:underline normal-case font-medium"
                  >
                    {t('筛选全部', 'Filter all')}
                  </button>
                </div>
                {matchedCustomers.map(({ customer, matchedSerials }) => (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(customer);
                      setDropdownOpen(false);
                      setMobileSearchOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <User className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {customer.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono truncate">
                          {customer.phone}
                          {customer.phone2 ? ` · ${customer.phone2}` : ''}
                          {matchedSerials.length > 0
                            ? ` · S/N: ${matchedSerials[0]}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      {customer.segment}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {matchedOrders.length > 0 && (
              <div className="py-1.5">
                <div className="px-3.5 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>
                    {t('订单追踪', 'Orders')} ({totalOrders})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onFilterInOrders();
                      setDropdownOpen(false);
                    }}
                    className="text-blue-700 hover:underline normal-case font-medium"
                  >
                    {t('筛选全部', 'Filter all')}
                  </button>
                </div>
                {matchedOrders.map(({ order, customer }) => {
                  const meta = getOrderStatusMeta(order.status, language);
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => {
                        onSelectOrder(order);
                        setDropdownOpen(false);
                        setMobileSearchOpen(false);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ClipboardList className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            <span className="font-mono">{order.id}</span> ·{' '}
                            {customer?.name || order.customerId}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {order.productName}
                            {order.productSerialNumber ? (
                              <span className="font-mono">
                                {' '}
                                · S/N: {order.productSerialNumber}
                              </span>
                            ) : null}
                            {customer?.phone ? (
                              <span className="font-mono">
                                {' '}
                                · {customer.phone}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${meta.textColor}`}
                      >
                        {order.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <header
      ref={searchContainerRef}
      className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200"
    >
      <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t('打开菜单', 'Open menu')}
            className="lg:hidden flex items-center justify-center w-11 h-11 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0 text-sm">
            <img
              src={new URL('../assets/images/mascott.png', import.meta.url).href}
              alt="CRM SYSTEM"
              className="h-7 w-auto object-contain lg:hidden shrink-0"
            />
            <span
              className="text-slate-300 lg:hidden shrink-0"
              aria-hidden="true"
            >
              /
            </span>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
              {currentTitle}
            </h1>
          </div>
        </div>

        {/* Desktop & Tablet Global Search Bar */}
        <div className="hidden md:block relative flex-1 max-w-md mx-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={globalSearchQuery}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              onChangeGlobalSearch(e.target.value);
              setDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t(
              '全局搜索：姓名、电话或序列号...',
              'Search name, phone, or serial no...'
            )}
            aria-label={t(
              '全局搜索顾客与订单',
              'Global search customers and orders'
            )}
            className="w-full min-h-[40px] pl-9 pr-8 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors"
          />
          {globalSearchQuery && (
            <button
              type="button"
              onClick={() => {
                onChangeGlobalSearch('');
                setDropdownOpen(false);
              }}
              aria-label={t('清除搜索', 'Clear search')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {!mobileSearchOpen && renderResultsDropdown()}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setDropdownOpen(true);
            }}
            aria-label={t('打开全局搜索', 'Toggle global search')}
            className={`md:hidden flex items-center justify-center w-10 h-10 rounded-lg border transition-colors ${
              mobileSearchOpen || globalSearchQuery
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Language Switcher: 中文 / EN */}
          <div
            role="group"
            aria-label={t('切换系统语言', 'Switch language')}
            className="inline-flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg"
          >
            <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:block shrink-0" />
            <button
              type="button"
              onClick={() => setLanguage('zh')}
              className={`px-2.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                language === 'zh'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              中文
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                language === 'en'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>

          {onPrimaryAction && primaryActionLabel && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{primaryActionLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Expandable Global Search Bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 pb-3 pt-1 border-t border-slate-100 bg-white">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={mobileInputRef}
              type="search"
              value={globalSearchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                onChangeGlobalSearch(e.target.value);
                setDropdownOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder={t(
                '全局搜索：姓名、电话或序列号...',
                'Search name, phone, or serial no...'
              )}
              aria-label={t(
                '全局搜索顾客与订单',
                'Global search customers and orders'
              )}
              className="w-full min-h-[44px] pl-9 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
            {globalSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  onChangeGlobalSearch('');
                  setDropdownOpen(false);
                }}
                aria-label={t('清除搜索', 'Clear search')}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            {renderResultsDropdown()}
          </div>
        </div>
      )}
    </header>
  );
};
