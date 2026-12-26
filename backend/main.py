from dotenv import load_dotenv
load_dotenv()

import os
from datetime import date, datetime, timezone
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from memory import recall, remember, correct, context_for_inspector, forget_customer, space_id_for
from llm import draft_order, validate_and_reprice
from database import (
    get_customers,
    get_customer_phone,
    find_customer_by_phone,
    update_customer_balance,
)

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

VERIFY_TOKEN = os.environ.get("WHATSAPP_VERIFY_TOKEN", "parakhata_verify")
DEFAULT_SHOP_ID = "shop_matara_kirana"

# In-memory catalog cache per shop so Rate Card CRUD works without requiring a new Supabase table
_CATALOG_STORE: dict[str, dict[str, dict]] = {}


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
    catalog = body.get("catalog") or []
    paid = max(0, body.get("paidAmount") or 0)
    advance_applied = max(0, body.get("advanceApplied") or 0)

    # Re-validate against the Rate Card — never trust a price sent by the client
    if catalog:
        repriced, discrepancies = validate_and_reprice(items, catalog)
    else:
        repriced, discrepancies = items, []

    total = sum(i.get("price", 0) for i in repriced)
    net_bill = max(total - advance_applied, 0)
    due_added = max(net_bill - paid, 0)
    new_due = body.get("newDue")
    if new_due is None:
        new_due = due_added
    new_advance = max(0, body.get("newAdvance") or 0)

    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    item_text = ", ".join(
        f"{i.get('qty', '')} {i.get('name', '')} @₹{i.get('price', 0)}".strip()
        for i in repriced
    ) or "no items"

    advance_part = f" Advance adjusted: ₹{advance_applied}." if advance_applied > 0 else ""
    extra_adv_part = f" Advance balance: ₹{new_advance}." if new_advance > 0 else ""

    summary = (
        f"[v1] Bill confirmed on {timestamp}. "
        f"Items: {item_text}. "
        f"Total ₹{total}.{advance_part} "
        f"Paid ₹{paid}. ₹{due_added} added to khata (total due: ₹{new_due}).{extra_adv_part} "
        f"Priced strictly from Rate Card."
    )
    remember(shop_id, customer_id, summary, labels={
        "type": "order_confirmed",
        "version": "1",
        "timestamp": timestamp,
    })

    persisted = update_customer_balance(shop_id, customer_id, new_due, new_advance)

    # Send the bill summary to the customer via WhatsApp (if phone exists)
    phone = get_customer_phone(shop_id, customer_id)
    if phone:
        try:
            from whatsapp import send_bill_summary
            send_bill_summary(phone, item_text, total, paid, new_due)
        except Exception as e:
            print(f"[whatsapp] send failed: {e}")

    return {
        "ok": True,
        "newDue": new_due,
        "newAdvance": new_advance,
        "total": total,
        "version": 1,
        "timestamp": timestamp,
        "priceDiscrepancies": discrepancies,
        "persisted": persisted,
    }


@app.post("/api/orders/{customer_id}/amend")
def amend_order(customer_id: str, body: dict):
    """
    Amend a confirmed bill. Creates a new version (v2, v3...).
    Calls Geniffy correct() so the earlier note stays in history.
    """
    shop_id = body["shopId"]
    memory_id = body.get("memoryId")
    new_items = body.get("items") or []
    catalog = body.get("catalog") or []
    paid = max(0, body.get("paidAmount") or 0)
    version = int(body.get("version", 2))
    reason = body.get("reason", "Bill amended")

    if catalog:
        repriced, discrepancies = validate_and_reprice(new_items, catalog)
    else:
        repriced, discrepancies = new_items, []

    total = sum(i.get("price", 0) for i in repriced)
    due = max(total - paid, 0)
    new_due = body.get("newDue")
    if new_due is None:
        new_due = due
    new_advance = max(0, body.get("newAdvance") or 0)
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    item_text = ", ".join(
        f"{i.get('qty', '')} {i.get('name', '')} @₹{i.get('price', 0)}".strip()
        for i in repriced
    ) or "no items"

    new_text = (
        f"[v{version}] Bill amended on {timestamp} ({reason}). "
        f"Items: {item_text}. Total ₹{total}. Paid ₹{paid}. Due ₹{new_due}."
    )

    if memory_id:
        try:
            correct(shop_id, customer_id, memory_id, new_text)
        except Exception as e:
            print(f"[amend] correct failed: {e}")

    remember(shop_id, customer_id, new_text, labels={
        "type": "order_amended",
        "version": str(version),
        "timestamp": timestamp,
    })

    persisted = update_customer_balance(shop_id, customer_id, max(0, new_due), new_advance)

    return {
        "ok": True,
        "newDue": max(0, new_due),
        "newAdvance": new_advance,
        "total": total,
        "version": version,
        "timestamp": timestamp,
        "priceDiscrepancies": discrepancies,
        "persisted": persisted,
    }


@app.post("/api/orders/customer-confirm")
def customer_confirm(body: dict):
    shop_id = body["shopId"]
    customer_id = body["customerId"]
    total = body.get("total", 0)
    remember(
        shop_id, customer_id,
        f"✅ Customer confirmed the bill of ₹{total} via WhatsApp on {body.get('date', '')}.",
        labels={"type": "customer_confirmed"}
    )
    return {"ok": True}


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
    return {
        "spaceId": space_id_for(shopId, customer_id),
        "memories": context_for_inspector(shopId, customer_id),
    }


@app.patch("/api/memory/{customer_id}/{memory_id}")
def patch_memory(customer_id: str, memory_id: str, body: dict):
    shop_id = body.get("shopId") or DEFAULT_SHOP_ID
    new_text = (body.get("text") or "").strip()
    if not new_text:
        raise HTTPException(status_code=400, detail="Updated memory text cannot be empty.")

    try:
        parsed_id = int(memory_id)
    except ValueError:
        # Demo/local memory IDs like "mem-1" aren't integer Geniffy IDs; append as a correction note
        remember(shop_id, customer_id, new_text, labels={"type": "memory_corrected"})
        return {"ok": True}

    correct(shop_id, customer_id, parsed_id, new_text)
    return {"ok": True}


@app.delete("/api/memory/{customer_id}")
def delete_memory(customer_id: str, shopId: str):
    forget_customer(shopId, customer_id)
    return {"ok": True}


@app.get("/api/catalog")
def get_catalog(shopId: str = DEFAULT_SHOP_ID):
    return {"items": list(_CATALOG_STORE.get(shopId, {}).values())}


@app.post("/api/catalog")
def create_catalog_item(body: dict):
    shop_id = body.get("shopId") or DEFAULT_SHOP_ID
    item_id = body.get("id")
    if not item_id:
        raise HTTPException(status_code=400, detail="Catalog item id is required.")
    item = {k: v for k, v in body.items() if k != "shopId"}
    _CATALOG_STORE.setdefault(shop_id, {})[item_id] = item
    return {"ok": True, "item": item}


@app.patch("/api/catalog/{item_id}")
def update_catalog_item(item_id: str, body: dict):
    shop_id = body.get("shopId") or DEFAULT_SHOP_ID
    patch = {k: v for k, v in body.items() if k != "shopId"}
    existing = _CATALOG_STORE.setdefault(shop_id, {}).get(item_id, {"id": item_id})
    existing.update(patch)
    _CATALOG_STORE[shop_id][item_id] = existing
    return {"ok": True, "item": existing}


@app.delete("/api/catalog/{item_id}")
def delete_catalog_item(item_id: str, shopId: str = DEFAULT_SHOP_ID):
    _CATALOG_STORE.get(shopId, {}).pop(item_id, None)
    return {"ok": True}


@app.get("/api/daily")
def daily(shopId: str):
    return {"deliveries": [], "collections": []}


# ---------- WhatsApp webhook ----------

@app.get("/api/whatsapp/webhook")
async def whatsapp_verify(request: Request):
    """Meta webhook verification (GET)."""
    params = request.query_params
    mode = params.get("hub.mode")
    token = params.get("hub.verify_token")
    challenge = params.get("hub.challenge")
    if mode == "subscribe" and token == VERIFY_TOKEN and challenge is not None:
        return PlainTextResponse(content=challenge)
    raise HTTPException(status_code=403, detail="verification failed")


@app.post("/api/whatsapp/webhook")
async def whatsapp_receive(request: Request):
    """Receive inbound WhatsApp messages (POST). When a customer replies YES, record confirmation."""
    payload = await request.json()
    try:
        messages = payload["entry"][0]["changes"][0]["value"].get("messages", [])
        if not messages:
            return {"ok": True}

        msg = messages[0]
        from_phone = msg["from"]
        text = (msg.get("text", {}).get("body") or "").strip().upper()

        if text == "YES":
            customer = find_customer_by_phone(from_phone)
            if customer:
                shop_id = customer.get("owner_id") or DEFAULT_SHOP_ID
                remember(
                    shop_id,
                    customer["id"],
                    f"✅ Customer confirmed the bill via WhatsApp on {date.today()}.",
                    labels={"type": "customer_confirmed"},
                )
    except (KeyError, IndexError):
        pass
    return {"ok": True}