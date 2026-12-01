import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Cake,
  CalendarClock,
  Clock,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { ImportantPendingItem, NavSection } from '../types';

interface SidebarMascotDollProps {
  birthdayCount?: number;
  serviceAlertCount?: number;
  pendingOrderCount?: number;
  importantPendingItems?: ImportantPendingItem[];
  onHandlePendingItem?: (item: ImportantPendingItem) => void;
  onGoToSection?: (section: NavSection) => void;
}

type DollPose = 'front' | 'sideRight' | 'sideLeft' | 'back';

interface DollSprites {
  front: string;
  sideRight: string;
  sideLeft: string;
  back: string;
}

const MASCOT_SPRITE_SRC =
  '/assets/aistudio/ChatGPT_Image_Nov_27__2026__11_52_29_PM_808faf72.png';

/**
 * Slices the 3-view turnaround sheet (Front / Side / Back) into transparent
 * cutout sprites using an edge-connected flood-fill so the doll's white/cream
 * face, socks, and accessories remain completely intact.
 */
function extractDollSprites(img: HTMLImageElement): DollSprites | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0);
  const fullData = ctx.getImageData(0, 0, w, h);
  const data = fullData.data;

  // Sample exterior background from top-left corner
  const sampleIdx = (2 * w + 2) * 4;
  const bgR = data[sampleIdx];
  const bgG = data[sampleIdx + 1];
  const bgB = data[sampleIdx + 2];

  const colorDist = (idx: number) =>
    Math.abs(data[idx] - bgR) +
    Math.abs(data[idx + 1] - bgG) +
    Math.abs(data[idx + 2] - bgB);

  // Detect horizontal spans for the 3 poses
  const hasForegroundCol = new Uint8Array(w);
  for (let x = 0; x < w; x++) {
    for (let y = 4; y < h - 4; y += 3) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > 20 && colorDist(idx) > 32) {
        hasForegroundCol[x] = 1;
        break;
      }
    }
  }

  const spans: Array<[number, number]> = [];
  let inSpan = false;
  let spanStart = 0;
  for (let x = 0; x < w; x++) {
    if (hasForegroundCol[x] && !inSpan) {
      inSpan = true;
      spanStart = x;
    } else if (!hasForegroundCol[x] && inSpan) {
      inSpan = false;
      if (x - spanStart > w * 0.08) {
        spans.push([spanStart, x - 1]);
      }
    }
  }
  if (inSpan && w - 1 - spanStart > w * 0.08) {
    spans.push([spanStart, w - 1]);
  }

  const resolvedSpans: Array<[number, number]> =
    spans.length >= 3
      ? [spans[0], spans[1], spans[2]]
      : [
          [0, Math.floor(w / 3) - 1],
          [Math.floor(w / 3), Math.floor((2 * w) / 3) - 1],
          [Math.floor((2 * w) / 3), w - 1],
        ];

  const extractPose = (
    rawStartX: number,
    rawEndX: number,
    mirrorX = false
  ): string => {
    const pad = 10;
    const x0 = Math.max(0, rawStartX - pad);
    const x1 = Math.min(w - 1, rawEndX + pad);
    const pw = x1 - x0 + 1;
    const ph = h;

    const poseCanvas = document.createElement('canvas');
    poseCanvas.width = pw;
    poseCanvas.height = ph;
    const pCtx = poseCanvas.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return '';

    pCtx.drawImage(canvas, x0, 0, pw, ph, 0, 0, pw, ph);
    const imgData = pCtx.getImageData(0, 0, pw, ph);
    const px = imgData.data;

    // Edge-connected flood-fill to remove only exterior studio backdrop
    const visited = new Uint8Array(pw * ph);
    const queue = new Int32Array(pw * ph);
    let head = 0;
    let tail = 0;

    const isBgPixel = (pIdx: number) => {
      const i = pIdx * 4;
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const dr = Math.abs(r - bgR);
      const dg = Math.abs(g - bgG);
      const db = Math.abs(b - bgB);
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      return dr <= 16 && dg <= 16 && db <= 16 && chroma <= 14;
    };

    const enqueue = (x: number, y: number) => {
      const pIdx = y * pw + x;
      if (visited[pIdx] || !isBgPixel(pIdx)) return;
      visited[pIdx] = 1;
      queue[tail++] = pIdx;
    };

    for (let x = 0; x < pw; x++) {
      enqueue(x, 0);
      enqueue(x, ph - 1);
    }
    for (let y = 0; y < ph; y++) {
      enqueue(0, y);
      enqueue(pw - 1, y);
    }

    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % pw;
      const cy = (curr - cx) / pw;
      px[curr * 4 + 3] = 0;

      if (cx > 0) enqueue(cx - 1, cy);
      if (cx < pw - 1) enqueue(cx + 1, cy);
      if (cy > 0) enqueue(cx, cy - 1);
      if (cy < ph - 1) enqueue(cx, cy + 1);
    }

    // Soften anti-aliased fringe adjacent to transparent pixels
    for (let y = 1; y < ph - 1; y++) {
      for (let x = 1; x < pw - 1; x++) {
        const pIdx = y * pw + x;
        const i = pIdx * 4;
        if (px[i + 3] === 0) continue;
        const hasTransparentNeighbor =
          px[(pIdx - 1) * 4 + 3] === 0 ||
          px[(pIdx + 1) * 4 + 3] === 0 ||
          px[(pIdx - pw) * 4 + 3] === 0 ||
          px[(pIdx + pw) * 4 + 3] === 0;
        if (hasTransparentNeighbor) {
          const dist =
            Math.abs(px[i] - bgR) +
            Math.abs(px[i + 1] - bgG) +
            Math.abs(px[i + 2] - bgB);
          if (dist < 36) {
            px[i + 3] = Math.max(0, Math.round(((dist - 12) / 24) * 255));
          }
        }
      }
    }

    pCtx.putImageData(imgData, 0, 0);

    // Find tight non-transparent bounding box
    let minX = pw;
    let maxX = 0;
    let minY = ph;
    let maxY = 0;
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        if (px[(y * pw + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return '';

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = cropW;
    outCanvas.height = cropH;
    const oCtx = outCanvas.getContext('2d');
    if (!oCtx) return '';

    if (mirrorX) {
      oCtx.translate(cropW, 0);
      oCtx.scale(-1, 1);
    }
    oCtx.drawImage(
      poseCanvas,
      minX,
      minY,
      cropW,
      cropH,
      0,
      0,
      cropW,
      cropH
    );

    return outCanvas.toDataURL('image/png');
  };

  const front = extractPose(resolvedSpans[0][0], resolvedSpans[0][1], false);
  const sideRight = extractPose(resolvedSpans[1][0], resolvedSpans[1][1], false);
  const sideLeft = extractPose(resolvedSpans[1][0], resolvedSpans[1][1], true);
  const back = extractPose(resolvedSpans[2][0], resolvedSpans[2][1], false);

  if (!front) return null;
  return {
    front,
    sideRight: sideRight || front,
    sideLeft: sideLeft || front,
    back: back || front,
  };
}

export const SidebarMascotDoll: React.FC<SidebarMascotDollProps> = ({
  birthdayCount = 0,
  serviceAlertCount = 0,
  pendingOrderCount = 0,
  importantPendingItems = [],
  onHandlePendingItem,
  onGoToSection,
}) => {
  const { t } = useLanguage();
  const [sprites, setSprites] = useState<DollSprites | null>(null);
  const [pose, setPose] = useState<DollPose>('front');
  const [walkX, setWalkX] = useState(0);
  const [isJumping, setIsJumping] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [messageIndex, setMessageIndex] = useState(0);
  const [alertModalOpen, setAlertModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const extracted = extractDollSprites(img);
        if (extracted && !cancelled) {
          setSprites(extracted);
        }
      } catch {
        // Ignore canvas errors and keep fallback CSS render
      }
    };
    img.src = MASCOT_SPRITE_SRC;
    return () => {
      cancelled = true;
    };
  }, []);

  // Autonomous lively patrol & pose animation loop
  useEffect(() => {
    if (isSpinning) return;

    const steps: Array<{ pose: DollPose; x: number; durationMs: number }> = [
      { pose: 'front', x: 0, durationMs: 2600 },
      { pose: 'sideRight', x: 42, durationMs: 1800 },
      { pose: 'front', x: 42, durationMs: 1600 },
      { pose: 'sideLeft', x: -42, durationMs: 2400 },
      { pose: 'front', x: -42, durationMs: 1600 },
      { pose: 'sideRight', x: 0, durationMs: 1600 },
      { pose: 'back', x: 0, durationMs: 1100 },
    ];

    let stepIdx = 0;
    let timerId: number;

    const runNext = () => {
      const current = steps[stepIdx];
      setPose(current.pose);
      setWalkX(current.x);
      stepIdx = (stepIdx + 1) % steps.length;
      timerId = window.setTimeout(runNext, current.durationMs);
    };

    timerId = window.setTimeout(runNext, 1800);
    return () => window.clearTimeout(timerId);
  }, [isSpinning]);

  const importantTotal =
    importantPendingItems.length > 0
      ? importantPendingItems.length
      : serviceAlertCount + birthdayCount + pendingOrderCount;
  const hasImportantTasks = importantTotal > 0;

  useEffect(() => {
    if (!hasImportantTasks && alertModalOpen) {
      setAlertModalOpen(false);
    }
  }, [hasImportantTasks, alertModalOpen]);

  useEffect(() => {
    if (!alertModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAlertModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [alertModalOpen]);

  const cheers = useMemo(() => {
    const list: string[] = [];
    if (serviceAlertCount > 0) {
      list.push(
        t(
          `注意！还有 ${serviceAlertCount} 条保养/到期通知未处理`,
          `Heads up! ${serviceAlertCount} service or expiry alerts pending`
        )
      );
    }
    if (pendingOrderCount > 0) {
      list.push(
        t(
          `还有 ${pendingOrderCount} 笔订单待确认或待安装哦！`,
          `${pendingOrderCount} orders still pending or processing!`
        )
      );
    }
    if (birthdayCount > 0) {
      list.push(
        t(
          `本月有 ${birthdayCount} 位即将过生日的顾客，记得送祝福！`,
          `${birthdayCount} upcoming customer birthdays this month!`
        )
      );
    }
    if (list.length === 0) {
      list.push(
        t('太棒了！重要跟进事项都已处理完成 ✨', 'All important follow-ups done! ✨'),
        t('LUCKY BOY 祝你今天开单顺利！', 'LUCKY BOY wishes you great sales!'),
        t('点我转圈圈，好运天天来~', 'Tap me to spin for good luck!')
      );
    }
    return list;
  }, [t, birthdayCount, serviceAlertCount, pendingOrderCount]);

  // Interactive tap: 360° turnaround spin + cheerful hop + speech bubble
  const handleDollTap = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    setIsJumping(true);

    const nextMsg = cheers[messageIndex % cheers.length];
    setMessageIndex((prev) => prev + 1);
    setBubbleText(nextMsg);

    const spinPoses: DollPose[] = [
      'sideRight',
      'back',
      'sideLeft',
      'front',
      'sideRight',
      'back',
      'sideLeft',
      'front',
    ];
    spinPoses.forEach((p, idx) => {
      window.setTimeout(() => {
        setPose(p);
      }, idx * 110);
    });

    window.setTimeout(() => {
      setIsJumping(false);
    }, 520);

    window.setTimeout(() => {
      setIsSpinning(false);
    }, spinPoses.length * 110 + 80);

    window.setTimeout(() => {
      setBubbleText((curr) => (curr === nextMsg ? null : curr));
    }, 3200);
  };

  const isWalking = pose === 'sideLeft' || pose === 'sideRight';

  return (
    <div className="px-3 pb-1 shrink-0 bg-transparent">
      <div className="relative pt-2 pb-1 px-2 overflow-visible bg-transparent">
        {/* Cute speech bubble */}
        <AnimatePresence>
          {bubbleText && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.94 }}
              transition={{ duration: 0.2 }}
              className="absolute -top-9 left-2 right-2 z-20 mx-auto max-w-[210px] bg-slate-900 text-white text-[11px] font-medium px-2.5 py-1.5 rounded-lg shadow-md text-center leading-snug pointer-events-none"
            >
              {bubbleText}
              <span
                aria-hidden="true"
                className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2 h-2 bg-slate-900 rotate-45"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stage area */}
        <div className="relative h-[106px] flex items-end justify-center overflow-visible">
          <motion.div
            animate={{ x: walkX }}
            transition={{
              x: { duration: 1.4, ease: 'easeInOut' },
            }}
            className="relative flex flex-col items-center justify-end"
          >
            {/* Exclamation mark badge when important tasks remain unfinished */}
            <AnimatePresence>
              {hasImportantTasks && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.5, y: 4 }}
                  animate={{
                    opacity: 1,
                    scale: [1, 1.1, 1],
                    y: [0, -4, 0],
                  }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  transition={{
                    opacity: { duration: 0.2 },
                    scale: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' },
                    y: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setAlertModalOpen(true);
                  }}
                  title={t(
                    `有 ${importantTotal} 项重要事项尚未完成，点击查看详情`,
                    `${importantTotal} important unfinished items — click to inspect`
                  )}
                  aria-label={t(
                    `查看 ${importantTotal} 项尚未完成的重要事项`,
                    `View ${importantTotal} important unfinished items`
                  )}
                  className="absolute -top-1 -right-4 z-30 flex items-center justify-center w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm leading-none shadow-md ring-2 ring-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  !
                </motion.button>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              onClick={handleDollTap}
              aria-label={t('点击与 LUCKY BOY 玩偶互动', 'Tap LUCKY BOY mascot')}
              title={t('点击玩偶旋转互动', 'Click to spin & interact')}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.94 }}
              className="group relative flex flex-col items-center justify-end cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg pb-1.5"
            >
              {/* Hover sparkle accent */}
              <Sparkles className="w-3.5 h-3.5 text-amber-500 absolute -top-1 -left-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

            {/* Doll body with lively bounce / walking waddle */}
            <motion.div
              animate={
                isJumping
                  ? {
                      y: [0, -18, 0, -10, 0],
                      scaleY: [1, 1.06, 0.92, 1.03, 1],
                      scaleX: [1, 0.95, 1.06, 0.98, 1],
                      rotate: [0, -4, 4, -2, 0],
                    }
                  : isWalking
                    ? {
                        y: [0, -5, 0, -5, 0],
                        rotate: [-3, 3, -3, 3, -3],
                        scaleY: [1, 1.03, 0.98, 1.03, 1],
                      }
                    : {
                        y: [0, -2.5, 0],
                        scaleY: [1, 1.025, 1],
                        scaleX: [1, 0.985, 1],
                        rotate: [0, 1.2, 0, -1.2, 0],
                      }
              }
              transition={
                isJumping
                  ? { duration: 0.5, ease: 'easeOut' }
                  : isWalking
                    ? { duration: 0.65, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
              }
              className="relative z-10 origin-bottom"
            >
              {sprites ? (
                <img
                  src={sprites[pose]}
                  alt="LUCKY BOY Doll"
                  draggable={false}
                  className="h-[88px] w-auto object-contain drop-shadow-sm select-none"
                />
              ) : (
                <div className="h-[88px] w-[72px] overflow-hidden flex items-center justify-center">
                  <img
                    src={MASCOT_SPRITE_SRC}
                    alt="LUCKY BOY Doll"
                    draggable={false}
                    className="h-[88px] max-w-none object-cover object-left mix-blend-multiply select-none"
                  />
                </div>
              )}
            </motion.div>

            {/* Soft floor shadow */}
            <motion.div
              animate={
                isJumping
                  ? { scaleX: [1, 0.65, 1.08, 0.8, 1], opacity: [0.28, 0.14, 0.3, 0.2, 0.28] }
                  : isWalking
                    ? { scaleX: [0.95, 0.8, 0.95], opacity: [0.24, 0.16, 0.24] }
                    : { scaleX: [1, 0.92, 1], opacity: [0.25, 0.2, 0.25] }
              }
              transition={{
                duration: isJumping ? 0.5 : isWalking ? 0.35 : 2.4,
                repeat: isJumping ? 0 : Infinity,
                ease: 'easeInOut',
              }}
              className="w-12 h-2 rounded-full bg-slate-900/25 blur-[1.5px] -mt-1"
            />
            </motion.button>
          </motion.div>
        </div>
      </div>

      {/* Uncompleted Important Tasks Popup Modal */}
      {alertModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label={t('尚未完成的重要事项', 'Important Unfinished Tasks')}
            onClick={() => setAlertModalOpen(false)}
          >
            <div
              className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[82vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {t(
                        `尚未完成的重要事项 (${importantTotal})`,
                        `Unfinished Important Tasks (${importantTotal})`
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t(
                        '以下到期提醒、待处理订单或顾客生日尚未完成，点击右侧按钮可直接处理。',
                        'Pending expiries, orders, or birthdays below — click an action to handle.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAlertModalOpen(false)}
                  aria-label={t('关闭弹窗', 'Close')}
                  className="flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Pending Items List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {importantPendingItems.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-slate-500">
                    {t('所有重要事项均已完成！', 'All important tasks are done!')}
                  </div>
                ) : (
                  importantPendingItems.map((item) => {
                    const badge = (() => {
                      switch (item.category) {
                        case 'obligation':
                          return {
                            label: t('Obligation 到期', 'Obligation Due'),
                            textClass: 'text-orange-700',
                            icon: (
                              <CalendarClock className="w-4 h-4 text-orange-600 shrink-0" />
                            ),
                          };
                        case 'contract':
                          return {
                            label: t('合约到期', 'Contract Due'),
                            textClass: 'text-red-700',
                            icon: (
                              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                            ),
                          };
                        case 'service':
                          return {
                            label: t('本月需保养', 'Service Due'),
                            textClass: 'text-amber-700',
                            icon: (
                              <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
                            ),
                          };
                        case 'pending_order':
                          return {
                            label: t('待处理订单', 'Pending Order'),
                            textClass: 'text-blue-700',
                            icon: (
                              <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                            ),
                          };
                        case 'birthday':
                          return {
                            label: t('顾客生日', 'Birthday'),
                            textClass: 'text-blue-700',
                            icon: (
                              <Cake className="w-4 h-4 text-blue-600 shrink-0" />
                            ),
                          };
                      }
                    })();

                    return (
                      <div
                        key={item.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5">{badge.icon}</div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[11px] font-semibold ${badge.textClass}`}
                              >
                                {badge.label}
                              </span>
                              <span className="text-sm font-medium text-slate-900 truncate">
                                {item.title}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 font-mono truncate">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setAlertModalOpen(false);
                            onHandlePendingItem?.(item);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          {item.customer && item.templateKey ? (
                            <>
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{t('立即通知', 'Notify')}</span>
                            </>
                          ) : (
                            <>
                              <span>{t('去处理', 'View')}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAlertModalOpen(false);
                    onGoToSection?.('home');
                  }}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
                >
                  <span>{t('前往主页重点跟进', 'Go to Home Follow-ups')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAlertModalOpen(false)}
                  className="px-4 min-h-[38px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  {t('关闭', 'Close')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
