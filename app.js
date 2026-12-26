(function () {
  "use strict";

  const calc = window.InvoiceCalc;
  const storageKey = "invoice-studio-draft-v1";

  const fields = [
    "invoiceNumber", "issueDate", "dueDate", "businessName", "businessEmail",
    "businessPhone", "businessTaxId", "businessAddress", "customerName",
    "customerEmail", "customerPhone", "purchaseOrder", "customerAddress",
    "notes", "currency", "taxRate", "discountRate"
  ];

  const itemRows = document.getElementById("itemRows");
  const previewItems = document.getElementById("previewItems");

  function todayISO() {
    const date = new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  function addDaysISO(days) {
    const date = new Date(`${todayISO()}T12:00:00`);
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
  }

  function setInitialDates() {
    if (!document.getElementById("issueDate").value) {
      document.getElementById("issueDate").value = todayISO();
    }
    if (!document.getElementById("dueDate").value) {
      document.getElementById("dueDate").value = addDaysISO(30);
    }
  }

  function addItem(item = { description: "", quantity: 1, price: 0 }) {
    const row = document.createElement("div");
    row.className = "item-row";
    row.innerHTML = `
      <input data-field="description" type="text" aria-label="Item description" placeholder="Description" value="${escapeAttribute(item.description)}" />
      <input data-field="quantity" type="number" min="0" step="0.01" aria-label="Quantity" value="${escapeAttribute(item.quantity)}" />
      <input data-field="price" type="number" min="0" step="0.01" aria-label="Unit price" value="${escapeAttribute(item.price)}" />
      <input data-field="amount" class="amount" type="text" aria-label="Line amount" value="$0.00" readonly />
      <button class="remove-item" type="button" title="Remove item" aria-label="Remove item">&times;</button>
    `;
    itemRows.appendChild(row);
    updateInvoice();
  }

  function escapeAttribute(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function getItems() {
    return [...itemRows.querySelectorAll(".item-row")].map((row) => ({
      description: row.querySelector('[data-field="description"]').value.trim(),
      quantity: Number(row.querySelector('[data-field="quantity"]').value) || 0,
      price: Number(row.querySelector('[data-field="price"]').value) || 0
    }));
  }

  function formatCurrency(value) {
    const currency = document.getElementById("currency").value;
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(value);
    } catch {
      return `${currency} ${value.toFixed(2)}`;
    }
  }

  function formatDate(value) {
    if (!value) return "-";
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit"
    }).format(date);
  }

  function lineBreaks(value) {
    return value ? value : "";
  }

  function updateInvoice() {
    const data = {};
    fields.forEach((field) => {
      data[field] = document.getElementById(field).value;
    });

    const items = getItems();
    const totals = calc.calculateInvoice(
      items,
      document.getElementById("taxRate").value,
      document.getElementById("discountRate").value
    );

    document.getElementById("previewInvoiceNumber").textContent = data.invoiceNumber || "INV-001";
    document.getElementById("previewIssueDate").textContent = formatDate(data.issueDate);
    document.getElementById("previewDueDate").textContent = formatDate(data.dueDate);

    document.getElementById("previewBusinessName").textContent = data.businessName || "Your Business";
    document.getElementById("previewBusinessNameAddress").textContent = data.businessName || "Your Business";
    document.getElementById("previewBusinessAddress").textContent = lineBreaks(data.businessAddress);
    document.getElementById("previewBusinessContact").textContent =
      [data.businessEmail, data.businessPhone].filter(Boolean).join("  |  ");
    document.getElementById("previewBusinessTaxId").textContent =
      data.businessTaxId ? `Tax ID: ${data.businessTaxId}` : "";

    document.getElementById("previewCustomerName").textContent = data.customerName || "Customer name";
    document.getElementById("previewCustomerAddress").textContent = lineBreaks(data.customerAddress);
    document.getElementById("previewCustomerContact").textContent =
      [data.customerEmail, data.customerPhone].filter(Boolean).join("  |  ");
    document.getElementById("previewPurchaseOrder").textContent =
      data.purchaseOrder ? `PO: ${data.purchaseOrder}` : "";

    document.getElementById("previewNotes").textContent =
      data.notes || "Thank you for your business.";

    previewItems.replaceChildren();
    [...itemRows.querySelectorAll(".item-row")].forEach((row, index) => {
      const item = items[index];
      const amount = item.quantity * item.price;
      row.querySelector('[data-field="amount"]').value = formatCurrency(amount);

      const previewRow = document.createElement("div");
      previewRow.className = "preview-item";
      previewRow.innerHTML = `
        <span></span>
        <span>${formatNumber(item.quantity)}</span>
        <span>${formatCurrency(item.price)}</span>
        <span>${formatCurrency(amount)}</span>
      `;
      previewRow.firstElementChild.textContent = item.description || "Untitled item";
      previewItems.appendChild(previewRow);
    });

    const discountRate = calc.toAmount(data.discountRate);
    const taxRate = calc.toAmount(data.taxRate);
    document.getElementById("previewSubtotal").textContent = formatCurrency(totals.subtotal);
    document.getElementById("previewDiscount").textContent = `-${formatCurrency(totals.discount)}`;
    document.getElementById("previewTax").textContent = formatCurrency(totals.tax);
    document.getElementById("previewTotal").textContent = formatCurrency(totals.total);
    document.getElementById("previewDiscountRow").style.display = discountRate > 0 ? "flex" : "none";
    document.getElementById("previewTaxRow").querySelector("span").textContent =
      taxRate > 0 ? `Tax (${taxRate}%)` : "Tax";

    saveDraft();
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  }

  function saveDraft() {
    const data = {};
    fields.forEach((field) => {
      data[field] = document.getElementById(field).value;
    });
    data.items = getItems();
    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  function loadDraft() {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return false;

    try {
      const data = JSON.parse(saved);
      fields.forEach((field) => {
        if (typeof data[field] !== "undefined") {
          document.getElementById(field).value = data[field];
        }
      });
      itemRows.replaceChildren();
      if (Array.isArray(data.items) && data.items.length > 0) {
        data.items.forEach((item) => addItem(item));
      } else {
        addItem();
      }
      return true;
    } catch {
      localStorage.removeItem(storageKey);
      return false;
    }
  }

  function resetInvoice() {
    if (!window.confirm("Start a new invoice? This clears the current draft.")) return;
    localStorage.removeItem(storageKey);
    document.getElementById("invoiceForm").reset();
    document.getElementById("taxRate").value = "0";
    document.getElementById("discountRate").value = "0";
    document.getElementById("currency").value = "USD";
    document.getElementById("invoiceNumber").value = "INV-001";
    setInitialDates();
    itemRows.replaceChildren();
    addItem();
  }

  function pdfText(value) {
    return String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)")
      .replace(/[^\x20-\x7E]/g, "-");
  }

  function wrapText(text, maxCharacters) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    if (words.length === 0) return [""];
    const lines = [];
    let line = "";
    words.forEach((word) => {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length <= maxCharacters) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        line = word;
        while (line.length > maxCharacters) {
          lines.push(line.slice(0, maxCharacters));
          line = line.slice(maxCharacters);
        }
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function downloadPdf() {
    const items = getItems();
    const data = {};
    fields.forEach((field) => {
      data[field] = document.getElementById(field).value;
    });
    const totals = calc.calculateInvoice(items, data.taxRate, data.discountRate);
    const width = 595.28;
    const height = 841.89;
    const margin = 44;
    let y = height - 54;
    const commands = [];

    commands.push("0.10 0.15 0.23 rg");
    commands.push(`${margin} ${y - 38} 507 3 re f`);
    commands.push("0.10 0.15 0.23 rg");

    commands.push(`BT /F2 22 Tf ${margin} ${y - 28} Td (${pdfText(data.businessName || "Your Business")}) Tj ET`);
    commands.push(`BT /F2 12 Tf 455 ${y - 26} Td (INVOICE) Tj ET`);
    y -= 52;

    commands.push(`BT /F1 9 Tf ${margin} ${y} Td (${pdfText(data.invoiceNumber || "INV-001")}) Tj ET`);
    y -= 14;
    commands.push(`BT /F1 9 Tf ${margin} ${y} Td (Issued: ${pdfText(formatDate(data.issueDate))}) Tj ET`);
    y -= 14;
    commands.push(`BT /F1 9 Tf ${margin} ${y} Td (Due: ${pdfText(formatDate(data.dueDate))}) Tj ET`);
    y -= 34;

    commands.push(`BT /F2 10 Tf ${margin} ${y} Td (BILL FROM) Tj ET`);
    commands.push(`BT /F2 10 Tf 320 ${y} Td (BILL TO) Tj ET`);
    y -= 18;

    const leftLines = [
      data.businessName || "Your Business",
      ...String(data.businessAddress || "").split("\n").filter(Boolean),
      data.businessEmail,
      data.businessPhone,
      data.businessTaxId ? `Tax ID: ${data.businessTaxId}` : ""
    ].filter(Boolean);
    const rightLines = [
      data.customerName || "Customer name",
      ...String(data.customerAddress || "").split("\n").filter(Boolean),
      data.customerEmail,
      data.customerPhone,
      data.purchaseOrder ? `PO: ${data.purchaseOrder}` : ""
    ].filter(Boolean);

    const addressRows = Math.max(leftLines.length, rightLines.length);
    for (let i = 0; i < addressRows; i += 1) {
      if (leftLines[i]) {
        commands.push(`BT /F1 9 Tf ${margin} ${y - i * 13} Td (${pdfText(leftLines[i])}) Tj ET`);
      }
      if (rightLines[i]) {
        commands.push(`BT /F1 9 Tf 320 ${y - i * 13} Td (${pdfText(rightLines[i])}) Tj ET`);
      }
    }
    y -= addressRows * 13 + 28;

    commands.push("0.10 0.15 0.23 rg");
    commands.push(`${margin} ${y - 22} 507 24 re f`);
    commands.push("1 1 1 rg");
    commands.push(`BT /F2 9 Tf ${margin + 8} ${y - 14} Td (DESCRIPTION) Tj ET`);
    commands.push(`BT /F2 9 Tf 390 ${y - 14} Td (QTY) Tj ET`);
    commands.push(`BT /F2 9 Tf 440 ${y - 14} Td (PRICE) Tj ET`);
    commands.push(`BT /F2 9 Tf 501 ${y - 14} Td (TOTAL) Tj ET`);
    y -= 34;

    items.forEach((item) => {
      const amount = item.quantity * item.price;
      commands.push("0.82 0.86 0.91 RG");
      commands.push(`${margin} ${y - 3} 507 0.5 re f`);
      commands.push("0.10 0.15 0.23 rg");

      const descriptionLines = wrapText(item.description || "Untitled item", 42);
      descriptionLines.forEach((line, index) => {
        commands.push(`BT /F1 9 Tf ${margin + 8} ${y - 15 - index * 11} Td (${pdfText(line)}) Tj ET`);
      });
      commands.push(`BT /F1 9 Tf 390 ${y - 15} Td (${pdfText(formatNumber(item.quantity))}) Tj ET`);
      commands.push(`BT /F1 9 Tf 440 ${y - 15} Td (${pdfText(formatCurrency(item.price))}) Tj ET`);
      commands.push(`BT /F1 9 Tf 501 ${y - 15} Td (${pdfText(formatCurrency(amount))}) Tj ET`);
      y -= 38 + Math.max(0, descriptionLines.length - 1) * 11;
    });

    y -= 8;
    commands.push("0.82 0.86 0.91 RG");
    commands.push(`${margin} ${y} 507 0.5 re f`);
    y -= 24;

    const totalsLines = [
      ["Subtotal", formatCurrency(totals.subtotal)],
      ...(totals.discount > 0 ? [["Discount", `-${formatCurrency(totals.discount)}`]] : []),
      ...(totals.tax > 0 ? [[`Tax (${calc.toAmount(data.taxRate)}%)`, formatCurrency(totals.tax)]] : []),
      ["Total", formatCurrency(totals.total)]
    ];

    totalsLines.forEach((entry, index) => {
      const isTotal = index === totalsLines.length - 1;
      if (isTotal) {
        commands.push("0.10 0.15 0.23 rg");
        commands.push(`400 ${y - 11} 107 30 re f`);
        commands.push("1 1 1 rg");
        commands.push(`BT /F2 10 Tf 408 ${y + 1} Td (${pdfText(entry[0])}) Tj ET`);
        commands.push(`BT /F2 11 Tf 460 ${y + 1} Td (${pdfText(entry[1])}) Tj ET`);
      } else {
        commands.push("0.10 0.15 0.23 rg");
        commands.push(`BT /F1 9 Tf 400 ${y + 1} Td (${pdfText(entry[0])}) Tj ET`);
        commands.push(`BT /F1 9 Tf 460 ${y + 1} Td (${pdfText(entry[1])}) Tj ET`);
      }
      y -= isTotal ? 42 : 22;
    });

    y -= 8;
    commands.push("0.10 0.15 0.23 rg");
    commands.push(`BT /F2 9 Tf ${margin} ${y} Td (NOTES) Tj ET`);
    y -= 16;
    const noteLines = wrapText(data.notes || "Thank you for your business.", 74);
    noteLines.forEach((line, index) => {
      commands.push(`BT /F1 9 Tf ${margin} ${y - index * 12} Td (${pdfText(line)}) Tj ET`);
    });

    const stream = commands.join("\n");
    const objects = [];
    objects.push("<< /Type /Catalog /Pages 2 0 R >>");
    objects.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`);
    objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i < offsets.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
    pdf += `startxref\n${xrefOffset}\n%%EOF`;

    const blob = new Blob([pdf], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeNumber = (data.invoiceNumber || "invoice").replace(/[^a-z0-9_-]+/gi, "-");
    link.href = url;
    link.download = `${safeNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.getElementById("addItemButton").addEventListener("click", () => addItem());
  itemRows.addEventListener("input", updateInvoice);
  itemRows.addEventListener("click", (event) => {
    const button = event.target.closest(".remove-item");
    if (!button) return;
    if (itemRows.querySelectorAll(".item-row").length === 1) {
      window.alert("Keep at least one item row.");
      return;
    }
    button.closest(".item-row").remove();
    updateInvoice();
  });

  document.getElementById("invoiceForm").addEventListener("input", updateInvoice);
  document.getElementById("invoiceForm").addEventListener("change", updateInvoice);
  document.getElementById("resetButton").addEventListener("click", resetInvoice);
  document.getElementById("printButton").addEventListener("click", () => window.print());
  document.getElementById("downloadButton").addEventListener("click", downloadPdf);

  setInitialDates();
  if (!loadDraft()) {
    addItem({ description: "", quantity: 1, price: 0 });
  }
  updateInvoice();
})();
