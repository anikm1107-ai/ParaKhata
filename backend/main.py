from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from memory import recall, remember, correct, context_for_inspector, forget_customer
from llm import draft_order
from database import get_customers, update_customer_balance

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://parakhata.netlify.app",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DraftRequest(BaseModel):
    shopId: str
    customerId: str
    message: str
    catalog: list[dict] = []


@app.get("/api/customers")
def list_customers(shopId: str):
    return {"customers": get_customers(shopId)}


@app.post("/api/orders/draft")
def draft(req: DraftRequest):
    result = draft_order(req.shopId, req.customerId, req.message, req.catalog)
    return result


@app.post("/api/orders/confirm")
def confirm(body: dict):
    shop_id = body["shopId"]
    customer_id = body["customerId"]
    items = body.get("items") or []
    total = body.get("total")
    if total is None:
        total = sum(i.get("price", 0) for i in items)
    paid = max(0, body.get("paidAmount") or 0)
    advance_applied = max(0, body.get("advanceApplied") or 0)
    net_bill = max(total - advance_applied, 0)
    due_added = max(net_bill - paid, 0)
    new_due = body.get("newDue")
    if new_due is None:
        new_due = due_added
    new_advance = max(0, body.get("newAdvance") or 0)

    item_text = ", ".join(
        f"{i.get('qty', '')} {i.get('name', '')}".strip() for i in items
    ) or "no items"

    advance_part = f" Advance adjusted: ₹{advance_applied}." if advance_applied > 0 else ""
    extra_adv_part = f" Advance balance: ₹{new_advance}." if new_advance > 0 else ""
    summary = (
        f"Ordered {item_text}. Total ₹{total}.{advance_part} "
        f"Paid ₹{paid}. ₹{due_added} added to khata (total due: ₹{new_due}).{extra_adv_part}"
    )
    remember(shop_id, customer_id, summary, labels={"type": "order_confirmed"})
    persisted = update_customer_balance(shop_id, customer_id, new_due, new_advance)

    return {
        "ok": True,
        "newDue": new_due,
        "newAdvance": new_advance,
        "persisted": persisted,
    }


@app.post("/api/payments")
def payment(body: dict):
    shop_id = body["shopId"]
    customer_id = body["customerId"]
    amount = body.get("amount")
    if amount is None or isinstance(amount, bool) or not isinstance(amount, (int, float)) or amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than 0.")

    method = body.get("method") or "UPI"
    note = (body.get("note") or "").strip()
    new_due = body.get("newDue")
    new_advance = max(0, body.get("newAdvance") or 0)

    parts = [f"Payment received: ₹{amount} via {method}."]
    if note:
        parts.append(f"Note: {note}.")
    if new_due is not None:
        parts.append(f"Remaining due: ₹{max(0, new_due)}.")
    if new_advance > 0:
        parts.append(f"Advance balance: ₹{new_advance}.")

    remember(shop_id, customer_id, " ".join(parts), labels={"type": "payment"})

    persisted = False
    if new_due is not None:
        persisted = update_customer_balance(
            shop_id, customer_id, max(0, new_due), new_advance
        )

    return {
        "ok": True,
        "newDue": max(0, new_due) if new_due is not None else 0,
        "newAdvance": new_advance,
        "persisted": persisted,
    }


@app.get("/api/memory/{customer_id}")
def get_memory(customer_id: str, shopId: str):
    return {"spaceId": f"shop_{shopId}_cust_{customer_id}", "memories": context_for_inspector(shopId, customer_id)}


@app.delete("/api/memory/{customer_id}")
def delete_memory(customer_id: str, shopId: str):
    forget_customer(shopId, customer_id)
    return {"ok": True}


@app.get("/api/daily")
def daily(shopId: str):
    return {"deliveries": [], "collections": []}
