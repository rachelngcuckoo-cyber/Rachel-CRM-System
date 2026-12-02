import { serviceMonth, formatServiceMonth } from "../utils/crmHelpers";
import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  GripVertical,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { Customer, Order, OrderStatus, TemplateKey } from '../types';
import {
  getOrderPeriodStatus,
  getOrderStatusMeta,
  ORDER_STATUS_OPTIONS,
} from '../utils/crmHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface OrderKanbanBoardProps {
  orders: Order[];
  customerMap: Map<string, Customer>;
  onMoveOrderStatus: (order: Order, nextStatus: OrderStatus) => void;
  onEditOrder: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenMessageComposer: (
    customer: Customer,
    templateKey: TemplateKey,
    orderId?: string
  ) => void;
}

const KANBAN_COLUMNS: Array<{
  status: OrderStatus;
  zhLabel: string;
}> = [
  { status: 'Pending', zhLabel: '待确认' },
  { status: 'Processing', zhLabel: '进行中' },
  { status: 'Installed', zhLabel: '已完成 / 使用中' },
  { status: 'Service Due', zhLabel: '待跟进保养' },
  { status: 'Obligation Ended', zhLabel: 'Obligation 到期' },
  { status: 'Contract Ended', zhLabel: '合约已到期' },
  { status: 'Cancelled', zhLabel: '已取消' },
];

function ColumnStatusIcon({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'Installed':
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
    case 'Service Due':
      return <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />;
    case 'Obligation Ended':
      return <CalendarClock className="w-4 h-4 text-orange-600 shrink-0" />;
    case 'Contract Ended':
      return <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />;
    case 'Processing':
      return <Clock className="w-4 h-4 text-blue-600 shrink-0" />;
    default:
      return <Clock className="w-4 h-4 text-slate-500 shrink-0" />;
  }
}

export const OrderKanbanBoard: React.FC<OrderKanbanBoardProps> = ({
  orders,
  customerMap,
  onMoveOrderStatus,
  onEditOrder,
  onDeleteOrder,
  onOpenMessageComposer,
}) => {
  const { language, t } = useLanguage();
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<OrderStatus | null>(
    null
  );
  const touchDraggingIdRef = useRef<string | null>(null);
  const touchTargetStatusRef = useRef<OrderStatus | null>(null);

  const getSuggestedTemplate = (status: OrderStatus): TemplateKey => {
    if (status === 'Service Due') return 'service_month';
    if (status === 'Obligation Ended') return 'obligation_ended';
    if (status === 'Contract Ended') return 'contract_ended';
    return 'template_1';
  };

  const commitMove = (orderId: string, targetStatus: OrderStatus) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status === targetStatus) return;
    onMoveOrderStatus(targetOrder, targetStatus);
  };

  // HTML5 Desktop Drag handlers
  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    orderId: string
  ) => {
    e.dataTransfer.setData('text/plain', orderId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedOrderId(orderId);
  };

  const handleDragEnd = () => {
    setDraggedOrderId(null);
    setDragOverStatus(null);
  };

  const handleColumnDragOver = (
    e: React.DragEvent<HTMLElement>,
    status: OrderStatus
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleColumnDrop = (
    e: React.DragEvent<HTMLElement>,
    status: OrderStatus
  ) => {
    e.preventDefault();
    const orderId = e.dataTransfer.getData('text/plain') || draggedOrderId;
    if (orderId) {
      commitMove(orderId, status);
    }
    setDraggedOrderId(null);
    setDragOverStatus(null);
  };

  // Touch Drag handlers on the grip handle for tablet/mobile touchscreens
  const handleTouchStart = (orderId: string) => {
    touchDraggingIdRef.current = orderId;
    setDraggedOrderId(orderId);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchDraggingIdRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const col = el?.closest('[data-kanban-status]') as HTMLElement | null;
    const target = col?.dataset.kanbanStatus as OrderStatus | undefined;
    if (target) {
      touchTargetStatusRef.current = target;
      setDragOverStatus(target);
    } else {
      touchTargetStatusRef.current = null;
      setDragOverStatus(null);
    }
  };

  const handleTouchEnd = () => {
    const orderId = touchDraggingIdRef.current;
    const targetStatus = touchTargetStatusRef.current;
    if (orderId && targetStatus) {
      commitMove(orderId, targetStatus);
    }
    touchDraggingIdRef.current = null;
    touchTargetStatusRef.current = null;
    setDraggedOrderId(null);
    setDragOverStatus(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <span>
          {t(
            '拖拽订单卡片（或平板端按住卡片左侧拖动手柄）即可变更订单状态',
            'Drag order cards (or hold the left grip on touch devices) to update status'
          )}
        </span>
        <span className="font-mono tabular-nums">
          {t(
            `共 ${KANBAN_COLUMNS.length} 个状态列`,
            `${KANBAN_COLUMNS.length} columns`
          )}
        </span>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory">
        {KANBAN_COLUMNS.map((col) => {
          const columnOrders = orders.filter((o) => o.status === col.status);
          const isDropTarget = dragOverStatus === col.status;
          const statusMeta = getOrderStatusMeta(col.status, language);

          return (
            <section
              key={col.status}
              data-kanban-status={col.status}
              onDragOver={(e) => handleColumnDragOver(e, col.status)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverStatus((prev) =>
                    prev === col.status ? null : prev
                  );
                }
              }}
              onDrop={(e) => handleColumnDrop(e, col.status)}
              aria-label={`${col.zhLabel} (${col.status})`}
              className={`snap-start w-[290px] sm:w-[300px] shrink-0 rounded-xl border p-3 flex flex-col max-h-[calc(100vh-270px)] min-h-[420px] transition-colors duration-150 ${
                isDropTarget
                  ? 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20'
                  : 'bg-slate-100/80 border-slate-200'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between gap-2 px-1 pb-3 border-b border-slate-200/80 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <ColumnStatusIcon status={col.status} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {language === 'en' ? col.status : col.zhLabel}
                    </div>
                    {language === 'zh' && (
                      <div className="text-xs font-mono text-slate-500 truncate">
                        {col.status}
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                  {columnOrders.length}
                </span>
              </div>

              {/* Column Cards */}
              <div className="flex-1 overflow-y-auto pt-3 space-y-2.5 pr-0.5">
                {columnOrders.length === 0 ? (
                  <div
                    className={`border border-dashed rounded-lg py-8 px-3 text-center text-xs transition-colors ${
                      isDropTarget
                        ? 'border-blue-400 text-blue-700 bg-white/60'
                        : 'border-slate-300 text-slate-400'
                    }`}
                  >
                    {t('拖放订单卡片至此列', 'Drop order card here')}
                  </div>
                ) : (
                  columnOrders.map((order) => {
                    const cust = customerMap.get(order.customerId);
                    const isDragging = draggedOrderId === order.id;
                    const periodStatus = getOrderPeriodStatus(
                      order,
                      new Date(),
                      language
                    );

                    return (
                      <div
                        key={order.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, order.id)}
                        onDragEnd={handleDragEnd}
                        className={`bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing transition-all duration-150 ${
                          isDragging
                            ? 'opacity-45 scale-[0.98] border-blue-400'
                            : 'hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                        }`}
                      >
                        {/* Top line: Drag handle + Order ID + Action icons */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              aria-label={t(
                                `拖动订单 ${order.id}`,
                                `Drag order ${order.id}`
                              )}
                              onTouchStart={() => handleTouchStart(order.id)}
                              onTouchMove={handleTouchMove}
                              onTouchEnd={handleTouchEnd}
                              className="touch-none p-1 -ml-1 text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing rounded"
                            >
                              <GripVertical className="w-4 h-4" />
                            </button>
                            <span className="text-xs font-mono font-semibold text-slate-500 truncate">
                              {order.id}
                            </span>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {cust && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenMessageComposer(
                                    cust,
                                    getSuggestedTemplate(order.status),
                                    order.id
                                  )
                                }
                                title={t('发送模版通知', 'Send Template Notice')}
                                aria-label={t(
                                  `发送订单 ${order.id} 通知`,
                                  `Send notice for order ${order.id}`
                                )}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-blue-700 hover:bg-blue-50 transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditOrder(order)}
                              title={t('编辑订单', 'Edit Order')}
                              aria-label={t(
                                `编辑订单 ${order.id}`,
                                `Edit order ${order.id}`
                              )}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteOrder(order.id)}
                              title={t('删除订单', 'Delete Order')}
                              aria-label={t(
                                `删除订单 ${order.id}`,
                                `Delete order ${order.id}`
                              )}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Product & Customer */}
                        <div>
                          <div className="text-sm font-semibold text-slate-900 leading-snug">
                            {order.productName}
                          </div>
                          <div className="text-xs text-slate-600 mt-1 truncate">
                            {cust?.name || order.customerId}
                          </div>
                        </div>

                        {/* Metadata & Fee */}
                        <div className="text-xs text-slate-500 font-mono tabular-nums space-y-0.5 pt-1 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <span>{order.planType}</span>
                            <span className="text-slate-700 font-medium">
                              {order.monthlyFee > 0
                                ? `RM ${order.monthlyFee}${t('/月', '/mo')}`
                                : t('买断方案', 'Outright')}
                            </span>
                          </div>
                          <div>
                            {t('保养：', 'Service: ')}
                            {formatServiceMonth(serviceMonth(order)) || '-'}
                          </div>
                          <div>
                            Obligation：{order.obligationEndDate || '-'} ·{' '}
                            {t('合约：', 'Contract: ')}
                            {order.contractEndDate || '-'}
                          </div>
                        </div>

                        {order.trackingNote && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {order.trackingNote}
                          </p>
                        )}

                        {/* Quick keyboard / tap fallback status switcher */}
                        <div className="pt-1 space-y-2">
                          <select
                            aria-label={t(
                              `切换订单 ${order.id} 状态`,
                              `Change status for order ${order.id}`
                            )}
                            value={order.status}
                            onChange={(e) =>
                              onMoveOrderStatus(
                                order,
                                e.target.value as OrderStatus
                              )
                            }
                            className={`w-full min-h-[36px] px-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 ${statusMeta.textColor}`}
                          >
                            {ORDER_STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          <div className="space-y-0.5 text-xs">
                            <div>
                              <span className="text-slate-500">
                                Obligation：
                              </span>
                              <span className={periodStatus.obligation.textClass}>
                                {periodStatus.obligation.label}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">
                                Contract Ended：
                              </span>
                              <span className={periodStatus.contract.textClass}>
                                {periodStatus.contract.label}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
