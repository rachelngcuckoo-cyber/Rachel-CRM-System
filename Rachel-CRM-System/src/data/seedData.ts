import {
  ConsultantProfile,
  Customer,
  MessageTemplate,
  Order,
} from '../types';

export const DEFAULT_CONSULTANT_AVATAR =
  '/src/assets/images/avatar_consultant_1795665828363.jpg';

export const DEFAULT_CONSULTANT: ConsultantProfile = {
  name: 'Jack Tan',
  title: 'Senior Sales & Service Consultant',
  consultantCode: 'CON-88241',
  phone: '+60 12-345 6789',
  email: 'jack.tan@example.com',
  company: 'Premier Home Wellness',
  signature: '感谢您的信任与支持，如需预约保养或咨询方案，欢迎随时联系我。',
  avatarUrl: DEFAULT_CONSULTANT_AVATAR,
};

export const DEFAULT_TEMPLATES: MessageTemplate[] = [
  {
    key: 'template_1',
    name: 'Template 1',
    categoryLabel: '常规回访',
    description: '适用于安装后跟进、日常问候或使用体验回访。',
    content: `您好 {{customer_name}}！我是您的专属顾问 {{consultant_name}}（编号 {{consultant_code}}）。

想跟进一下您目前使用的 {{product_name}} 体验如何？如果在使用过程中有任何疑问，或需要调整预约服务时间，欢迎随时回复我。

{{consultant_signature}}
联系电话：{{consultant_phone}}`,
    updatedAt: '2026-11-20',
  },
  {
    key: 'template_2',
    name: 'Template 2',
    categoryLabel: '升级 / 推荐回访',
    description: '适用于老客户续费优惠、设备升级或亲友推荐活动通知。',
    content: `{{customer_name}} 您好，感谢您一直以来的支持！

本月我们为现有客户准备了专属设备升级与亲友推荐礼遇，如您的家人或朋友近期有添置净水/空气净化设备的计划，欢迎随时告诉我，我将为您提供最优先的方案安排。

{{consultant_name}} · {{consultant_company}}
咨询专线：{{consultant_phone}}`,
    updatedAt: '2026-11-20',
  },
  {
    key: 'birthday_wish',
    name: 'Template Birthday Wish',
    categoryLabel: '生日祝福',
    description: '用于本月生日顾客的一键问候与专属礼遇提醒。',
    content: `亲爱的 {{customer_name}}，祝您生日快乐！🎂

感谢您一直以来的信任与陪伴。值此特别的日子，愿您和家人健康平安、天天顺心！作为我们的尊贵客户，本月您可享专属保养优先预约与生日回馈礼遇，欢迎随时联系我安排。

您的专属顾问：{{consultant_name}}
联系号码：{{consultant_phone}}`,
    updatedAt: '2026-11-20',
  },
  {
    key: 'service_month',
    name: 'Service Month Notice',
    categoryLabel: '保养月提醒',
    description: '提醒客户本周期定期滤芯更换与上门保养时间。',
    content: `您好 {{customer_name}}，温馨提醒您：

您的 {{product_name}}（订单编号：{{order_id}}）预计于 {{next_service_date}} 进入定期保养服务周期。为确保设备维持最佳过滤与运行状态，请回复您方便的日期与时段，我将为您安排技师上门保养。

顾问 {{consultant_name}}（{{consultant_code}}）
服务热线：{{consultant_phone}}`,
    updatedAt: '2026-11-20',
  },
  {
    key: 'obligation_ended',
    name: 'Obligation Period Notice',
    categoryLabel: 'Obligation 到期通知',
    description: '提醒客户最低履约期 (Obligation Period) 即将或已到期，说明续用、升级或后续方案。',
    content: `您好 {{customer_name}}：

您的 {{product_name}}（订单编号：{{order_id}}）的最低履约期 (Obligation Period) 将于 {{obligation_end_date}} 到期（总合约结束日为 {{contract_end_date}}）。

履行期届满后，您可根据需要灵活选择：
1. 继续按原计划使用并享有定期原厂保养服务
2. 申请以旧换新或升级最新型号设备
3. 咨询提前买断或后续续约优惠方案

如需为您评估最划算的安排，请随时回复此消息或致电 {{consultant_phone}}。
{{consultant_name}} · {{consultant_company}}`,
    updatedAt: '2026-11-25',
  },
  {
    key: 'contract_ended',
    name: 'Contract Ended Notice',
    categoryLabel: '合约到期通知',
    description: '通知客户租赁或服务合约已到期，并提供续约或买断/续保方案。',
    content: `您好 {{customer_name}}：

您的 {{product_name}}（订单编号：{{order_id}}）原定合约周期已于 {{contract_end_date}} 到期。

您可以选择以下后续方案：
1. 续签年度延保保养计划，持续享原厂滤芯更换与上门检测
2. 办理设备所有权确认或以旧换新升级最新机型

如需为您核算最划算的方案，请随时回复此消息或致电 {{consultant_phone}}。
{{consultant_name}} · {{consultant_company}}`,
    updatedAt: '2026-11-20',
  },
];

export const SEED_CUSTOMERS: Customer[] = [];

export const SEED_ORDERS: Order[] = [];
