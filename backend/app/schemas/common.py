from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict
from sqlmodel import SQLModel

T = TypeVar("T")


class Message(SQLModel):
    message: str


class Schema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page(BaseModel, Generic[T]):
    data: list[T]
    count: int


class PageParams(BaseModel):
    skip: int = 0
    limit: int = 50
