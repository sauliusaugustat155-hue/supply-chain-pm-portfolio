# Text-to-API AI 运营助理参考实现（脱敏 Mock 版）

本目录提供与 [架构设计文档](../text-to-api-architecture.md) 及 [Tool Schema 规范](../tool-schema-examples.json) 配套的**最小可运行参考代码**，所有数据均由 `init_db.js` 自动生成的虚拟 SQLite Mock 数据驱动，不含任何真实业务信息。

## 目录结构

```text
demo-reference/
├── server/
│   ├── package.json        # 后端依赖配置
│   ├── init_db.js          # 初始化本地 SQLite 虚拟业务数据（销售/商品明细/设备缺货/结算账单）
│   └── index.js            # Express 路由 + 网关层租户鉴权注入示例 + 结构化双通道响应
└── frontend/
    └── FloatingChat.tsx    # React + Ant Design 全局悬浮宽幅 AI 对话组件（800×520，支持 KPI/折线图/表格导出CSV）
```

## 快速运行后端 Mock 服务

```bash
cd server
npm install
npm run init-db
npm start
```

服务启动后监听 `http://localhost:3001/api/chat`，前端组件可直接联调以下 4 类快捷提问：
- `昨天的总销售额与毛利` → 返回 `renderType: "kpi"`
- `查一下近期商品销售明细` → 返回 `renderType: "table"`（前端支持一键导出 CSV）
- `打出上周的销售趋势图` → 返回 `renderType: "chart"`
- `查询严重缺货机器` / `打出上月结算对账单` → 返回对应预警与对账摘要
