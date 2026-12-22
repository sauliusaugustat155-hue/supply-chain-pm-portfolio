# 智能订货推荐 Agent（Smart Ordering Agent）

> **在线可交互 Demo**：[https://sauliusaugustat155-hue.github.io/supply-chain-pm-portfolio/smart-ordering/](https://sauliusaugustat155-hue.github.io/supply-chain-pm-portfolio/smart-ordering/)  
> **完整 PRD 与流式协议文档**：[PRD_Smart_Ordering_Agent.md](./PRD_Smart_Ordering_Agent.md)（含推荐策略数学模型、SSE 流式事件协议、异常兜底、离线回测与埋点规范）  
> **核心理念**：大模型负责**自然语言意图理解与约束转译**，确定性引擎负责**补货周期预测、金额/限额/库存算账与反馈校准**，彻底消除供应链订货场景的算术幻觉。

---

## 1. 为什么从 Skill 演进为完整独立 Agent？

- **0 → 0.5 验证期（Skill + CLI 引擎）**：借助宿主 Agent 与本地命令行，零前端成本跑通推荐公式、反馈日志与历史回测。
- **0.5 → 1 产品化期（独立 Copilot 分屏 Agent）**：面向一线门店/加盟商与采购运营，提供 **“左栏自然语言约束对话 + 右栏确定性引擎实时清单”** 双栏协同交互，实现“说一句需求 → 生成结构化 `--params` → 引擎秒级重算 → 解释依据 → 反馈自校准”完整闭环。

---

## 2. 系统架构与核心铁律

```mermaid
flowchart LR
    U["业务用户<br/>自然语言多轮调单"] --> P["意图与约束解析层 (LLM)<br/>转译为结构化 --params JSON"]
    P --> E["确定性推荐引擎 (Deterministic Engine)<br/>禁止 LLM 心算改数"]
    subgraph Engine["核心计算流水线"]
        E1["周期与衰减预测<br/>DUE=0.8 / Decay=0.6"] --> E2["约束重算<br/>boost / exclude / cover_days / budget"]
        E2 --> E3["风控与营销校验<br/>月度限额 / 可用库存 / 搭赠凑单提示"]
        E3 --> E4["反馈收缩校准<br/>calib = 1 + (r-1)*n/(n+2)"]
    end
    E --> Engine --> UI["实时订货清单 + 推荐依据解释"]
    UI -->|"改量 / 删除 / 采纳"| FB["反馈日志 (Feedback Loop)<br/>删除≥2次触发30天抑制"]
    FB -.-> E4
```

### 四项核心设计
1. **十维结构化约束协议（`--params`）**：支持 `budget`（预算上限）、`scale`（整体缩放）、`cover_days`（按覆盖天数备货）、`boost`（按品类/品牌加权）、`exclude` / `only`、`add` / `set_qty`、`similar`（相似客户新品试订开关）、`max_items`，并支持多轮对话约束继承。
2. **收缩式反馈校准**：为防止单次偶发改量导致过拟合，采用收缩公式 $\text{calib} = 1 + (r - 1) \times \frac{n}{n + k}$（区间裁切 `[0.5, 2.0]`），并设“同商品删除 ≥ 2 次暂停推荐 30 天”的抑制规则。
3. **营销凑单与风控融合**：自动检测距搭赠门槛差 ≤ 30% 的商品主动提示凑单；校验品牌月度限额与可用库存；提醒 7 天内即将到期的优惠券。
4. **可解释性与离线回测**：每行商品支持展开“推荐依据”（历史 5 次箱数、订货周期、距上次天数、校准系数）；支持按历史日期 `--as-of` 回放并与真实下单对比（命中率、数量 MAE）。

---

## 3. 本地体验

本目录 [`./demo/index.html`](./demo/index.html) 为零依赖单文件可交互原型，直接用浏览器双击打开即可完整体验对话调单、推荐依据解释、实时反馈校准、历史回测与引擎参数调优。
