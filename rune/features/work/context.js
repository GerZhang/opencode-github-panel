// What the composer quotes and a new session's first prompt carries: an issue or pull request
// with its conversation, review state and changed files, as Markdown for the agent (src/context.ts).

const LIMIT = 24_000;
const DESCRIPTION = 8_000;
const FILES = 300;

/**
 * @typedef {{ label: string, subject: string, text: string }} Context
 * @typedef {{ reviews?: GhPanel.Reviews, files?: GhPanel.ChangedFile[] }} Extra
 */

/** An issue or pull request with its conversation, review state and changed files, as Markdown for the agent. @param {GhPanel.Item} item @param {Extra} [extra] @returns {Context} */
function itemContext(item, extra) {
    const more = extra === undefined ? {} : extra;
    const kind = item.kind === "pr" ? "拉取请求" : "议题";
    const pr = item.pr;
    const head = [
        `# ${item.kind === "pr" ? "拉取请求" : "议题"} ${item.repo}#${item.number}：${item.title}`,
        "",
        `- 状态：${item.draft && item.state === "OPEN" ? "草稿" : item.state.toLowerCase()}`,
        `- 作者：@${item.author}`,
        `- URL：${item.url}`,
        ...(item.labels.length > 0 ? [`- 标签：${item.labels.map((label) => label.name).join(", ")}`] : []),
        ...(item.assignees.length > 0 ? [`- 负责人：${item.assignees.map((login) => `@${login}`).join(", ")}`] : []),
        ...(item.milestone !== null ? [`- 里程碑：${item.milestone}`] : []),
        ...(pr === null
            ? []
            : [
                  `- 分支：${pr.head} → ${pr.base}${pr.cross ? "（来自 fork）" : ""}`,
                  `- 大小：+${pr.additions} −${pr.deletions}，共 ${pr.files} 个文件`,
                  ...(pr.review !== null ? [`- 审查结论：${pr.review.toLowerCase().replace(/_/g, " ")}`] : []),
                  ...(pr.checks.length > 0 ? [`- 检查：${checks(pr.checks)}`] : []),
              ]),
    ];
    const description = ["", "## 描述", "", clip(item.body.trim(), DESCRIPTION) || "_未提供描述。_"];
    const threads = (more.reviews?.threads ?? []).filter((thread) => !thread.resolved);
    const review = threads.length > 0 ? ["", `## 未解决的审查讨论（${threads.length}）`, ...threads.flatMap((thread) => ["", ...threadLines(thread)])] : [];
    const reviews = (more.reviews?.reviews ?? []).filter((entry) => entry.state === "APPROVED" || entry.state === "CHANGES_REQUESTED" || entry.body.trim() !== "");
    const verdicts = reviews.length > 0 ? ["", "## 审查", ...reviews.map((entry) => `- @${entry.author}：${entry.state.toLowerCase().replace(/_/g, " ")}${entry.body.trim() ? ` — ${oneLine(entry.body)}` : ""}`)] : [];
    const files =
        more.files !== undefined && more.files.length > 0
            ? [
                  "",
                  "## 更改的文件",
                  ...more.files.slice(0, FILES).map((file) => `- ${file.status} ${file.path} (+${file.additions} −${file.deletions})`),
                  ...(more.files.length > FILES ? [`- _另有 ${more.files.length - FILES} 个文件已省略。_`] : []),
              ]
            : [];
    // The newest comments matter most; older ones go first when the text is too long.
    const comments = item.comments.map((comment) => ["", `### @${comment.author}（${comment.created.slice(0, 10)}）`, "", clip(comment.body.trim(), DESCRIPTION)].join("\n"));
    const fixed = [...head, ...description, ...verdicts, ...review, ...files].join("\n");
    const kept = [];
    let size = fixed.length;
    for (const comment of [...comments].reverse()) {
        if (size + comment.length > LIMIT) break;
        kept.unshift(comment);
        size += comment.length;
    }
    const dropped = comments.length - kept.length;
    const conversation = comments.length > 0 ? ["", `## 评论（${comments.length}）`, ...(dropped > 0 ? ["", `_已省略 ${dropped} 条更早的评论。_`] : []), ...kept] : [];
    return {
        label: `#${item.number}`,
        subject: `GitHub ${kind} ${item.repo}#${item.number}（${item.url}）`,
        text: clip([fixed, ...conversation].join("\n")),
    };
}

/** @param {GhPanel.ReviewThread} thread */
function threadLines(thread) {
    const hunk = (thread.comments[0]?.hunk ?? "").split("\n").slice(-6).join("\n");
    return [
        `### ${thread.path}${thread.line !== null ? `:${thread.line}` : ""}${thread.outdated ? "（已过时）" : ""}`,
        "",
        "```diff",
        hunk,
        "```",
        ...thread.comments.flatMap((comment) => ["", `@${comment.author}：${comment.body.trim()}`]),
    ];
}

/** @param {{ name: string, state: string }[]} list */
function checks(list) {
    const failed = list.filter((check) => check.state === "failure").map((check) => check.name);
    const pending = list.filter((check) => check.state === "pending").length;
    const passed = list.filter((check) => check.state === "success").length;
    return [failed.length > 0 ? `失败：${failed.join("、")}` : "", pending > 0 ? `${pending} 项运行中` : "", `${passed} 项通过`].filter(Boolean).join("；");
}

/** @param {string} text */
function oneLine(text) {
    const flat = text.replace(/\s+/g, " ").trim();
    return flat.length > 200 ? `${flat.slice(0, 200)}…` : flat;
}

/** Text cut to a size, saying how much was left out. @param {string} text @param {number} [limit] */
function clip(text, limit) {
    const size = limit === undefined ? LIMIT : limit;
    return text.length > size ? `${text.slice(0, size)}\n…（已省略其余 ${text.length - size} 个字符）` : text;
}

module.exports = { itemContext };
