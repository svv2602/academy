/**
 * Whether the resident has already invited her to the task in this conversation (the customer's word of 2026-12-16: «у героев
 * наверное можно сократить количество фраз - у лисички перед задачей звучит похожих три фразы»). Before a task: no more than one
 * line of the resident, then the condition. Set by the conversation (src/game/dialogue.ts) once a line of the resident's
 * own (its greeting, its word of the deed, its game again, «А складніше?») has been said, cleared when the conversation
 * ends; `speech.task` says no general line (`task_go_*`) while it is set - the condition is read, not said, anyway.
 */
export const invited = { said: false };
