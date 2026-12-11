# CarpetPlus 文档网站框架

这个仓库的 `website` 分支用于存放文档网站框架。Minecraft 版本分支只提供各自版本的 Markdown 文档。

# [CarpetPlus文档：https://ohhapple.github.io/CarpetPlus/](https://ohhapple.github.io/CarpetPlus/)

## 文件结构示例

```text
content/
  zh/
    header.md       中文语言配置和页头组件
    home.md         中文首页
    versions.md     中文版本列表页
    downloads.md    中文下载页
  en/
    header.md       英文语言配置和页头组件
    home.md         英文首页
    versions.md     英文版本列表页
    downloads.md    英文下载页
scripts/
  collect-docs.mjs  从版本分支收集文档
  build-site.mjs    通用网站构建引擎
  verify-site.mjs   部署前检查
src/
  site.css          通用网站样式
  site.js           主题、菜单和页面筛选
static/
  img/icon.png      网站图标
```

## 正式构建

```powershell
npm install
npm run collect
npm run build
npm run verify
```

`npm run collect` 只读取当前仓库的 `origin` 分支。版本分支包含以下文件时才会发布：

```json
{
  "publish": true
}
```

该文件位于版本分支的：

```text
website/metadata.json
```

可选的 `label` 和 `order` 也从这个文件读取：

```json
{
  "publish": true,
  "label": "Minecraft 26.4",
  "order": 202604
}
```

## 增量构建

构建器会为每个版本计算内容哈希和页面路径哈希：

- 相同 Markdown 正文使用内容指纹共享渲染结果。
- 新版本即使第一次出现，只要页面正文相同，也不会重复解析和渲染这些页面。
- 内容完全没有变化的版本直接复用上次生成的 HTML。
- 只修改某个版本的 Markdown 时，只重新构建该版本。
- 新增版本时，只构建新增版本，已有版本继续复用。
- 页面路径结构变化时，安全回退为完整构建。
- 框架、页头、语言配置或渲染器变化时，缓存的文档页面自动失效。
- 删除版本时先执行完整清理，避免旧页面残留。
- Markdown 解析出的标题、目录结构和页面元数据保存在构建状态中。

GitHub Actions 会把构建状态持久保存在 `build/site-cache` 缓存中。最终仍会上传完整静态站点，因为 GitHub Pages 使用整站 artifact 部署；这部分无法只替换单个目录。

缓存只有在网站校验成功后才会更新，构建或校验失败不会覆盖上一份可用缓存。
保存新缓存后会自动删除旧的 `carpetplus-site-` 缓存，避免缓存持续累积。

每次部署后的历史清理会保留最近 5 次已完成工作流运行和最近 5 次
GitHub Pages deployments，其余记录自动删除。

## 页头文件

每种语言用一个 `header.md` 控制语言信息和页头组件。

最小可用示例：

```md
---
kind: header
language: ja
htmlLang: ja
label: 日本語
order: 30
defaultLanguage: false
---
```

只写这些字段也可以工作。没有写出的项目名称、作者、链接、界面文字、页头组件和其他页面，会自动继承默认语言。

如果页头 Markdown 正文为空，页头组件也继承默认语言。只要正文中写了任意组件，这个语言的页头组件就由该文件完整控制。

### 语言字段

| 字段 | 作用 | 是否必填 |
| --- | --- | --- |
| `kind` | 必须是 `header` | 是 |
| `language` | 语言内部 ID，例如 `zh`、`en`、`ja` | 是 |
| `htmlLang` | 浏览器语言标签，例如 `zh-CN`、`en`、`ja` | 是 |
| `label` | 语言选择器中显示的文字 | 是 |
| `order` | 语言选择器排序，数字越小越靠前 | 可选 |
| `defaultLanguage` | 默认语言标记；只有默认语言需要写 `true`，并且必须恰好有一个 | 仅默认语言需要 |
| `inheritPages` | 是否继承默认语言页面，默认是 `true` | 可选 |

`order` 只影响语言选择器顺序，不要求使用 10 的倍数，可以填写任意数字。

### 项目字段

| 字段 | 作用 |
| --- | --- |
| `name` | 项目名称 |
| `baseUrl` | GitHub Pages 部署路径 |
| `author` | 页脚版权中的作者名称 |
| `authorUrl` | 作者链接 |
| `githubUrl` | GitHub 仓库链接 |
| `issuesUrl` | 问题反馈链接 |
| `logo` | 页头图标和网站图标 |
| `description` | 网站默认描述 |

非默认语言可以省略这些字段，它们会从默认语言继承。

### 界面文字

`docs`、`authorLabel`、`issuesLabel`、`clear`、`notFound` 等字段用于覆盖界面文字。

非默认语言可以只翻译需要的字段，缺失部分自动继承默认语言。不要重复写同一个键，否则构建会直接报出重复键错误。

## 页头组件

页头组件写在 `header.md` 的 front matter 后面。每个组件都是一个独立的 Markdown 代码块。

### 品牌

````md
```brand
text: CarpetPlus
logo: img/icon.png
```
````

可以修改 `text` 和 `logo`，不需要品牌时删除整个代码块。

### 按钮

````md
```button
text: 版本
href: versions
```
````

按钮字段：

| 字段 | 作用 |
| --- | --- |
| `text` | 按钮文字 |
| `href` | 目标页面 ID、Markdown 文件名或外部链接 |
| `footer` | 设为 `true` 时同时在页脚生成文字链接 |
| `target` | 可选，例如 `_blank` |
| `variant` | 可选；设为 `secondary` 时使用深色卡片按钮，适合下载入口 |

按钮先后顺序就是这些代码块在 `header.md` 中出现的顺序。

### 语言选择

````md
```language
```
````

删除该组件即可隐藏语言选择器。

### 移动端文档菜单

````md
```menu
```
````

### 主题切换

````md
```theme
```
````

### GitHub

````md
```github
url: https://github.com/example/project
```
````

`url` 可以省略，省略时使用页头中的 `githubUrl`。

### 项目样式

````md
```style
:root {
  --color-primary: #d14949;
  --color-primary-strong: #ef6262;
}
```
````

`style` 组件中的 CSS 会写入页面 `<head>`。颜色、圆角、间距和项目专属样式都可以写在这里，不需要额外的 `project.css`。

## 按钮链接规则

组件最终会生成普通的 `<a href="...">` 超链接。

### 页面 ID

```md
href: versions
```

会查找当前语言中 ID 为 `versions` 的页面，并生成对应语言的地址：

```text
/CarpetPlus/versions/
/CarpetPlus/en/versions/
```

### Markdown 文件名

```md
href: support.md
```

等同于：

```md
href: support
```

### 文档入口

```md
href: docs
```

会跳转到当前语言的文档入口。

### 外部链接

```md
href: https://example.com
```

外部链接不会改写，并且默认在新标签页打开。

### 站点绝对路径

```md
href: /some/path/
```

以 `/` 开头的链接会原样保留。

## 页面文件

除 `header.md` 外，`content/` 中的每个 Markdown 文件都会生成一个页面。

页面默认路径来自文件名：

```text
home.md      -> /
versions.md  -> /versions/
downloads.md -> /downloads/
support.md   -> /support/
```

页面头部示例：

```md
---
title: 支持
language: zh
---
```

| 字段 | 作用 | 是否必填 |
| --- | --- | --- |
| `title` | 页面标题和浏览器标题 | 建议填写 |
| `language` | 页面所属语言 ID | 是 |
| `path` | 自定义 URL 路径 | 可选 |

`path` 示例：

```md
---
title: 帮助中心
language: zh
path: help
---
```

页面会生成到 `/help/`。

## 页面按钮

页面中的按钮使用相同的 `button` 组件：

````md
```button
text: 全部版本
href: versions
summary: '{minecraftVersions}'
```
````

`summary` 是可选说明文字，支持：

| 占位符 | 内容 |
| --- | --- |
| `{minecraftVersions}` | 已发布的 Minecraft 版本数量 |
| `{versions}` | 已发布的版本文档数量 |

页面按钮的先后顺序就是代码块在页面 Markdown 中的位置。

## 版本列表组件

````md
```versions
```
````

该组件自动输出：

- 版本搜索框。
- 最新版本和历史版本列表。
- 缺少当前语言文档时的提示。
- 到对应版本文档的链接。

可以把它放在页面的任意位置，也可以和其他 Markdown 内容组合。

## 新增页面

例如新增支持页面：

1. 新增 `content/zh/support.md`：

```md
---
title: 支持
language: zh
---

# 支持

这里写页面内容。
```

2. 如需页头按钮，在 `content/zh/header.md` 中增加：

````md
```button
text: 支持
href: support
```
````

不需要修改构建代码。

## 删除页面

删除对应页面 Markdown 文件即可移除页面。

如果还要移除页头按钮，再删除 `header.md` 中对应的 `button` 组件。

## 新增语言

可以直接创建：

```text
content/ja/header.md
```

内容：

```md
---
kind: header
language: ja
htmlLang: ja
label: 日本語
order: 30
defaultLanguage: false
---
```

保存后语言会自动加入右上角语言选择器。

此时：

- 项目名称、作者、链接等从默认语言继承。
- 页头组件从默认语言继承。
- 页面从默认语言继承。
- 界面文字缺失部分从默认语言继承。

需要翻译页面时，在其他语言目录添加同名文件：

```text
content/ja/home.md
```

内容：

```md
---
title: CarpetPlus
language: ja
---

# CarpetPlus

这里写日语内容。
```

同名页面会覆盖继承页面，没有覆盖的页面继续继承默认语言。

语言 ID 可以使用字母、数字、`_` 和 `-`。自定义语言也可以使用自定义 ID。`htmlLang` 建议使用浏览器支持的语言标签，例如：

```text
zh-CN
en
ja
de
fr
x-custom-language
```

## 版本文档和语言的关联

网站语言和版本分支文档通过文件夹名称关联。

默认语言文档直接放在：

```text
website/docs/
```

例如：

```text
website/docs/index.md
website/docs/rules.md
website/docs/commands.md
```

其他语言使用与 `header.md` 的 `language` 相同的目录名：

```text
website/docs/en/index.md
website/docs/ja/index.md
```

版本文档文件内部不需要写 `language` 字段。

如果当前语言的网站页面存在，但某个版本没有对应语言的文档：

1. 版本列表仍然可以选择该版本。
2. 文档链接会回退到该版本已有的语言。
3. 页面会显示该版本缺少当前语言文档的提示。

## 发布流程

版本分支推送后，网站工作流会重新收集所有带以下配置的分支：

```json
{
  "publish": true
}
```

发布新版本时不需要修改 `website` 分支里的构建代码。只需要保证版本分支包含有效的 `website/metadata.json` 和 `website/docs/`。

## 文字颜色

正文和页面组件的可见文字可以使用预设颜色标记：

```md
普通文字，{red}红色文字{/red}，{blue}蓝色文字{/blue}。
```

```button
text: 下载
source: {orange}CurseForge{/orange}
```

支持 `red`、`orange`、`yellow`、`green`、`cyan`、`blue`、`purple`、`pink`、
`gray` 和动态彩虹色 `jeb_`。标记内部仍可正常使用粗体、链接和行内代码：

```md
{green}**重点内容**和[链接](downloads.md){/green}
```

未知颜色不会生效，会原样显示。同一段文字可以嵌套不同的颜色标记。
`jeb_` 使用循环彩虹渐变；启用“减少动态效果”时会保持静态颜色。

## 代码高亮

代码块高亮由代码围栏中的语言名称明确声明。

整段颜色：

````md
```red
整段文字显示为红色
```
````

支持：

```text
red
orange
yellow
green
cyan
blue
purple
pink
gray
jeb_
```

通用高亮：

````md
```code
name: CarpetPlus
enabled: true
count: 26
```
````

`code` 只高亮通用的键值对、字符串、数字、布尔值、注释和 `{}[](),:=<>` 等标点，不针对任何编程语言。其他语言名或 `text` 按普通代码块显示。

所有版本分支的 `website/docs` 都经过同一个渲染器，因此在版本分支中直接使用上述代码围栏即可。

## 本页目录

文档中出现至少两个标题时，会自动在宽屏右侧显示“本页目录”：

- 按一级、二级、三级及更深标题自动生成层级目录。
- 子标题会缩进显示在父标题下面。
- 目录区域独立滚动，并固定在页面右侧。
- 点击条目会尽量滚动到屏幕中部，并临时高亮所点击的标题。
- 当前阅读位置会自动高亮。
- 页面搜索过滤后，被隐藏条目的目录链接也会同步隐藏。
- 窄屏和手机端自动隐藏。

不需要目录时，在文档 front matter 中设置：

```yaml
outline: false
```

规则、指令、记录器等标题较多的页面都会自动获得该目录，不需要维护额外配置。
