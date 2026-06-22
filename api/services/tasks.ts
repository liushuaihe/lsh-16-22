import { query, run, transaction } from "../db.js"
import type { TaskDef, TaskWithProgress, TaskCategory } from "../../shared/types.js"

interface TaskProgressRow {
  current: number
  claimed: number
}

export function getTasks(userId: string): TaskWithProgress[] {
  const defs = query<TaskDef>("SELECT * FROM task_defs ORDER BY category, target")
  return defs.map((def) => {
    const rows = query<TaskProgressRow>(
      "SELECT current, claimed FROM task_progress WHERE taskId = ? AND userId = ?",
      [def.id, userId]
    )
    const progress = rows.length > 0 ? rows[0] : null
    return {
      ...def,
      current: progress?.current ?? 0,
      claimed: progress?.claimed === 1,
    }
  })
}

export function advanceProgress(userId: string, category: TaskCategory, amount: number): void {
  const defs = query<TaskDef>("SELECT * FROM task_defs WHERE category = ?", [category])
  for (const def of defs) {
    const existing = query<TaskProgressRow>(
      "SELECT current, claimed FROM task_progress WHERE taskId = ? AND userId = ?",
      [def.id, userId]
    )
    if (existing.length > 0) {
      const row = existing[0]
      if (row.claimed === 1) continue
      const newCurrent = Math.min(row.current + amount, def.target)
      run("UPDATE task_progress SET current = ? WHERE taskId = ? AND userId = ?", [newCurrent, def.id, userId])
    } else {
      const newCurrent = Math.min(amount, def.target)
      run("INSERT INTO task_progress (taskId, userId, current, claimed) VALUES (?, ?, ?, 0)", [def.id, userId, newCurrent])
    }
  }
}

export function claimReward(userId: string, taskId: string): { success: boolean; reward: number } | { error: string } {
  return transaction(() => {
    const defs = query<TaskDef>("SELECT * FROM task_defs WHERE id = ?", [taskId])
    if (defs.length === 0) return { error: "任务不存在" }
    const def = defs[0]

    const rows = query<TaskProgressRow>(
      "SELECT current, claimed FROM task_progress WHERE taskId = ? AND userId = ?",
      [taskId, userId]
    )
    if (rows.length === 0) return { error: "任务未完成" }

    const progress = rows[0]
    if (progress.current < def.target) return { error: "任务未完成" }
    if (progress.claimed === 1) return { error: "奖励已领取" }

    run("UPDATE task_progress SET claimed = 1 WHERE taskId = ? AND userId = ?", [taskId, userId])
    run("UPDATE users SET balance = balance + ? WHERE id = ?", [def.reward, userId])

    return { success: true, reward: def.reward }
  })
}
