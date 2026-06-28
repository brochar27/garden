-- Run these inside the MySQL client (mysql> prompt)
-- Terminal:  mysql -u root -p
-- Then:      USE starbucks_clone;

USE starbucks_clone;

-- 1. See everything
SELECT * FROM coffee_inventory;

-- 2. Specific columns
SELECT name, size, quantity, price FROM coffee_inventory;

-- 3. Filter by category
SELECT * FROM coffee_inventory WHERE category = 'Cold Brew';

-- 4. Low stock
SELECT name, quantity FROM coffee_inventory WHERE quantity <= 5;

-- 5. Sort by quantity
SELECT name, quantity FROM coffee_inventory ORDER BY quantity DESC;

-- 6. Count items
SELECT COUNT(*) AS total_items FROM coffee_inventory;

-- 7. Total units
SELECT SUM(quantity) AS total_units FROM coffee_inventory;

-- 8. Add a drink (writes data)
-- INSERT INTO coffee_inventory (name, category, size, quantity, price)
-- VALUES ('Caramel Macchiato', 'Espresso', 'Grande', 20, 5.45);

-- 9. Update stock (writes data)
-- UPDATE coffee_inventory SET quantity = quantity - 3 WHERE name = 'mocha';

-- 10. Delete a row (writes data)
-- DELETE FROM coffee_inventory WHERE name = 'Caramel Macchiato';
