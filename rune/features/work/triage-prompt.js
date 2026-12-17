// The first prompt of a triage session: what to go through, the user's rules and saved replies,
// and how to work through them in batches (src/plan.ts triagePrompt).

const MAX_BATCH = 100;
const BATCH = 20;

/**
 * @typedef {{ repo: string, kind: "issue" | "pr", query: string | null, numbers: number[], total: number, rules: string, replies: { name: string, body: string }[], batch: number }} TriageStart
 */

/** @param {TriageStart} input */
function triagePrompt(input) {
    const noun = input.kind === "pr" ? "拉取请求" : "议题";
    const what = input.query
        ? [
              `符合此搜索条件的 ${input.total} 个${noun}，按以下顺序排列：`,
              "",
              "```",
              input.query,
              "```",
              "",
              `先列出全部条目：调用 github_panel 的 \`search\` 工具，repo 为 "${input.repo}"，查询条件完全如上，limit 为 100，并沿 cursor 翻到最后一页。请处理这份固定列表；不要在批次之间重新搜索，因为用户关闭的条目会从结果中消失并导致分页偏移。`,
          ]
        : [`这 ${input.numbers.length} 个${noun}：${input.numbers.map((number) => `#${number}`).join("、")}。`];
    const replies =
        input.replies.length > 0
            ? [
                  "",
                  "## 已保存回复",
                  "",
                  "在规则要求时逐字使用这些回复（只填写回复中留给你补充的部分）：",
                  ...input.replies.flatMap((reply) => ["", `### ${reply.name}`, "", reply.body.trim()]),
              ]
            : [];
    return [
        `和我一起分诊 ${input.repo} 中的${noun}，使用 github_panel 工具。你提议的每项更改都会在 GitHub 面板中由我审查。`,
        "",
        "## 需要处理的条目",
        "",
        ...what,
        "",
        "## 我的规则",
        "",
        input.rules.trim() || "（未提供规则：只提议明显正确的操作，例如合适的标签和重复项。）",
        ...replies,
        "",
        "## 工作方式",
        "",
        `- 每批处理 ${input.batch} 个条目。阅读每个条目的搜索行；当标题和标签不足以判断时，调用 \`view\`。`,
        "- 只提议，不直接执行。使用 github_panel 的 \`comment\`、\`close\`、\`reopen\`、\`label\` 和 \`assign\` 工具：每次调用都会排队一条提议，由我批准、编辑或跳过。不要通过其他方式写入 GitHub：不要在 Shell 中运行 gh，也不要调用 API。",
        "- 为每条提议写简短的 \`note\` 说明原因；我会在操作旁看到它。",
        "- 将相同的操作放在同一次工具调用中：获得相同关闭原因和回复的所有编号，或相同的标签，应放在一起。",
        "- 当没有规则适用或你不确定时，不要猜测；保留该条目并在批次摘要中说明。",
        `- 每批完成后，调用 \`actions\` 工具，设置 \`wait: true\`，并将 \`reviewed\` 设为该批次中你查看过的所有编号（包括你未处理的条目）。它会在我的决定返回后结束，并包含我批准、跳过和编辑的内容。如果返回时仍有提议在等待，请用同样方式再次调用。不要在批次之间停下来问我。`,
        "- 在下一批之前学习我的跳过和编辑：留意我如何修改你的提议，不要再提议我跳过的内容。",
        "- 当所有条目都处理完毕后，停止并总结：我批准了什么、跳过了什么，以及你未处理的条目及其原因。",
    ].join("\n");
}

module.exports = { triagePrompt, MAX_BATCH, BATCH };
