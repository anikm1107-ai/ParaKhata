def send_bill_summary(phone: str, items_text: str, total: int, paid: int, due: int):
    """Placeholder. Your friend replaces this with the real WhatsApp send call."""
    body = (
        f"*ParaKhata Bill* 🧾\n"
        f"{items_text}\n"
        f"Total: ₹{total}\n"
        f"Paid: ₹{paid}\n"
        f"Due: ₹{due}\n\n"
        f"Reply *YES* to confirm this bill."
    )
    print(f"[WHATSAPP] would send to {phone}:\n{body}")
