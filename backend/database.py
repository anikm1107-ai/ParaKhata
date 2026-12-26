import os
from supabase import create_client

supabase = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

# Mock seed (same as frontend mockData) — fallback if DB empty
MOCK_CUSTOMERS = [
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
]


def get_customers(shop_id: str) -> list[dict]:
    res = supabase.table("customers").select("*").eq("owner_id", shop_id).execute()
    if res.data:
        return res.data
    return MOCK_CUSTOMERS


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