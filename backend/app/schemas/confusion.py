from pydantic import BaseModel, Field


class ConfusionShowRequest(BaseModel):
    anchor_verse_order: int = Field(..., ge=1)


class ConfusionShowResponse(BaseModel):
    window_verse_orders: list[int]
    confusion_group_verse_orders: list[int]
    show_confusion_panel: bool
    confusion_in_window_orders: list[int]


class ConfusionVerseOrdersResponse(BaseModel):
    verse_orders: list[int]