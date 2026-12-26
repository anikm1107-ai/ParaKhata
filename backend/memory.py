from geniffy import Geniffy

client = Geniffy()  # reads GENIFFY_API_KEY


def space_id_for(shop_id: str, customer_id: str) -> str:
    prefix = shop_id if shop_id.startswith("shop_") else f"shop_{shop_id}"
    return f"{prefix}_cust_{customer_id}"


def space_for(shop_id: str, customer_id: str):
    return client.space(space_id_for(shop_id, customer_id))


def recall(shop_id: str, customer_id: str, cue: str) -> str:
    mem = space_for(shop_id, customer_id)
    return mem.briefing(cue=cue) or "Nothing is known about this customer yet."


def remember(shop_id: str, customer_id: str, text: str, labels: dict | None = None):
    mem = space_for(shop_id, customer_id)
    mem.memories.add(text, labels=labels or {"customer": customer_id})


def correct(shop_id: str, customer_id: str, memory_id: int, new_text: str):
    mem = space_for(shop_id, customer_id)
    mem.memories.correct(memory_id, new_text)


def context_for_inspector(shop_id: str, customer_id: str, query: str = "") -> str:
    mem = space_for(shop_id, customer_id)
    return mem.context(query) if query else mem.briefing()


def forget_customer(shop_id: str, customer_id: str):
    client.forget_space(space_id_for(shop_id, customer_id))