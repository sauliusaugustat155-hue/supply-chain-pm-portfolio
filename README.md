# Supply Chain & AI Product Portfolio

> **B端供应链数字化（OMS / WMS / TMS / 结算）× AI Agent 应用落地 · 个人产品方法论与脱敏架构作品集**

欢迎来到我的个人产品作品集仓库。本仓库沉淀了我 4 年+ 在**快消新零售多级仓配供应链**与 **企业级 B 端中台 / AI 应用** 领域的产品架构思考、核心业务建模（状态机、风控规则、业财集成）以及可交互原型设计。

---

## 全链路供应链数字化架构全景

```mermaid
flowchart LR
    subgraph Demand["需求与订单域 (OMS)"]
        O1["B端现货订货 / 预订单"] --> O2["按仓拆单与两级审核"]
        O2 --> O3["额度冻结 / 限额拦截"]
    end

    subgraph Warehouse["仓储与履约域 (WMS)"]
        W1["智能采购建议 & 集采/地采建PO"] --> W2["多批次部分签收"]
        W2 --> W3["散货/整箱组波 · 摘果/播种分拣"]
        W3 --> W4["跨法人自动建价两步法调拨"]
        W2 -.-> W5["暗盘/明盘 + 动态抽盘 Agent"]
    end

    subgraph Transport["物流与配送域 (TMS)"]
        T1["OA 承运商与运价规则审批"] --> T2["同仓拼车派单 & 自动计费"]
        T2 --> T3["司机端水印打卡 / 500m围栏"]
        T3 --> T4["第三方签收回传 / 外部平台OCR"]
    end

    subgraph Platform["中台底座 & AI 赋能"]
        P1["多组织 / 多租户 RBAC 权限"]
        P2["ERP 业财一体化过账与内控"]
        P3["Text-to-API AI 运营助理 & 指标看板"]
    end

    Demand --> Warehouse --> Transport
    Warehouse -.-> Platform
    Demand -.-> Platform
    Transport -.-> Platform
```

---

## 仓库内容导航

### 1. 供应链核心业务蓝图（OMS / WMS / TMS / 权限）
| 模块                   | 文档链接                                                                                | 核心设计亮点                                                                                  |
| :--------------------- | :-------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| **WMS 仓储与盘点风控** | [wms-picking-and-transfer.md](./01-supply-chain-blueprints/wms-picking-and-transfer.md) | 集采/地采采购路由、摘果 vs 播种、跨法人自动建价两步法、审批过账合并、两阶段暗盘明盘与异常中台 |
| **TMS 物流配送**       | [tms-dispatch-and-billing.md](./01-supply-chain-blueprints/tms-dispatch-and-billing.md) | 六节点状态机、按公里/按趟运价引擎、同仓拼车计费、外部平台截图 OCR 兜底、地理围栏防作弊        |
| **OMS 订单与风控**     | [oms-order-and-credit.md](./01-supply-chain-blueprints/oms-order-and-credit.md)         | 现货/预订单双模式状态机、批发额度“冻结→扣减→解冻→回账冲抵”、限额返还幂等、业财审计控制点      |
| **多组织与多租户权限** | [multi-tenant-rbac.md](./01-supply-chain-blueprints/multi-tenant-rbac.md)               | 从“单仓授权”演进至“分公司聚合授权（与仓级取并集）”、平台-租户-项目三级隔离模型                |

### 2. AI × 供应链独立 Agent 案例（含在线可交互原型）
- **[仓库采购订单推荐 Agent（Procurement Recommendation Agent）](./03-ai-product-engineering/procurement-recommend-agent/README.md)**
  - 基于 **Deterministic Core + Agentic Shell** 架构重构黑盒采购脚本，严格做到“只推草稿、不越权直下 ERP”；
  - 完整阐述 **6-Stage Pipeline**（前置熔断留痕 → 剔除断货日与脉冲平滑吞吐量测算 → 地采/集采寻源合单 → 受效期红线约束的搭赠凑阶梯 → MOQ/整车 FTL 拼单与蓄水池仲裁 → Why/Why-Not 根因问答与采纳率反哺）及双重 Guardrails 与双轨评测设计；
  - **完整产品方案与 PRD**：[`PRD_Procurement_Recommend_Agent.md`](./03-ai-product-engineering/procurement-recommend-agent/PRD_Procurement_Recommend_Agent.md)；
  - **可交互前端 Demo**：[`03-ai-product-engineering/procurement-recommend-agent/demo/index.html`](./03-ai-product-engineering/procurement-recommend-agent/demo/index.html)（零依赖单页应用，[👉 在线预览](https://sauliusaugustat155-hue.github.io/supply-chain-pm-portfolio/procurement-recommend/)）。
- **[动态抽盘 Agent（Dynamic Cycle Count Agent）](./02-wms-cycle-count-agent/README.md)**
  - 聚焦短保快消品“月末停工全盘成本高、损耗发现滞后、静态照片易作弊”三大痛点；
  - 完整阐述 **5 策略 SKU 级召回 + 四步仲裁管道 + 不断流快照冲销公式（$S_{adj} = S_0 + \Delta$）+ 防伪水印视频复核** 设计；
  - **可交互前端 Demo**：[`02-wms-cycle-count-agent/demo`](./02-wms-cycle-count-agent/demo/)（React + Vite，[👉 在线预览](https://sauliusaugustat155-hue.github.io/supply-chain-pm-portfolio/)）。
- **[智能订货推荐 Agent（Smart Ordering Copilot）](./03-ai-product-engineering/smart-ordering-agent/README.md)**
  - 从 `Skill + CLI 引擎` 演进为“对话约束转译 + 确定性引擎算账”的独立 Copilot 双栏 Agent，彻底消除金额/限额算术幻觉；
  - 支持十维 `--params` 自然语言约束解析、指数衰减周期预测、收缩式反馈校准、搭赠凑单提示与 `--as-of` 历史回测；
  - **完整 PRD 与策略文档**：[`PRD_Smart_Ordering_Agent.md`](./03-ai-product-engineering/smart-ordering-agent/PRD_Smart_Ordering_Agent.md)（含推荐数学模型、SSE 流式对话与双栏联动协议、异常兜底与离线回测）；
  - **可交互前端 Demo**：[`03-ai-product-engineering/smart-ordering-agent/demo`](./03-ai-product-engineering/smart-ordering-agent/demo/index.html)（零依赖单页应用，[👉 在线预览](https://sauliusaugustat155-hue.github.io/supply-chain-pm-portfolio/smart-ordering/)）。

### 3. AI 产品工程化实践
- **[LLM + Function Calling（Text-to-API）架构设计](./03-ai-product-engineering/text-to-api-architecture.md)**：为什么选 Text-to-API 而不是直接 Text-to-SQL？如何把权限拦截锁死在网关层而非交给大模型？
- **[标准 Tool Schema 规范示例](./03-ai-product-engineering/tool-schema-examples.json)**：销售、库存补货、财务对账三大域脱敏工具函数声明。
- **[可运行前后端参考实现（脱敏 Mock）](./03-ai-product-engineering/demo-reference/README.md)**：Express + SQLite 网关鉴权 Mock 服务 + React 多模态悬浮对话组件（KPI / 折线图 / 表格一键导出 CSV）。

---

## 核心产品方法论

1. **渐进式演进，克制边界**：复杂 B 端系统绝不追求一步到位，优先收口最小闭环、跑通数据与权限底座，再逐步叠加写操作与自动化协同，守住交付节奏与系统稳态底线。
2. **业务解耦，业财强一致**：实物流、单据流与财务流边界清晰、互不阻塞；凡涉及库存与资金变动，坚持状态可追溯、异常可补偿、权责可定界，不把系统风控推给线下人工扯皮。
3. **拆穿表象，以 ROI 定方案**：深入一线区分“业务方案诉求”与“真实痛点”，不盲目堆砌重型集成，按业务频次与长尾特征选择投入产出比最优的落地路径。
4. **AI 做推理，规则守底线**：在低容错的 B 端供应链场景，让 AI 聚焦意图理解、预测推理与可解释归因；精准算账、权限隔离与高风险决策牢牢交由确定性规则与人工兜底。

---

## 联系方式

- **Name**：吴鑫宇（供应链数字化 / AI 产品经理）
- **Focus**：OMS · WMS · TMS · 供应链结算 · AI Agent 应用
- **Email**：`997973127@qq.com`

---

> **合规与脱敏声明**：本仓库所有文档、架构图、规则模型及后续演示数据均为个人通用 B 端产品方法论沉淀与虚构 Mock 示例，已彻底脱敏，不涉及任何真实企业的商业机密、内部代码、真实客户或生产数据。
