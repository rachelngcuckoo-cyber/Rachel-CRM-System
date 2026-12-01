import React, { useMemo, useState } from 'react';
import { Cake, Calendar, MessageSquare, Phone } from 'lucide-react';
import { Customer, Order, TemplateKey } from '../types';
import { getBirthdayTiming, isBirthdayInMonth } from '../utils/crmHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface BirthdaysViewProps {
  customers: Customer[];
  orders: Order[];
  referenceDate: Date;
  onOpenMessageComposer: (
    customer: Customer,
    templateKey: TemplateKey,
    orderId?: string
  ) => void;
}

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);

export const BirthdaysView: React.FC<BirthdaysViewProps> = ({
  customers,
  orders,
  referenceDate,
  onOpenMessageComposer,
}) => {
  const { language, t } = useLanguage();
  const currentMonth = referenceDate.getMonth() + 1;
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const enMonths = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthLabel = (m: number) =>
    language === 'en' ? enMonths[m - 1] : `${m} 月`;

  const birthdayList = useMemo(() => {
    return customers
      .filter((c) => isBirthdayInMonth(c.birthday, selectedMonth))
      .map((c) => {
        const timing = getBirthdayTiming(c.birthday, referenceDate);
        const custOrder = orders.find((o) => o.customerId === c.id);
        return {
          customer: c,
          timing,
          primaryOrder: custOrder,
        };
      })
      .sort((a, b) => a.timing.day - b.timing.day);
  }, [customers, orders, selectedMonth, referenceDate]);

  const isViewingCurrentMonth = selectedMonth === currentMonth;

  const todayCount = isViewingCurrentMonth
    ? birthdayList.filter((item) => item.timing.state === 'today').length
    : 0;
  const upcomingCount = isViewingCurrentMonth
    ? birthdayList.filter((item) => item.timing.state === 'upcoming').length
    : 0;

  return (
    <div className="space-y-5">
      {/* Header Summary & Month Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {t(
              `${selectedMonth} 月生日顾客名单`,
              `${monthLabel(selectedMonth)} Birthdays`
            )}
          </h2>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            {t(`共 ${birthdayList.length} 位寿星`, `${birthdayList.length} customers`)}
            {isViewingCurrentMonth &&
              t(
                ` · 今日生日 ${todayCount} 位 · 本月即将到来 ${upcomingCount} 位`,
                ` · ${todayCount} today · ${upcomingCount} upcoming`
              )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="birthday-month-select"
            className="text-xs font-medium text-slate-600"
          >
            {t('查看月份', 'Month')}
          </label>
          <select
            id="birthday-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
                {m === currentMonth ? t('（本月）', ' (Current)') : ''}
              </option>
            ))}
          </select>

          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonth)}
              className="px-3.5 min-h-[44px] text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {t('回到本月', 'Current Month')}
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {birthdayList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center">
          <Cake className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-800">
            {t(
              `${selectedMonth} 月暂无登记生日的顾客`,
              `No birthdays recorded in ${monthLabel(selectedMonth)}`
            )}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              '您可以在「顾客名单」中为客户补全生日日期，系统会自动在此归档提醒。',
              'Add customer birthdays in Customers to track and send wishes here.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {birthdayList.map(({ customer, timing, primaryOrder }) => {
            const isToday =
              isViewingCurrentMonth && timing.state === 'today';
            const isUpcoming =
              isViewingCurrentMonth && timing.state === 'upcoming';

            return (
              <div
                key={customer.id}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isToday ? 'border-blue-300' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-slate-900 truncate">
                        {customer.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
                        {customer.id} · {customer.segment}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-bold font-mono tabular-nums ${
                          isToday
                            ? 'text-blue-700'
                            : isUpcoming
                              ? 'text-slate-900'
                              : 'text-slate-400'
                        }`}
                      >
                        {language === 'en'
                          ? `${monthLabel(selectedMonth)} ${timing.day}`
                          : `${selectedMonth}月${timing.day}日`}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {isToday
                          ? t('今天生日', 'Today')
                          : isUpcoming
                            ? t(`还有 ${timing.diffDays} 天`, `In ${timing.diffDays}d`)
                            : isViewingCurrentMonth
                              ? t('本月已过', 'Passed')
                              : t('预排月份', 'Scheduled')}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {t('出生日期：', 'DOB: ')}
                        {customer.birthday}
                        {timing.turningAge !== null
                          ? t(`（${timing.turningAge} 岁）`, ` (${timing.turningAge} yrs)`)
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{customer.phone || t('未登记电话', 'No phone')}</span>
                    </div>
                    {primaryOrder && (
                      <div className="text-slate-500 truncate">
                        {t('在用设备：', 'Product: ')}
                        {primaryOrder.productName}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenMessageComposer(
                      customer,
                      'birthday_wish',
                      primaryOrder?.id
                    )
                  }
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-medium rounded-lg transition-colors ${
                    isToday
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                      : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span>
                    {t(
                      '套用 Birthday Wish 发送祝福',
                      'Send Birthday Wish'
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
