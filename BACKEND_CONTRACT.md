# Backend API Contract for ParaKhata (Geniffy Integration)

All frontend API calls live in `src/lib/api.ts` and target `${NEXT_PUBLIC_API_BASE_URL}`.
Every customer gets an isolated Geniffy space: `shop_{shopId}_cust_{customerId}`.

## Endpoints

### 1. `GET /api/customers?shopId={shopId}`
Returns the list of customers for the shop with current due balances.
```json
{
  "customers": [
    {
      "id": "ananya",
      "name": "Ananya Sen",
      "phone": "+91 98301 00001",
      "lane": "14B Shyambazar St",
      "language": "bn",
      "spaceId": "shop_matara_kirana_cust_ananya",
      "dueAmount": 450,
      "usualNote": "Gobindobhog rice 2kg, Mustard oil 1L, low-spice snacks",
      "lastOrderDate": "2026-12-12"
    }
  ]
}
```

### 2. `POST /api/orders/draft`
Calls `recall(customerId, cue=message)` (`briefing()`) **before** drafting the order with the LLM.
- **Request:** `{ "shopId": "shop_matara_kirana", "customerId": "ananya", "message": "Same as last time" }`
- **Response:**
```json
{
  "briefing": "Customer usually orders 2 kg Gobindobhog rice, 1 L mustard oil, 500 g musur dal. Pending due: ₹450 from 12 Dec.",
  "flaggedDue": 450,
  "items": [
    { "name": "Gobindobhog Rice", "qty": "2 kg", "price": 280 },
    { "name": "Kachi Ghani Mustard Oil", "qty": "1 L", "price": 190 },
    { "name": "Musur Dal", "qty": "500 g", "price": 80 }
  ],
  "total": 550,
  "suggestedNote": "Filled from last order on 12 Dec; ₹450 previous due flagged."
}
```

### 3. `POST /api/orders/confirm`
Saves confirmed order & payment outcome with date via `remember()` (and updates due balance).
- **Request:**
```json
{
  "shopId": "shop_matara_kirana",
  "customerId": "ananya",
  "rawMessage": "Same as last time",
  "items": [{ "name": "Gobindobhog Rice", "qty": "2 kg", "price": 280 }],
  "total": 550,
  "paidAmount": 275,
  "promisedDate": "2026-12-18"
}
```
- **Response:** `{ "order": { ... }, "newDue": 725 }`

### 4. `POST /api/payments`
Records a payment arrival or order change using Geniffy `correct()`.
- **Request:** `{ "shopId": "shop_matara_kirana", "customerId": "ananya", "amount": 450, "method": "UPI", "note": "Cleared Dec 12 due" }`
- **Response:** `{ "newDue": 0, "correctedMemoryId": "mem_123" }`

### 5. `GET /api/daily?shopId={shopId}`
Returns today's deliveries and due collections.
- **Response:** `{ "deliveries": [...], "collections": [...] }`

### 6. `GET /api/memory/{customerId}?shopId={shopId}`
Calls Geniffy `context()` for the customer's space ("What do you remember?").
- **Response:**
```json
{
  "spaceId": "shop_matara_kirana_cust_ananya",
  "memories": [
    { "id": "m1", "category": "order", "date": "2026-12-12", "text": "Ordered 2kg Gobindobhog rice, 1L mustard oil, 500g musur dal (₹900). Paid ₹450, ₹450 due." }
  ]
}
```

### 7. `PATCH /api/memory/{customerId}/{memoryId}`
Calls Geniffy `mem.memories.correct(memoryId, text)`.
- **Request:** `{ "text": "Updated memory text" }`
- **Response:** `{ "ok": true }`

### 8. `DELETE /api/memory/{customerId}?shopId={shopId}`
Calls Geniffy `forget_space(spaceId)` ("Forget me").
- **Response:** `{ "ok": true }`

### 9. `GET /api/catalog?shopId={shopId}` & `POST/PATCH/DELETE /api/catalog`
Manages the shopkeeper's Rate Card. `POST /api/orders/draft` also receives the current `catalog` array in the request body so the backend prices every drafted item strictly from the shopkeeper's listed rates (never inventing prices).
```json
{
  "id": "cat-atta",
  "name": "Aashirvaad Atta",
  "aliases": ["atta", "আটা"],
  "unit": "kg",
  "unitPrice": 55,
  "category": "Grains & Atta",
  "inStock": true
}
```
