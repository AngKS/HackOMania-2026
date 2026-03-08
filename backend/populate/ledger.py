"""In-memory credit balance tracker with transaction ledger."""

from __future__ import annotations

import uuid
from datetime import datetime


class UserLedger:
    def __init__(self, user_id: uuid.UUID):
        self.user_id = user_id
        self.balance: int = 0
        self.transactions: list[dict] = []

    def _record(
        self,
        amount: int,
        reason: str,
        timestamp: datetime,
        round_id: uuid.UUID | None = None,
    ) -> dict:
        self.balance += amount
        tx = {
            "tx_id": uuid.uuid4(),
            "user_id": self.user_id,
            "amount": amount,
            "balance_after": self.balance,
            "reason": reason,
            "round_id": round_id,
            "created_at": timestamp,
        }
        self.transactions.append(tx)
        return tx

    def signup(self, credits: int, timestamp: datetime) -> dict:
        return self._record(credits, "SIGNUP_BONUS", timestamp)

    def stake(self, amount: int, round_id: uuid.UUID, timestamp: datetime) -> bool:
        if amount > self.balance:
            return False
        self._record(-amount, "STAKE", timestamp, round_id)
        return True

    def win(self, payout: int, round_id: uuid.UUID, timestamp: datetime) -> dict:
        return self._record(payout, "WIN", timestamp, round_id)

    def lose(self, round_id: uuid.UUID, timestamp: datetime) -> dict:
        return self._record(0, "LOSE", timestamp, round_id)

    def refund(self, amount: int, round_id: uuid.UUID, timestamp: datetime) -> dict:
        return self._record(amount, "REFUND", timestamp, round_id)
