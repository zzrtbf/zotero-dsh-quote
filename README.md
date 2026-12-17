# Zotero DSH Quote

在 Zotero 里拖选论文原文，点 **引用到 DSH**，再自己切到 DSH 的任意对话，在输入框里按 **⌘V**。

得到的不是一段普通文本，而是和 DSH 自己“引用对话内容”一样的原生蓝色引用：有引号、摘要预览、悬停详情和移除按钮。

![在 Zotero 里拖选论文原文，弹窗里出现“引用到 DSH”](docs/screenshot-selection.webp)

![在 DSH 当前输入框中按 ⌘V 插入的原生 Zotero 引用](docs/screenshot-quote.webp)

> README 截图只保留功能区域；浏览器标签/地址栏、工作区与会话列表和无关对话内容已裁掉。

## 特性

- **选区即可引用**：在 Zotero 的 PDF 阅读器中选中文字，点选区弹窗里的“引用到 DSH”。
- **带上论文上下文**：引用包含论文标题、作者/年份、页码、原始选区、Zotero 条目链接和 PDF 的本地绝对路径。
- **DSH 原生引用**：DSH 侧插件调用 DSH 自己的 `inputActions.insertQuote`，不是用 CSS 仿造一个引用。
- **手动控制目标**：Zotero 只写剪贴板，不切窗口、不选对话，也不在“没有当前对话”时自动新建；你手动选好 DSH 对话再粘贴。
- **不需要 DSH API 凭据**：Zotero 侧不保存 token、cookie 或 DSH API 设置。

## 两个部分

| 目录 | 位置 | 作用 |
|---|---|---|
| `zotero-extension/` | Zotero 扩展 `zotero-dsh-chat@local` 2.0.1 | 选区弹窗 → 生成引用文本 → 写入系统剪贴板 |
| `dsh-plugin/` | DSH Client bundle `@local/dsh-zotero-quote` 1.0.1 | 在 DSH 输入框里拦截这次粘贴 → 调用原生 `insertQuote` |

两者只通过**系统剪贴板**通信。Zotero 侧把一段可读的 Markdown blockquote 和一个 HTML 注释形式的 JSON 数据放进剪贴板；DSH 侧在用户按 ⌘V 时读取、验证并转成原生引用。

## 安装

### Zotero 扩展

1. 打开 Zotero → 工具 → 插件 → 右上角齿轮 → **Install Plugin From File…**。
2. 选择 [`zotero-extension/dist/zotero-dsh-chat-2.0.1.xpi`](zotero-extension/dist/zotero-dsh-chat-2.0.1.xpi)。
3. 安装后重启 Zotero。

要求 Zotero 7–10（在 Zotero 10.0.10 上验证过）。不再有工具栏按钮或侧边栏，只在文本选区弹窗里增加一个按钮。

### DSH 插件

把本仓库的 [`dsh-plugin/`](dsh-plugin/) 目录作为 DSH Client bundle 安装：

- 在 DSH Web 的 **插件 → 添加插件** 中选择这个目录；或者
- 用当前 profile 的 `plugin_manager` 的 `install_bundle` 指向这个目录。

安装后刷新 DSH 页面。要求 DSH 的 `ui-conversation` 提供 `inputActions.insertQuote` 接口（0.3.0-rc.3 上验证过）。只装 Zotero 扩展、没装 DSH 插件时，粘贴得到的是可读的普通 Markdown 引用文本。

## 使用

1. 在 Zotero 阅读器的 PDF 里拖选文字。
2. 点选区弹窗里的 **引用到 DSH**。Zotero 会把引用写入剪贴板；不会自动切窗口。
3. 自己切到 DSH，选择想用的对话。
4. 点输入框，按 **⌘V**（Windows/Linux 为 Ctrl+V）。
5. 输入问题并发送。

DSH 插件只在以下条件同时满足时接管粘贴：剪贴板带 Zotero 引用标记、焦点在主会话的 `[data-composer-input]`、该输入框所属的 `data-conversation-session` 与当前主会话一致。其他情况走浏览器普通粘贴。

## 剪贴板里有什么

可读的部分是一段 Markdown blockquote（示例中的标题和位置用占位符代替）：

```text
Zotero 引用｜《<paper title>》 · 第 669 页
<Authors> · 2016
PDF: <Zotero data dir>/storage/<ATTACHMENT_KEY>/<paper>.pdf
Zotero 条目: zotero://select/library/items/<ITEM_KEY>

原文：
<selected text>
```

尾部另有 `<!--ZOTERO_DSH_QUOTE_V1:<URI-encoded JSON>-->`。JSON 字段包括 `text`、`title`、`authors`、`year`、`pageLabel`、`pageIndex`、`path`、`itemKey`、`attachmentKey`、`itemUri`、`attachmentUri` 和 `quoteText`。PDF 路径来自 Zotero 的 `attachment.getFilePathAsync()`。

DSH 的引用预览显示“Zotero 引用 + 选区开头”；悬停显示完整选区、标题、页码和路径。发送时 DSH 会把 `quoteText` 转成 Markdown blockquote，模型能看到包括 PDF 路径在内的全部文本。

## 目录

```text
zotero-dsh-quote/
├── README.md
├── LICENSE
├── CHANGELOG.md
├── .gitignore
├── docs/
│   ├── screenshot-selection.webp
│   └── screenshot-quote.webp
├── zotero-extension/
│   ├── manifest.json
│   ├── bootstrap.js
│   ├── prefs.js
│   ├── content/zotero-quote.js
│   ├── content/icons/
│   ├── scripts/build.mjs
│   └── dist/zotero-dsh-chat-2.0.1.xpi
└── dsh-plugin/
    ├── package.json
    ├── client.js
    ├── index.js
    ├── cordis.patch.yml
    └── README.md
```

## 开发

Zotero 扩展是纯 bootstrap 扩展，没有构建依赖；重新打包只需要 Node 和系统 `zip`：

```sh
node zotero-extension/scripts/build.mjs
```

它读取 `zotero-extension/manifest.json` 的版本，写出 `zotero-extension/dist/zotero-dsh-chat-<version>.xpi`。安装新 XPI 后要重启 Zotero。

`dsh-plugin/client.js` 是 DSH Web 的 `window.__ModuleLoader__` 模块；改完源码后需要让 profile 的链接重新加载（重新启用 bundle 或刷新 DSH 页面）。

## 已知限制

- 只处理当前主会话的输入框，不处理嵌在其他 occurrence 里的输入框。
- Zotero 点完只写剪贴板：不会自动跳转、不会自动选择/新建对话。
- 不会把 PDF 上传到远端；`path` 是当前机器上的绝对路径。DSH 对话里的 agent 需要有本地文件读取工具/权限，才能顺手打开 PDF。
- 通过 macOS 的 Zotero 10.0.10 和 DSH 0.3.0-rc.3 测试；其他版本未验证。
- Zotero manifest 里的 `update_url` 仍是占位地址 `https://example.invalid/...`（Zotero 安装需要这个字段）；还没有配置自动更新。发布 GitHub Releases 时把它换成真实的更新清单 URL 即可。

## Credits

本项目由 **zzrtbf** 与 **DeepSeek AI（DeepSeek Harness）** 一起开发：需求、使用反馈与验证由 zzrtbf 提出，代码实现、调试、打包和文档在 DeepSeek Harness 中协作完成。

Built together by zzrtbf and DeepSeek AI (DeepSeek Harness).

## License

[MIT](LICENSE)
