from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from memory import recall, remember, correct, context_for_inspector, forget_customer
from llm import draft_order
from database import get_customers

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
    total = body.get("total") or sum(i.get("price", 0) for i in items)
    paid = body.get("paidAmount") or 0
    due = max(total - paid, 0)

    item_text = ", ".join(
        f"{i.get('qty', '')} {i.get('name', '')}".strip() for i in items
    ) or "no items"

    summary = (
        f"Ordered {item_text}. Total ₹{total}. "
        f"Paid ₹{paid}. ₹{due} added to khata."
    )
    remember(shop_id, customer_id, summary, labels={"type": "order_confirmed"})

    return {"ok": True, "newDue": due}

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
