const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const port = 3001;

app.use(cors());
app.use(bodyParser.json());

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

/**
 * 网关层租户鉴权中间件（安全防线示例）：
 * 绝不信任大模型输出或前端透传的 tenant_id，强制从会话 Token/Header 解析当前登录租户上下文。
 */
app.use('/api/chat', (req, res, next) => {
  req.tenantContext = {
    tenantId: req.headers['x-demo-tenant-id'] || 'TENANT_DEMO_01'
  };
  next();
});

const getYesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
};

app.post('/api/chat', (req, res) => {
  const { message } = req.body;
  const { tenantId } = req.tenantContext;
  if (!message) return res.status(400).json({ error: 'Empty message' });

  const msg = message.toLowerCase();

  // 1. 营收与毛利 KPI
  if (msg.includes('昨天') || msg.includes('大盘') || msg.includes('销售额')) {
    db.get(
      'SELECT * FROM sales_data WHERE tenant_id = ? AND date = ?',
      [tenantId, getYesterday()],
      (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        const reply = (data) =>
          res.json({
            role: 'ai',
            content: '为您拉取了昨天的营业额与综合毛利数据：',
            renderType: 'kpi',
            payload: {
              total_revenue: data ? data.total_revenue : '0.00',
              gross_margin: data ? `${data.gross_margin}%` : '0%',
              trend: 'up',
              compare: '+5.2%'
            }
          });
        if (row) return reply(row);
        db.get(
          'SELECT * FROM sales_data WHERE tenant_id = ? ORDER BY date DESC LIMIT 1',
          [tenantId],
          (err2, latest) => {
            if (err2) return res.status(500).json({ error: err2.message });
            reply(latest);
          }
        );
      }
    );
    return;
  }

  // 2. 商品销售明细（前端支持一键导出 CSV）
  if (msg.includes('商品') || msg.includes('明细')) {
    db.all(
      'SELECT * FROM product_sales WHERE tenant_id = ? ORDER BY sales DESC',
      [tenantId],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const payload = rows.map((r) => ({
          key: r.id.toString(),
          name: r.name,
          location: r.location,
          sales: r.sales,
          revenue: r.revenue,
          margin: `${r.margin_rate}%`
        }));
        res.json({
          role: 'ai',
          content: '为您拉取了近期商品销售明细数据（支持右上角一键导出 CSV）：',
          renderType: 'table',
          payload
        });
      }
    );
    return;
  }

  // 3. 销售趋势折线图
  if (msg.includes('趋势') || msg.includes('走势') || msg.includes('折线')) {
    db.all(
      'SELECT date, total_revenue as sales FROM sales_data WHERE tenant_id = ? ORDER BY date DESC LIMIT 7',
      [tenantId],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        rows.reverse();
        res.json({
          role: 'ai',
          content: '近 7 天整体销售额趋势如下：',
          renderType: 'chart',
          payload: rows
        });
      }
    );
    return;
  }

  // 4. 缺货预警与离线异常
  if (msg.includes('缺货') || msg.includes('空') || msg.includes('离线') || msg.includes('异常')) {
    db.all(
      "SELECT * FROM equipment_status WHERE tenant_id = ? AND (stockout_rate > 30 OR status != 'online')",
      [tenantId],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const listText = rows
          .map((r) => `• 终端 ${r.device_id} (${r.location}) - 状态: ${r.status}, 缺货率: ${r.stockout_rate}%`)
          .join('\n');
        res.json({
          role: 'ai',
          content: `当前检测到 ${rows.length} 台终端存在缺货或运行异常：\n\n${listText}`,
          renderType: 'text'
        });
      }
    );
    return;
  }

  // 5. 财务结算对账摘要（Mock）
  if (msg.includes('对账') || msg.includes('结算') || msg.includes('财务')) {
    res.json({
      role: 'ai',
      content: '上月结算对账摘要（Mock 示例）：总过账金额 ¥128,450.00，已结算 ¥126,900.00，退款冲抵 ¥1,550.00，当前无异常漏单。',
      renderType: 'text'
    });
    return;
  }

  res.json({
    role: 'ai',
    content: '当前演示环境支持查询：营收毛利、商品明细、近7天销售趋势、缺货异常与财务对账，请尝试点击下方快捷标签提问。',
    renderType: 'text'
  });
});

app.listen(port, () => {
  console.log(`Text-to-API Mock Server listening on http://localhost:${port}`);
});
