'use strict';

const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8');
const report = require('./report.js');
let passed = 0;
function equal(actual, expected) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw Error('Expected ' + JSON.stringify(expected) + ' but got ' + JSON.stringify(actual));
  }
  passed++;
}
function rejects(action, expected) {
  try { action(); } catch (error) {
    if (!expected.test(error.message)) throw error;
    passed++;
    return;
  }
  throw Error('Expected failure: ' + expected);
}

equal(report.rows('\uFEFFa,b\r\n"x,y","a""b"\r\n', 'a,b'), [['x,y', 'a"b']]);
rejects(() => report.rows('a,b\n1', 'a,b'), /field count/);
rejects(() => report.rows('a,b\n1,"bad', 'a,b'), /Malformed/);
equal(report.month(2024, 2, 29), '2024-02');
rejects(() => report.month(2025, 2, 29), /calendar/);

const data = report.summarize(read('Orders.csv'), read('Details.csv'));
equal(data.overall, ['All', 500, 1500, 437771, 36963, 5615, '875.54', '8.44']);
equal(data.table.length, 13);
equal(report.csv(data.table), read('monthly.csv').replace(/\r\n/g, '\n'));
for (let i = 1; i <= 5; i++) {
  equal(data.table.slice(1).reduce((sum, row) => sum + row[i], 0), data.overall[i]);
}
const order = 'A,01-02-2024,"X, Y",S,C';
const line = 'A,100,-10,2,C,S,M';
const run = (orders, lines) => report.summarize(report.ordersHeader + '\n' + orders,
  report.detailsHeader + '\n' + lines);
equal(run(order, line + '\n' + line).table[1], ['2024-02', 1, 2, 200, -20, 4, '200.00', '-10.00']);
equal(run(order, 'A,0,0,1,C,S,M').overall[7], '');
rejects(() => run(order + '\n' + order, line), /duplicate/);
rejects(() => run(order, 'B,1,1,1,C,S,M'), /Unknown order/);
rejects(() => run(order + '\nB,02-02-2024,X,S,C', line), /No details/);
rejects(() => run(order, 'A,1,1,0,C,S,M'), /Invalid line/);
console.log(passed + ' checks passed.');
