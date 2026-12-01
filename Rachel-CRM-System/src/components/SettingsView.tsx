import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Save,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  CRMBackupPayload,
  CRMSystemState,
  ConsultantProfile,
  Customer,
  Order,
  SettingsTab,
} from '../types';
import { DEFAULT_CONSULTANT_AVATAR } from '../data/seedData';
import {
  downloadImportSampleExcel,
  exportCombinedExcelWorkbook,
  exportCustomersFile,
  exportFullSystemJson,
  exportOrdersFile,
  parseFullSystemJson,
  parseSpreadsheetCustomers,
  parseSpreadsheetOrders,
} from '../utils/fileHandlers';
import { useLanguage } from '../i18n/LanguageContext';

interface SettingsViewProps {
  activeTab: SettingsTab;
  onChangeTab: (tab: SettingsTab) => void;
  systemState: CRMSystemState;
  onSaveConsultant: (profile: ConsultantProfile) => void;
  onImportCustomers: (rows: Customer[], mode: 'merge' | 'replace') => void;
  onImportOrders: (rows: Order[], mode: 'merge' | 'replace') => void;
  onRestoreFullJson: (payload: CRMBackupPayload) => void;
  onResetToSeedData: () => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeTab,
  onChangeTab,
  systemState,
  onSaveConsultant,
  onImportCustomers,
  onImportOrders,
  onRestoreFullJson,
  onResetToSeedData,
  onNotify,
}) => {
  const { t } = useLanguage();
  // Consultant Form State
  const [consultantForm, setConsultantForm] = useState<ConsultantProfile>(
    systemState.consultant
  );
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    setConsultantForm(systemState.consultant);
    setAvatarLoadError(false);
  }, [systemState.consultant]);

  // Spreadsheet Import State
  const [importTarget, setImportTarget] = useState<'customers' | 'orders'>(
    'customers'
  );
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [pendingCustomerRows, setPendingCustomerRows] = useState<
    Customer[] | null
  >(null);
  const [pendingOrderRows, setPendingOrderRows] = useState<Order[] | null>(
    null
  );
  const [importFileName, setImportFileName] = useState('');

  // JSON Restore State
  const [pendingJsonBackup, setPendingJsonBackup] =
    useState<CRMBackupPayload | null>(null);
  const [jsonFileName, setJsonFileName] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleSaveConsultant = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConsultant(consultantForm);
    onNotify(t('Consultant 信息已保存', 'Consultant profile saved'));
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarLoadError(false);
        setConsultantForm((prev) => ({
          ...prev,
          avatarUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSpreadsheetFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setPendingCustomerRows(null);
    setPendingOrderRows(null);

    try {
      if (importTarget === 'customers') {
        const parsed = await parseSpreadsheetCustomers(file);
        if (parsed.length === 0) {
          onNotify(
            t(
              '未在表格中识别到有效的顾客姓名或电话列，请参考示例模版。',
              'No valid customer name or phone columns found. Check the sample template.'
            ),
            'error'
          );
          return;
        }
        setPendingCustomerRows(parsed);
      } else {
        const parsed = await parseSpreadsheetOrders(file);
        if (parsed.length === 0) {
          onNotify(
            t(
              '未在表格中识别到有效的订单产品或顾客编号列，请参考示例模版。',
              'No valid product or customer ID columns found. Check the sample template.'
            ),
            'error'
          );
          return;
        }
        setPendingOrderRows(parsed);
      }
    } catch {
      onNotify(
        t(
          '无法读取该文件，请确认文件为有效的 CSV 或 Excel (.xlsx) 格式。',
          'Unable to read file. Ensure it is a valid CSV or Excel (.xlsx) file.'
        ),
        'error'
      );
    }
    e.target.value = '';
  };

  const confirmSpreadsheetImport = () => {
    if (importTarget === 'customers' && pendingCustomerRows) {
      onImportCustomers(pendingCustomerRows, importMode);
      onNotify(
        t(
          `已成功导入 ${pendingCustomerRows.length} 条顾客记录`,
          `Imported ${pendingCustomerRows.length} customer records`
        )
      );
      setPendingCustomerRows(null);
      setImportFileName('');
    } else if (importTarget === 'orders' && pendingOrderRows) {
      onImportOrders(pendingOrderRows, importMode);
      onNotify(
        t(
          `已成功导入 ${pendingOrderRows.length} 条订单记录`,
          `Imported ${pendingOrderRows.length} order records`
        )
      );
      setPendingOrderRows(null);
      setImportFileName('');
    }
  };

  const handleJsonFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await parseFullSystemJson(file);
      setPendingJsonBackup(payload);
      setJsonFileName(file.name);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : t('JSON 文件解析失败', 'Failed to parse JSON file'),
        'error'
      );
    }
    e.target.value = '';
  };

  const confirmJsonRestore = () => {
    if (!pendingJsonBackup) return;
    onRestoreFullJson(pendingJsonBackup);
    onNotify(
      t(
        '已从 Full System JSON 完整恢复系统数据',
        'System data restored from Full System JSON'
      )
    );
    setPendingJsonBackup(null);
    setJsonFileName('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => onChangeTab('consultant')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'consultant'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>{t('Consultant 信息', 'Consultant Info')}</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('import_export')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'import_export'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Export & Import CSV or Excel</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('json_backup')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'json_backup'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Full System Json File</span>
        </button>
      </div>

      {/* Tab 1: Consultant Info */}
      {activeTab === 'consultant' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveConsultant}
            className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                  {consultantForm.avatarUrl && !avatarLoadError ? (
                    <img
                      src={consultantForm.avatarUrl}
                      alt={consultantForm.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarLoadError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-bold text-slate-500">
                      {(consultantForm.name || 'C').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {t(
                      'Consultant 个人与团队资料',
                      'Consultant & Team Profile'
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t(
                      '此处资料将自动填入所有「信息模版」的顾问变量中',
                      'Used automatically across all Message Template variables'
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <label className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer transition-colors">
                      {t('更换头像图片', 'Change Photo')}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="sr-only"
                      />
                    </label>
                    {consultantForm.avatarUrl !== DEFAULT_CONSULTANT_AVATAR && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarLoadError(false);
                          setConsultantForm((prev) => ({
                            ...prev,
                            avatarUrl: DEFAULT_CONSULTANT_AVATAR,
                          }));
                        }}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        {t('恢复默认头像', 'Reset Photo')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('顾问姓名 (Consultant Name)', 'Consultant Name')}
                </label>
                <input
                  type="text"
                  required
                  value={consultantForm.name}
                  onChange={(e) =>
                    setConsultantForm({
                      ...consultantForm,
                      name: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('顾问编号 (Consultant Code)', 'Consultant Code')}
                </label>
                <input
                  type="text"
                  value={consultantForm.consultantCode}
                  onChange={(e) =>
                    setConsultantForm({
                      ...consultantForm,
                      consultantCode: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('职位 / 头衔', 'Title / Role')}
                </label>
                <input
                  type="text"
                  value={consultantForm.title}
                  onChange={(e) =>
                    setConsultantForm({
                      ...consultantForm,
                      title: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('所属公司 / 分部名称', 'Company / Team')}
                </label>
                <input
                  type="text"
                  value={consultantForm.company}
                  onChange={(e) =>
                    setConsultantForm({
                      ...consultantForm,
                      company: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('联系电话 / WhatsApp', 'Phone / WhatsApp')}
                </label>
                <input
                  type="tel"
                  value={consultantForm.phone}
                  onChange={(e) =>
                    setConsultantForm({
                      ...consultantForm,
                      phone: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('电子邮箱', 'Email Address')}
                </label>
                <input
                  type="email"
                  value={consultantForm.email}
                  onChange={(e) =>
                    setConsultantForm({
                      ...consultantForm,
                      email: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {t('默认信息签名档', 'Default Message Signature')}
              </label>
              <textarea
                rows={3}
                value={consultantForm.signature}
                onChange={(e) =>
                  setConsultantForm({
                    ...consultantForm,
                    signature: e.target.value,
                  })
                }
                className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{t('保存 Consultant 信息', 'Save Profile')}</span>
              </button>
            </div>
          </form>

          {/* Live Business Card Preview */}
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              {t('顾问名片预览', 'Card Preview')}
            </h3>
            <div className="p-4 rounded-xl bg-slate-900 text-white space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-800 shrink-0 flex items-center justify-center">
                  {consultantForm.avatarUrl && !avatarLoadError ? (
                    <img
                      src={consultantForm.avatarUrl}
                      alt={consultantForm.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-base font-bold text-slate-300">
                      {(consultantForm.name || 'C').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-base font-semibold truncate">
                    {consultantForm.name || 'Consultant'}
                  </div>
                  <div className="text-xs text-slate-300 truncate">
                    {consultantForm.title || 'Sales & Service Consultant'}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 space-y-1.5 text-xs text-slate-300 font-mono">
                <div>
                  {t('编号：', 'Code: ')}
                  {consultantForm.consultantCode || '-'}
                </div>
                <div>
                  {t('电话：', 'Phone: ')}
                  {consultantForm.phone || '-'}
                </div>
                <div className="truncate">
                  {t('邮箱：', 'Email: ')}
                  {consultantForm.email || '-'}
                </div>
                <div>
                  {t('团队：', 'Team: ')}
                  {consultantForm.company || '-'}
                </div>
              </div>

              {consultantForm.signature && (
                <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-slate-800">
                  {consultantForm.signature}
                </p>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Tab 2: Export & Import CSV or Excel */}
      {activeTab === 'import_export' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Export Panel */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t('导出 CSV 或 Excel 文件', 'Export CSV or Excel')}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {t(
                  '将当前顾客名单与订单追踪数据导出为通用表格文件',
                  'Export customer records and order tracking data as spreadsheets'
                )}
              </p>
            </div>

            <div className="space-y-3">
              <div className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {t(
                      `顾客名单（${systemState.customers.length} 条）`,
                      `Customers (${systemState.customers.length})`
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t(
                      '包含编号、姓名、电话、邮箱、生日、地址与备注',
                      'Includes ID, name, phones, email, birthday, address, and notes'
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      exportCustomersFile(systemState.customers, 'csv');
                      onNotify(
                        t(
                          '已导出顾客名单 CSV 文件',
                          'Customers exported as CSV'
                        )
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportCustomersFile(systemState.customers, 'xlsx');
                      onNotify(
                        t(
                          '已导出顾客名单 Excel (.xlsx) 文件',
                          'Customers exported as Excel (.xlsx)'
                        )
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                </div>
              </div>

              <div className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {t(
                      `顾客订单追踪（${systemState.orders.length} 条）`,
                      `Orders (${systemState.orders.length})`
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t(
                      '包含订单号、产品、月费、保养日、Obligation 到期日、合约到期日与状态',
                      'Includes order ID, product, fee, service date, obligation & contract dates, and status'
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      exportOrdersFile(systemState.orders, 'csv');
                      onNotify(
                        t('已导出订单追踪 CSV 文件', 'Orders exported as CSV')
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportOrdersFile(systemState.orders, 'xlsx');
                      onNotify(
                        t(
                          '已导出订单追踪 Excel (.xlsx) 文件',
                          'Orders exported as Excel (.xlsx)'
                        )
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                </div>
              </div>

              <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {t(
                      '合并导出完整 Excel 工作簿 (.xlsx)',
                      'Combined Excel Workbook (.xlsx)'
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t(
                      '单个文件内含 Customers 与 Orders 两个工作表',
                      'Single workbook with Customers and Orders sheets'
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    exportCombinedExcelWorkbook(
                      systemState.customers,
                      systemState.orders
                    );
                    onNotify(
                      t(
                        '已导出完整 Excel 工作簿 (.xlsx)',
                        'Combined Excel workbook exported'
                      )
                    );
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{t('下载完整工作簿', 'Download Workbook')}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Import Panel */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t(
                    '导入 CSV 或 Excel (.xlsx / .xls)',
                    'Import CSV or Excel (.xlsx / .xls)'
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {t(
                    '支持中英文列名自动匹配，导入前可先预览解析条数',
                    'Supports bilingual headers with row preview before confirming'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadImportSampleExcel(importTarget)}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 underline"
              >
                {t(
                  `下载${importTarget === 'customers' ? '顾客' : '订单'}标准模版`,
                  `Download ${importTarget === 'customers' ? 'Customers' : 'Orders'} Sample`
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('导入数据类型', 'Data Type')}
                </label>
                <select
                  value={importTarget}
                  onChange={(e) => {
                    setImportTarget(
                      e.target.value as 'customers' | 'orders'
                    );
                    setPendingCustomerRows(null);
                    setPendingOrderRows(null);
                    setImportFileName('');
                  }}
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="customers">
                    {t('顾客名单 (Customers)', 'Customers')}
                  </option>
                  <option value="orders">
                    {t('订单追踪 (Orders)', 'Orders')}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t('写入方式', 'Import Mode')}
                </label>
                <select
                  value={importMode}
                  onChange={(e) =>
                    setImportMode(e.target.value as 'merge' | 'replace')
                  }
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="merge">
                    {t(
                      '合并更新（保留现有并按编号覆盖/新增）',
                      'Merge (update existing & append new)'
                    )}
                  </option>
                  <option value="replace">
                    {t(
                      '全量替换（清空当前并写入导入数据）',
                      'Replace All (clear current data)'
                    )}
                  </option>
                </select>
              </div>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50">
              <Upload className="w-6 h-6 text-slate-400 mb-2" />
              <span className="text-sm font-medium text-slate-800">
                {t('点击选择 CSV / Excel 文件', 'Select CSV / Excel File')}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                {t('支持 .csv、.xlsx、.xls 格式', 'Supports .csv, .xlsx, .xls')}
              </span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleSpreadsheetFileChange}
                className="sr-only"
              />
            </label>

            {(pendingCustomerRows || pendingOrderRows) && (
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50 space-y-3">
                <div className="text-sm font-medium text-slate-900">
                  {t('已解析文件：', 'Parsed file: ')}
                  {importFileName}
                </div>
                <div className="text-xs text-slate-700 tabular-nums">
                  {t(
                    `共识别到 ${
                      pendingCustomerRows
                        ? `${pendingCustomerRows.length} 位顾客`
                        : `${pendingOrderRows?.length || 0} 笔订单`
                    }，写入方式为「${
                      importMode === 'merge' ? '合并更新' : '全量替换'
                    }」。`,
                    `Detected ${
                      pendingCustomerRows
                        ? `${pendingCustomerRows.length} customers`
                        : `${pendingOrderRows?.length || 0} orders`
                    }. Mode: ${importMode === 'merge' ? 'Merge' : 'Replace All'}.`
                  )}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingCustomerRows(null);
                      setPendingOrderRows(null);
                      setImportFileName('');
                    }}
                    className="px-3.5 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                  >
                    {t('取消', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={confirmSpreadsheetImport}
                    className="px-4 min-h-[40px] text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    {t('确认导入数据', 'Confirm Import')}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 3: Full System JSON File */}
      {activeTab === 'json_backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Export Full System JSON */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t(
                  '导出完整系统备份 (Full System JSON File)',
                  'Export Full System Backup (JSON)'
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {t(
                  `将全部顾客名单、订单追踪、${systemState.templates.length} 份信息模版及 Consultant 信息打包为单一 JSON 文件，方便跨设备迁移或本地存档。`,
                  `Package all customers, orders, ${systemState.templates.length} templates, and consultant settings into a single JSON backup.`
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">
                  {t('顾客名单', 'Customers')}
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {systemState.customers.length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">{t('订单追踪', 'Orders')}</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {systemState.orders.length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">
                  {t('信息模版', 'Templates')}
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {systemState.templates.length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Consultant</div>
                <div className="text-sm font-semibold text-slate-900 truncate mt-1">
                  {systemState.consultant.name}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                exportFullSystemJson(systemState);
                onNotify(
                  t(
                    '已导出 Full System JSON 备份文件',
                    'Full System JSON backup exported'
                  )
                );
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {t('导出 Full System Json File', 'Export Full System JSON')}
              </span>
            </button>
          </section>

          {/* Restore Full System JSON & Reset */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t(
                  '从 Full System JSON 恢复数据',
                  'Restore from Full System JSON'
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {t(
                  '上传先前导出的 .json 备份文件，完整还原系统所有模块状态。',
                  'Upload a previously exported .json backup to restore all system data.'
                )}
              </p>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50">
              <Upload className="w-6 h-6 text-slate-400 mb-2" />
              <span className="text-sm font-medium text-slate-800">
                {t('选择 Full System JSON 备份文件', 'Select JSON Backup File')}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                {t(
                  '仅支持本系统导出的 .json 格式备份',
                  'Supports .json backup files exported from this system'
                )}
              </span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleJsonFileChange}
                className="sr-only"
              />
            </label>

            {pendingJsonBackup && (
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900">
                      {t('准备恢复备份：', 'Ready to restore: ')}
                      {jsonFileName}
                    </div>
                    <div className="font-mono tabular-nums">
                      {t(
                        `内含顾客 ${pendingJsonBackup.customers.length} 位 · 订单 ${pendingJsonBackup.orders.length} 笔 · 模版 ${pendingJsonBackup.templates.length} 份`,
                        `Contains ${pendingJsonBackup.customers.length} customers · ${pendingJsonBackup.orders.length} orders · ${pendingJsonBackup.templates.length} templates`
                      )}
                    </div>
                    <div>
                      {t(
                        '确认恢复将覆盖当前浏览器中的全部数据。',
                        'Restoring will overwrite all current browser data.'
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingJsonBackup(null);
                      setJsonFileName('');
                    }}
                    className="px-3.5 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                  >
                    {t('取消', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={confirmJsonRestore}
                    className="px-4 min-h-[40px] text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    {t('确认覆盖恢复', 'Confirm Restore')}
                  </button>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-700">
                  {t('清空并重置系统数据', 'Reset System Data')}
                </div>
                <div className="text-xs text-slate-400">
                  {t(
                    '清空顾客与订单资料，恢复默认信息模版及顾问设定',
                    'Clear customers & orders and restore default templates & profile'
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('重置系统数据', 'Reset Data')}</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-label={t('确认重置系统数据', 'Confirm system reset')}
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              {t(
                '确认清空并重置所有 CRM 数据？',
                'Reset all CRM data?'
              )}
            </h3>
            <p className="text-sm text-slate-600">
              {t(
                '此操作将清空所有顾客与订单资料，并恢复默认信息模版及顾问设定。建议先导出 Full System JSON 备份。',
                'This clears all customers and orders and restores default templates and profile. Export a JSON backup first.'
              )}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                {t('取消', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToSeedData();
                  setShowResetConfirm(false);
                  onNotify(
                    t(
                      '已清空顾客与订单资料并恢复默认设定',
                      'All data cleared and defaults restored'
                    )
                  );
                }}
                className="px-4 min-h-[44px] text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                {t('确认重置', 'Confirm Reset')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
