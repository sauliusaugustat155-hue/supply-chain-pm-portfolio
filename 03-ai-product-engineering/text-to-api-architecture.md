# 企业级 AI 运营助理架构设计（LLM + Text-to-API）

> 面向非技术一线运营与门店/加盟商负责人，用自然语言安全查询销售、库存补货与财务对账数据。

---

## 1. 架构选型：为什么选 Text-to-API 而不是 Text-to-SQL？

在真实 B 端供应链场景中，直接让大模型写 SQL 查生产库存在极高风险：
- **口径幻觉**：同一“毛利”“可用库存”“过账销售额”在多张表里有复杂过滤条件，LLM 极易漏写状态过滤导致财务数字出错。
- **安全与性能风险**：无法彻底防越权，且复杂多表 Join 容易拖垮生产库。

因此采用 **Text-to-API（Function Calling）** 架构：复用或封装结构化业务 BFF API，大模型只负责**意图识别、槽位参数抽取与结果自然语言总结**，把计算口径与权限锁死在确定性代码层。

---

## 2. 端到端交互与网关层防越权设计

```mermaid
sequenceDiagram
    participant U as 业务用户（Web / 移动办公）
    participant G as Agent Runner / 鉴权网关
    participant L as LLM（意图识别 + Function Calling）
    participant A as 业务 API（销售 / 库存 / 财务）

    U->>G: "查一下昨天缺货率超过 30% 的门店"
    G->>L: 用户问题 + 注册 Tool Schemas
    L-->>G: 返回工具调用指令 query_replenishment_cycle(stockout_rate=0.3, time_range="yesterday")
    Note over G: 关键安全拦截：绝不让 LLM 决定权限<br/>网关从会话 JWT 强制注入 tenant_id / user_scope
    G->>A: GET /api/v1/replenishment?time_range=yesterday&tenant_id=XXX
    A-->>G: 返回脱敏后的结构化 JSON
    par 双通道输出
        G->>L: JSON 传回 LLM 生成自然语言结论
        G->>U: 前端同步按 renderType 渲染 KPI 卡 / 折线图 / 可导出表格
    end
```

---

## 3. 工程化落地关键要点

1. **三域意图拆解**：聚焦高层与一线最高频的三大域——**销售趋势（营收/毛利/排行）**、**库存与补货（离线/缺货预警/补货周期）**、**财务对账（结算单/异常漏单）**，每个意图绑定明确的 `renderType`（`kpi` / `chart` / `table` / `text`）与一键导出 CSV 能力。
2. **口语别名映射**：用户常说“三里屯一楼那台”而不是标准编码，在网关/API 层提供模糊检索与实体别名映射机制。
3. **分阶段验证上线**：
   - **阶段一**：盘点并评估现有 API 响应耗时（对话体验要求 2~3 秒内返回），必要时封装轻量化 BFF 层；
   - **阶段二**：编写 System Prompt 与 Function Schema，用脱敏真实问句构建评测集测试参数抽取准确率；
   - **阶段三**：前端以非侵入式悬浮宽幅面板或办公软件卡片接入，上线后持续追踪查询热度与失败率（Badcase）迭代 Prompt 与工具定义。
