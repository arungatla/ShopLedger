const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Fixtures stay in memory. gstRate uses whole percentage points, as invoice.js expects.
function item(name, price, qty, hsn, gstRate) {
  return { name, sku: name.toUpperCase(), price, qty, hsn, gstRate };
}

function calculate(order) {
  return {
    invoiceFigures: invoice.computeInvoiceFigures(order),
    checkoutFigures: pricing.computeTotals(order.items, order.coupon)
  };
}

function invoiceView(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    taxable: figures.taxable,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    rows: figures.rows.map(function (row) {
      return {
        name: row.name,
        hsn: row.hsn,
        qty: row.qty,
        price: row.price,
        gstPercent: row.gstPercent,
        line: row.line,
        lineTax: row.lineTax
      };
    })
  };
}

function checkoutView(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    taxable: figures.taxable,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lines: figures.lines.map(function (line) {
      return {
        name: line.name,
        hsn: line.hsn,
        gstPercent: line.gstPercent,
        gross: line.gross,
        discount: line.discount,
        taxable: line.taxable,
        tax: line.tax,
        net: line.net
      };
    })
  };
}

test('invoice and checkout match for #1001 mixed 5% and 12% items without a coupon', function () {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      item('Rice', 640, 1, '1006', 5),
      item('Ghee', 450, 1, '0405', 12)
    ]
  };
  const results = calculate(order);

  assert.deepEqual(invoiceView(results.invoiceFigures), {
    subtotal: 1090,
    discount: 0,
    taxable: 1090,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176,
    rows: [
      { name: 'Rice', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  });
  assert.deepEqual(checkoutView(results.checkoutFigures), {
    subtotal: 1090,
    discount: 0,
    taxable: 1090,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176,
    lines: [
      { name: 'Rice', hsn: '1006', gstPercent: 5, gross: 640, discount: 0, taxable: 640, tax: 32, net: 672 },
      { name: 'Ghee', hsn: '0405', gstPercent: 12, gross: 450, discount: 0, taxable: 450, tax: 54, net: 504 }
    ]
  });
});

test('invoice and checkout match for #1002 SAVE10 below the discount cap', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [item('Tea', 600, 1, '0902', 18)]
  };
  const results = calculate(order);

  assert.deepEqual(invoiceView(results.invoiceFigures), {
    subtotal: 600,
    discount: 60,
    taxable: 540,
    tax: 97.2,
    cgst: 48.6,
    sgst: 48.6,
    total: 637.2,
    rows: [
      { name: 'Tea', hsn: '0902', qty: 1, price: 600, gstPercent: 18, line: 600, lineTax: 97.2 }
    ]
  });
  assert.deepEqual(checkoutView(results.checkoutFigures), {
    subtotal: 600,
    discount: 60,
    taxable: 540,
    tax: 97.2,
    cgst: 48.6,
    sgst: 48.6,
    total: 637.2,
    lines: [
      { name: 'Tea', hsn: '0902', gstPercent: 18, gross: 600, discount: 60, taxable: 540, tax: 97.2, net: 637.2 }
    ]
  });
});

test('invoice and checkout match for #1004 SAVE10 on ₹2,240 at the discount cap', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [item('Groundnut Oil', 1120, 2, '1508', 5)]
  };
  const results = calculate(order);

  assert.deepEqual(invoiceView(results.invoiceFigures), {
    subtotal: 2240,
    discount: 150,
    taxable: 2090,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut Oil', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepEqual(checkoutView(results.checkoutFigures), {
    subtotal: 2240,
    discount: 150,
    taxable: 2090,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    lines: [
      { name: 'Groundnut Oil', hsn: '1508', gstPercent: 5, gross: 2240, discount: 150, taxable: 2090, tax: 104.5, net: 2194.5 }
    ]
  });
});

test('invoice and checkout match for #1008 all-18% items without a coupon', function () {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      item('Tea', 140, 2, '0902', 18),
      item('Coffee', 310, 1, '0901', 18)
    ]
  };
  const results = calculate(order);

  assert.deepEqual(invoiceView(results.invoiceFigures), {
    subtotal: 590,
    discount: 0,
    taxable: 590,
    tax: 106.2,
    cgst: 53.1,
    sgst: 53.1,
    total: 696.2,
    rows: [
      { name: 'Tea', hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { name: 'Coffee', hsn: '0901', qty: 1, price: 310, gstPercent: 18, line: 310, lineTax: 55.8 }
    ]
  });
  assert.deepEqual(checkoutView(results.checkoutFigures), {
    subtotal: 590,
    discount: 0,
    taxable: 590,
    tax: 106.2,
    cgst: 53.1,
    sgst: 53.1,
    total: 696.2,
    lines: [
      { name: 'Tea', hsn: '0902', gstPercent: 18, gross: 280, discount: 0, taxable: 280, tax: 50.4, net: 330.4 },
      { name: 'Coffee', hsn: '0901', gstPercent: 18, gross: 310, discount: 0, taxable: 310, tax: 55.8, net: 365.8 }
    ]
  });
});
