(function (root) {
  "use strict";

  function toAmount(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function calculateInvoice(items, taxRate, discountRate) {
    const safeTaxRate = Math.max(0, Math.min(100, toAmount(taxRate)));
    const safeDiscountRate = Math.max(0, Math.min(100, toAmount(discountRate)));

    const subtotal = items.reduce((sum, item) => {
      const quantity = Math.max(0, toAmount(item.quantity));
      const price = Math.max(0, toAmount(item.price));
      return sum + quantity * price;
    }, 0);

    const discount = subtotal * (safeDiscountRate / 100);
    const discountedSubtotal = subtotal - discount;
    const tax = discountedSubtotal * (safeTaxRate / 100);
    const total = discountedSubtotal + tax;

    return {
      subtotal: roundMoney(subtotal),
      discount: roundMoney(discount),
      tax: roundMoney(tax),
      total: roundMoney(total)
    };
  }

  function roundMoney(value) {
    return Math.round((toAmount(value) + Number.EPSILON) * 100) / 100;
  }

  root.InvoiceCalc = {
    calculateInvoice,
    roundMoney,
    toAmount
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.InvoiceCalc;
  }
})(typeof window !== "undefined" ? window : globalThis);
