import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
  Save,
} from 'lucide-react';
import {
  ConsultantProfile,
  Customer,
  MessageTemplate,
  Order,
  TemplateKey,
} from '../types';
import { DEFAULT_TEMPLATES } from '../data/seedData';
import {
  buildWhatsAppUrl,
  renderTemplate,
  TEMPLATE_VARIABLES,
} from '../utils/templateEngine';
import { useLanguage } from '../i18n/LanguageContext';

interface TemplatesViewProps {
  templates: MessageTemplate[];
  customers: Customer[];
  orders: Order[];
  consultant: ConsultantProfile;
  onUpdateTemplate: (template: MessageTemplate) => void;
  onNotify: (msg: string) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  customers,
  orders,
  consultant,
  onUpdateTemplate,
  onNotify,
}) => {
  const { language, t } = useLanguage();
  const [selectedKey, setSelectedKey] = useState<TemplateKey>('template_1');
  const activeTemplate = useMemo(
    () => templates.find((tpl) => tpl.key === selectedKey) || templates[0],
    [templates, selectedKey]
  );

  const [draftName, setDraftName] = useState(activeTemplate.name);
  const [draftDescription, setDraftDescription] = useState(
    activeTemplate.description
  );
  const [draftContent, setDraftContent] = useState(activeTemplate.content);

  const [previewCustomerId, setPreviewCustomerId] = useState<string>(
    customers[0]?.id || ''
  );
  const [copiedPreview, setCopiedPreview] = useState(false);

  useEffect(() => {
    setDraftName(activeTemplate.name);
    setDraftDescription(activeTemplate.description);
    setDraftContent(activeTemplate.content);
  }, [activeTemplate]);

  useEffect(() => {
    if (
      previewCustomerId &&
      !customers.some((c) => c.id === previewCustomerId)
    ) {
      setPreviewCustomerId(customers[0]?.id || '');
    }
  }, [customers, previewCustomerId]);

  const previewCustomer = useMemo(
    () => customers.find((c) => c.id === previewCustomerId) || null,
    [customers, previewCustomerId]
  );

  const previewOrder = useMemo(
    () =>
      previewCustomer
        ? orders.find((o) => o.customerId === previewCustomer.id) || null
        : null,
    [orders, previewCustomer]
  );

  const renderedPreview = useMemo(
    () =>
      renderTemplate(draftContent, {
        customer: previewCustomer,
        order: previewOrder,
        consultant,
      }),
    [draftContent, previewCustomer, previewOrder, consultant]
  );

  const isDirty =
    draftName !== activeTemplate.name ||
    draftDescription !== activeTemplate.description ||
    draftContent !== activeTemplate.content;

  const handleSave = () => {
    const today = new Date().toISOString().slice(0, 10);
    onUpdateTemplate({
      ...activeTemplate,
      name: draftName.trim() || activeTemplate.name,
      description: draftDescription.trim(),
      content: draftContent,
      updatedAt: today,
    });
    onNotify(
      t(
        `已保存模版「${draftName.trim() || activeTemplate.name}」`,
        `Template "${draftName.trim() || activeTemplate.name}" saved`
      )
    );
  };

  const handleResetDefault = () => {
    const def = DEFAULT_TEMPLATES.find((d) => d.key === activeTemplate.key);
    if (!def) return;
    setDraftName(def.name);
    setDraftDescription(def.description);
    setDraftContent(def.content);
    onUpdateTemplate({
      ...def,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    onNotify(
      t(
        `已将「${def.name}」恢复为默认内容`,
        `Reset "${def.name}" to default`
      )
    );
  };

  const insertVariable = (token: string) => {
    setDraftContent((prev) =>
      prev.endsWith('\n') || prev.length === 0
        ? `${prev}${token}`
        : `${prev} ${token}`
    );
  };

  const handleCopyPreview = async () => {
    try {
      await navigator.clipboard.writeText(renderedPreview);
      setCopiedPreview(true);
      onNotify(t('已复制预览信息内容', 'Preview message copied'));
      setTimeout(() => setCopiedPreview(false), 1800);
    } catch {
      onNotify(t('复制失败，请手动复制文本', 'Copy failed, please copy manually'));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: 5 Requested Templates List */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            {t(
              `信息模版目录（${templates.length}）`,
              `Message Templates (${templates.length})`
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              '点击任意模版进行内容编辑与实时预览',
              'Select a template to edit and preview live'
            )}
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {templates.map((tpl) => {
            const isActive = tpl.key === activeTemplate.key;
            return (
              <button
                key={tpl.key}
                type="button"
                onClick={() => setSelectedKey(tpl.key)}
                className={`w-full text-left px-4 py-3.5 min-h-[60px] transition-colors flex flex-col gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                  isActive ? 'bg-blue-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold truncate ${
                      isActive ? 'text-blue-700' : 'text-slate-900'
                    }`}
                  >
                    {tpl.name}
                  </span>
                  <span className="text-xs text-slate-500 shrink-0">
                    {tpl.categoryLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1">
                  {tpl.description}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right: Template Editor + Live Preview */}
      <div className="lg:col-span-8 space-y-6">
        {/* Editor Card */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {activeTemplate.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTemplate.categoryLabel} · {t('最近更新', 'Updated')}{' '}
                <span className="font-mono">{activeTemplate.updatedAt}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('恢复默认', 'Reset Default')}</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t('保存修改', 'Save Changes')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {t('模版名称', 'Template Name')}
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {t('用途说明', 'Description')}
              </label>
              <input
                type="text"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Variable Insert Buttons */}
          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">
              {t(
                '点击插入动态字段（发送时将自动替换为顾客与顾问真实信息）',
                'Click to insert dynamic placeholders'
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.token}
                  type="button"
                  onClick={() => insertVariable(v.token)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                >
                  {language === 'en' ? v.labelEn : v.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="template-editor-textarea"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              {t('模版正文', 'Message Content')}
            </label>
            <textarea
              id="template-editor-textarea"
              rows={8}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              className="w-full p-3.5 text-sm leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </section>

        {/* Live Preview Card */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {t('实时套用预览', 'Live Preview')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  '选择一位客户查看实际生成的消息内容',
                  'Select a customer to preview the rendered message'
                )}
              </p>
            </div>
            <select
              aria-label={t('选择预览客户', 'Select preview customer')}
              value={previewCustomerId}
              onChange={(e) => setPreviewCustomerId(e.target.value)}
              className="min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {customers.length === 0 ? (
                <option value="">
                  {t('暂无客户（显示示例占位）', 'No customers yet (placeholder)')}
                </option>
              ) : (
                customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4">
            {renderedPreview}
          </pre>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCopyPreview}
              className="inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {copiedPreview ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{t('已复制', 'Copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>{t('复制预览内容', 'Copy Preview')}</span>
                </>
              )}
            </button>
            {previewCustomer && (
              <a
                href={buildWhatsAppUrl(previewCustomer.phone, renderedPreview)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t('打开 WhatsApp 发送', 'Open in WhatsApp')}</span>
              </a>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
