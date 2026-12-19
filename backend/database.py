import os
from supabase import create_client

supabase = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

# Mock seed (same as frontend mockData) — fallback if DB empty
MOCK_CUSTOMERS = [
    {"id": "ananya", "name": "Ananya Sen", "phone": "+91 98301 00001", "lane": "14B Shyambazar St", "language": "bn", "due_amount": 450, "usual_note": "Gobindobhog rice 2kg, Mustard oil 1L, low-spice snacks", "last_order_date": "2026-12-12"},
    # ... add others from your mockData.ts
]

def get_customers(shop_id: str) -> list[dict]:
    res = supabase.table("customers").select("*").eq("owner_id", shop_id).execute()
    if res.data:
        return res.data
    return MOCK_CUSTOMERS