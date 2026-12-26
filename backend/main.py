from dotenv import load_dotenv
load_dotenv()

import os
from datetime import date, datetime, timezone
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from memory import recall, remember, correct, context_for_inspector, forget_customer
from llm import draft_order, validate_and_reprice
from database import get_customers, get_customer_phone, find_customer_by_phone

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
    paid = body.get("paidAmount") or 0

    # Re-validate against the Rate Card — never trust a price sent by the client
    if catalog:
        repriced, discrepancies = validate_and_reprice(items, catalog)
    else:
        repriced, discrepancies = items, []

    total = sum(i.get("price", 0) for i in repriced)
    due = max(total - paid, 0)

    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    item_text = ", ".join(
        f"{i.get('qty', '')} {i.get('name', '')} @₹{i.get('price', 0)}".strip()
        for i in repriced
    ) or "no items"

    summary = (
        f"[v1] Bill confirmed on {timestamp}. "
        f"Items: {item_text}. "
        f"Total ₹{total}. Paid ₹{paid}. Due ₹{due}. "
        f"Priced strictly from Rate Card."
    )
    remember(shop_id, customer_id, summary, labels={
        "type": "order_confirmed",
        "version": "1",
        "timestamp": timestamp,
    })

    # Send the bill summary to the customer via WhatsApp (if phone exists)
    phone = get_customer_phone(shop_id, customer_id)
    if phone:
        try:
            from whatsapp import send_bill_summary
            send_bill_summary(phone, item_text, total, paid, due)
        except Exception as e:
            print(f"[whatsapp] send failed: {e}")

    return {
        "ok": True,
        "newDue": due,
        "total": total,
        "version": 1,
        "timestamp": timestamp,
        "priceDiscrepancies": discrepancies,
    }


@app.post("/api/orders/{customer_id}/amend")
def amend_order(customer_id: str, body: dict):
    """
    Amend a confirmed bill. Creates a new version (v2, v3...).
    Calls Geniffy correct() so the earlier note stays in history.
    """
    shop_id = body["shopId"]
    memory_id = body.get("memoryId")        # memory ID of the previous version (optional)
    new_items = body.get("items") or []
    catalog = body.get("catalog") or []
    paid = body.get("paidAmount") or 0
    version = int(body.get("version", 2))
    reason = body.get("reason", "Bill amended")

    if catalog:
        repriced, discrepancies = validate_and_reprice(new_items, catalog)
    else:
        repriced, discrepancies = new_items, []

    total = sum(i.get("price", 0) for i in repriced)
    due = max(total - paid, 0)
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    item_text = ", ".join(
        f"{i.get('qty', '')} {i.get('name', '')} @₹{i.get('price', 0)}".strip()
        for i in repriced
    ) or "no items"

    new_text = (
        f"[v{version}] Bill amended on {timestamp} ({reason}). "
        f"Items: {item_text}. Total ₹{total}. Paid ₹{paid}. Due ₹{due}."
    )

    if memory_id:
        try:
            correct(shop_id, customer_id, memory_id, new_text)
        except Exception as e:
            print(f"[amend] correct failed: {e}")

    # Also record an explicit version entry so the trail is clear in the Memory Inspector
    remember(shop_id, customer_id, new_text, labels={
        "type": "order_amended",
        "version": str(version),
        "timestamp": timestamp,
    })

    return {
        "ok": True,
        "newDue": due,
        "total": total,
        "version": version,
        "timestamp": timestamp,
        "priceDiscrepancies": discrepancies,
    }


@app.post("/api/orders/customer-confirm")
def customer_confirm(body: dict):
    shop_id = body["shopId"]
    customer_id = body["customerId"]
    total = body.get("total", 0)
    remember(
        shop_id, customer_id,
        f"Customer confirmed the bill of ₹{total} via WhatsApp on {body.get('date', '')}.",
        labels={"type": "customer_confirmed"}
    )
    return {"ok": True}


@app.post("/api/payments")
def payment(body: dict):
    shop_id = body["shopId"]
    customer_id = body["customerId"]
    remember(shop_id, customer_id, f"Payment received: ₹{body.get('amount')} via {body.get('method')}.", labels={"type": "payment"})
    return {"ok": True, "newDue": 0}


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


# ---------- WhatsApp webhook ----------

@app.get("/api/whatsapp/webhook")
async def whatsapp_verify(request: Request):
    """Meta webhook verification (GET)."""
    params = request.query_params
    mode = params.get("hub.mode")
    token = params.get("hub.verify_token")
    challenge = params.get("hub.challenge")
    if mode == "subscribe" and token == VERIFY_TOKEN:
        return int(challenge)
    return {"error": "verification failed"}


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
                remember(
                    DEFAULT_SHOP_ID,
                    customer["id"],
                    f"Customer confirmed the bill via WhatsApp on {date.today()}.",
                    labels={"type": "customer_confirmed"},
                )
    except (KeyError, IndexError):
        pass
    return {"ok": True}