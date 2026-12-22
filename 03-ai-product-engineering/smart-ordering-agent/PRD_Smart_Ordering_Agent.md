# 智能订货推荐 Agent（Smart Ordering Agent）完整产品需求与策略设计文档

| 项目 | 内容 |
| :--- | :--- |
| **文档版本** | v2.0（独立 Agent 完整架构版 · 脱敏通用方案） |
| **产品定位** | 面向 B2B 连锁零售门店 / 加盟商 / 采购运营的智能订货 Copilot |
| **核心形态** | 左栏流式自然语言对话（SSE） + 右栏确定性引擎实时订货清单 |
| **配套原型** | [在线可交互 Demo](https://sauliusaugustat155-hue.github.io/supply-chain-pm-portfolio/smart-ordering/) ｜ [本地源码](./demo/index.html) |

---

## 一、背景、痛点与产品铁律

### 1.1 业务痛点
在 B2B 快消/短保/连锁零售批发订货场景中，门店店长或加盟商每周需要面对数百个 SKU 手工下订货单，普遍存在以下痛点：
1. **决策成本高**：需要凭记忆估算“每个品上次什么时候订的、订了多少、现在该不该补”，容易漏订畅销品或过量订货导致临期积压。
2. **规则复杂易踩坑**：月度品牌限额、仓库可用库存、满赠搭赠门槛、临期优惠券、可用批发额度交织在一起，人工很难算清最优组合。
3. **传统推荐列表太僵硬**：静态“智能推荐列表”无法响应临时业务意图（例如“下周高温饮料多备 30%、预算控在 5000 内、不要某品牌、再补 5 箱乌龙茶”）。

### 1.2 从 Skill 到独立 Agent 的演进
- **0 → 0.5 阶段（Skill + CLI 引擎）**：借壳宿主 Agent + 本地 Python 引擎快速跑通周期预测、反馈校准与历史回测，验证算法有效性。
- **0.5 → 1 阶段（独立流式 Copilot Agent）**：将能力产品化为独立 Web/移动端应用，通过 **流式对话 + 实时联动清单表格 + 可售商品池加品 + 可解释依据抽屉**，让非技术业务人员零门槛使用。

### 1.3 三条不可动摇的产品铁律
1. **计算与语言彻底分离（零算术幻觉）**：所有商品编码、建议箱数、单价、小计、总金额、剩余限额、可用库存、满赠差额，**100% 由确定性推荐引擎计算**，严禁大模型心算改数或凭空编造 SKU。
2. **调单即重算**：用户任何自然语言修改或页面手工加减，都必须转译为结构化约束参数（`params` JSON）重新调用引擎，而非让大模型口头修改上一轮回复文本。
3. **权限锁死在网关层**：大模型不参与租户与客户身份鉴权，所有接口调用的 `tenant_id` / `customer_id` / `warehouse_id` 由后端网关从会话 JWT 强制注入。

---

## 二、系统架构与模块边界

```mermaid
flowchart TB
    subgraph Client["前端 Copilot 双栏界面"]
        UI_Chat["左栏：流式对话 + 约束 Chips + 快捷指令"]
        UI_Table["右栏：实时订货清单 + 解释抽屉 + 加品弹窗"]
        UI_Tabs["扩展视图：可售商品池 / 反馈日志 / 历史回测 / 参数配置"]
    end

    subgraph Gateway["Agent 编排与 SSE 流式网关"]
        Auth["鉴权中间件（强制注入 tenant_id / customer_id）"]
        State["会话状态管理（多轮 params 约束继承）"]
        LLM["LLM 编排层（意图识别 / 约束转译 / 流式摘要）"]
        SSE["SSE 事件流分发器（status / tool_call / order_snapshot / delta）"]
    end

    subgraph Engine["确定性推荐与算账引擎（Deterministic Engine）"]
        Recall["双通道召回（复购 + 相似客户新品）"]
        Calc["周期衰减预测 + 反馈收缩校准"]
        Constrain["十维约束重算 + 限额/库存/预算截断"]
        Promo["营销凑单与临期券检测"]
    end

    subgraph Data["下游只读数据与持久化"]
        ERP["ERP / 主数据中心（商品池 / 价格 / 限额 / 库存）"]
        OrderDB["历史有效订单库（供画像与 --as-of 回测）"]
        FBLog["反馈日志库（feedback.jsonl / DB）"]
    end

    Client <-->|"HTTPS / SSE"| Gateway
    Auth --> State --> LLM
    LLM <-->|"Function Calling"| Engine
    Engine --> SSE
    Engine <--> Data
    UI_Table -->|"改量 / 删除 / 采纳"| FBLog
```

### 模块边界说明
- **商品主数据归属**：Agent **不负责创建/修改正式商品主数据**（商品档案、箱规、价格、限额由 ERP/主数据中心同步至只读“可售商品池 Catalog”）；Agent 负责全仓商品检索与向当前订货清单执行 `add` 加品。
- **下单终态归属**：用户点击“采纳整单”后生成标准化订货草稿推送至 OMS，后续支付、额度冻结、审批与履约仍由 OMS/WMS 承接。

---

## 三、核心推荐策略与数学模型

### 3.1 候选商品双通道召回
1. **通道 A · 历史高频复购召回**：
   - 取最近 `LOOKBACK_DAYS = 365` 天内的**有效订单**（仅纳入已审核/备货/自提/已完成状态，严格剔除购物车、驳回、取消、待支付单据）。
   - 计算单品的历史平均订货周期 $T_{cycle}$ 与距上次订货天数 $D_{since}$。
2. **通道 B · 相似客户协同过滤新品召回**（可通过 `similar: false` 关闭）：
   - 基于客户历史采购商品向量计算余弦相似度，取相似度 $\ge 0.1$ 的 Top-5 相似客户；
   - 召回相似客户高频复购、但当前客户未买过的商品（最多补充 `SIMILAR_MAX_ITEMS = 5` 个），并强制施加试订量封顶 `NEW_ITEM_MAX_QTY = 5` 箱，防止新品盲目压货。

### 3.2 补货时机与周期分级策略
| 判定条件 | 状态标签 | 策略动作 |
| :--- | :--- | :--- |
| $D_{since} \ge T_{cycle} \times 0.8$（`DUE_THRESHOLD = 0.8`） | **该补货了** | 高优展示，默认勾选推荐 |
| $D_{since} < T_{cycle} \times 0.8$ | **未到周期** | 保留展示但弱化排序，提示距下次补货剩余天数 |
| $D_{since} > T_{cycle} \times 3.0$（`LAPSE_FACTOR = 3.0`） | **很久没订** | 降权归档，不主动强推（避免推已下架/已停售品） |
| 相似客户召回 | **新品试订** | 标注相似客户复购依据，箱数封顶 5 箱 |

*(历史订货不足 2 次时，默认周期 `DEFAULT_CYCLE_DAYS = 14` 天)*

### 3.3 数量预测与收缩式反馈校准
1. **指数衰减基础预测**：取该客户对该 SKU 最近 $N=5$ 次订货箱数 $q_0, q_1, \dots, q_{N-1}$（$q_0$ 为最近一次），衰减系数 $\alpha = 0.6$：
   $$Q_{base} = \text{round}\left(\frac{\sum_{i=0}^{N-1} q_i \cdot \alpha^i}{\sum_{i=0}^{N-1} \alpha^i}\right)$$
2. **收缩式反馈校准（防过拟合）**：取该客户对该 SKU 最近 $n \le 5$ 次改量反馈的平均比值 $r = \frac{1}{n}\sum \frac{Q_{actual}}{Q_{base}}$，引入收缩强度 $k = 2$（`CALIB_SHRINK = 2`）：
   $$\text{calib} = \text{clip}\left(1 + (r - 1) \cdot \frac{n}{n + k},\; 0.5,\; 2.0\right)$$
   - 当反馈次数 $n=1$ 时，只采信 $1/3$ 的偏差幅度，避免某一次偶发多订/少订把后续预测带偏；随着 $n$ 增大，校准系数平滑收敛至用户真实习惯。
3. **删除抑制策略**：同一商品被用户明确点击“不推/删除”累计 $\ge 2$ 次（`REMOVE_SUPPRESS_COUNT = 2`），自动触发 **30 天静默抑制**，不再打扰用户（用户主动 `add` 加品可解除）。

### 3.4 十维结构化约束协议（`params`）与执行顺序
所有自然语言调单指令统一转译为标准 JSON 约束：

| 参数字段 | 类型 | 含义 | 示例 |
| :--- | :--- | :--- | :--- |
| `budget` | Number | 总预算上限（元） | `5000` |
| `scale` | Number | 整体数量缩放系数 | `1.2`（+20%）、`0.8`（-20%） |
| `cover_days` | Number | 目标覆盖天数（按天换算箱数） | `21` |
| `boost` | Map | 按品类/品牌/商品加权系数 | `{"饮料": 1.3, "可口": 1.5}` |
| `exclude` | Array | 排除品类/品牌/商品关键词 | `["百事", "食品"]` |
| `only` | Array | 仅保留指定品类/品牌 | `["饮料"]` |
| `add` | Array | 从全仓商品池强制加品 | `[{"sku": "SKU-4001", "qty": 5}]` |
| `set_qty` | Map | 指定单品精确箱数 | `{"SKU-1001": 12}` |
| `similar` | Boolean | 是否开启相似客户新品推荐 | `true` / `false` |
| `max_items` | Number | 清单最大展示 SKU 数 | `20` |

**确定性流水线执行顺序（严格不可颠倒）**：
1. 召回与抑制过滤（`similar` → `only` → `exclude` → 30 天删除抑制）
2. 基础数量与校准计算（$Q_{base} \times \text{calib}$）
3. 业务约束缩放（`cover_days` 换算 → `scale` → `boost` → 四舍五入 $\ge 1$）
4. 显式指定与主动加品（应用 `set_qty` → 合并或插入 `add` 商品）
5. 硬风控截断（新品上限 5 箱 → 品牌当月剩余限额截断 → 仓库可用库存截断；*注：库存快照超 `STOCK_STALE_DAYS = 3` 天视为过期不做硬拦截，仅给提示*）
6. 预算压缩（若总金额 $> \text{budget}$，先按比例等比缩放箱数，若仍略超则按低优先级尾部逐箱裁剪，确保最终总金额 $\le \text{budget}$）
7. 营销检测（搭赠凑单提示 + 临期券提醒）

### 3.5 营销凑单与风控融合策略
- **搭赠凑单提示**：若某商品存在满赠活动（如满 10 箱赠 1 箱），且当前建议箱数 $Q < M$、差额 $M - Q \le M \times 0.3$（`GIFT_GAP_RATIO = 0.3`），主动高亮提示“再加 $M-Q$ 箱享满赠”。
- **临期优惠券提醒**：自动检测客户账户 7 天内到期的优惠券，在顶部画像条与摘要中强提醒使用。

---

## 四、流式对话（SSE）与双栏联动协议设计

### 4.1 为什么采用“混合流式事件协议”而非纯文本流？
如果把整个订货清单交给 LLM 逐字流式吐出 Markdown 表格，会带来三个严重体验与工程问题：
1. **渲染闪烁与不可交互**：流式输出表格时列宽跳动，且无法在单元格内直接点 `+/-` 改量或点“解释依据”。
2. **算术与格式风险**：逐 token 生成大表格极易算错小计/总金额或漏字段。
3. **等待焦虑**：调用工具和引擎计算期间如果不给过程反馈，用户会以为页面卡死。

因此采用 **Server-Sent Events (SSE) 结构化事件 + 文本增量流混合协议**：
- **过程透明**：实时推送执行阶段状态（`status`）与解析出的结构化约束（`tool_call`）；
- **清单原子刷新**：确定性引擎算完后，通过 `order_snapshot` 事件一次性下发完整 JSON，右侧表格瞬时无闪烁更新；
- **摘要流式输出**：最后由 LLM 基于引擎返回的**真实结果摘要 JSON**，通过 `delta` 事件逐字流式吐出经营建议与风险提示。

### 4.2 流式交互时序图

```mermaid
sequenceDiagram
    participant U as 前端 Copilot (双栏)
    participant G as SSE 网关 / Agent 编排层
    participant L as LLM (Function Calling)
    participant E as 确定性推荐引擎 + 商品池

    U->>G: POST /api/v1/ordering/chat/stream<br/>{session_id, message: "天热饮料多备30%，预算5000，加5箱乌龙茶"}
    G-->>U: event: status {"stage":"parsing", "text":"正在理解调单意图与约束..."}
    G->>L: System Prompt + Session active_params + Tool Schemas + User Message
    L-->>G: Tool Call: search_catalog("乌龙茶") & recommend(params={...})
    G-->>U: event: status {"stage":"catalog_lookup", "text":"正在检索全仓商品池并校验库存限额..."}
    G->>E: 校验商品池匹配 SKU-4001 + 执行确定性引擎重算
    G-->>U: event: tool_call {"params": {"boost":{"饮料":1.3},"budget":5000,"add":[{"sku":"SKU-4001","qty":5}]}}
    E-->>G: 返回确定性清单 JSON (items, kpi, warnings, promo_tips)
    G-->>U: event: order_snapshot {"rec_id":"REC-012", "items":[...], "kpi":{...}, "banners":[...]}
    Note over U: 右侧清单表格 + KPI + 约束 Chips 瞬间原子刷新
    G->>L: 将引擎真实结果 JSON 传回 LLM 生成简短自然语言总结（stream=true）
    loop 逐 token 流式推送
        L-->>G: token chunk
        G-->>U: event: delta {"text": "已为您按高温策略将饮料上调30%..."}
    end
    G-->>U: event: done {"rec_id":"REC-012", "latency_ms":1420}
```

### 4.3 标准 SSE 事件 Schema 规范

```json
// 1. 阶段状态事件（驱动左侧折叠思考条）
event: status
data: {"stage": "engine_running", "text": "正在按新约束重算箱数、限额与预算..."}

// 2. 结构化约束透出事件（驱动约束 Chips 刷新 & 可审计 JSON 块）
event: tool_call
data: {
  "tool": "recommend_order",
  "merged_params": {
    "boost": {"饮料": 1.3},
    "budget": 5000,
    "add": [{"sku": "SKU-4001", "name": "无糖乌龙茶 500ml*15", "qty": 5}],
    "similar": true
  }
}

// 3. 确定性清单原子快照事件（驱动右侧表格整体刷新）
event: order_snapshot
data: {
  "rec_id": "REC-001-04",
  "kpi": {"sku_count": 9, "total_qty": 76, "total_amount": 4912, "gift_opportunities": 2},
  "banners": [{"type": "info", "text": "已按预算上限 ¥5,000 自动压缩箱数"}],
  "items": [
    {
      "sku_id": "SKU-4001",
      "name": "无糖乌龙茶 500ml*15",
      "source_type": "manual_add",
      "qty": 5,
      "unit_price": 56,
      "subtotal": 280,
      "quota_left": 30,
      "stock": 180,
      "gift_tip": null
    }
  ]
}

// 4. 大模型流式摘要增量事件（驱动左侧对话气泡打字机效果）
event: delta
data: {"text": "已为您调整清单：饮料类已上调 30%，并加入了 5 箱无糖乌龙茶。"}

// 5. 结束 / 异常兜底事件
event: done
data: {"rec_id": "REC-001-04", "ttft_ms": 620, "total_ms": 1380}

event: error
data: {"code": "SKU_AMBIGUOUS", "message": "找到多个包含“乌龙茶”的商品，请选择具体规格", "candidates": [...]}
```

### 4.4 多轮会话状态与异常处理
1. **增量约束继承（`SessionState`）**：服务端按 `session_id` 维护 `active_params`，第 2 轮用户说“不要百事”时，自动与第 1 轮的 `budget: 5000` 合并；点击某条约束 Chip 的 `×` 或输入“重置”，则精确删除对应键并重算。
2. **商品歧义消解（Clarification Card）**：当用户输入“加 5 箱可乐”命中多个规格（330ml 罐装 vs 500ml 瓶装）时，网关下发 `candidates` 选择卡片，用户点选后再执行加品，绝不盲猜乱加。
3. **冲突解释与降级**：
   - 若用户要求“可乐加到 50 箱”但品牌月度限额仅剩 18 箱，引擎自动截断至 18 箱，并在 `order_snapshot.banners` 与流式摘要中明确解释原因；
   - 若 LLM 服务超时或异常，支持前端直接通过约束面板、商品池加品和 `+/-` 控件继续完成订货（确定性引擎不依赖 LLM 存活）。
4. **流式中断控制**：前端提供“停止生成”按钮（`AbortController`）；若在 `order_snapshot` 下发后中断，右侧清单保持最新准确状态，仅停止左侧摘要继续输出。

---

## 五、交互功能与可解释性设计

1. **顶部画像与提醒条**：展示当前客户、归属仓网、平均订货周期、可用批发额度及临期优惠券提醒。
2. **双通道加品闭环**：
   - **对话加品**：自然语言触发 `add` 约束；
   - **UI 搜索加品**：右侧「+ 添加商品」弹窗与独立「可售商品池」Tab 模糊检索全仓 SKU 加入清单。
3. **单行可解释抽屉（Explain）**：点击任意商品的「解释依据」，可视化展示近 5 次历史订货箱数、指数衰减预测过程、距上次订货天数 vs 周期、收缩校准系数 $\text{calib}(n)$、以及限额/库存/满赠状态，消除“算法黑盒感”。
4. **静默收集反馈**：用户在右侧直接点 `+/-` 改量、点「不推」删除、或点「采纳整单」，系统自动写入反馈日志并实时反映在后续校准系数中。

---

## 六、离线回测与效果评估体系

### 6.1 防时间穿越回测（`--as-of`）
引擎所有数据读取必须显式接受截断日期 `as_of_date`，严格只可见 `order_date < as_of_date` 的订单、库存与反馈记录，杜绝未来数据泄露。

### 6.2 核心评估指标
| 指标维度 | 指标名称 | 计算口径 | 目标方向 |
| :--- | :--- | :--- | :--- |
| **推荐准确度** | Top-K SKU 命中率 (Precision) | 推荐清单与真实下单重合 SKU 数 / 推荐总数 | 持续提升 |
| **复购覆盖度** | 复购召回率 (Recall) | 重合 SKU 数 / 真实下单 SKU 总数 | 持续提升 |
| **数量精准度** | 箱数预测 MAE | $\frac{1}{M}\sum \|Q_{pred} - Q_{actual}\|$（对比校准前后） | 显著下降 |
| **人机协同效率** | 整单采纳率 & 人均调单耗时 | 采纳单数 / 生成单数；从进入到确认下单耗时 | 采纳率升、耗时降 |
| **风控合规性** | 预算/限额/库存拦截合规率 | 确定性引擎硬校验通过率 | **100% 红线** |

---

## 七、非功能指标、埋点与演进规划

### 7.1 性能与体验 SLA
- **首事件响应（`status`）**：< 300ms（用户发出指令立刻看到状态反馈）
- **确定性引擎计算与清单刷新（`order_snapshot`）**：P95 < 500ms
- **摘要首字延迟（TTFT）**：P95 < 1.2s

### 7.2 关键数据埋点
- `agent_chat_send`（对话输入方式：手打 / 快捷指令、是否命中歧义反问）
- `agent_params_parsed`（解析出的约束字段集合、解析失败率）
- `order_item_adjust`（手工改量幅度、删除原因分布、主动加品占比）
- `order_explain_click`（推荐依据抽屉打开率——衡量用户信任度）
- `order_accept_submit`（最终采纳率、凑单提醒转化率）

### 7.3 三阶段演进规划
- **V1（当前）**：确定性周期衰减引擎 + 反馈收缩校准 + 独立 Copilot 双栏原型与流式事件协议定稿。
- **V2（生产接入）**：接入真实 LLM Function Calling 与 SSE 流式网关，对接 OMS/WMS 实时库存、限额与草稿建单接口，上线 A/B 测试对比采纳率与周转。
- **V3（冷链与多因子升级）**：引入**短保商品效期允收红线、气温/节假日天气因子、门店促销活动与新品冷启动预测**，从“被动按历史补货”升级为“主动防断货与防过期损耗”。
