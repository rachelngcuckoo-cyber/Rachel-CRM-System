import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import {
  ConsultantProfile,
  Customer,
  MessageTemplate,
  Order,
  TemplateKey,
} from '../types';
import { buildWhatsAppUrl, renderTemplate } from '../utils/templateEngine';
import { useLanguage } from '../i18n/LanguageContext';

interface MessageComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer | null;
  orders: Order[];
  initialOrderId?: string;
  initialTemplateKey?: TemplateKey;
  templates: MessageTemplate[];
  consultant: ConsultantProfile;
  onCopied: (message: string) => void;
  onMarkOrderNotified?: (orderId: string, templateKey: TemplateKey) => void;
}

export const MessageComposerModal: React.FC<MessageComposerModalProps> = ({
  isOpen,
  onClose,
  customer,
  orders,
  initialOrderId,
  initialTemplateKey = 'template_1',
  templates,
  consultant,
  onCopied,
  onMarkOrderNotified,
}) => {
  const { t } = useLanguage();
  const customerOrders = useMemo(
    () =>
      customer ? orders.filter((o) => o.customerId === customer.id) : [],
    [customer, orders]
  );

  const [selectedTemplateKey, setSelectedTemplateKey] =
    useState<TemplateKey>(initialTemplateKey);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [draftText, setDraftText] = useState<string>('');
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTemplateKey(initialTemplateKey);
    const defaultOrderId =
      initialOrderId ||
      (customerOrders.length > 0 ? customerOrders[0].id : '');
    setSelectedOrderId(defaultOrderId);
    setCopiedJustNow(false);
  }, [isOpen, initialTemplateKey, initialOrderId, customerOrders]);

  const activeOrder = useMemo(
    () => customerOrders.find((o) => o.id === selectedOrderId) || null,
    [customerOrders, selectedOrderId]
  );

  const activeTemplate = useMemo(
    () =>
      templates.find((t) => t.key === selectedTemplateKey) || templates[0],
    [templates, selectedTemplateKey]
  );

  useEffect(() => {
    if (!isOpen || !activeTemplate) return;
    const rendered = renderTemplate(activeTemplate.content, {
      customer,
      order: activeOrder,
      consultant,
    });
    setDraftText(rendered);
  }, [isOpen, activeTemplate, customer, activeOrder, consultant]);

  if (!isOpen || !customer) return null;

  const isExpiryNoticeTemplate =
    selectedTemplateKey === 'obligation_ended' ||
    selectedTemplateKey === 'contract_ended';

  const triggerNotifiedIfApplicable = () => {
    if (selectedOrderId && isExpiryNoticeTemplate && onMarkOrderNotified) {
      onMarkOrderNotified(selectedOrderId, selectedTemplateKey);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopiedJustNow(true);
      triggerNotifiedIfApplicable();
      onCopied(
        t('已复制信息内容到剪贴板', 'Message copied to clipboard')
      );
      setTimeout(() => setCopiedJustNow(false), 1800);
    } catch {
      onCopied(
        t(
          '复制失败，请手动全选文本框内容复制',
          'Copy failed — please select and copy the text manually'
        )
      );
    }
  };

  const whatsappUrl = buildWhatsAppUrl(customer.phone, draftText);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('套用信息模版发送', 'Compose Template Message')}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">
              {t('套用信息模版', 'Message Template')} · {customer.name}
            </h2>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {customer.phone || t('未填写电话号码', 'No phone number')} ·{' '}
              {customer.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('关闭窗口', 'Close dialog')}
            className="flex items-center justify-center w-11 h-11 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="composer-template-select"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                {t('选择信息模版', 'Select Template')}
              </label>
              <select
                id="composer-template-select"
                value={selectedTemplateKey}
                onChange={(e) =>
                  setSelectedTemplateKey(e.target.value as TemplateKey)
                }
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {templates.map((tpl) => (
                  <option key={tpl.key} value={tpl.key}>
                    {tpl.name} ({tpl.categoryLabel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="composer-order-select"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                {t(
                  '关联订单（用于填充产品与日期）',
                  'Linked Order (auto-fills product & dates)'
                )}
              </label>
              <select
                id="composer-order-select"
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                disabled={customerOrders.length === 0}
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {customerOrders.length === 0 ? (
                  <option value="">
                    {t('该顾客暂无关联订单', 'No linked orders')}
                  </option>
                ) : (
                  customerOrders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.id} · {ord.productName}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="composer-message-body"
                className="text-xs font-medium text-slate-600"
              >
                {t('预览与微调发送内容', 'Preview & Edit Message')}
              </label>
              <span className="text-xs text-slate-400 tabular-nums">
                {draftText.length} {t('字', 'chars')}
              </span>
            </div>
            <textarea
              id="composer-message-body"
              rows={9}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full p-3.5 text-sm leading-relaxed text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          {selectedOrderId && isExpiryNoticeTemplate ? (
            <span className="text-xs text-slate-500">
              {t(
                '发送或复制后，该到期提醒将自动转入后台提醒',
                'After sending or copying, this expiry alert moves to background automatically'
              )}
            </span>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {t('取消', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
            >
              {copiedJustNow ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{t('已复制', 'Copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>{t('复制内容', 'Copy Message')}</span>
                </>
              )}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerNotifiedIfApplicable()}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{t('通过 WhatsApp 发送', 'Send via WhatsApp')}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
