# Tab Merge

极简 Chrome 浏览器标签页去重插件。采用 Google Material Design 3 (MD3) 设计风格，弹窗内仅保留一个按钮，一键清理当前窗口中的重复标签页。

## 特性

- **极简 Material Design 3 界面**：只有一个 MD3 Filled Pill 按钮，支持状态层、涟漪动效与深浅色模式自适应。
- **当前窗口去重**：仅扫描并清理当前浏览器窗口中打开的标签页，不影响其他窗口。
- **保留最新，关闭早期**：相同网址的标签页仅保留最新打开的那个，自动关闭更早打开的重复标签页（支持 Chrome 内存节省程序休眠替换后的顺序追踪）。
- **忽略参数与锚点**：比对网址时自动忽略 `?` 后的查询参数与 `#` 后的锚点，仅比较协议、域名与路径（例如 `https://example.com/a?x=1#top` 与 `https://example.com/a?y=2` 会被视为同一网址）。
- **平滑焦点切换**：如果当前正在浏览的标签页属于早期重复项，关闭后会自动切换到保留的最新标签页。
- **零外部依赖 & 隐私安全**：纯原生 HTML / CSS / JavaScript（Manifest V3），不收集、不上传任何浏览数据。

## 安装方法（开发者模式）

1. 克隆或下载本仓库代码：
   ```bash
   git clone https://github.com/chiled-squash/tab-merge.git
   ```
2. 在 Chrome 地址栏打开 `chrome://extensions/`。
3. 开启右上角的 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择本项目根目录。
5. 将 **Tab Merge** 固定到工具栏，点击图标并按下 **合并重复标签页** 即可使用。

## 本地测试

需要 Node.js 18+（零第三方依赖）：

```bash
node --test tests/dedupe.test.mjs
```

## 权限说明

- `tabs`：用于读取当前窗口中标签页的网址并关闭重复标签页。
- `storage`：仅使用 `chrome.storage.session` 在当前浏览器会话内记录标签页打开顺序，关闭浏览器后自动清空。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
