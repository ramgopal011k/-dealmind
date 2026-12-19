from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Response

from ..auth import CurrentUserId
from ..database import Database, get_database
from ..schemas.task import Task, TaskCreate, TaskUpdate


router = APIRouter(prefix="/tasks", tags=["tasks"])
DatabaseDependency = Annotated[Database, Depends(get_database)]


def require_task(
    task_id: Annotated[int, Path(gt=0)], database: DatabaseDependency, user_id: CurrentUserId
) -> Task:
    task = database.get_task(user_id, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


RequestedTask = Annotated[Task, Depends(require_task)]


@router.get("")
def list_tasks(database: DatabaseDependency, user_id: CurrentUserId) -> list[Task]:
    return database.list_tasks(user_id)


@router.post("", status_code=201)
def create_task(body: TaskCreate, database: DatabaseDependency, user_id: CurrentUserId) -> Task:
    if body.deal_id is not None and database.get_deal(user_id, body.deal_id) is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return database.create_task(user_id, body)


@router.patch("/{task_id}")
def update_task(
    task: RequestedTask, body: TaskUpdate, database: DatabaseDependency, user_id: CurrentUserId
) -> Task:
    changes = body.model_dump(exclude_unset=True)
    if changes.get("deal_id") is not None and database.get_deal(user_id, changes["deal_id"]) is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    updated = database.update_task(user_id, task.id, changes)
    if updated is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return updated


@router.delete("/{task_id}", status_code=204)
def delete_task(
    task: RequestedTask, database: DatabaseDependency, user_id: CurrentUserId
) -> Response:
    if not database.delete_task(user_id, task.id):
        raise HTTPException(status_code=404, detail="Task not found")
    return Response(status_code=204)
