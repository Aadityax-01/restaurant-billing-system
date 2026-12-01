/**
 * Spice & Ember Bistro — Restaurant Billing System
 * Pure Vanilla JavaScript POS Controller
 *
 * Implements menu rendering, search & category filtering, cart management,
 * automatic discount & GST calculations, customer validation, simulated payment,
 * receipt-ready invoice generation/printing/downloading, and localStorage history.
 */

'use strict';

/* ==========================================================================
   1. Application Data & State
   ========================================================================== */

const STORAGE_KEY = 'spice_ember_order_history_v1';

/** Complete menu dataset spanning all 7 required categories */
const MENU_ITEMS = [
  // 1. Starters
  { id: 1, name: 'Paneer Tikka', category: 'Starters', price: 180, image: 'assets/images/paneer-tikka.svg' },
  { id: 2, name: 'Crispy Corn', category: 'Starters', price: 140, image: 'assets/images/crispy-corn.svg' },
  { id: 3, name: 'Hara Bhara Kabab', category: 'Starters', price: 160, image: 'assets/images/hara-bhara-kabab.svg' },

  // 2. Main Course
  { id: 4, name: 'Butter Paneer', category: 'Main Course', price: 220, image: 'assets/images/butter-paneer.svg' },
  { id: 5, name: 'Dal Makhani', category: 'Main Course', price: 190, image: 'assets/images/dal-makhani.svg' },
  { id: 6, name: 'Kadai Mushroom', category: 'Main Course', price: 210, image: 'assets/images/kadai-mushroom.svg' },

  // 3. Indian Food
  { id: 7, name: 'Masala Dosa', category: 'Indian Food', price: 100, image: 'assets/images/masala-dosa.svg' },
  { id: 8, name: 'Veg Biryani', category: 'Indian Food', price: 180, image: 'assets/images/veg-biryani.svg' },
  { id: 9, name: 'Chole Bhature', category: 'Indian Food', price: 140, image: 'assets/images/chole-bhature.svg' },

  // 4. Chinese Food
  { id: 10, name: 'Veg Manchurian', category: 'Chinese Food', price: 150, image: 'assets/images/veg-manchurian.svg' },
  { id: 11, name: 'Hakka Noodles', category: 'Chinese Food', price: 160, image: 'assets/images/hakka-noodles.svg' },
  { id: 12, name: 'Schezwan Fried Rice', category: 'Chinese Food', price: 170, image: 'assets/images/schezwan-fried-rice.svg' },

  // 5. Fast Food
  { id: 13, name: 'Cheese Pizza', category: 'Fast Food', price: 250, image: 'assets/images/cheese-pizza.svg' },
  { id: 14, name: 'Veg Burger', category: 'Fast Food', price: 120, image: 'assets/images/veg-burger.svg' },
  { id: 15, name: 'Loaded French Fries', category: 'Fast Food', price: 110, image: 'assets/images/french-fries.svg' },

  // 6. Beverages
  { id: 16, name: 'Cold Coffee', category: 'Beverages', price: 100, image: 'assets/images/cold-coffee.svg' },
  { id: 17, name: 'Masala Chai', category: 'Beverages', price: 40, image: 'assets/images/masala-chai.svg' },
  { id: 18, name: 'Fresh Lime Soda', category: 'Beverages', price: 70, image: 'assets/images/fresh-lime-soda.svg' },

  // 7. Desserts
  { id: 19, name: 'Gulab Jamun', category: 'Desserts', price: 60, image: 'assets/images/gulab-jamun.svg' },
  { id: 20, name: 'Sizzling Brownie', category: 'Desserts', price: 140, image: 'assets/images/sizzling-brownie.svg' }
];

const state = {
  cart: [],
  activeCategory: 'All',
  searchQuery: '',
  discountRate: 0,
  gstRate: 5,
  paymentMethod: 'Cash',
  currentInvoice: null,
  orderHistory: []
};

/* ==========================================================================
   2. Utility Helpers
   ========================================================================== */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatCurrency(amount) {
  return inrFormatter.format(Number(amount) || 0);
}

function roundTwo(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text ?? '');
  return div.innerHTML;
}

function getLocalDateTimeInputValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function formatReadableDateTime(isoOrInput) {
  const parsed = isoOrInput ? new Date(isoOrInput) : new Date();
  if (Number.isNaN(parsed.getTime())) return String(isoOrInput || '-');
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function generateNextOrderNumber() {
  const nextNum = 1001 + state.orderHistory.length;
  return `ORD-${nextNum}`;
}

function generateInvoiceNumber() {
  const year = new Date().getFullYear();
  const nextSeq = String(state.orderHistory.length + 1).padStart(4, '0');
  return `INV-${year}-${nextSeq}`;
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'toast-error' : type === 'success' ? 'toast-success' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

/* ==========================================================================
   3. Navigation & Live Clock
   ========================================================================== */

const SECTION_TITLES = {
  dashboardSection: 'Dashboard',
  menuSection: 'Food Menu & POS',
  billingSection: 'Order & Billing',
  invoiceSection: 'Invoice Preview',
  historySection: 'Order History'
};

function switchSection(sectionId) {
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === sectionId);
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.section === sectionId);
  });

  const titleEl = document.getElementById('pageTitle');
  if (titleEl) {
    titleEl.textContent = SECTION_TITLES[sectionId] || 'Restaurant POS';
  }

  closeMobileSidebar();
}

function openMobileSidebar() {
  document.getElementById('sidebar')?.classList.add('open');
  document.getElementById('sidebarBackdrop')?.classList.add('show');
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('show');
}

function updateLiveClock() {
  const clockEl = document.getElementById('liveClock');
  if (!clockEl) return;
  const now = new Date();
  clockEl.textContent = now.toLocaleString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}

/* ==========================================================================
   4. Menu Rendering, Filtering & Searching
   ========================================================================== */

/**
 * Renders food item cards into the menu grid based on provided items list.
 * @param {Array} itemsToRender - Array of food objects to display.
 */
function displayMenu(itemsToRender = getFilteredMenuItems()) {
  const grid = document.getElementById('menuGrid');
  if (!grid) return;

  if (!itemsToRender.length) {
    grid.innerHTML = `
      <div class="empty-menu-state">
        <h3>No matching dishes found</h3>
        <p>Try clearing your search text or selecting "All Items".</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = itemsToRender
    .map((item) => {
      const inCart = state.cart.find((c) => c.id === item.id);
      const btnText = inCart ? `Add More (${inCart.quantity})` : '+ Add to Cart';

      return `
        <article class="food-card">
          <div class="food-img-wrap">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy" />
            <span class="food-category-badge">${escapeHtml(item.category)}</span>
            <span class="veg-mark" title="Vegetarian"></span>
          </div>
          <div class="food-card-body">
            <h3 class="food-name">${escapeHtml(item.name)}</h3>
            <p class="food-cat-label">${escapeHtml(item.category)}</p>
            <div class="food-card-footer">
              <span class="food-price">${formatCurrency(item.price)}</span>
              <button class="btn btn-primary btn-sm add-cart-btn" type="button" data-id="${item.id}">
                ${btnText}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function getFilteredMenuItems() {
  return MENU_ITEMS.filter((item) => {
    const matchesCategory = state.activeCategory === 'All' || item.category === state.activeCategory;
    const query = state.searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });
}

/**
 * Filters menu cards by the chosen food category.
 * @param {string} category - Category name or 'All'.
 */
function filterMenu(category) {
  state.activeCategory = category || 'All';

  document.querySelectorAll('#categoryFilters .chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.category === state.activeCategory);
  });

  displayMenu(getFilteredMenuItems());
}

/**
 * Searches food items dynamically by name or category keyword.
 * @param {string} query - Search input string.
 */
function searchFood(query) {
  state.searchQuery = query || '';
  displayMenu(getFilteredMenuItems());
}

/* ==========================================================================
   5. Shopping Cart & Order Management
   ========================================================================== */

/**
 * Adds a food item to the cart or increments its quantity if already present.
 * @param {number} itemId - ID of the menu item.
 */
function addToCart(itemId) {
  const menuItem = MENU_ITEMS.find((item) => item.id === Number(itemId));
  if (!menuItem) return;

  const existing = state.cart.find((item) => item.id === menuItem.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({
      id: menuItem.id,
      name: menuItem.name,
      category: menuItem.category,
      price: menuItem.price,
      quantity: 1
    });
  }

  refreshCartAndBillingUI();
  showToast(`${menuItem.name} added to cart`, 'success');
}

/**
 * Updates the quantity of an item in the cart by delta (+1 / -1) or absolute value.
 * Removes the item if quantity reaches 0 or below.
 * @param {number} itemId - ID of the cart item.
 * @param {number} delta - Change in quantity (+1 or -1).
 */
function updateQuantity(itemId, delta) {
  const index = state.cart.findIndex((item) => item.id === Number(itemId));
  if (index === -1) return;

  state.cart[index].quantity += delta;
  if (state.cart[index].quantity <= 0) {
    const removedName = state.cart[index].name;
    state.cart.splice(index, 1);
    showToast(`${removedName} removed from cart`);
  }

  refreshCartAndBillingUI();
}

/**
 * Removes an item completely from the shopping cart.
 * @param {number} itemId - ID of the cart item to remove.
 */
function removeFromCart(itemId) {
  const item = state.cart.find((c) => c.id === Number(itemId));
  state.cart = state.cart.filter((c) => c.id !== Number(itemId));
  refreshCartAndBillingUI();
  if (item) {
    showToast(`${item.name} removed from cart`);
  }
}

function renderCartViews() {
  const fullCartEl = document.getElementById('cartContainer');
  const miniCartEl = document.getElementById('miniCartItems');

  if (fullCartEl) {
    if (!state.cart.length) {
      fullCartEl.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon" aria-hidden="true">&#128722;</div>
          <h4>Your order cart is empty</h4>
          <p>Select dishes from the Food Menu to begin billing.</p>
        </div>
      `;
    } else {
      fullCartEl.innerHTML = `
        <div class="table-responsive">
          <table class="cart-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Unit Price</th>
                <th>Quantity</th>
                <th>Total</th>
                <th>Remove</th>
              </tr>
            </thead>
            <tbody>
              ${state.cart
                .map(
                  (item) => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(item.name)}</strong><br />
                      <small style="color: var(--brown-500);">${escapeHtml(item.category)}</small>
                    </td>
                    <td>${formatCurrency(item.price)}</td>
                    <td>
                      <div class="qty-stepper">
                        <button class="qty-btn qty-dec" type="button" data-id="${item.id}" aria-label="Decrease quantity">-</button>
                        <span class="qty-val">${item.quantity}</span>
                        <button class="qty-btn qty-inc" type="button" data-id="${item.id}" aria-label="Increase quantity">+</button>
                      </div>
                    </td>
                    <td><strong>${formatCurrency(item.price * item.quantity)}</strong></td>
                    <td>
                      <button class="remove-item-btn" type="button" data-id="${item.id}" aria-label="Remove ${escapeHtml(item.name)}">
                        &#10005;
                      </button>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }
  }

  if (miniCartEl) {
    if (!state.cart.length) {
      miniCartEl.innerHTML = `
        <div class="cart-empty" style="padding: 1.5rem 0.75rem;">
          <p>No items selected yet.</p>
        </div>
      `;
    } else {
      miniCartEl.innerHTML = state.cart
        .map(
          (item) => `
          <div class="mini-cart-item">
            <div class="mini-item-info">
              <div class="mini-item-name">${escapeHtml(item.name)}</div>
              <div class="mini-item-price">${formatCurrency(item.price)} &times; ${item.quantity} = <strong>${formatCurrency(item.price * item.quantity)}</strong></div>
            </div>
            <div class="qty-stepper">
              <button class="qty-btn qty-dec" type="button" data-id="${item.id}" aria-label="Decrease quantity">-</button>
              <span class="qty-val">${item.quantity}</span>
              <button class="qty-btn qty-inc" type="button" data-id="${item.id}" aria-label="Increase quantity">+</button>
            </div>
          </div>
        `
        )
        .join('');
    }
  }
}

/* ==========================================================================
   6. Billing Calculations (Subtotal, Discount, Taxable, GST, Grand Total)
   ========================================================================== */

/**
 * Calculates the sum of (price * quantity) for all items in the cart.
 * @returns {number} Subtotal in INR.
 */
function calculateSubtotal() {
  const raw = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return roundTwo(raw);
}

/**
 * Calculates the discount amount based on subtotal and current discount percentage.
 * @param {number} [subtotal=calculateSubtotal()] - Order subtotal.
 * @param {number} [discountRate=state.discountRate] - Discount percentage (0-100).
 * @returns {number} Discount amount in INR.
 */
function calculateDiscount(subtotal = calculateSubtotal(), discountRate = state.discountRate) {
  const safeRate = Math.min(100, Math.max(0, Number(discountRate) || 0));
  return roundTwo((subtotal * safeRate) / 100);
}

/**
 * Calculates GST on the taxable amount (Subtotal - Discount).
 * @param {number} [taxableAmount] - Subtotal minus discount.
 * @param {number} [gstRate=state.gstRate] - GST percentage.
 * @returns {number} GST amount in INR.
 */
function calculateGST(taxableAmount, gstRate = state.gstRate) {
  const base =
    typeof taxableAmount === 'number'
      ? taxableAmount
      : roundTwo(calculateSubtotal() - calculateDiscount());
  const safeGst = Math.max(0, Number(gstRate) || 0);
  return roundTwo((base * safeGst) / 100);
}

/**
 * Calculates the final payable Grand Total: (Subtotal - Discount) + GST.
 * @returns {{subtotal:number, discount:number, taxableAmount:number, gst:number, grandTotal:number}}
 */
function calculateGrandTotal() {
  const subtotal = calculateSubtotal();
  const discount = calculateDiscount(subtotal, state.discountRate);
  const taxableAmount = roundTwo(Math.max(0, subtotal - discount));
  const gst = calculateGST(taxableAmount, state.gstRate);
  const grandTotal = roundTwo(taxableAmount + gst);

  return {
    subtotal,
    discount,
    taxableAmount,
    gst,
    grandTotal
  };
}

function updateBillingDisplay() {
  const totals = calculateGrandTotal();
  const totalItemCount = state.cart.reduce((count, item) => count + item.quantity, 0);

  // Billing section breakdown
  document.getElementById('billSubtotal').textContent = formatCurrency(totals.subtotal);
  document.getElementById('billDiscountPct').textContent = state.discountRate;
  document.getElementById('billDiscountAmt').textContent = `- ${formatCurrency(totals.discount)}`;
  document.getElementById('billTaxableAmt').textContent = formatCurrency(totals.taxableAmount);
  document.getElementById('billGstPct').textContent = state.gstRate;
  document.getElementById('billGstAmt').textContent = `+ ${formatCurrency(totals.gst)}`;
  document.getElementById('billGrandTotal').textContent = formatCurrency(totals.grandTotal);

  // Mini cart & topbar/sidebar badges
  document.getElementById('miniSubtotal').textContent = formatCurrency(totals.subtotal);
  document.getElementById('miniGrandTotal').textContent = formatCurrency(totals.grandTotal);
  document.getElementById('topbarCartCount').textContent = totalItemCount;
  document.getElementById('topbarCartTotal').textContent = formatCurrency(totals.grandTotal);

  const navBadge = document.getElementById('navCartBadge');
  if (navBadge) {
    navBadge.textContent = totalItemCount;
    navBadge.hidden = totalItemCount === 0;
  }

  // Dashboard active cart KPI
  document.getElementById('kpiActiveCart').textContent = formatCurrency(totals.grandTotal);
  document.getElementById('kpiActiveItems').textContent = `${totalItemCount} item${totalItemCount === 1 ? '' : 's'} selected`;
}

function refreshCartAndBillingUI() {
  renderCartViews();
  updateBillingDisplay();
  displayMenu(getFilteredMenuItems());
}

/* ==========================================================================
   7. Customer Validation, Invoice Generation, Print & Download
   ========================================================================== */

function clearFormErrors() {
  const fields = ['customerName', 'customerMobile', 'tableNumber', 'orderNumber', 'orderDateTime'];
  fields.forEach((field) => {
    document.getElementById(field)?.classList.remove('input-error');
    const errEl = document.getElementById(`${field}Error`);
    if (errEl) errEl.textContent = '';
  });
}

function setFieldError(fieldId, message) {
  document.getElementById(fieldId)?.classList.add('input-error');
  const errEl = document.getElementById(`${fieldId}Error`);
  if (errEl) errEl.textContent = message;
}

function validateCustomerDetails() {
  clearFormErrors();
  let isValid = true;

  const customerName = document.getElementById('customerName').value.trim();
  const customerMobile = document.getElementById('customerMobile').value.trim();
  const tableNumber = document.getElementById('tableNumber').value.trim();
  const orderNumber = document.getElementById('orderNumber').value.trim();
  const orderDateTime = document.getElementById('orderDateTime').value.trim();

  if (customerName.length < 2) {
    setFieldError('customerName', 'Please enter customer name (min 2 characters).');
    isValid = false;
  }

  if (!/^\d{10}$/.test(customerMobile)) {
    setFieldError('customerMobile', 'Enter a valid 10-digit mobile number.');
    isValid = false;
  }

  if (!tableNumber) {
    setFieldError('tableNumber', 'Please select a table or Takeaway.');
    isValid = false;
  }

  if (!orderNumber) {
    setFieldError('orderNumber', 'Order number is required.');
    isValid = false;
  }

  if (!orderDateTime) {
    setFieldError('orderDateTime', 'Please select order date and time.');
    isValid = false;
  }

  return {
    isValid,
    details: {
      customerName,
      customerMobile,
      tableNumber,
      orderNumber,
      orderDateTime
    }
  };
}

/**
 * Validates cart & customer form, confirms simulated payment, generates the
 * customer invoice object, persists order history, and displays the receipt.
 */
function generateInvoice() {
  if (!state.cart.length) {
    showToast('Your cart is empty! Add food items before generating a bill.', 'error');
    switchSection('menuSection');
    return;
  }

  const { isValid, details } = validateCustomerDetails();
  if (!isValid) {
    showToast('Please fix the highlighted customer form errors.', 'error');
    return;
  }

  const totals = calculateGrandTotal();
  const selectedPaymentEl = document.querySelector('input[name="paymentMethod"]:checked');
  const paymentMethod = selectedPaymentEl ? selectedPaymentEl.value : state.paymentMethod;

  const invoiceRecord = {
    invoiceNumber: generateInvoiceNumber(),
    orderNumber: details.orderNumber,
    customerName: details.customerName,
    customerMobile: details.customerMobile,
    tableNumber: details.tableNumber,
    orderDateTime: details.orderDateTime,
    createdAtIso: new Date().toISOString(),
    items: state.cart.map((item) => ({ ...item, total: roundTwo(item.price * item.quantity) })),
    subtotal: totals.subtotal,
    discountRate: state.discountRate,
    discountAmount: totals.discount,
    taxableAmount: totals.taxableAmount,
    gstRate: state.gstRate,
    gstAmount: totals.gst,
    grandTotal: totals.grandTotal,
    paymentMethod
  };

  // Show simulated payment confirmation message
  const confirmBox = document.getElementById('paymentConfirmation');
  const confirmText = document.getElementById('paymentConfirmText');
  if (confirmBox && confirmText) {
    confirmText.textContent = `${formatCurrency(invoiceRecord.grandTotal)} received via ${paymentMethod} for ${invoiceRecord.customerName} (${invoiceRecord.invoiceNumber}). Note: Simulated payment for academic demonstration.`;
    confirmBox.hidden = false;
  }

  state.currentInvoice = invoiceRecord;
  saveOrderHistory(invoiceRecord);
  renderInvoicePaper(invoiceRecord);
  displayOrderHistory();
  updateDashboardStats();

  showToast(`Bill ${invoiceRecord.invoiceNumber} generated successfully!`, 'success');
  switchSection('invoiceSection');
}

function renderInvoicePaper(invoice) {
  const emptyState = document.getElementById('invoiceEmptyState');
  const paper = document.getElementById('invoicePaper');
  if (!invoice || !paper) return;

  if (emptyState) emptyState.hidden = true;
  paper.hidden = false;

  document.getElementById('invNumber').textContent = invoice.invoiceNumber;
  document.getElementById('invOrderNumber').textContent = invoice.orderNumber;
  document.getElementById('invDateTime').textContent = formatReadableDateTime(invoice.orderDateTime);
  document.getElementById('invCustomerName').textContent = invoice.customerName;
  document.getElementById('invCustomerMobile').textContent = invoice.customerMobile;
  document.getElementById('invTableNumber').textContent = invoice.tableNumber;

  document.getElementById('invItemsBody').innerHTML = invoice.items
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.name)}</td>
        <td class="num">${item.quantity}</td>
        <td class="num">${formatCurrency(item.price)}</td>
        <td class="num">${formatCurrency(item.total)}</td>
      </tr>
    `
    )
    .join('');

  document.getElementById('invSubtotal').textContent = formatCurrency(invoice.subtotal);
  document.getElementById('invDiscountPct').textContent = invoice.discountRate;
  document.getElementById('invDiscountAmt').textContent = `- ${formatCurrency(invoice.discountAmount)}`;
  document.getElementById('invTaxableAmt').textContent = formatCurrency(invoice.taxableAmount);
  document.getElementById('invGstPct').textContent = invoice.gstRate;
  document.getElementById('invGstAmt').textContent = `+ ${formatCurrency(invoice.gstAmount)}`;
  document.getElementById('invGrandTotal').textContent = formatCurrency(invoice.grandTotal);
  document.getElementById('invPaymentMethod').textContent = invoice.paymentMethod;
}

/**
 * Triggers browser print dialog formatted with the receipt-style print stylesheet.
 */
function printInvoice() {
  if (!state.currentInvoice) {
    showToast('Please generate an invoice first before printing.', 'error');
    return;
  }
  switchSection('invoiceSection');
  window.print();
}

function downloadInvoice() {
  if (!state.currentInvoice) {
    showToast('Please generate an invoice first before downloading.', 'error');
    return;
  }

  const inv = state.currentInvoice;
  const rowsHtml = inv.items
    .map(
      (item) => `
      <tr>
        <td style="padding:6px 0;border-bottom:1px dotted #ccc;">${escapeHtml(item.name)}</td>
        <td style="padding:6px 0;border-bottom:1px dotted #ccc;text-align:right;">${item.quantity}</td>
        <td style="padding:6px 0;border-bottom:1px dotted #ccc;text-align:right;">${formatCurrency(item.price)}</td>
        <td style="padding:6px 0;border-bottom:1px dotted #ccc;text-align:right;">${formatCurrency(item.total)}</td>
      </tr>
    `
    )
    .join('');

  const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(inv.invoiceNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #faf5ef; padding: 24px; color: #2b1810; }
    .receipt { max-width: 440px; margin: 0 auto; background: #fff; border: 1px solid #e5d5c3; padding: 24px; border-radius: 10px; }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #bfa28e; margin: 14px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; border-bottom: 1px solid #d9c4b0; padding-bottom: 6px; font-size: 12px; }
    .num { text-align: right; }
    .row { display: flex; justify-content: space-between; font-size: 14px; margin: 4px 0; }
    .grand { font-weight: bold; font-size: 17px; border-top: 1px solid #2b1810; padding-top: 8px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <h2 style="margin:0;">SPICE &amp; EMBER BISTRO</h2>
      <p style="margin:4px 0;font-size:12px;color:#7c523d;">42 Heritage Food Street, Connaught Place, New Delhi - 110001</p>
      <p style="margin:2px 0;font-size:12px;color:#7c523d;">GSTIN: 07AABCS1429B1Z5 | Ph: +91 98110 24567</p>
      <strong>TAX INVOICE</strong>
    </div>
    <div class="divider"></div>
    <p style="font-size:13px;margin:3px 0;"><strong>Invoice No:</strong> ${escapeHtml(inv.invoiceNumber)} &nbsp;|&nbsp; <strong>Order:</strong> ${escapeHtml(inv.orderNumber)}</p>
    <p style="font-size:13px;margin:3px 0;"><strong>Customer:</strong> ${escapeHtml(inv.customerName)} (${escapeHtml(inv.customerMobile)})</p>
    <p style="font-size:13px;margin:3px 0;"><strong>Table:</strong> ${escapeHtml(inv.tableNumber)} &nbsp;|&nbsp; <strong>Date:</strong> ${escapeHtml(formatReadableDateTime(inv.orderDateTime))}</p>
    <div class="divider"></div>
    <table>
      <thead>
        <tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Total</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="divider"></div>
    <div class="row"><span>Subtotal</span><span>${formatCurrency(inv.subtotal)}</span></div>
    <div class="row"><span>Discount (${inv.discountRate}%)</span><span>- ${formatCurrency(inv.discountAmount)}</span></div>
    <div class="row"><span>Taxable Amount</span><span>${formatCurrency(inv.taxableAmount)}</span></div>
    <div class="row"><span>GST (${inv.gstRate}%)</span><span>+ ${formatCurrency(inv.gstAmount)}</span></div>
    <div class="row grand"><span>Final Payable Amount</span><span>${formatCurrency(inv.grandTotal)}</span></div>
    <div class="divider"></div>
    <p style="font-size:13px;"><strong>Payment Method:</strong> ${escapeHtml(inv.paymentMethod)} (PAID - Simulated Demo)</p>
    <p class="center" style="font-size:13px;margin-top:16px;"><strong>Thank you for dining with Spice &amp; Ember Bistro!</strong></p>
  </div>
</body>
</html>`;

  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${inv.invoiceNumber}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast(`Downloaded ${inv.invoiceNumber}.html`, 'success');
}

/* ==========================================================================
   8. Order History (localStorage Persistence) & Dashboard KPIs
   ========================================================================== */

function loadOrderHistoryFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    state.orderHistory = Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to parse order history from localStorage:', err);
    state.orderHistory = [];
  }
}

/**
 * Saves a completed invoice into state.orderHistory and persists it to localStorage.
 * @param {Object} orderRecord - Completed invoice record.
 */
function saveOrderHistory(orderRecord) {
  if (!orderRecord) return;
  state.orderHistory.unshift(orderRecord);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.orderHistory));
  } catch (err) {
    console.error('Failed to save order history:', err);
    showToast('Could not save order to localStorage.', 'error');
  }
}

/**
 * Displays saved orders in the Order History table and Dashboard Recent Transactions.
 * @param {string} [searchTerm=''] - Optional filter query for invoice or customer name.
 */
function displayOrderHistory(searchTerm = '') {
  const historyBody = document.getElementById('orderHistoryBody');
  const recentBody = document.getElementById('recentTransactionsBody');
  const query = searchTerm.trim().toLowerCase();

  const filtered = state.orderHistory.filter((order) => {
    if (!query) return true;
    return (
      order.invoiceNumber.toLowerCase().includes(query) ||
      order.customerName.toLowerCase().includes(query) ||
      order.tableNumber.toLowerCase().includes(query)
    );
  });

  if (historyBody) {
    if (!filtered.length) {
      historyBody.innerHTML = `
        <tr>
          <td colspan="8" class="empty-table-cell">No matching saved orders found in localStorage.</td>
        </tr>
      `;
    } else {
      historyBody.innerHTML = filtered
        .map((order) => {
          const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
          return `
            <tr>
              <td><strong>${escapeHtml(order.invoiceNumber)}</strong></td>
              <td>${escapeHtml(order.customerName)}<br /><small style="color:var(--brown-500);">${escapeHtml(order.customerMobile)}</small></td>
              <td>${escapeHtml(order.tableNumber)}</td>
              <td>${escapeHtml(formatReadableDateTime(order.orderDateTime))}</td>
              <td>${itemCount} item${itemCount === 1 ? '' : 's'}</td>
              <td><span class="badge-pay">${escapeHtml(order.paymentMethod)}</span></td>
              <td><strong>${formatCurrency(order.grandTotal)}</strong></td>
              <td>
                <button class="btn btn-outline btn-sm view-invoice-btn" type="button" data-invoice="${escapeHtml(order.invoiceNumber)}">
                  View Bill
                </button>
              </td>
            </tr>
          `;
        })
        .join('');
    }
  }

  if (recentBody) {
    const recentFive = state.orderHistory.slice(0, 5);
    if (!recentFive.length) {
      recentBody.innerHTML = `
        <tr>
          <td colspan="7" class="empty-table-cell">No orders placed yet. Click "Start New Order" to create a bill.</td>
        </tr>
      `;
    } else {
      recentBody.innerHTML = recentFive
        .map(
          (order) => `
          <tr>
            <td><strong>${escapeHtml(order.invoiceNumber)}</strong></td>
            <td>${escapeHtml(order.customerName)}</td>
            <td>${escapeHtml(order.tableNumber)}</td>
            <td>${escapeHtml(formatReadableDateTime(order.orderDateTime))}</td>
            <td><span class="badge-pay">${escapeHtml(order.paymentMethod)}</span></td>
            <td><strong>${formatCurrency(order.grandTotal)}</strong></td>
            <td>
              <button class="btn btn-outline btn-sm view-invoice-btn" type="button" data-invoice="${escapeHtml(order.invoiceNumber)}">
                Receipt
              </button>
            </td>
          </tr>
        `
        )
        .join('');
    }
  }
}

function updateDashboardStats() {
  document.getElementById('kpiMenuCount').textContent = MENU_ITEMS.length;
  document.getElementById('kpiTotalOrders').textContent = state.orderHistory.length;

  const todayStr = new Date().toDateString();
  const todaysOrders = state.orderHistory.filter((order) => {
    const d = new Date(order.orderDateTime || order.createdAtIso);
    return !Number.isNaN(d.getTime()) && d.toDateString() === todayStr;
  });

  const todaysSales = todaysOrders.reduce((sum, order) => sum + Number(order.grandTotal || 0), 0);
  document.getElementById('kpiTodaySales').textContent = formatCurrency(todaysSales);
  document.getElementById('kpiTodayCount').textContent = `${todaysOrders.length} order${todaysOrders.length === 1 ? '' : 's'} billed today`;
}

function viewHistoricalInvoice(invoiceNumber) {
  const found = state.orderHistory.find((o) => o.invoiceNumber === invoiceNumber);
  if (!found) return;
  state.currentInvoice = found;
  renderInvoicePaper(found);
  switchSection('invoiceSection');
}

/* ==========================================================================
   9. Reset Order / Start New Order
   ========================================================================== */

/**
 * Resets the active cart, discount, customer form, and payment banner for a fresh order.
 */
function resetOrder() {
  state.cart = [];
  state.discountRate = 0;
  state.gstRate = 5;
  state.paymentMethod = 'Cash';

  const discountInput = document.getElementById('discountInput');
  if (discountInput) discountInput.value = '0';

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.discount === '0');
  });

  const gstSelect = document.getElementById('gstSelect');
  if (gstSelect) gstSelect.value = '5';

  const form = document.getElementById('customerForm');
  if (form) form.reset();
  clearFormErrors();

  // Populate next Order Number and current Date & Time
  const orderNumStr = generateNextOrderNumber();
  document.getElementById('orderNumber').value = orderNumStr;
  document.getElementById('miniOrderNumber').textContent = `Order #${orderNumStr}`;
  document.getElementById('orderDateTime').value = getLocalDateTimeInputValue();

  // Reset payment selection to Cash
  document.querySelectorAll('.payment-option').forEach((label) => {
    const radio = label.querySelector('input[type="radio"]');
    const isCash = radio && radio.value === 'Cash';
    if (radio) radio.checked = isCash;
    label.classList.toggle('selected', isCash);
  });

  const confirmBox = document.getElementById('paymentConfirmation');
  if (confirmBox) confirmBox.hidden = true;

  refreshCartAndBillingUI();
}

/* ==========================================================================
   10. Event Binding & Initialization
   ========================================================================== */

function bindEvents() {
  // Sidebar & top navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.dataset.section));
  });

  document.getElementById('openSidebarBtn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('closeSidebarBtn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

  // Quick shortcuts to Menu / Billing / History
  const goNewOrder = () => {
    resetOrder();
    switchSection('menuSection');
    showToast('Ready for a new order!');
  };

  document.getElementById('sidebarNewOrderBtn')?.addEventListener('click', goNewOrder);
  document.getElementById('topbarNewOrderBtn')?.addEventListener('click', goNewOrder);
  document.getElementById('dashNewOrderBtn')?.addEventListener('click', () => switchSection('menuSection'));
  document.getElementById('dashViewHistoryBtn')?.addEventListener('click', () => switchSection('historySection'));
  document.getElementById('dashAllHistoryBtn')?.addEventListener('click', () => switchSection('historySection'));
  document.getElementById('quickCartBtn')?.addEventListener('click', () => switchSection('billingSection'));
  document.getElementById('proceedToBillingBtn')?.addEventListener('click', () => switchSection('billingSection'));
  document.getElementById('addMoreItemsBtn')?.addEventListener('click', () => switchSection('menuSection'));
  document.getElementById('goToMenuFromInvoiceBtn')?.addEventListener('click', () => switchSection('menuSection'));
  document.getElementById('invoiceBackBtn')?.addEventListener('click', () => switchSection('billingSection'));

  // Search & Category filters
  document.getElementById('foodSearchInput')?.addEventListener('input', (e) => searchFood(e.target.value));
  document.getElementById('categoryFilters')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) filterMenu(chip.dataset.category);
  });

  // Event delegation for Food Menu "Add to Cart" buttons
  document.getElementById('menuGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.add-cart-btn');
    if (btn) addToCart(Number(btn.dataset.id));
  });

  // Event delegation for both Mini Cart & Full Cart quantity/remove controls
  const handleCartAction = (e) => {
    const incBtn = e.target.closest('.qty-inc');
    const decBtn = e.target.closest('.qty-dec');
    const remBtn = e.target.closest('.remove-item-btn');

    if (incBtn) updateQuantity(Number(incBtn.dataset.id), 1);
    else if (decBtn) updateQuantity(Number(decBtn.dataset.id), -1);
    else if (remBtn) removeFromCart(Number(remBtn.dataset.id));
  };

  document.getElementById('cartContainer')?.addEventListener('click', handleCartAction);
  document.getElementById('miniCartItems')?.addEventListener('click', handleCartAction);

  document.getElementById('clearCartQuickBtn')?.addEventListener('click', () => {
    if (!state.cart.length) return;
    state.cart = [];
    refreshCartAndBillingUI();
    showToast('Cart cleared');
  });

  // Discount presets & manual input
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.discount);
      state.discountRate = val;
      document.getElementById('discountInput').value = val;
      document.querySelectorAll('.preset-btn').forEach((b) => b.classList.toggle('active', b === btn));
      updateBillingDisplay();
    });
  });

  document.getElementById('discountInput')?.addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    if (Number.isNaN(val)) val = 0;
    val = Math.min(100, Math.max(0, val));
    state.discountRate = val;
    document.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.discount) === val);
    });
    updateBillingDisplay();
  });

  // GST selector
  document.getElementById('gstSelect')?.addEventListener('change', (e) => {
    state.gstRate = parseFloat(e.target.value) || 0;
    updateBillingDisplay();
  });

  // Payment method radio cards
  document.querySelectorAll('.payment-option').forEach((optionEl) => {
    optionEl.addEventListener('click', () => {
      const radio = optionEl.querySelector('input[type="radio"]');
      if (!radio) return;
      radio.checked = true;
      state.paymentMethod = radio.value;
      document.querySelectorAll('.payment-option').forEach((el) => {
        el.classList.toggle('selected', el === optionEl);
      });
    });
  });

  // Clear field errors dynamically on typing
  ['customerName', 'customerMobile', 'tableNumber', 'orderDateTime'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      document.getElementById(id)?.classList.remove('input-error');
      const err = document.getElementById(`${id}Error`);
      if (err) err.textContent = '';
    });
  });

  // Generate Bill, Print, Download & Reset buttons
  document.getElementById('generateBillBtn')?.addEventListener('click', generateInvoice);
  document.getElementById('printInvoiceBtn')?.addEventListener('click', printInvoice);
  document.getElementById('downloadInvoiceBtn')?.addEventListener('click', downloadInvoice);
  document.getElementById('resetOrderBtn')?.addEventListener('click', () => {
    resetOrder();
    showToast('Order form and cart reset');
  });
  document.getElementById('invoiceNewOrderBtn')?.addEventListener('click', goNewOrder);

  // Order history search & clear
  document.getElementById('historySearchInput')?.addEventListener('input', (e) => {
    displayOrderHistory(e.target.value);
  });

  document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
    if (!state.orderHistory.length) {
      showToast('Order history is already empty.');
      return;
    }
    state.orderHistory = [];
    localStorage.removeItem(STORAGE_KEY);
    displayOrderHistory();
    updateDashboardStats();
    document.getElementById('orderNumber').value = generateNextOrderNumber();
    document.getElementById('miniOrderNumber').textContent = `Order #${generateNextOrderNumber()}`;
    showToast('Order history cleared');
  });

  // View historical invoice delegation
  const handleViewInvoiceClick = (e) => {
    const btn = e.target.closest('.view-invoice-btn');
    if (btn) viewHistoricalInvoice(btn.dataset.invoice);
  };
  document.getElementById('orderHistoryBody')?.addEventListener('click', handleViewInvoiceClick);
  document.getElementById('recentTransactionsBody')?.addEventListener('click', handleViewInvoiceClick);
}

function initApp() {
  loadOrderHistoryFromStorage();
  updateLiveClock();
  setInterval(updateLiveClock, 1000);

  bindEvents();
  resetOrder();
  displayMenu(MENU_ITEMS);
  displayOrderHistory();
  updateDashboardStats();
}

document.addEventListener('DOMContentLoaded', initApp);
