const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, 'database.sqlite');

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err);
    return;
  }
  console.log('Database connected.');
  db.serialize(() => {
    // 1. 每日销售汇总表（Mock）
    db.run(`CREATE TABLE sales_data (
      tenant_id TEXT,
      date TEXT,
      total_revenue REAL,
      gross_margin REAL,
      PRIMARY KEY (tenant_id, date)
    )`);

    const stmtSales = db.prepare('INSERT INTO sales_data VALUES (?, ?, ?, ?)');
    const today = new Date();
    let lastRevenue = 4200;
    for (let i = 30; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      lastRevenue = Math.max(1500, lastRevenue + (Math.random() * 400 - 200));
      stmtSales.run('TENANT_DEMO_01', dateStr, Number(lastRevenue.toFixed(2)), Number((30 + Math.random() * 5).toFixed(2)));
    }
    stmtSales.finalize();

    // 2. 商品销售明细表（Mock）
    db.run(`CREATE TABLE product_sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id TEXT,
      date TEXT,
      name TEXT,
      location TEXT,
      sales INTEGER,
      revenue REAL,
      margin_rate REAL
    )`);

    const stmtProduct = db.prepare(
      'INSERT INTO product_sales (tenant_id, date, name, location, sales, revenue, margin_rate) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const products = [
      { name: '气泡水白桃味 480ml', location: '华东示范店 1F', unitPrice: 5.0 },
      { name: '经典可乐 330ml', location: '城西商业广场南区', unitPrice: 3.0 },
      { name: '天然矿泉水 500ml', location: '科技园 A 座大堂', unitPrice: 2.0 },
      { name: '无糖茉莉花茶 500ml', location: '中心写字楼 B 栋', unitPrice: 4.5 },
      { name: '原味奶茶 450ml', location: '创意园 1 号楼', unitPrice: 5.5 }
    ];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    products.forEach((p) => {
      const sales = Math.floor(Math.random() * 400) + 120;
      stmtProduct.run(
        'TENANT_DEMO_01',
        yesterdayStr,
        p.name,
        p.location,
        sales,
        Number((sales * p.unitPrice).toFixed(2)),
        Number((Math.random() * 25 + 22).toFixed(2))
      );
    });
    stmtProduct.finalize();

    // 3. 终端/门店缺货状态表（Mock）
    db.run(`CREATE TABLE equipment_status (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id TEXT,
      device_id TEXT,
      location TEXT,
      status TEXT,
      stockout_rate REAL,
      last_restock TEXT
    )`);
    const stmtEquipment = db.prepare(
      'INSERT INTO equipment_status (tenant_id, device_id, location, status, stockout_rate, last_restock) VALUES (?, ?, ?, ?, ?, ?)'
    );
    stmtEquipment.run('TENANT_DEMO_01', 'TERM-10023', '华东示范店 1F', 'online', 34.5, yesterdayStr);
    stmtEquipment.run('TENANT_DEMO_01', 'TERM-20341', '城西商业广场南区', 'offline', 12.0, yesterdayStr);
    stmtEquipment.run('TENANT_DEMO_01', 'TERM-50612', '科技园 A 座大堂', 'online', 8.0, yesterdayStr);
    stmtEquipment.run('TENANT_DEMO_01', 'TERM-33211', '创意园 1 号楼', 'faulted', 46.0, yesterdayStr);
    stmtEquipment.finalize();

    console.log('Mock database initialized successfully in database.sqlite');
  });
});
