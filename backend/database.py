import os
import re
from dotenv import load_dotenv
load_dotenv()

from supabase import create_client

supabase = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

# Mock seed (same as frontend mockData) — fallback if DB empty
MOCK_CUSTOMERS = [
<<<<<<< HEAD
    {"id": "ananya", "name": "Ananya Sen", "phone": "+91 98301 00001", "lane": "14B Shyambazar St", "language": "bn", "due_amount": 450, "usual_note": "Gobindobhog rice 2kg, Mustard oil 1L, low-spice snacks", "last_order_date": "2026-12-12"},
    {"id": "subrata", "name": "Subrata Bose", "phone": "+91 98301 00002", "lane": "7A Hatibagan Lane", "language": "bn", "due_amount": 1200, "usual_note": "Rice 5kg, Atta 2kg, Sugar 1kg", "last_order_date": "2026-12-10"},
    {"id": "rina", "name": "Rina Chatterjee", "phone": "+91 98301 00003", "lane": "22C Bagbazar Ghat Rd", "language": "bn", "due_amount": 0, "usual_note": "Tea, biscuits, milk", "last_order_date": "2026-12-11"},
    {"id": "debashis", "name": "Debashis Roy", "phone": "+91 98301 00004", "lane": "3/1 Beadon Row", "language": "bn", "due_amount": 310, "usual_note": "Oil 2L, spices, dal", "last_order_date": "2026-12-09"},
=======
    {
        "id": "ananya",
        "name": "Ananya Sen",
        "phone": "+91 98301 00001",
        "lane": "14B Shyambazar St",
        "language": "bn",
        "due_amount": 450,
        "advance_amount": 0,
        "usual_note": "Gobindobhog rice 2kg, Mustard oil 1L, low-spice snacks",
        "last_order_date": "2026-12-12",
    },
    # ... add others from your mockData.ts
>>>>>>> aaf5c33639ecd6fe5692870039864a8acae4bd25
]


def get_customers(shop_id: str) -> list[dict]:
    res = supabase.table("customers").select("*").eq("owner_id", shop_id).execute()
    if res.data:
        return res.data
    return MOCK_CUSTOMERS


<<<<<<< HEAD
def get_customer_phone(shop_id: str, customer_id: str) -> str | None:
    """Return the phone number for a customer, used when sending the bill summary."""
    res = supabase.table("customers").select("phone").eq("id", customer_id).execute()
    if res.data:
        return res.data[0].get("phone")
    for c in MOCK_CUSTOMERS:
        if c["id"] == customer_id:
            return c.get("phone")
    return None


def _normalize_phone(phone: str | None) -> str:
    """Normalize a phone number to digits only (e.g. '919830100001')."""
    if not phone:
        return ""
    digits = re.sub(r"\D", "", phone)
    # Keep last 10 digits + country code if present, else last 10
    return digits


def find_customer_by_phone(phone: str) -> dict | None:
    """
    Find a customer by phone number.
    WhatsApp sends phone without '+' or spaces (e.g. '919830100001').
    Customers table may store '+91 98301 00001'.
    We normalize both and compare on the last 10 digits.
    """
    incoming = _normalize_phone(phone)
    if len(incoming) < 10:
        return None
    incoming_last10 = incoming[-10:]

    # Try DB first
    try:
        res = supabase.table("customers").select("*").execute()
        for row in res.data:
            if _normalize_phone(row.get("phone"))[-10:] == incoming_last10:
                return row
    except Exception:
        pass

    # Fallback to mock data
    for c in MOCK_CUSTOMERS:
        if _normalize_phone(c.get("phone"))[-10:] == incoming_last10:
            return c
    return None
=======
def update_customer_balance(
    shop_id: str,
    customer_id: str,
    due_amount: float,
    advance_amount: float,
) -> bool:
    """Persist updated due_amount and advance_amount to Supabase.

    Returns False without raising if the table or advance_amount column is not
    yet provisioned, so local/demo flows continue working safely.
    """
    try:
        (
            supabase.table("customers")
            .update({"due_amount": due_amount, "advance_amount": advance_amount})
            .eq("owner_id", shop_id)
            .eq("id", customer_id)
            .execute()
        )
        return True
    except Exception:
        return False
>>>>>>> aaf5c33639ecd6fe5692870039864a8acae4bd25
