import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Edit3,
  MessageSquare,
  Phone,
  PhoneCall,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  Customer,
  CustomerIdType,
  CustomerSegment,
  CustomerSubView,
  Order,
  OrderInstallStatus,
  TemplateKey,
} from '../types';
import {
  addMonthsToDate,
  customerMatchesSubView,
  extractBirthdayFromIC,
} from '../utils/crmHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface CustomersViewProps {
  customers: Customer[];
  orders: Order[];
  activeSubView: CustomerSubView;
  onChangeSubView: (sub: CustomerSubView) => void;
  onAddCustomer: (customer: Customer, initialOrder?: Order) => void;
  onUpdateCustomer: (customer: Customer) => void;
  onDeleteCustomer: (customerId: string) => void;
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
  focusedCustomerId?: string | null;
  onClearFocusedCustomer?: () => void;
}

const SEGMENTS: Array<'ALL' | CustomerSegment> = [
  'ALL',
  'Individual',
  'Corporate',
];

const ID_TYPE_OPTIONS: Array<{ value: CustomerIdType; label: string }> = [
  { value: 'Identity Card', label: 'Identity Card' },
  { value: 'Passport', label: 'Passport' },
  { value: 'Business SSM', label: 'Business Registration' },
];

interface CustomerFormState {
  // Section 1: Order details (empty by default)
  installStatus: OrderInstallStatus | '';
  orderNumber: string;
  productModel: string;
  productSerialNumber: string;
  promotionCode: string;
  salesOrderKeyInDate: string;
  salesOrderNetDate: string;
  obligationMonths: string;
  contractMonths: string;

  // Section 2: Customer 资料 (empty by default)
  name: string;
  idType: CustomerIdType | '';
  idNumber: string;
  picName: string;
  birthday: string;
  phone: string;
  phone2: string;
  phone3: string;
  officePhone: string;
  email: string;
  address: string;
  installationAddress: string;
  sameAsResidential: boolean;
  segment: CustomerSegment | '';
  notes: string;

  // Section 3: Emergency Contact Details (empty by default)
  emergencyContactName: string;
  emergencyContactNumber: string;
  emergencyContactRelationship: string;
}

function createEmptyForm(): CustomerFormState {
  return {
    installStatus: '',
    orderNumber: '',
    productModel: '',
    productSerialNumber: '',
    promotionCode: '',
    salesOrderKeyInDate: '',
    salesOrderNetDate: '',
    obligationMonths: '',
    contractMonths: '',

    name: '',
    idType: '',
    idNumber: '',
    picName: '',
    birthday: '',
    phone: '',
    phone2: '',
    phone3: '',
    officePhone: '',
    email: '',
    address: '',
    installationAddress: '',
    sameAsResidential: true,
    segment: '',
    notes: '',

    emergencyContactName: '',
    emergencyContactNumber: '',
    emergencyContactRelationship: '',
  };
}

const SUB_VIEW_TABS: Array<{
  id: CustomerSubView;
  zhLabel: string;
  enLabel: string;
}> = [
  { id: 'all', zhLabel: '所有顾客', enLabel: 'All Customers' },
  { id: 'non_installed', zhLabel: '未安装', enLabel: 'Non-Installed' },
  { id: 'installed', zhLabel: '已安装', enLabel: 'Installed' },
  {
    id: 'obligation_ended',
    zhLabel: 'Obligation Period 到期顾客',
    enLabel: 'Obligation Period Due',
  },
  {
    id: 'contract_ended',
    zhLabel: 'Contract Ended 到期顾客',
    enLabel: 'Contract Ended',
  },
];

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  orders,
  activeSubView,
  onChangeSubView,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onOpenMessageComposer,
  isAddModalOpen,
  onCloseAddModal,
  onOpenAddModal,
  globalSearchQuery = '',
  onClearGlobalSearch,
  focusedCustomerId,
  onClearFocusedCustomer,
}) => {
  const { language, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'ALL' | CustomerSegment>(
    'ALL'
  );
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formState, setFormState] = useState<CustomerFormState>(createEmptyForm);
  const [formError, setFormError] = useState('');
  const sectionOrderRef = useRef<HTMLElement>(null);
  const sectionCustomerRef = useRef<HTMLElement>(null);
  const sectionEmergencyRef = useRef<HTMLElement>(null);

  const referenceDate = useMemo(() => new Date(), []);

  const computedPreviewDates = useMemo(() => {
    const effectiveNetDate =
      formState.installStatus === 'Installed' ? formState.salesOrderNetDate : '';
    const baseDate = effectiveNetDate || formState.salesOrderKeyInDate || '';
    const oblM = Number(formState.obligationMonths);
    const ctrM = Number(formState.contractMonths);
    return {
      obligationEnd:
        baseDate && Number.isFinite(oblM) && oblM > 0
          ? addMonthsToDate(baseDate, oblM)
          : '',
      contractEnd:
        baseDate && Number.isFinite(ctrM) && ctrM > 0
          ? addMonthsToDate(baseDate, ctrM)
          : '',
    };
  }, [
    formState.installStatus,
    formState.salesOrderNetDate,
    formState.salesOrderKeyInDate,
    formState.obligationMonths,
    formState.contractMonths,
  ]);

  const hasPendingOrderPreview =
    Boolean(formState.installStatus) ||
    formState.orderNumber.trim() !== '' ||
    formState.productModel.trim() !== '' ||
    formState.productSerialNumber.trim() !== '' ||
    formState.promotionCode.trim() !== '' ||
    formState.salesOrderKeyInDate !== '' ||
    formState.salesOrderNetDate !== '' ||
    formState.obligationMonths !== '' ||
    formState.contractMonths !== '';

  useEffect(() => {
    if (!focusedCustomerId) return;
    const match = customers.find((c) => c.id === focusedCustomerId);
    if (match) {
      setDetailCustomer(match);
    }
    onClearFocusedCustomer?.();
  }, [focusedCustomerId, customers, onClearFocusedCustomer]);

  const ordersByCustomerId = useMemo(() => {
    const map = new Map<string, Order[]>();
    orders.forEach((o) => {
      const list = map.get(o.customerId) || [];
      list.push(o);
      map.set(o.customerId, list);
    });
    return map;
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const localQ = searchQuery.trim().toLowerCase();
    const globalQ = globalSearchQuery.trim().toLowerCase();

    const matchesQuery = (c: Customer, q: string): boolean => {
      const custOrders = ordersByCustomerId.get(c.id) || [];
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.phone2?.toLowerCase().includes(q) ?? false) ||
        (c.phone3?.toLowerCase().includes(q) ?? false) ||
        (c.officePhone?.toLowerCase().includes(q) ?? false) ||
        (c.idNumber?.toLowerCase().includes(q) ?? false) ||
        (c.picName?.toLowerCase().includes(q) ?? false) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        custOrders.some(
          (o) =>
            (o.productSerialNumber?.toLowerCase().includes(q) ?? false) ||
            o.productName.toLowerCase().includes(q) ||
            o.id.toLowerCase().includes(q)
        )
      );
    };

    return customers.filter((c) => {
      if (!customerMatchesSubView(c, orders, activeSubView, referenceDate)) {
        return false;
      }
      if (segmentFilter !== 'ALL' && c.segment !== segmentFilter) return false;
      if (globalQ && !matchesQuery(c, globalQ)) return false;
      if (localQ && !matchesQuery(c, localQ)) return false;
      return true;
    });
  }, [
    customers,
    orders,
    ordersByCustomerId,
    activeSubView,
    referenceDate,
    searchQuery,
    globalSearchQuery,
    segmentFilter,
  ]);

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    const sameAddr =
      !customer.address ||
      customer.address === (customer.installationAddress || customer.address);
    setFormState({
      ...createEmptyForm(),
      name: customer.name,
      idType: customer.idType || '',
      idNumber: customer.idNumber || '',
      picName: customer.picName || '',
      birthday: customer.birthday || '',
      phone: customer.phone || '',
      phone2: customer.phone2 || '',
      phone3: customer.phone3 || '',
      officePhone: customer.officePhone || '',
      email: customer.email || '',
      address: customer.address || '',
      installationAddress:
        customer.installationAddress || customer.address || '',
      sameAsResidential: sameAddr,
      segment: customer.segment,
      notes: customer.notes || '',
      emergencyContactName: customer.emergencyContactName || '',
      emergencyContactNumber: customer.emergencyContactNumber || '',
      emergencyContactRelationship: customer.emergencyContactRelationship || '',
    });
    setFormError('');
  };

  const closeFormModal = () => {
    setEditingCustomer(null);
    onCloseAddModal();
    setFormState(createEmptyForm());
    setFormError('');
  };

  const handleSelectIdType = (nextType: CustomerIdType) => {
    setFormState((prev) => {
      if (nextType === 'Identity Card') {
        const detected = extractBirthdayFromIC(prev.idNumber);
        return {
          ...prev,
          idType: nextType,
          picName: '',
          birthday: detected || prev.birthday,
        };
      }
      if (nextType === 'Business SSM') {
        return {
          ...prev,
          idType: nextType,
          birthday: '',
        };
      }
      // Passport
      return {
        ...prev,
        idType: nextType,
        picName: '',
      };
    });
  };

  const handleIdNumberChange = (value: string) => {
    setFormState((prev) => {
      if (prev.idType === 'Identity Card') {
        const detected = extractBirthdayFromIC(value);
        return {
          ...prev,
          idNumber: value,
          birthday: detected,
        };
      }
      return {
        ...prev,
        idNumber: value,
      };
    });
  };

  const handleInstallationAddressChange = (value: string) => {
    setFormState((prev) => ({
      ...prev,
      installationAddress: value,
      address: prev.sameAsResidential ? value : prev.address,
    }));
  };

  const handleBillingAddressChange = (value: string) => {
    setFormState((prev) => ({
      ...prev,
      address: value,
      sameAsResidential: false,
    }));
  };

  const handleToggleSameAsInstallation = (checked: boolean) => {
    setFormState((prev) => ({
      ...prev,
      sameAsResidential: checked,
      address: checked ? prev.installationAddress : prev.address,
    }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      setFormError(t('请输入 Customer Name。', 'Please enter Customer Name.'));
      return;
    }
    if (!formState.phone.trim()) {
      setFormError(t('请输入电话号码。', 'Please enter phone number.'));
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const resolvedBirthday =
      formState.idType === 'Business SSM'
        ? ''
        : formState.idType === 'Identity Card'
          ? extractBirthdayFromIC(formState.idNumber) || formState.birthday
          : formState.birthday;

    const resolvedInstallationAddress = formState.installationAddress.trim();
    const resolvedBillingAddress = formState.sameAsResidential
      ? resolvedInstallationAddress
      : formState.address.trim();

    const derivedSegment: CustomerSegment =
      formState.idType === 'Business SSM'
        ? 'Corporate'
        : formState.idType === 'Identity Card' ||
            formState.idType === 'Passport'
          ? 'Individual'
          : editingCustomer?.segment === 'Corporate'
            ? 'Corporate'
            : 'Individual';

    if (editingCustomer) {
      onUpdateCustomer({
        ...editingCustomer,
        name: formState.name.trim(),
        idType: formState.idType || undefined,
        idNumber: formState.idNumber.trim(),
        picName:
          formState.idType === 'Business SSM' ? formState.picName.trim() : '',
        phone: formState.phone.trim(),
        phone2: formState.phone2.trim(),
        phone3: formState.phone3.trim(),
        officePhone: formState.officePhone.trim(),
        email: formState.email.trim(),
        birthday: resolvedBirthday,
        address: resolvedBillingAddress,
        installationAddress: resolvedInstallationAddress,
        emergencyContactName: formState.emergencyContactName.trim(),
        emergencyContactNumber: formState.emergencyContactNumber.trim(),
        emergencyContactRelationship:
          formState.emergencyContactRelationship.trim(),
        segment: derivedSegment,
        notes: formState.notes.trim(),
      });
      closeFormModal();
      return;
    }

    const nextNum = 1001 + customers.length;
    const newCustomerId = `CUST-${nextNum}-${Date.now().toString().slice(-3)}`;

    const newCustomer: Customer = {
      id: newCustomerId,
      name: formState.name.trim(),
      idType: formState.idType || undefined,
      idNumber: formState.idNumber.trim(),
      picName:
        formState.idType === 'Business SSM' ? formState.picName.trim() : '',
      phone: formState.phone.trim(),
      phone2: formState.phone2.trim(),
      phone3: formState.phone3.trim(),
      officePhone: formState.officePhone.trim(),
      email: formState.email.trim(),
      birthday: resolvedBirthday,
      address: resolvedBillingAddress,
      installationAddress: resolvedInstallationAddress,
      emergencyContactName: formState.emergencyContactName.trim(),
      emergencyContactNumber: formState.emergencyContactNumber.trim(),
      emergencyContactRelationship:
        formState.emergencyContactRelationship.trim(),
      segment: derivedSegment,
      notes: formState.notes.trim(),
      createdAt: today,
    };

    const hasOrderDetails =
      Boolean(formState.installStatus) ||
      formState.orderNumber.trim() !== '' ||
      formState.productModel.trim() !== '' ||
      formState.productSerialNumber.trim() !== '' ||
      formState.promotionCode.trim() !== '' ||
      formState.salesOrderKeyInDate !== '' ||
      formState.salesOrderNetDate !== '' ||
      formState.obligationMonths !== '' ||
      formState.contractMonths !== '';

    let initialOrder: Order | undefined;
    if (hasOrderDetails) {
      const effectiveNetDate =
        formState.installStatus === 'Installed'
          ? formState.salesOrderNetDate
          : '';
      const baseDate =
        effectiveNetDate || formState.salesOrderKeyInDate || '';
      const oblMonthsNum = Number(formState.obligationMonths);
      const ctrMonthsNum = Number(formState.contractMonths);

      const obligationEndDate =
        baseDate && Number.isFinite(oblMonthsNum) && oblMonthsNum > 0
          ? addMonthsToDate(baseDate, oblMonthsNum)
          : '';
      const contractEndDate =
        baseDate && Number.isFinite(ctrMonthsNum) && ctrMonthsNum > 0
          ? addMonthsToDate(baseDate, ctrMonthsNum)
          : '';
      const nextServiceDate = baseDate ? addMonthsToDate(baseDate, 4) : '';

      const orderId =
        formState.orderNumber.trim() ||
        `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;

      initialOrder = {
        id: orderId,
        customerId: newCustomerId,
        installStatus: formState.installStatus || undefined,
        productName:
          formState.productModel.trim() || t('未填写型号', 'Unspecified Model'),
        productSerialNumber: formState.productSerialNumber.trim(),
        promotionCode: formState.promotionCode.trim(),
        salesOrderKeyInDate: formState.salesOrderKeyInDate,
        salesOrderNetDate: effectiveNetDate,
        obligationMonths:
          Number.isFinite(oblMonthsNum) && oblMonthsNum > 0
            ? oblMonthsNum
            : undefined,
        contractMonths:
          Number.isFinite(ctrMonthsNum) && ctrMonthsNum > 0
            ? ctrMonthsNum
            : undefined,
        planType: 'Rental',
        monthlyFee: 0,
        orderDate: formState.salesOrderKeyInDate || today,
        installDate:
          formState.installStatus === 'Installed' ? effectiveNetDate || '' : '',
        serviceCycleMonths: 4,
        nextServiceDate,
        obligationEndDate,
        contractEndDate,
        status:
          formState.installStatus === 'Installed' ? 'Installed' : 'Pending',
        trackingNote: formState.promotionCode.trim()
          ? `Promo: ${formState.promotionCode.trim()}`
          : '',
      };
    }

    onAddCustomer(newCustomer, initialOrder);
    closeFormModal();
  };

  const showFormModal = isAddModalOpen || editingCustomer !== null;

  const detailCustomerOrders = useMemo(
    () =>
      detailCustomer
        ? orders.filter((o) => o.customerId === detailCustomer.id)
        : [],
    [detailCustomer, orders]
  );

  return (
    <div className="space-y-5">
      {/* Sub-view Bar + Search & Segment Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div
          role="group"
          aria-label={t('顾客子页面视图', 'Customer sub-views')}
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {SUB_VIEW_TABS.map((tab) => {
            const active = activeSubView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeSubView(tab.id)}
                className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#79121C] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {language === 'en' ? tab.enLabel : tab.zhLabel}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                '搜索姓名、电话、证件号、序列号或地址...',
                'Search name, phone, ID, serial no, address...'
              )}
              aria-label={t('搜索顾客', 'Search customers')}
              className="w-full min-h-[44px] pl-10 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            {SEGMENTS.map((seg) => {
              const active = segmentFilter === seg;
              return (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setSegmentFilter(seg)}
                  className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#79121C] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {seg === 'ALL' ? t('全部分类', 'All') : seg}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          {t(
            `共显示 ${filteredCustomers.length} 位顾客（总计 ${customers.length} 位）`,
            `Showing ${filteredCustomers.length} of ${customers.length} customers`
          )}
        </span>
        {globalSearchQuery.trim() && (
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 text-blue-800 rounded-md">
            <span>
              {t('全局筛选：', 'Global filter: ')}
              <span className="font-mono font-medium">
                {globalSearchQuery.trim()}
              </span>
            </span>
            {onClearGlobalSearch && (
              <button
                type="button"
                onClick={onClearGlobalSearch}
                className="text-blue-700 hover:text-blue-900 font-medium underline"
              >
                {t('清除', 'Clear')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredCustomers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center">
          <p className="text-sm font-medium text-slate-800">
            {t('暂无顾客资料', 'No Customers Found')}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              '您可以点击下方按钮新增顾客资料，或在设置中导入 CSV / Excel 文件。',
              'Click the button below to add a customer or import from CSV / Excel in Settings.'
            )}
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-4 inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('新增顾客', 'Add Customer')}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Landscape Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">
                      {t('Order number', 'Order Number')}
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      {t('顾客名字', 'Customer Name')}
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      {t('联系号码', 'Phone')}
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      {t('产品', 'Product')}
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      {t('地址', 'Address')}
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      {t('分类', 'Segment')}
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      {t('操作', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredCustomers.map((c) => {
                    const custOrders = ordersByCustomerId.get(c.id) || [];
                    const primaryOrder = custOrders[0];
                    const extraOrdersCount = Math.max(0, custOrders.length - 1);
                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {primaryOrder ? (
                            <div>
                              <button
                                type="button"
                                onClick={() => setDetailCustomer(c)}
                                className="font-medium text-slate-900 hover:text-blue-700 transition-colors"
                              >
                                {primaryOrder.id}
                              </button>
                              {extraOrdersCount > 0 && (
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {t(
                                    `+${extraOrdersCount} 笔订单`,
                                    `+${extraOrdersCount} more`
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setDetailCustomer(c)}
                            className="text-left group focus-visible:outline-none focus-visible:underline"
                          >
                            <div className="font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
                              {c.name}
                            </div>
                            {(c.idNumber || c.picName) && (
                              <div className="text-xs font-mono text-slate-400 mt-0.5">
                                {c.idNumber
                                  ? `${c.idType ? `${c.idType}: ` : ''}${c.idNumber}`
                                  : ''}
                                {c.picName
                                  ? `${c.idNumber ? ' · ' : ''}PIC: ${c.picName}`
                                  : ''}
                              </div>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          <div>{c.phone || '-'}</div>
                          {c.phone2 && (
                            <div className="text-slate-400 mt-0.5">
                              {c.phone2}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 max-w-[200px]">
                          {primaryOrder ? (
                            <div>
                              <div className="font-medium text-slate-900 truncate">
                                {primaryOrder.productName}
                              </div>
                              {primaryOrder.productSerialNumber && (
                                <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                                  S/N: {primaryOrder.productSerialNumber}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                          {c.installationAddress || c.address || '-'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {c.segment}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenMessageComposer(c, 'template_1')
                              }
                              title={t('套用信息模版', 'Send Template Message')}
                              aria-label={t(
                                `给 ${c.name} 发送信息`,
                                `Send message to ${c.name}`
                              )}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-blue-700 hover:bg-blue-50 transition-colors"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              title={t('编辑顾客', 'Edit Customer')}
                              aria-label={t(`编辑 ${c.name}`, `Edit ${c.name}`)}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(c.id)}
                              title={t('删除顾客', 'Delete Customer')}
                              aria-label={t(
                                `删除 ${c.name}`,
                                `Delete ${c.name}`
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

          {/* Mobile & Narrow Tablet Card List */}
          <div className="md:hidden grid grid-cols-1 gap-3">
            {filteredCustomers.map((c) => {
              const custOrders = ordersByCustomerId.get(c.id) || [];
              const primaryOrder = custOrders[0];
              return (
                <div
                  key={c.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setDetailCustomer(c)}
                      className="text-left min-w-0"
                    >
                      <div className="text-base font-semibold text-slate-900 truncate">
                        {c.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                        {primaryOrder ? primaryOrder.id : '-'} · {c.segment}
                        {custOrders.length > 1
                          ? ` · +${custOrders.length - 1}`
                          : ''}
                      </div>
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div className="flex items-center gap-2 font-mono">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{c.phone || '-'}</span>
                    </div>
                    <div className="truncate">
                      <span className="text-slate-400">
                        {t('产品：', 'Product: ')}
                      </span>
                      <span className="font-medium text-slate-800">
                        {primaryOrder ? primaryOrder.productName : '-'}
                      </span>
                    </div>
                    <div className="truncate">
                      <span className="text-slate-400">
                        {t('地址：', 'Address: ')}
                      </span>
                      <span>{c.installationAddress || c.address || '-'}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenMessageComposer(c, 'template_1')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[44px] text-xs font-medium text-blue-700 bg-blue-50 rounded-lg"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>{t('套用模版', 'Template')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[44px] text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>{t('编辑', 'Edit')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(c.id)}
                      aria-label={t(`删除 ${c.name}`, `Delete ${c.name}`)}
                      className="inline-flex items-center justify-center w-11 h-11 text-red-600 bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Customer 3-Section Modal (Zero Placeholders / Zero Pre-filled Examples) */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={
            editingCustomer
              ? t('编辑顾客资料', 'Edit Customer')
              : t('新增顾客资料', 'Add Customer')
          }
          onClick={closeFormModal}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Polished Modal Header + Section Jump Strip */}
            <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-slate-200 shrink-0 bg-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
                    {editingCustomer
                      ? t('编辑顾客资料', 'Edit Customer')
                      : t('新增顾客资料', 'Add Customer')}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {editingCustomer
                      ? t(
                          '修改顾客联系信息、证件与地址档案',
                          'Update customer contact, ID, and address details'
                        )
                      : t(
                          '依次录入订单详情、顾客资料及紧急联系人，非必填项可先留空',
                          'Enter order, customer, and emergency contact details in sequence'
                        )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeFormModal}
                  aria-label={t('关闭窗口', 'Close')}
                  className="flex items-center justify-center w-10 h-10 -mr-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Clean Section Anchor Jump Links */}
              <div className="flex flex-wrap items-center gap-4 mt-3 pt-2.5 border-t border-slate-100 text-xs font-medium text-slate-500">
                {!editingCustomer && (
                  <button
                    type="button"
                    onClick={() =>
                      sectionOrderRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      })
                    }
                    className="inline-flex items-center gap-1.5 hover:text-blue-700 transition-colors"
                  >
                    <span className="font-mono text-[11px] text-blue-700">
                      01
                    </span>
                    <span>{t('订单详情', 'Order Details')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    sectionCustomerRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="inline-flex items-center gap-1.5 hover:text-blue-700 transition-colors"
                >
                  <span className="font-mono text-[11px] text-blue-700">
                    {editingCustomer ? '01' : '02'}
                  </span>
                  <span>{t('Customer 资料', 'Customer Details')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    sectionEmergencyRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="inline-flex items-center gap-1.5 hover:text-blue-700 transition-colors"
                >
                  <span className="font-mono text-[11px] text-blue-700">
                    {editingCustomer ? '02' : '03'}
                  </span>
                  <span>{t('紧急联系人', 'Emergency Contact')}</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={handleFormSubmit}
              className="flex-1 flex flex-col min-h-0"
            >
              <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80">
                {formError && (
                  <div className="mx-5 sm:mx-6 mt-5 p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                    {formError}
                  </div>
                )}

                {/* Section 1: Order details (shown on Add Customer) */}
                {!editingCustomer && (
                  <section
                    ref={sectionOrderRef}
                    className="px-5 sm:px-6 py-5 sm:py-6 space-y-4 bg-white"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                          <ClipboardList className="w-4 h-4 text-blue-700" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            01. Order details
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {t(
                              '选择安装状态后录入产品与合约周期',
                              'Select installation status, product, and contract terms'
                            )}
                          </p>
                        </div>
                      </div>

                      <div
                        role="group"
                        aria-label="Install Status"
                        className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
                      >
                        {(
                          ['Installed', 'Non-Installed'] as OrderInstallStatus[]
                        ).map((opt) => {
                          const active = formState.installStatus === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setFormState((prev) => {
                                  const nextStatus =
                                    prev.installStatus === opt ? '' : opt;
                                  return {
                                    ...prev,
                                    installStatus: nextStatus,
                                    salesOrderNetDate:
                                      nextStatus === 'Installed'
                                        ? prev.salesOrderNetDate
                                        : '',
                                  };
                                })
                              }
                              className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                active
                                  ? opt === 'Installed'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-blue-700 text-white shadow-sm'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt === 'Installed' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 1: Order Number | Product Model | Promotion Code (Optional) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Order Number
                        </label>
                        <input
                          type="text"
                          value={formState.orderNumber}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              orderNumber: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Product Model
                        </label>
                        <input
                          type="text"
                          value={formState.productModel}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              productModel: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Promotion Code{' '}
                          <span className="text-slate-400 font-normal">
                            (Optional)
                          </span>
                        </label>
                        <input
                          type="text"
                          value={formState.promotionCode}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              promotionCode: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>
                    </div>

                    {/* Row 2: Sales Order Key-In Date | Sales Order Net Date | Product Serial Number */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Sales Order Key-In Date
                        </label>
                        <input
                          type="date"
                          value={formState.salesOrderKeyInDate}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              salesOrderKeyInDate: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          className={`block text-xs font-medium mb-1.5 ${
                            formState.installStatus === 'Installed'
                              ? 'text-slate-700'
                              : 'text-slate-400'
                          }`}
                        >
                          Sales Order Net Date
                        </label>
                        <input
                          type="date"
                          disabled={formState.installStatus !== 'Installed'}
                          value={formState.salesOrderNetDate}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              salesOrderNetDate: e.target.value,
                            })
                          }
                          className={`w-full min-h-[44px] px-3 text-sm font-mono border rounded-lg focus:outline-none transition-colors ${
                            formState.installStatus === 'Installed'
                              ? 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600'
                              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                        {formState.installStatus !== 'Installed' && (
                          <p className="text-[11px] text-slate-400 mt-1">
                            {t(
                              '选择 Installed 后可填写',
                              'Enabled when Installed is selected'
                            )}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Product Serial Number
                        </label>
                        <input
                          type="text"
                          value={formState.productSerialNumber}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              productSerialNumber: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>
                    </div>

                    {/* Row 3: Obligation Months | Contract Months */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-slate-700">
                            Obligation Months
                          </label>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                            {['24', '36', '48', '60'].map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() =>
                                  setFormState((prev) => ({
                                    ...prev,
                                    obligationMonths:
                                      prev.obligationMonths === m ? '' : m,
                                  }))
                                }
                                className={`hover:text-blue-700 transition-colors ${
                                  formState.obligationMonths === m
                                    ? 'text-blue-700 font-semibold underline'
                                    : ''
                                }`}
                              >
                                {m}m
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="number"
                          min={1}
                          value={formState.obligationMonths}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              obligationMonths: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-slate-700">
                            Contract Months
                          </label>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                            {['24', '36', '48', '60'].map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() =>
                                  setFormState((prev) => ({
                                    ...prev,
                                    contractMonths:
                                      prev.contractMonths === m ? '' : m,
                                  }))
                                }
                                className={`hover:text-blue-700 transition-colors ${
                                  formState.contractMonths === m
                                    ? 'text-blue-700 font-semibold underline'
                                    : ''
                                }`}
                              >
                                {m}m
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="number"
                          min={1}
                          value={formState.contractMonths}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              contractMonths: e.target.value,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        />
                      </div>
                    </div>

                    {/* Live Computed Expiry Preview */}
                    {(computedPreviewDates.obligationEnd ||
                      computedPreviewDates.contractEnd) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500 tabular-nums">
                        <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                          <CalendarClock className="w-3.5 h-3.5 text-blue-600" />
                          <span>{t('自动计算到期日：', 'Calculated Expiry:')}</span>
                        </span>
                        {computedPreviewDates.obligationEnd && (
                          <span>
                            Obligation{' '}
                            <span className="font-mono font-medium text-slate-800">
                              {computedPreviewDates.obligationEnd}
                            </span>
                          </span>
                        )}
                        {computedPreviewDates.contractEnd && (
                          <span>
                            Contract{' '}
                            <span className="font-mono font-medium text-slate-800">
                              {computedPreviewDates.contractEnd}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* Section 2: Customer 资料 */}
                <section
                  ref={sectionCustomerRef}
                  className="px-5 sm:px-6 py-5 sm:py-6 space-y-4 bg-slate-50/75"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-slate-700" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {editingCustomer
                          ? t('01. Customer 资料', '01. Customer Details')
                          : t('02. Customer 资料', '02. Customer Details')}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {t(
                          '填写顾客姓名、证件类型、联系方式与安装/账单地址',
                          'Enter customer name, ID verification, phones, and addresses'
                        )}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Customer Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.name}
                      onChange={(e) =>
                        setFormState({ ...formState, name: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                    />
                  </div>

                  {/* Choose Identity Card / Passport / Business Registration */}
                  <div className="space-y-3">
                    <div>
                      <span className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t(
                          '证件 / 注册类型 (Identity Card / Passport / Business Registration)',
                          'Identity Card / Passport / Business Registration'
                        )}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {ID_TYPE_OPTIONS.map((opt) => {
                          const active = formState.idType === opt.value;
                          const Icon =
                            opt.value === 'Identity Card'
                              ? CreditCard
                              : opt.value === 'Passport'
                                ? BookOpen
                                : Building2;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSelectIdType(opt.value)}
                              className={`inline-flex items-center justify-center gap-2 px-3 min-h-[42px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {formState.idType === 'Identity Card' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            {t('IC 号码', 'IC Number')}
                          </label>
                          <input
                            type="text"
                            value={formState.idNumber}
                            onChange={(e) => handleIdNumberChange(e.target.value)}
                            className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label className="text-xs font-medium text-slate-700">
                              {t(
                                '自动检测顾客生日 (YYMMDD)',
                                'Auto-detected Birthday (YYMMDD)'
                              )}
                            </label>
                            {formState.birthday && (
                              <span className="text-[11px] font-medium text-emerald-700">
                                {t('已识别', 'Detected')}
                              </span>
                            )}
                          </div>
                          <input
                            type="date"
                            value={formState.birthday}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                birthday: e.target.value,
                              })
                            }
                            className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                          />
                        </div>
                      </div>
                    )}

                    {formState.idType === 'Passport' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            {t('Passport 号码', 'Passport Number')}
                          </label>
                          <input
                            type="text"
                            value={formState.idNumber}
                            onChange={(e) => handleIdNumberChange(e.target.value)}
                            className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            {t(
                              '顾客生日 (Optional)',
                              'Customer Birthday (Optional)'
                            )}
                          </label>
                          <input
                            type="date"
                            value={formState.birthday}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                birthday: e.target.value,
                              })
                            }
                            className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                          />
                        </div>
                      </div>
                    )}

                    {formState.idType === 'Business SSM' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            {t(
                              'Business Registration 号码',
                              'Business Registration Number'
                            )}
                          </label>
                          <input
                            type="text"
                            value={formState.idNumber}
                            onChange={(e) => handleIdNumberChange(e.target.value)}
                            className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            PIC Name
                          </label>
                          <input
                            type="text"
                            value={formState.picName}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                picName: e.target.value,
                              })
                            }
                            className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Phone numbers: 电话号码* | 电话号码2 | 电话号码3 | Office 号码 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t('电话号码', 'Phone Number')}{' '}
                        <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        value={formState.phone}
                        onChange={(e) =>
                          setFormState({ ...formState, phone: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t('电话号码2', 'Phone 2')}
                      </label>
                      <input
                        type="tel"
                        value={formState.phone2}
                        onChange={(e) =>
                          setFormState({ ...formState, phone2: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t('电话号码3', 'Phone 3')}
                      </label>
                      <input
                        type="tel"
                        value={formState.phone3}
                        onChange={(e) =>
                          setFormState({ ...formState, phone3: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t('Office 号码', 'Office Number')}
                      </label>
                      <input
                        type="tel"
                        value={formState.officePhone}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            officePhone: e.target.value,
                          })
                        }
                        className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={formState.email}
                      onChange={(e) =>
                        setFormState({ ...formState, email: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                    />
                  </div>

                  {/* Installation Address & Billing Address */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Installation Address
                      </label>
                      <textarea
                        rows={2}
                        value={formState.installationAddress}
                        onChange={(e) =>
                          handleInstallationAddressChange(e.target.value)
                        }
                        className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-medium text-slate-700">
                          Billing Address
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={formState.sameAsResidential}
                            onChange={(e) =>
                              handleToggleSameAsInstallation(e.target.checked)
                            }
                            className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                          />
                          <span>
                            {t(
                              '同 Installation Address',
                              'Same as Installation Address'
                            )}
                          </span>
                        </label>
                      </div>
                      <textarea
                        rows={2}
                        value={formState.address}
                        onChange={(e) =>
                          handleBillingAddressChange(e.target.value)
                        }
                        className={`w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors ${
                          formState.sameAsResidential
                            ? 'bg-slate-100/70 text-slate-600'
                            : 'bg-white text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                </section>

                {/* Section 3: Emergency Contact Details */}
                <section
                  ref={sectionEmergencyRef}
                  className="px-5 sm:px-6 py-5 sm:py-6 space-y-4 bg-white"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-4 h-4 text-slate-700" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {editingCustomer
                          ? '02. Emergency Contact Details'
                          : '03. Emergency Contact Details'}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {t(
                          '仅作紧急联络备案使用',
                          'Used strictly for emergency contact reference'
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Emergency Contact Name
                      </label>
                      <input
                        type="text"
                        value={formState.emergencyContactName}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            emergencyContactName: e.target.value,
                          })
                        }
                        className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Emergency Contact Number
                      </label>
                      <input
                        type="tel"
                        value={formState.emergencyContactNumber}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            emergencyContactNumber: e.target.value,
                          })
                        }
                        className="w-full min-h-[44px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Emergency Contact Relationship
                      </label>
                      <input
                        type="text"
                        value={formState.emergencyContactRelationship}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            emergencyContactRelationship: e.target.value,
                          })
                        }
                        className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                      />
                    </div>
                  </div>
                </section>
              </div>

              {/* Sticky Footer with Live Summary */}
              <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                <div className="text-xs text-slate-500">
                  {editingCustomer
                    ? t(
                        `正在编辑：${editingCustomer.name}`,
                        `Editing: ${editingCustomer.name}`
                      )
                    : hasPendingOrderPreview
                      ? t(
                          `保存时将同步创建订单（${
                            formState.installStatus || 'Pending'
                          }）`,
                          `Will also create linked order (${
                            formState.installStatus || 'Pending'
                          })`
                        )
                      : t(
                          '将保存顾客基本资料（可稍后再补充订单）',
                          'Saves customer profile (orders can be added later)'
                        )}
                </div>
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeFormModal}
                    className="px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    {t('取消', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-5 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                  >
                    {editingCustomer
                      ? t('保存更改', 'Save Changes')
                      : t('确认添加', 'Confirm Add')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Detail Drawer / Modal */}
      {detailCustomer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={t('顾客详情', 'Customer Details')}
        >
          <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-slate-200 shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 truncate">
                  {detailCustomer.name}
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  {detailCustomer.id} · {detailCustomer.segment}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                aria-label={t('关闭详情', 'Close details')}
                className="flex items-center justify-center w-11 h-11 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              <div className="space-y-2.5 text-sm">
                {detailCustomer.idType && (
                  <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                    <span className="text-slate-500 shrink-0">
                      {detailCustomer.idType}
                    </span>
                    <span className="font-mono text-slate-900 text-right">
                      {detailCustomer.idNumber || '-'}
                    </span>
                  </div>
                )}
                {detailCustomer.picName && (
                  <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                    <span className="text-slate-500 shrink-0">PIC Name</span>
                    <span className="text-slate-900 text-right">
                      {detailCustomer.picName}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                  <span className="text-slate-500 shrink-0">
                    {t('电话号码', 'Phone Number')}
                  </span>
                  <span className="font-mono text-slate-900">
                    {detailCustomer.phone || '-'}
                  </span>
                </div>
                {detailCustomer.phone2 && (
                  <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                    <span className="text-slate-500 shrink-0">
                      {t('号码2', 'Phone 2')}
                    </span>
                    <span className="font-mono text-slate-900">
                      {detailCustomer.phone2}
                    </span>
                  </div>
                )}
                {detailCustomer.phone3 && (
                  <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                    <span className="text-slate-500 shrink-0">
                      {t('号码3', 'Phone 3')}
                    </span>
                    <span className="font-mono text-slate-900">
                      {detailCustomer.phone3}
                    </span>
                  </div>
                )}
                {detailCustomer.officePhone && (
                  <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                    <span className="text-slate-500 shrink-0">
                      {t('Office 号码', 'Office Number')}
                    </span>
                    <span className="font-mono text-slate-900">
                      {detailCustomer.officePhone}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                  <span className="text-slate-500 shrink-0">
                    {t('生日日期', 'Birthday')}
                  </span>
                  <span className="font-mono text-slate-900">
                    {detailCustomer.birthday || '-'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
                  <span className="text-slate-500 shrink-0">Email</span>
                  <span className="text-slate-900 truncate max-w-[220px]">
                    {detailCustomer.email || '-'}
                  </span>
                </div>
                <div className="py-1.5 border-b border-slate-100">
                  <div className="text-slate-500 mb-1">Installation Address</div>
                  <div className="text-xs text-slate-900">
                    {detailCustomer.installationAddress || '-'}
                  </div>
                </div>
                <div className="py-1.5 border-b border-slate-100">
                  <div className="text-slate-500 mb-1">Billing Address</div>
                  <div className="text-xs text-slate-900">
                    {detailCustomer.address || '-'}
                  </div>
                </div>
                {(detailCustomer.emergencyContactName ||
                  detailCustomer.emergencyContactNumber) && (
                  <div className="py-1.5 border-b border-slate-100">
                    <div className="text-slate-500 mb-1">
                      Emergency Contact Details
                    </div>
                    <div className="text-xs text-slate-900">
                      {detailCustomer.emergencyContactName || '-'} ·{' '}
                      <span className="font-mono">
                        {detailCustomer.emergencyContactNumber || '-'}
                      </span>
                      {detailCustomer.emergencyContactRelationship
                        ? ` (${detailCustomer.emergencyContactRelationship})`
                        : ''}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                  {t(
                    `名下订单（${detailCustomerOrders.length}）`,
                    `Orders (${detailCustomerOrders.length})`
                  )}
                </h3>
                {detailCustomerOrders.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {t('该顾客暂无订单记录。', 'No orders for this customer yet.')}
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {detailCustomerOrders.map((ord) => (
                      <li key={ord.id} className="p-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-slate-900">
                            {ord.productName}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            {ord.status}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {ord.id}
                          {ord.productSerialNumber
                            ? ` · SN: ${ord.productSerialNumber}`
                            : ''}
                          {ord.installStatus ? ` · ${ord.installStatus}` : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = detailCustomer;
                  setDetailCustomer(null);
                  openEditModal(target);
                }}
                className="flex-1 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                {t('编辑资料', 'Edit')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailCustomer;
                  setDetailCustomer(null);
                  onOpenMessageComposer(target, 'template_1');
                }}
                className="flex-1 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                {t('发送模版信息', 'Send Message')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-label={t('确认删除顾客', 'Confirm delete customer')}
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              {t('确认删除该顾客记录？', 'Delete this customer?')}
            </h3>
            <p className="text-sm text-slate-600">
              {t(
                '删除后该顾客将从名单中移除（关联订单编号会保留以供历史核对）。此操作无法撤销。',
                'This removes the customer from the list (order records remain for history). This cannot be undone.'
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
                  onDeleteCustomer(confirmDeleteId);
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
