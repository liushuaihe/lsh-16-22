import { useState, useEffect, useCallback } from "react"
import { useAppStore } from "@/store"
import { api } from "@/api"
import type { TaskWithProgress, TaskCategory } from "../../shared/types"

const CATEGORY_LABEL: Record<TaskCategory, string> = {
  draw: "抽卡任务",
  order: "挂单任务",
  trade: "成交任务",
}

const CATEGORY_ICON: Record<TaskCategory, string> = {
  draw: "🎴",
  order: "📋",
  trade: "💰",
}

const CATEGORY_COLOR: Record<TaskCategory, string> = {
  draw: "#c850ff",
  order: "#4a9eff",
  trade: "#00c087",
}

export default function Tasks() {
  const { user, refreshBalance } = useAppStore()
  const [tasks, setTasks] = useState<TaskWithProgress[]>([])
  const [claiming, setClaiming] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const fetchTasks = useCallback(async () => {
    if (!user) return
    try {
      const data = await api.getTasks(user.id)
      setTasks(data)
    } catch {}
  }, [user])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  const handleClaim = async (taskId: string) => {
    if (!user) return
    setClaiming(taskId)
    setMessage(null)
    try {
      const result = await api.claimTask(user.id, taskId)
      if ("error" in result) {
        setMessage({ type: "error", text: result.error as string })
      } else {
        setMessage({ type: "success", text: `领取成功！获得 ${(result.reward / 100).toFixed(0)} G 奖励` })
        refreshBalance()
        fetchTasks()
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "领取失败" })
    } finally {
      setClaiming(null)
    }
  }

  const grouped = tasks.reduce<Record<TaskCategory, TaskWithProgress[]>>((acc, task) => {
    if (!acc[task.category]) acc[task.category] = []
    acc[task.category].push(task)
    return acc
  }, {} as Record<TaskCategory, TaskWithProgress[]>)

  const totalReward = tasks.reduce((sum, t) => sum + t.reward, 0)
  const claimedReward = tasks.filter((t) => t.claimed).reduce((sum, t) => sum + t.reward, 0)

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-gold text-lg tracking-wider">BOUNTY TASKS</h1>
        <div className="text-xs text-dimmed">
          已领: <span className="text-gold font-display">{(claimedReward / 100).toFixed(0)}</span>
          <span className="text-dimmed mx-1">/</span>
          <span className="text-muted">{(totalReward / 100).toFixed(0)} G</span>
        </div>
      </div>

      {message && (
        <div
          className={`px-4 py-2 rounded-lg text-xs ${
            message.type === "success"
              ? "bg-up-dim text-up border border-up/20"
              : "bg-down-dim text-down border border-down/20"
          }`}
        >
          {message.text}
        </div>
      )}

      {(Object.keys(CATEGORY_LABEL) as TaskCategory[]).map((category) => {
        const categoryTasks = grouped[category]
        if (!categoryTasks || categoryTasks.length === 0) return null

        const completedCount = categoryTasks.filter((t) => t.claimed).length
        const color = CATEGORY_COLOR[category]

        return (
          <div key={category} className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">{CATEGORY_ICON[category]}</span>
              <h2 className="text-sm font-medium" style={{ color }}>
                {CATEGORY_LABEL[category]}
              </h2>
              <span className="text-xs text-dimmed ml-auto">
                {completedCount}/{categoryTasks.length} 已完成
              </span>
            </div>

            <div className="space-y-2">
              {categoryTasks.map((task) => {
                const percent = Math.min((task.current / task.target) * 100, 100)
                const isComplete = task.current >= task.target
                const isClaimed = task.claimed

                return (
                  <div
                    key={task.id}
                    className={`bg-secondary rounded-xl border p-4 transition-all ${
                      isClaimed
                        ? "border-border opacity-60"
                        : isComplete
                        ? "border-gold/40 animate-pulse-glow"
                        : "border-border"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-white font-medium">{task.title}</span>
                        <span className="text-xs text-dimmed">{task.description}</span>
                      </div>
                      <span className="text-xs font-display text-gold">
                        +{(task.reward / 100).toFixed(0)} G
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <div className="h-2 bg-card rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${percent}%`,
                              backgroundColor: isClaimed
                                ? "#5e6673"
                                : isComplete
                                ? "#f0b90b"
                                : color,
                            }}
                          />
                        </div>
                      </div>
                      <span className="text-xs text-dimmed w-16 text-right shrink-0">
                        {task.current}/{task.target}
                      </span>

                      {isClaimed ? (
                        <span className="text-xs text-dimmed bg-card px-3 py-1 rounded-lg shrink-0">
                          已领取
                        </span>
                      ) : isComplete ? (
                        <button
                          onClick={() => handleClaim(task.id)}
                          disabled={claiming === task.id}
                          className="text-xs bg-gold text-primary font-bold px-4 py-1 rounded-lg hover:bg-gold/90 transition-colors disabled:opacity-50 shrink-0"
                        >
                          {claiming === task.id ? "领取中..." : "领取奖励"}
                        </button>
                      ) : (
                        <span className="text-xs text-muted bg-card px-3 py-1 rounded-lg shrink-0">
                          进行中
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
