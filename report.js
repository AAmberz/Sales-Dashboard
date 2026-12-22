'use strict';

const ordersHeader = 'Order ID,Order Date,CustomerName,State,City';
const detailsHeader = 'Order ID,Amount,Profit,Quantity,Category,Sub-Category,PaymentMode';

// Small, strict reader for single-line CSV records. Reject malformed input.
function rows(text, header) {
  const lines = text.replace(/^\uFEFF/, '').replace(/[\r\n]+$/, '').split(/\r?\n/);
  if (lines.shift() !== header) throw Error('Unexpected CSV header: expected ' + header);
  if (!lines.length) throw Error('Empty input');
  const width = header.split(',').length;
  return lines.map((line, index) => {
    const cells = [];
    const pattern = /(?:"((?:[^"]|"")*)"|([^",]*)),/y;
    const source = line + ',';
    while (pattern.lastIndex < source.length) {
      const match = pattern.exec(source);
      if (!match) throw Error('Malformed CSV at line ' + (index + 2));
      cells.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
    }
    if (cells.length !== width) throw Error('Wrong field count at line ' + (index + 2));
    return cells;
  });
}

function month(year, month, day) {
  const date = new Date(Date.UTC(+year, +month - 1, +day));
  if (date.getUTCFullYear() !== +year || date.getUTCMonth() + 1 !== +month ||
      date.getUTCDate() !== +day) throw Error('Invalid calendar date');
  return date.toISOString().slice(0, 7);
}

function csv(table) {
  function encode(value) {
    const s = String(value);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  return table.map(row => row.map(encode).join(',')).join('\n') + '\n';
}

function summarize(orders, details) {
  const orderMonth = new Map();
  const periods = new Map();
  const linked = new Set();
  const bucket = () => ({orders: 0, lines: 0, sales: 0, profit: 0, units: 0});
  const total = bucket();
  for (const [id, date] of rows(orders, ordersHeader)) {
    if (!id.trim() || orderMonth.has(id)) throw Error('Missing or duplicate order: ' + id);
    if (!/^\d{2}-\d{2}-\d{4}$/.test(date)) throw Error('Invalid date: ' + id);
    const [d, m, y] = date.split('-');
    const period = month(y, m, d);
    orderMonth.set(id, period);
    if (!periods.has(period)) periods.set(period, bucket());
    periods.get(period).orders++;
    total.orders++;
  }
  for (const [id, amount, profit, quantity] of rows(details, detailsHeader)) {
    if (!orderMonth.has(id)) throw Error('Unknown order: ' + id);
    if (![amount, profit, quantity].every(v => /^-?\d+$/.test(v) && Number.isSafeInteger(+v)) ||
        +quantity <= 0) throw Error('Invalid line values: ' + id);
    linked.add(id);
    for (const g of [periods.get(orderMonth.get(id)), total]) {
      g.lines++;
      g.sales += +amount;
      g.profit += +profit;
      g.units += +quantity;
    }
  }
  for (const id of orderMonth.keys()) {
    if (!linked.has(id)) throw Error('No details for order: ' + id);
  }
  function metrics(period, g) {
    return [period, g.orders, g.lines, g.sales, g.profit, g.units,
      (g.sales / g.orders).toFixed(2), g.sales ? (100 * g.profit / g.sales).toFixed(2) : ''];
  }
  const table = [['month', 'orders', 'lines', 'sales', 'profit', 'units', 'avg_order_value', 'margin_pct']];
  for (const period of [...periods.keys()].sort()) table.push(metrics(period, periods.get(period)));
  return {table, overall: metrics('All', total)};
}

module.exports = {summarize, rows, month, csv, ordersHeader, detailsHeader};
if (require.main === module) {
  const fs = require('node:fs');
  const report = summarize(fs.readFileSync('Orders.csv', 'utf8'), fs.readFileSync('Details.csv', 'utf8'));
  fs.mkdirSync('reports', {recursive: true});
  fs.writeFileSync('reports/monthly.csv', csv(report.table));
  fs.writeFileSync('reports/overall.csv', csv([report.table[0], report.overall]));
  console.log(csv([report.table[0], report.overall]));
}
