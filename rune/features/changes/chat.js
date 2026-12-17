// Quoting one changed file's diff into the composer, as the Changes view's "Add to chat" does.

const widgets = require("../../widgets.js");

const LIMIT = 24_000;

/**
 * Quotes one file's diff into the routed session's composer.
 * @param {GhPanel.App} app
 * @param {GhPanel.FileChange} file
 * @param {boolean} staged
 */
async function attachDiff(app, file, staged) {
    const cwd = app.repo.cwd();
    /** @type {string | undefined} */
    let patch;
    const done = await widgets.attempt(app, async () => {
        patch = await app.rpc.call("diff", { cwd, path: file.path, staged, untracked: file.untracked }, { rank: 1 });
        return true;
    });
    if (!done || patch === undefined || patch.trim() === "") {
        return;
    }
    const where = staged ? "在工作区中已暂存" : "在工作区中未提交";
    const text = `${file.path} 的差异\n\n${patch}`;
    const clipped =
        text.length > LIMIT ? `${text.slice(0, LIMIT)}\n…（已省略其余 ${text.length - LIMIT} 个字符）` : text;
    const label = file.path.split("/").pop() || file.path;
    require("../work.js").attach(app, { label, subject: `${file.path} 的差异（${where}）`, text: clipped }, app.t("changes.promptDiff"));
}

module.exports = { attachDiff };