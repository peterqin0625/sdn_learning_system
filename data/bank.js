/* ==========================================================================
 * 软件定义网络（SDN）学习系统 —— 题库索引与元数据
 * 江西软件职业技术大学 · 网络工程学院
 * 数据结构：window.SDN_BANK = { meta, chapters, questions[] }
 * 题目字段：id ch type diff tag q opts ans exp ext
 *   type : single | multi | judge
 *   ans  : 正确选项下标数组（judge 题 0=正确 1=错误）
 *   ext  : 可选，补充说明（命令示例、抓包字段等）
 * ========================================================================== */
window.SDN_BANK = window.SDN_BANK || {};

SDN_BANK.meta = {
  title: '软件定义网络（SDN）',
  subtitle: '网络工程学院 · 专业核心课程学习系统',
  edition: '2026 教学版',
  bankVersion: '3.1.0',
  org: '江西软件职业技术大学',
  college: '网络工程学院',
  course: '软件定义网络技术',
  credit: '3.0 学分 / 48 学时（理论 32 + 实训 16）',
  updated: '2026-10-30'
};

SDN_BANK.chapters = [
  { id: 'c01', no: 1, name: 'SDN 概述与发展演进', short: '概述', color: '#4f46e5',
    goal: '理解传统网络的局限性与 SDN 的产生动因，掌握 SDN 的定义、本质特征与产业演进脉络。',
    hours: 4 },
  { id: 'c02', no: 2, name: 'SDN 体系架构与接口', short: '架构', color: '#2563eb',
    goal: '掌握三层两接口的参考架构，理解控制平面与数据平面的分离方式及逻辑集中控制的内涵。',
    hours: 6 },
  { id: 'c03', no: 3, name: 'OpenFlow 协议与流表', short: 'OpenFlow', color: '#0ea5e9',
    goal: '掌握 OpenFlow 1.3 的消息类型、流表结构、匹配域、指令集与动作集，能读懂流表项。',
    hours: 8 },
  { id: 'c04', no: 4, name: 'SDN 控制器与北向接口', short: '控制器', color: '#0891b2',
    goal: '掌握主流开源控制器架构（ONOS/ODL/Ryu）与 RESTCONF/REST API 的调用方法。',
    hours: 6 },
  { id: 'c05', no: 5, name: '数据平面与 Open vSwitch', short: '数据平面', color: '#059669',
    goal: '掌握 OVS 组件结构、ovs-vsctl/ovs-ofctl 命令、多级流表流水线与隧道配置。',
    hours: 8 },
  { id: 'c06', no: 6, name: '网络虚拟化与云数据中心', short: '网络虚拟化', color: '#65a30d',
    goal: '理解 Overlay/Underlay、VXLAN、EVPN、NFV 与 OpenStack/Kubernetes 的网络集成。',
    hours: 6 },
  { id: 'c07', no: 7, name: 'SDN 应用与流量工程', short: '应用与流量工程', color: '#ca8a04',
    goal: '掌握基于 SDN 的路由计算、负载均衡、QoS、服务功能链与带内测量等典型应用实现。',
    hours: 6 },
  { id: 'c08', no: 8, name: '华为 SDN 解决方案与部署', short: '华为方案', color: '#ea580c',
    goal: '掌握 iMaster NCE 体系、CloudCampus/CloudFabric 场景方案与园区、数据中心部署流程。',
    hours: 6 },
  { id: 'c09', no: 9, name: 'SDN 安全与新技术演进', short: '安全与演进', color: '#dc2626',
    goal: '理解 SDN 自身安全威胁与防护，了解 P4、SRv6、意图驱动网络与 AI 运维等新技术。',
    hours: 4 },
  { id: 'c10', no: 10, name: '综合实训与故障排查', short: '实训', color: '#7c3aed',
    goal: '能独立完成 Mininet + OVS + 控制器组网实验，具备流表分析与故障定位能力。',
    hours: 10 }
];

SDN_BANK.questions = SDN_BANK.questions || [];
SDN_BANK._push = function (arr) {
  for (var i = 0; i < arr.length; i++) SDN_BANK.questions.push(arr[i]);
};
