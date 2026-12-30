from pydantic import BaseModel, Field


class ConfusionShowRequest(BaseModel):
    anchor_verse_order: int = Field(..., ge=1)


class ConfusionGroupBlock(BaseModel):
    group_id: str
    verse_orders: list[int]
    in_window_orders: list[int]
    focus_verse_order: int | None = None
    hint: str | None = None
    hint_te: str | None = None


class ConfusionShowResponse(BaseModel):
    window_verse_orders: list[int]
    confusion_group_verse_orders: list[int]
    show_confusion_panel: bool
    confusion_in_window_orders: list[int]
    confusion_groups: list[ConfusionGroupBlock] = Field(default_factory=list)