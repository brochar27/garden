require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_NAME = process.env.DB_NAME || "starbucks_clone";

let pool;
let dbReady = false;

async function initDatabase() {
  if (!process.env.DB_PASSWORD && !fs.existsSync(path.join(__dirname, ".env"))) {
    console.error("\n✗ No .env file found. Run this first:\n");
    console.error("  npm run setup\n");
    process.exit(1);
  }

  const baseConfig = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
  };

  const setupConn = await mysql.createConnection(baseConfig);
  await setupConn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
  await setupConn.query(`USE \`${DB_NAME}\``);
  await setupConn.query(`
    CREATE TABLE IF NOT EXISTS coffee_inventory (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      category VARCHAR(50) NOT NULL,
      size VARCHAR(20) NOT NULL,
      quantity INT NOT NULL DEFAULT 0,
      price DECIMAL(6,2) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY unique_item (name, category, size)
    )
  `);
  await setupConn.end();

  pool = mysql.createPool({
    ...baseConfig,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
  });

  const [rows] = await pool.execute("SELECT COUNT(*) AS count FROM coffee_inventory");
  const [total] = await pool.execute("SELECT COALESCE(SUM(quantity), 0) AS total FROM coffee_inventory");
  dbReady = true;
  console.log(`✓ MySQL connected — database: ${DB_NAME}`);
  console.log(`✓ coffee_inventory ready (${rows[0].count} items, ${total[0].total} units in stock)`);
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", async (_req, res) => {
  if (!dbReady) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }
  try {
    await pool.execute("SELECT 1");
    res.json({ ok: true, database: DB_NAME });
  } catch (err) {
    res.status(503).json({ ok: false, error: err.message });
  }
});

app.get("/api/inventory", async (_req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Database not connected" });

  try {
    const [rows] = await pool.execute(
      "SELECT id, name, category, size, quantity, price, created_at, updated_at FROM coffee_inventory ORDER BY name, size"
    );
    const [stats] = await pool.execute(`
      SELECT
        COUNT(*) AS item_count,
        COALESCE(SUM(quantity), 0) AS total_units,
        COUNT(CASE WHEN quantity = 0 THEN 1 END) AS out_of_stock,
        COUNT(CASE WHEN quantity > 0 AND quantity <= 5 THEN 1 END) AS low_stock
      FROM coffee_inventory
    `);
    res.json({ items: rows, stats: stats[0] });
  } catch (err) {
    console.error("Fetch error:", err.message);
    res.status(500).json({ error: "Could not load inventory." });
  }
});

app.post("/api/inventory", async (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Database not connected" });

  const { name, category, size, quantity, price } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ error: "Coffee name is required." });
  }
  if (!category?.trim()) {
    return res.status(400).json({ error: "Category is required." });
  }
  if (!size?.trim()) {
    return res.status(400).json({ error: "Size is required." });
  }
  if (quantity === undefined || quantity === null || isNaN(quantity) || quantity < 0) {
    return res.status(400).json({ error: "Please enter how many you want saved (0 or more)." });
  }

  const qty = Math.floor(Number(quantity));
  const itemPrice = price ? Number(price) : 0;

  try {
    const [existing] = await pool.execute(
      "SELECT id, quantity FROM coffee_inventory WHERE name = ? AND category = ? AND size = ?",
      [name.trim(), category.trim(), size.trim()]
    );

    if (existing.length > 0) {
      const newQty = existing[0].quantity + qty;
      await pool.execute(
        "UPDATE coffee_inventory SET quantity = ?, price = ? WHERE id = ?",
        [newQty, itemPrice, existing[0].id]
      );
      return res.status(200).json({
        message: `Added ${qty} more. Total saved: ${newQty} units.`,
        id: existing[0].id,
        quantity: newQty,
        updated: true,
      });
    }

    const [result] = await pool.execute(
      "INSERT INTO coffee_inventory (name, category, size, quantity, price) VALUES (?, ?, ?, ?, ?)",
      [name.trim(), category.trim(), size.trim(), qty, itemPrice]
    );
    res.status(201).json({
      message: `Saved ${qty} units of ${name.trim()} (${size.trim()}).`,
      id: result.insertId,
      quantity: qty,
      updated: false,
    });
  } catch (err) {
    console.error("Save error:", err.message);
    res.status(500).json({ error: "Could not save to database." });
  }
});

app.patch("/api/inventory/:id", async (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Database not connected" });

  const { quantity, price } = req.body;
  if (quantity === undefined || isNaN(quantity) || quantity < 0) {
    return res.status(400).json({ error: "Enter a valid quantity." });
  }

  try {
    await pool.execute("UPDATE coffee_inventory SET quantity = ?, price = ? WHERE id = ?", [
      Math.floor(Number(quantity)),
      price ? Number(price) : 0,
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Update error:", err.message);
    res.status(500).json({ error: "Could not update item." });
  }
});

app.delete("/api/inventory/:id", async (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Database not connected" });

  try {
    await pool.execute("DELETE FROM coffee_inventory WHERE id = ?", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete error:", err.message);
    res.status(500).json({ error: "Could not delete item." });
  }
});

const SQL_QUERIES = {
  "1": { label: "SELECT *", sql: "SELECT * FROM coffee_inventory" },
  "2": { label: "SELECT columns", sql: "SELECT name, size, quantity, price FROM coffee_inventory" },
  "3": { label: "WHERE Cold Brew", sql: "SELECT * FROM coffee_inventory WHERE category = 'Cold Brew'" },
  "4": { label: "Low stock", sql: "SELECT name, quantity FROM coffee_inventory WHERE quantity <= 5" },
  "5": { label: "ORDER BY qty", sql: "SELECT name, quantity FROM coffee_inventory ORDER BY quantity DESC" },
  "6": { label: "COUNT items", sql: "SELECT COUNT(*) AS total_items FROM coffee_inventory" },
  "7": { label: "SUM units", sql: "SELECT SUM(quantity) AS total_units FROM coffee_inventory" },
  "8": {
    label: "INSERT demo",
    sql: "INSERT INTO coffee_inventory (name, category, size, quantity, price) VALUES ('Caramel Macchiato', 'Espresso', 'Grande', 20, 5.45)",
  },
  "9": { label: "UPDATE mocha -3", sql: "UPDATE coffee_inventory SET quantity = quantity - 3 WHERE name = 'mocha'" },
  "10": { label: "DELETE demo", sql: "DELETE FROM coffee_inventory WHERE name = 'Caramel Macchiato'" },
  restock: { label: "Restock mocha to 12", sql: "UPDATE coffee_inventory SET quantity = 12 WHERE name = 'mocha'" },
};

app.post("/api/run-query", async (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Database not connected" });

  const { id } = req.body;
  const query = SQL_QUERIES[id];
  if (!query) return res.status(400).json({ error: "Unknown query" });

  try {
    const [rows] = await pool.execute(query.sql);
    res.json({ sql: query.sql, rows, rowCount: rows.length });
  } catch (err) {
    console.error("Query error:", err.message);
    res.status(500).json({ error: err.message, sql: query.sql });
  }
});

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`✓ Coffee inventory running at http://localhost:${PORT}`);
      console.log(`✓ Dashboard at http://localhost:${PORT}/admin.html`);
      console.log(`✓ SQL Lab at http://localhost:${PORT}/sql.html\n`);
    });
  })
  .catch((err) => {
    console.error("\n✗ Database setup failed:", err.message);
    if (err.code === "ER_ACCESS_DENIED_ERROR") {
      console.error("  Wrong password. Run: npm run setup\n");
    } else {
      console.error("  Make sure MySQL is running: brew services start mysql\n");
    }
    process.exit(1);
  });
