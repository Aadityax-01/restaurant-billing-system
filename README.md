# Spice & Ember Bistro — Restaurant Billing System

A modern, responsive Restaurant POS & Billing System built with **HTML5**, **CSS3**, and **Vanilla JavaScript** as a college-level academic mini-project. Runs completely on the frontend with zero backend dependencies using browser `localStorage`.

## Features

- **POS Dashboard:** Displays restaurant branding, live clock, total menu items, total orders, today's sales (`₹`), active cart summary, and recent transactions.
- **Food Menu & Filtering:** 20 dishes across 7 categories (*Starters, Main Course, Indian Food, Chinese Food, Fast Food, Beverages, Desserts*) with instant search and category chips.
- **Interactive Order Cart:** Add items, increment/decrement quantities, remove items, and see live cart totals.
- **Automatic Billing Calculator:**
  - `Subtotal = Sum of (Price × Quantity)`
  - `Discount = Subtotal × (Discount % / 100)`
  - `Taxable Amount = Subtotal - Discount`
  - `GST = Taxable Amount × (GST % / 100)` *(5% default for demonstration; configurable)*
  - `Grand Total = Taxable Amount + GST`
- **Customer Validation & Simulated Payment:** Validates required customer/table/order details and supports **Cash**, **UPI**, and **Card** simulated payment confirmation.
- **Receipt Invoice & Order History:** Printable receipt layout (`@media print`), downloadable standalone `.html` invoice, and persistent order history saved in `localStorage`.

## Project Structure

```text
restaurant-billing-system/
├── index.html
├── style.css
├── script.js
├── README.md
├── .gitignore
└── assets/
    └── images/
```

## How to Run in VS Code (Live Server)

1. Open the `restaurant-billing-system` folder in **Visual Studio Code**.
2. Install the **Live Server** extension (by Ritwick Dey) from the VS Code Extensions Marketplace.
3. Open `index.html` and click **Go Live** in the bottom-right corner (or right-click `index.html` → **Open with Live Server**).
4. The app opens at `http://127.0.0.1:5500/index.html`.
