'use strict';

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const LOGO = fs.readFileSync(path.join(__dirname, '..', 'assets', 'fairway-refresh-report-logo.png'));
const NAVY = '#1F3A4D';
const MUTED = '#6B7A84';
const PALE = '#F4F7F9';
const LABELS = { on_cart: 'On Cart', sold_out: 'Sold Out', in_inventory: 'In Inventory' };

function renderInventoryReport({ inventory, snapshotAt, operator, trigger }) {
  const date = new Date(snapshotAt);
  if (!snapshotAt || !Number.isFinite(date.getTime()) || !inventory?.timezone ||
      !Array.isArray(inventory.products) || !Array.isArray(inventory.daily_sales?.products) ||
      !['shift_close', 'fallback'].includes(trigger)) {
    throw new Error('Invalid inventory report snapshot');
  }
  const snapshot = new Intl.DateTimeFormat('en-US', {
    timeZone: inventory.timezone, year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(date);
  if (!Number.isSafeInteger(inventory.daily_sales.total_units) || inventory.daily_sales.total_units < 0 ||
      inventory.daily_sales.products.some(item => typeof item.product_id !== 'string' ||
        !Number.isSafeInteger(item.units) || item.units < 0)) {
    throw new Error('Invalid daily sales in inventory report snapshot');
  }
  if (inventory.daily_sales.products.reduce((sum, item) => sum + item.units, 0) !== inventory.daily_sales.total_units) {
    throw new Error('Inventory report sales do not reconcile');
  }
  const sales = new Map(inventory.daily_sales.products.map(item => [item.product_id, item]));
  const products = inventory.products.filter(product => !product.archived);
  if (sales.size !== inventory.daily_sales.products.length ||
      products.some(product => typeof product.product_id !== 'string' || !product.product_id) ||
      new Set(products.map(product => product.product_id)).size !== products.length) {
    throw new Error('Invalid or duplicate inventory report product identity');
  }
  const rows = products.map(product => {
    if (!LABELS[product.state] || !Number.isSafeInteger(product.quantity) || product.quantity < 0) {
      throw new Error('Invalid inventory product in report snapshot');
    }
    const sale = sales.get(product.product_id);
    sales.delete(product.product_id);
    return [product.name, [product.category_name, product.subcategory_name].filter(Boolean).join(' / '),
      LABELS[product.state], String(product.quantity), sale ? String(sale.units) : '—'];
  });
  const otherSales = [...sales.values()].reduce((sum, sale) => sum + sale.units, 0);
  if (otherSales) rows.push(['Other items', 'Sales only', 'Not active', '—', String(otherSales)]);
  const reportStrings = [inventory.customer_name || inventory.customer_id, inventory.course_name || inventory.course_id,
    operator || 'Not selected', ...rows.flat()];
  if (reportStrings.some(value => typeof value !== 'string' ||
      /[^\u0020-\u007e\u00a0-\u00ff\u2013-\u2014\u2018-\u2019\u201c-\u201d]/.test(value))) {
    throw new Error('An inventory report value contains characters unsupported by the PDF font');
  }
  const cartTotal = products.filter(product => product.state === 'on_cart')
    .reduce((sum, product) => sum + product.quantity, 0);
  const midpoint = Math.ceil(rows.length / 2);
  const left = rows.slice(0, midpoint);
  const right = rows.slice(midpoint);
  const widths = [110, 68, 66, 29, 44];
  const offsets = [7, 121, 193, 263, 302];
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'LETTER', layout: 'landscape', margin: 36, autoFirstPage: false,
      info: { Title: 'Inventory Report' } });
    const chunks = [];
    pdf.on('data', chunk => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);
    const text = (value, x, y, size, { color = NAVY, bold = false, ...options } = {}) => {
      pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color)
        .text(String(value), x, y, options);
    };
    function header() {
      pdf.addPage();
      text('Inventory Report', 36, 30, 17, { bold: true, lineBreak: false });
      pdf.image(LOGO, 606, 24, { width: 150 });
      const subtitle = `${inventory.customer_name || inventory.customer_id}  ·  ${inventory.course_name || inventory.course_id}` +
        `  ·  Cart Operator: ${operator || 'Not selected'}`;
      if (pdf.font('Helvetica').fontSize(10.5).widthOfString(subtitle) > 720) {
        throw new Error('Inventory report heading exceeds the readable width');
      }
      text(subtitle, 36, 53, 10.5, { color: MUTED, lineBreak: false });
      pdf.moveTo(36, 74).lineTo(756, 74).lineWidth(0.8).stroke(NAVY);
      text(trigger === 'shift_close' ? 'END-OF-SHIFT SNAPSHOT' : '10 PM SNAPSHOT', 36, 87, 8, { bold: true, color: MUTED });
      text(snapshot, 36, 104, 10, { bold: true, lineBreak: false });
      text(cartTotal, 300, 101, 19, { bold: true, lineBreak: false });
      text('Units on cart', 350, 111, 8, { color: MUTED, lineBreak: false });
      text(inventory.daily_sales.total_units, 540, 101, 19, { bold: true, lineBreak: false });
      text('Units sold today', 590, 111, 8, { color: MUTED, lineBreak: false });
      for (const x of [36, 401]) {
        pdf.rect(x, 140, 355, 19).fill(NAVY);
        ['PRODUCT', 'CATEGORY', 'STATUS', 'QTY', 'SOLD'].forEach((value, i) =>
          text(value, x + offsets[i], 146, 7.2, { color: '#FFFFFF', bold: true, width: widths[i],
            align: i > 2 ? 'right' : 'left', lineBreak: false }));
      }
      return 159;
    }
    try {
      let y = header();
      const rowCount = Math.max(left.length, right.length);
      for (let index = 0; index < rowCount; index++) {
        const pair = [left[index], right[index]];
        let height = 11.3;
        for (const row of pair.filter(Boolean)) {
          row.forEach((value, col) => {
            const measured = pdf.font('Helvetica').fontSize(8.3).heightOfString(String(value), { width: widths[col] });
            height = Math.max(height, measured + 3);
          });
        }
        if (height > 370) throw new Error('Inventory report row exceeds a readable page');
        if (y + height > 540) y = header();
        pair.forEach((row, side) => {
          if (!row) return;
          const x = side ? 401 : 36;
          if (index % 2 === 0) pdf.rect(x, y, 355, height).fill(PALE);
          row.forEach((value, col) => text(value, x + offsets[col], y + 1.3, 8.3, {
            width: widths[col], align: col > 2 ? 'right' : 'left',
            color: col === 2 && value === 'On Cart' ? '#2E9E4F' : NAVY,
          }));
        });
        y += height;
      }
      text(trigger === 'shift_close'
        ? 'QTY = RECORDED INVENTORY AT SHIFT CLOSE-OUT  ·  SOLD = UNITS SOLD TODAY'
        : 'QTY = RECORDED INVENTORY AT 10 PM  ·  SOLD = UNITS SOLD TODAY', 36, 558, 8, { color: MUTED });
      pdf.end();
    } catch (error) {
      pdf.removeAllListeners('end');
      pdf.end();
      reject(error);
    }
  });
}

module.exports = { renderInventoryReport };
