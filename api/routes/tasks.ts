import { Router, type Request, type Response } from "express"
import * as tasks from "../services/tasks.js"

const router = Router()

router.get("/", (req: Request, res: Response) => {
  const { userId } = req.query
  if (!userId) {
    res.status(400).json({ error: "缺少用户ID" })
    return
  }
  res.json(tasks.getTasks(userId as string))
})

router.post("/claim", (req: Request, res: Response) => {
  const { userId, taskId } = req.body
  if (!userId || !taskId) {
    res.status(400).json({ error: "参数不完整" })
    return
  }
  const result = tasks.claimReward(userId, taskId)
  if ("error" in result) {
    res.status(400).json(result)
    return
  }
  res.json(result)
})

export default router
