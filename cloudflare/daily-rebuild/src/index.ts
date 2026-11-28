
interface Env {
  DEPLOY_HOOK_URL: string
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      fetch(env.DEPLOY_HOOK_URL, { method: 'POST' }).then((res) => {
        if (!res.ok) throw new Error(`Deploy Hook が HTTP ${res.status} を返しました`)
      }),
    )
  },
} satisfies ExportedHandler<Env>
