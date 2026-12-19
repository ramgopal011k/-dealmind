from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Response

from ..database import Database, get_database
from ..schemas.task import Task, TaskCreate, TaskUpdate


router = APIRouter(prefix="/tasks", tags=["tasks"])
DatabaseDependency = Annotated[Database, Depends(get_database)]


def require_task(task_id: Annotated[int, Path(gt=0)], database: DatabaseDependency) -> Task:
    task = database.get_task(task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


RequestedTask = Annotated[Task, Depends(require_task)]


@router.get("")
def list_tasks(database: DatabaseDependency) -> list[Task]:
    return database.list_tasks()


@router.post("", status_code=201)
def create_task(body: TaskCreate, database: DatabaseDependency) -> Task:
    if body.deal_id is not None and database.get_deal(body.deal_id) is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return database.create_task(body)


@router.patch("/{task_id}")
def update_task(
    task: RequestedTask, body: TaskUpdate, database: DatabaseDependency
) -> Task:
    changes = body.model_dump(exclude_unset=True)
    if changes.get("deal_id") is not None and database.get_deal(changes["deal_id"]) is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    updated = database.update_task(task.id, changes)
    if updated is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return updated


@router.delete("/{task_id}", status_code=204)
def delete_task(task: RequestedTask, database: DatabaseDependency) -> Response:
    if not database.delete_task(task.id):
        raise HTTPException(status_code=404, detail="Task not found")
    return Response(status_code=204)
