# Accounting Workflow & Voucher Customization Skill

## 1. Overview
Yeh document application mein implemented **Standard Perpetual Inventory System** aur **Voucher Customizations (Payment, Receipt, Contra, Journal)** ka complete technical aur accounting reference hai.

---

## 2. Perpetual Inventory System (Standard Accounting Entries)

Application standard perpetual inventory system follow karti hai jahan har transaction par inventory aur COGS real-time update hotay hain:

### A. Purchase (Purchasing Stock)
Jab supplier se stock purchase hota hai:
* **Dr.** `Inventory Account` (Asset) — Stock value (excl. tax)
* **Dr.** `Input Tax Account` (Asset / Recoverable Tax, agar tax applicable ho)
* **Cr.** `Supplier Payable Account` (Liability) — Total Invoice Amount
* **Cr.** `Discount Income / Discount Account` (agar invoice discount ho)

### B. Purchase Return
Purchase return hone par entry reverse hoti hai:
* **Dr.** `Supplier Payable Account` (Liability) — Total Return Amount
* **Cr.** `Inventory Account` (Asset) — Returned stock value
* **Cr.** `Input Tax Reversal` (Liability / Tax Account)
* **Dr.** `Discount Account` (agar discount reverse ho)

### C. Sales (Selling Goods)
Sales transaction mein standard perpetual model ke tehat **2-way Journal Entries** post hoti hain:
1. **Sales & Receivable Impact:**
   * **Dr.** `Customer Receivable Account` (Asset) — Grand Total
   * **Cr.** `Sales Revenue Account` (Income) — Net Subtotal
   * **Cr.** `Output Tax / Sales Tax Payable Account` (Liability) — Document-level / Tax amount
   * **Dr.** `Discount Expense Account` (agar invoice discount diya gaya ho)
2. **Inventory & Cost Impact (COGS Entry):**
   * **Dr.** `Cost of Goods Sold (COGS) Account` (Expense) — Inventory Cost
   * **Cr.** `Inventory Account` (Asset) — Inventory Cost

### D. Sales Return
* **Dr.** `Sales Revenue Account` (Income Reversal)
* **Dr.** `Output Tax Payable Account` (Tax Reversal)
* **Cr.** `Customer Receivable Account` (Asset Reversal)
* **Dr.** `Inventory Account` (Asset Restored at Cost)
* **Cr.** `Cost of Goods Sold (COGS) Account` (Expense Reversal)

---

## 3. Payment & Receipt Voucher Customizations

Payment aur Receipt vouchers ko standard accounting UX aur ERP patterns ke mutabiq customize kiya gaya hai:

### A. Single Header Account Pattern (Pay From / Receive Into)
* **Payment Voucher (`PV`):**
  * **Header:** `Pay From (Cash/Bank)` dropdown diya gaya hai jahan se cash ya bank account select hota hai.
  * **Grid:** User sirf party ya expense account select karta hai aur **Amount** enter karta hai.
  * **Auto-balancing:** System background mein Header Cash/Bank account ko automatically `Credit` karta hai (Total Payment).
* **Receipt Voucher (`RV`):**
  * **Header:** `Receive Into (Cash/Bank)` select hota hai.
  * **Grid:** User party ya income account select karke amount enter karta hai.
  * **Auto-balancing:** System background mein Header Cash/Bank account ko automatically `Debit` karta hai (Total Receipt).

### B. Excel-like Grid Navigation (Keyboard Friendly)
Grid ke andar high-speed data entry ke liye special keyboard navigation banayi gayi hai:
* **Arrow Keys (`Up`, `Down`, `Left`, `Right`):** Cells ke darmiyan smoothly navigate karne ke liye.
* **F2 / Enter:** Cell edit mode enter/exit karne ke liye.
* **Quick Overwrite:** Number type karte hi cell clear ho kar naya number start ho jata hai (bilkul Excel jesa feel).
* **Auto-focus:** "Add Another Line" par click karne ya Enter press karne par next row ke account selector par autofocus ho jata hai.

### C. Auto-Save Drafts (LocalStorage Recovery)
* Agar user form fill karte waqt page refresh kare ya ghalti se navigate kar jaye:
  * Form ka state (`date`, `reference`, `narration`, `headerAccountId`, `lines`) **LocalStorage** mein auto-save hota rehta hai (`draft_voucher_[type]`).
  * Dobara aane par **Restore Draft** ya **Discard** ka option milta hai.

### D. Multi-Tenant Auto Sequence Numbering
* Har voucher type ka company-scoped automatic numbering sequence chal raha hai (`VoucherService`):
  * **Payment:** `PV-YY-00001`
  * **Receipt:** `RV-YY-00001`
  * **Contra:** `CV-YY-00001`
  * **Journal:** `JV-YY-00001`
* Database-level sequence table (`voucherSequence`) se concurrent users ke waqt unique number generate hota hai.

### E. Financial Controls & Validations
* **Financial Year Validation:** Transaction post karne se pehle check hota hai ke us date ka fiscal year open hai ya closed.
* **Accounting Controls:** Period locks aur closed dates par voucher creation block hoti hai.
* **Zero & Negative Amount Checks:** Har line par zero ya negative values restrict hain.
* **Multi-tenant Data Isolation:** Har entry strict `companyId` verification ke sath insert aur fetch hoti hai.

---

## 4. Contra Voucher Customization
* **Simple 2-Account Form:** Complex grid ki bajaye `Transfer From` aur `Transfer To` ka dedicated intuitive layout.
* Automatically ek line Credit (`Transfer From`) aur ek line Debit (`Transfer To`) generate karta hai.
