require("dotenv").config();
const fs = require("fs");
const readline = require("readline");
const mysql = require("mysql2/promise");
const path = require("path");

const ENV_PATH = path.join(__dirname, ".env");
const DB_NAME = "starbucks_clone";

async function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function initDatabase(connection) {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
  await connection.query(`USE \`${DB_NAME}\``);
  await connection.query(`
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
}

async function main() {
  console.log("\n☕ Coffee Inventory setup\n");

  if (fs.existsSync(ENV_PATH)) {
    const overwrite = await prompt(".env already exists. Overwrite? (y/N): ");
    if (overwrite.toLowerCase() !== "y") {
      console.log("Setup cancelled.");
      process.exit(0);
    }
  }

  const password = await prompt("MySQL root password: ");

  let connection;
  try {
    connection = await mysql.createConnection({
      host: "127.0.0.1",
      port: 3306,
      user: "root",
      password,
    });
    await initDatabase(connection);
    console.log("✓ Database and coffee_inventory table ready");
  } catch (err) {
    console.error("\n✗ Could not connect to MySQL:", err.message);
    console.error("  Make sure MySQL is running: brew services start mysql\n");
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }

  const envContent = `DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=${password}
DB_NAME=${DB_NAME}
PORT=3000
`;

  fs.writeFileSync(ENV_PATH, envContent);
  console.log("✓ .env file created");
  console.log("\nRun: npm start");
  console.log("Then open: http://localhost:3000\n");
}

main();
