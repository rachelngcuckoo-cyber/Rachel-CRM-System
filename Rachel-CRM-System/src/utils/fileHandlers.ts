import * as XLSX from 'xlsx';
import {
  CRMBackupPayload,
  CRMSystemState,
  Customer,
  CustomerIdType,
  CustomerSegment,
  Order,
  OrderPlanType,
  OrderStatus,
} from '../types';

function formatDateTag(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportCustomersFile(
  customers: Customer[],
  format: 'xlsx' | 'csv'
): void {
  const rows = customers.map((c) => ({
    ID: c.id,
    Name: c.name,
    IDType: c.idType || '',
    IDNumber: c.idNumber || '',
    PICName: c.picName || '',
    Phone: c.phone,
    Phone2: c.phone2 || '',
    Phone3: c.phone3 || '',
    OfficePhone: c.officePhone || '',
    Email: c.email,
    Birthday: c.birthday,
    ResidentialAddress: c.address,
    InstallationAddress: c.installationAddress || '',
    InstallationState: c.installationState || '',
    EmergencyContactName: c.emergencyContactName || '',
    EmergencyContactNumber: c.emergencyContactNumber || '',
    EmergencyContactRelationship: c.emergencyContactRelationship || '',
    Segment: c.segment,
    Notes: c.notes,
    CreatedAt: c.createdAt,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Customers');

  const filename = `crm-customers-${formatDateTag()}.${format}`;
  if (format === 'csv') {
    XLSX.writeFile(wb, filename, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, filename, { bookType: 'xlsx' });
  }
}

export function exportOrdersFile(orders: Order[], format: 'xlsx' | 'csv'): void {
  const rows = orders.map((o) => ({
    OrderID: o.id,
    CustomerID: o.customerId,
    InstallStatus: o.installStatus || '',
    ProductName: o.productName,
    ProductSerialNumber: o.productSerialNumber || '',
    PromotionCode: o.promotionCode || '',
    SalesOrderKeyInDate: o.salesOrderKeyInDate || '',
    SalesOrderNetDate: o.salesOrderNetDate || '',
    ObligationMonths: o.obligationMonths ?? '',
    ContractMonths: o.contractMonths ?? '',
    PlanType: o.planType,
    MonthlyFee: o.monthlyFee,
    OrderDate: o.orderDate,
    InstallDate: o.installDate,
    ServiceCycleMonths: o.serviceCycleMonths,
    FreeServiceMonths: o.freeServiceMonths ?? '',
    ServiceScheduleConfigured: o.serviceScheduleConfigured ?? '',
    NextServiceDate: o.nextServiceDate,
    ObligationEndDate: o.obligationEndDate,
    ContractEndDate: o.contractEndDate,
    ObligationNotifiedAt: o.obligationNotifiedAt || '',
    ContractNotifiedAt: o.contractNotifiedAt || '',
    Status: o.status,
    TrackingNote: o.trackingNote,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Orders');

  const filename = `crm-orders-${formatDateTag()}.${format}`;
  if (format === 'csv') {
    XLSX.writeFile(wb, filename, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, filename, { bookType: 'xlsx' });
  }
}

export function exportCombinedExcelWorkbook(
  customers: Customer[],
  orders: Order[]
): void {
  const customerRows = customers.map((c) => ({
    ID: c.id,
    Name: c.name,
    IDType: c.idType || '',
    IDNumber: c.idNumber || '',
    PICName: c.picName || '',
    Phone: c.phone,
    Phone2: c.phone2 || '',
    Phone3: c.phone3 || '',
    OfficePhone: c.officePhone || '',
    Email: c.email,
    Birthday: c.birthday,
    ResidentialAddress: c.address,
    InstallationAddress: c.installationAddress || '',
    InstallationState: c.installationState || '',
    EmergencyContactName: c.emergencyContactName || '',
    EmergencyContactNumber: c.emergencyContactNumber || '',
    EmergencyContactRelationship: c.emergencyContactRelationship || '',
    Segment: c.segment,
    Notes: c.notes,
    CreatedAt: c.createdAt,
  }));

  const orderRows = orders.map((o) => ({
    OrderID: o.id,
    CustomerID: o.customerId,
    InstallStatus: o.installStatus || '',
    ProductName: o.productName,
    ProductSerialNumber: o.productSerialNumber || '',
    PromotionCode: o.promotionCode || '',
    SalesOrderKeyInDate: o.salesOrderKeyInDate || '',
    SalesOrderNetDate: o.salesOrderNetDate || '',
    ObligationMonths: o.obligationMonths ?? '',
    ContractMonths: o.contractMonths ?? '',
    PlanType: o.planType,
    MonthlyFee: o.monthlyFee,
    OrderDate: o.orderDate,
    InstallDate: o.installDate,
    ServiceCycleMonths: o.serviceCycleMonths,
    FreeServiceMonths: o.freeServiceMonths ?? '',
    ServiceScheduleConfigured: o.serviceScheduleConfigured ?? '',
    NextServiceDate: o.nextServiceDate,
    ObligationEndDate: o.obligationEndDate,
    ContractEndDate: o.contractEndDate,
    ObligationNotifiedAt: o.obligationNotifiedAt || '',
    ContractNotifiedAt: o.contractNotifiedAt || '',
    Status: o.status,
    TrackingNote: o.trackingNote,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(customerRows),
    'Customers'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(orderRows),
    'Orders'
  );
  XLSX.writeFile(wb, `crm-system-workbook-${formatDateTag()}.xlsx`, {
    bookType: 'xlsx',
  });
}

export function downloadImportSampleExcel(target: 'customers' | 'orders'): void {
  const wb = XLSX.utils.book_new();
  if (target === 'customers') {
    const sample = [
      {
        ID: 'CUST-2001',
        Name: '王小华 (Wong Xiao Hua)',
        Phone: '+60123450001',
        Email: 'xiaohua@example.com',
        Birthday: '1992-11-26',
        Address: 'Kuala Lumpur · Bangsar',
        InstallationState: 'Kuala Lumpur',
        Segment: 'Individual',
        Notes: '新导入示例客户',
        CreatedAt: formatDateTag(),
      },
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sample),
      'Customers'
    );
    XLSX.writeFile(wb, 'crm-customers-import-template.xlsx', {
      bookType: 'xlsx',
    });
  } else {
    const sample = [
      {
        OrderID: 'ORD-2026-901',
        CustomerID: 'CUST-2001',
        ProductName: 'King Top 2.0 净水器',
        PlanType: 'Rental',
        MonthlyFee: 68,
        OrderDate: formatDateTag(),
        InstallDate: formatDateTag(),
        ServiceCycleMonths: 4,
        NextServiceDate: '2027-03-25',
        ObligationEndDate: '2029-11-25',
        ContractEndDate: '2031-11-25',
        Status: 'Installed',
        FreeServiceMonths: '',
        ServiceScheduleConfigured: true,
        TrackingNote: '示例导入订单',
      },
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sample),
      'Orders'
    );
    XLSX.writeFile(wb, 'crm-orders-import-template.xlsx', {
      bookType: 'xlsx',
    });
  }
}

function getField(
  row: Record<string, unknown>,
  candidates: string[],
  fallback = ''
): string {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    lowerMap.set(k.trim().toLowerCase(), v);
  }
  for (const key of candidates) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return fallback;
}

export function normalizeSegment(
  raw: string,
  idType?: CustomerIdType
): CustomerSegment {
  const lower = raw.trim().toLowerCase();
  if (
    lower === 'corporate' ||
    lower.includes('corp') ||
    lower.includes('company') ||
    lower.includes('business') ||
    lower.includes('企业') ||
    idType === 'Business SSM'
  ) {
    return 'Corporate';
  }
  return 'Individual';
}

function normalizePlanType(raw: string): OrderPlanType {
  const lower = raw.toLowerCase();
  if (lower.includes('outright')) return 'Outright';
  if (lower.includes('service')) return 'Service Plan';
  return 'Rental';
}

function normalizeOrderStatus(raw: string): OrderStatus {
  const lower = raw.toLowerCase();
  if (lower.includes('pending')) return 'Pending';
  if (lower.includes('process')) return 'Processing';
  if (lower.includes('service')) return 'Service Due';
  if (lower.includes('obligation')) return 'Obligation Ended';
  if (lower.includes('end')) return 'Contract Ended';
  if (lower.includes('cancel')) return 'Cancelled';
  return 'Installed';
}

function normalizeDateString(raw: string): string {
  if (!raw) return '';
  // Handle Excel serial dates if numeric string
  if (/^\d{5}$/.test(raw)) {
    const serial = Number(raw);
    const utcDays = Math.floor(serial - 25569);
    const utcValue = utcDays * 86400 * 1000;
    const dateInfo = new Date(utcValue);
    if (!Number.isNaN(dateInfo.getTime())) {
      return dateInfo.toISOString().slice(0, 10);
    }
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime()) && raw.length >= 8) {
    return parsed.toISOString().slice(0, 10);
  }
  return raw;
}

export async function parseSpreadsheetCustomers(
  file: File
): Promise<Customer[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((s) => s.toLowerCase().includes('customer')) ||
    wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  const today = formatDateTag();
  const result: Customer[] = [];

  rows.forEach((row, idx) => {
    const name = getField(row, ['Name', 'CustomerName', '顾客姓名', '姓名']);
    const phone = getField(row, ['Phone', 'Tel', 'Mobile', '电话', '手机']);
    if (!name && !phone) return;

    const id =
      getField(row, ['ID', 'CustomerID', '编号', '顾客编号']) ||
      `CUST-${crypto.randomUUID()}`;

    const rawIdType = getField(row, ['IDType', '证件类型']).toLowerCase();
    const idType = rawIdType.includes('passport')
      ? 'Passport'
      : rawIdType.includes('ssm')
        ? 'Business SSM'
        : rawIdType.includes('ic') || rawIdType.includes('identity')
          ? 'Identity Card'
          : undefined;

    result.push({
      id,
      name: name || `未命名客户 ${idx + 1}`,
      idType,
      idNumber: getField(row, ['IDNumber', 'IC', 'Passport', 'SSM', '证件号码']),
      picName: getField(row, ['PICName', 'PIC']),
      phone,
      phone2: getField(row, ['Phone2', '号码2']),
      phone3: getField(row, ['Phone3', '号码3']),
      officePhone: getField(row, ['OfficePhone', 'Office号码']),
      email: getField(row, ['Email', 'Mail', '邮箱']),
      birthday: normalizeDateString(
        getField(row, ['Birthday', 'DOB', 'BirthDate', '生日'])
      ),
      address: getField(row, [
        'ResidentialAddress',
        'Address',
        'Location',
        '地址',
        '地区',
      ]),
      installationAddress: getField(row, ['InstallationAddress', '安装地址']),
      installationState: getField(row, ['InstallationState', '安装地区']),
      emergencyContactName: getField(row, [
        'EmergencyContactName',
        '紧急联系人',
      ]),
      emergencyContactNumber: getField(row, [
        'EmergencyContactNumber',
        '紧急联系电话',
      ]),
      emergencyContactRelationship: getField(row, [
        'EmergencyContactRelationship',
        '紧急联系人关系',
      ]),
      segment: normalizeSegment(
        getField(row, ['Segment', 'Tier', 'Category', '分类', '等级'], ''),
        idType
      ),
      notes: getField(row, ['Notes', 'Remark', '备注']),
      createdAt:
        normalizeDateString(getField(row, ['CreatedAt', '创建日期'])) || today,
    });
  });

  if (new Set(result.map(r => r.id)).size !== result.length) throw new Error('Duplicate IDs in import file');
  return result;
}

export async function parseSpreadsheetOrders(file: File): Promise<Order[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((s) => s.toLowerCase().includes('order')) ||
    wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  const today = formatDateTag();
  const result: Order[] = [];

  rows.forEach((row, idx) => {
    const productName = getField(row, [
      'ProductName',
      'Product',
      '产品名称',
      '产品',
    ]);
    const customerId = getField(row, [
      'CustomerID',
      'CustID',
      '顾客编号',
      '客户编号',
    ]);
    if (!productName && !customerId) return;

    const id =
      getField(row, ['OrderID', 'ID', '订单编号']) ||
      `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-3)}${idx}`;
    if (!customerId || !productName || !getField(row, ['OrderID', 'ID', '订单编号'])) throw new Error(`Row ${idx + 2}: OrderID, CustomerID and ProductName required`);
    const feeRaw = Number(
      getField(row, ['MonthlyFee', 'Fee', 'Amount', '月费', '金额'], '0')
    );
    const cycleRaw = Number(
      getField(row, ['ServiceCycleMonths', 'Cycle', '保养周期'], '4')
    );

    const rawInstallStatus = getField(row, ['InstallStatus', '安装状态']).toLowerCase();
    const installStatus = rawInstallStatus.includes('non')
      ? 'Non-Installed'
      : rawInstallStatus.includes('install')
        ? 'Installed'
        : undefined;
    const oblMonthsRaw = Number(
      getField(row, ['ObligationMonths', 'ObligationPeriod'])
    );
    const ctrMonthsRaw = Number(
      getField(row, ['ContractMonths', 'ContractPeriod'])
    );

    result.push({
      id,
      customerId,
      installStatus,
      productName: productName || '标准产品方案',
      productSerialNumber: getField(row, [
        'ProductSerialNumber',
        'SerialNumber',
        'SN',
        '产品序列号',
      ]),
      promotionCode: getField(row, ['PromotionCode', 'PromoCode']),
      salesOrderKeyInDate: normalizeDateString(
        getField(row, ['SalesOrderKeyInDate', 'KeyInDate'])
      ),
      salesOrderNetDate: normalizeDateString(
        getField(row, ['SalesOrderNetDate', 'NetDate'])
      ),
      obligationMonths:
        Number.isFinite(oblMonthsRaw) && oblMonthsRaw > 0
          ? oblMonthsRaw
          : undefined,
      contractMonths:
        Number.isFinite(ctrMonthsRaw) && ctrMonthsRaw > 0
          ? ctrMonthsRaw
          : undefined,
      planType: normalizePlanType(
        getField(row, ['PlanType', 'Plan', '方案类型'], 'Rental')
      ),
      monthlyFee: Number.isFinite(feeRaw) ? feeRaw : 0,
      orderDate:
        normalizeDateString(getField(row, ['OrderDate', '下单日期'])) || today,
      installDate: normalizeDateString(
        getField(row, ['InstallDate', '安装日期'])
      ),
      serviceCycleMonths:
        Number.isFinite(cycleRaw) && cycleRaw > 0 ? cycleRaw : 4,
      freeServiceMonths: getField(row, ['FreeServiceMonths']) ? Number(getField(row, ['FreeServiceMonths'])) : undefined,
      serviceScheduleConfigured: getField(row, ['ServiceScheduleConfigured']) ? /^(true|1|yes)$/i.test(getField(row, ['ServiceScheduleConfigured'])) : undefined,
      nextServiceDate: normalizeDateString(
        getField(row, ['NextServiceDate', '下次保养日期'])
      ),
      obligationEndDate: normalizeDateString(
        getField(row, [
          'ObligationEndDate',
          'ObligationPeriodEnd',
          'Obligation到期日',
          '最低履约到期日',
        ])
      ),
      contractEndDate: normalizeDateString(
        getField(row, ['ContractEndDate', '合约到期日'])
      ),
      obligationNotifiedAt: getField(row, ['ObligationNotifiedAt']),
      contractNotifiedAt: getField(row, ['ContractNotifiedAt']),
      status: normalizeOrderStatus(
        getField(row, ['Status', '状态'], 'Installed')
      ),
      trackingNote: getField(row, ['TrackingNote', 'Note', '进度备注', '备注']),
    });
  });

  if (new Set(result.map(r => r.id)).size !== result.length) throw new Error('Duplicate IDs in import file');
  return result;
}

export function exportFullSystemJson(state: CRMSystemState, reminderRecords: unknown[] = []): void {
  const payload: CRMBackupPayload & { reminderRecords: unknown[] } = {
    reminderRecords,
    version: '1.1.0',
    appName: 'CRM SYSTEM',
    exportedAt: new Date().toISOString(),
    customers: state.customers,
    orders: state.orders,
    templates: state.templates,
    consultant: state.consultant,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `crm-system-full-backup-${formatDateTag()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function parseFullSystemJson(
  file: File
): Promise<CRMBackupPayload> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<CRMBackupPayload>;

  if (
    !parsed ||
    !Array.isArray(parsed.customers) ||
    !Array.isArray(parsed.orders) ||
    !Array.isArray(parsed.templates) ||
    !parsed.consultant ||
    typeof parsed.consultant !== 'object'
  ) {
    throw new Error(
      'JSON 文件结构不完整：必须包含 customers、orders、templates 和 consultant 字段。'
    );
  }

  return {
    version: parsed.version || '1.0.0',
    appName: 'CRM SYSTEM',
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    customers: parsed.customers.map((c) => ({
      ...c,
      segment: normalizeSegment(String(c.segment || ''), c.idType),
    })),
    orders: parsed.orders,
    templates: parsed.templates,
    consultant: parsed.consultant,
  };
}
