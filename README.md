![](https://socialify.git.ci/AlbusGuo/albus-custom-about-blank/image?font=Inter&name=1&owner=1&pattern=Transparent&theme=Light)

[简体中文](README.md) | [English](README_EN.md)

# Custom About Blank

把 Obsidian 新标签页变成稳定, 高效且具有个人风格的工作入口.

Custom About Blank 直接增强 Obsidian 的空白新标签页. 它将搜索, 快捷方式, Logo, 文件统计和年度热力图组织在同一个页面中, 并提供两套可即时切换的完整布局. 插件优先复用 Obsidian API 和核心视图, 不会创建独立的主页文件.

## 主要特性

### 两种完整的新标签页布局

- **3D 视图**. 以等距 3D 年度热力图为视觉中心, 统计项作为符合相同透视关系的平台分布在热力图两侧. Logo, 标题, 搜索框和快捷方式保持紧凑对齐.
- **2D 视图**. 以 Logo 和标题为中心, 搭配平面年度热力图与两侧统计轨道. Logo 和标题可以渲染为支持指针扰动与默认动画的彩色粒子点阵.
- 点击新标签页页首的切换按钮即可直接切换样式, 无需打开额外菜单.

### Obsidian 原生搜索

- 在新标签页中嵌入 Obsidian 的搜索视图, 保留搜索语法, 搜索提示, 历史记录和结果交互.
- 搜索结果使用固定高度面板. 下方空间不足时自动向上展开.
- 只有点击搜索区域外部才会收起, 避免输入或操作提示时意外退出.

### 快捷方式

- 可以添加快捷方式和单层快捷方式组. 在设置页的快捷方式标题上方选择点击或悬停展开. 组内快捷方式以横排浮层显示在组卡片下方, 下方空间不足时向上展开, 主页布局保持不动. 点击成员执行, 按 Esc 或点击外部收起
- 直接拖动主页卡片或展开后的组内成员调整顺序. 组内有多页时, 拖到浮层上边缘或下边缘可滚动到其它页, 松手后显示目标页. 拖动中按 Esc 取消排序
- 每个快捷方式或组使用一个图标. 命令和库内文件可用联想输入, 文件默认在当前标签页打开, 也可选择新标签页或新窗口. 插件启用时会跟踪库内文件和父文件夹的改名或移动
- 链接支持 HTTP、HTTPS、mailto 和 obsidian 协议. 未写协议的域名会补全 HTTPS
- 本地文件和本地文件夹可填写本机绝对路径或 file 地址. HTML 可选择 Obsidian 网页浏览器或系统默认应用. 旧链接中的本地 HTML 仍使用网页浏览器
- 在单项、整组或组内成员右侧点击复制, 再点击目标列表的粘贴按钮. 与 Custom Buttons 互相复制时只传名称、单个图标及动作设置, 粘贴不会执行动作. 两个插件各自保存副本
- 快捷方式、组和统计项目在点击添加或保存后生效. 取消或关闭会放弃修改. 组内编辑、粘贴、删除和拖排需要确认整个组, 主页直接拖排仍即时保存

### Logo 与粒子效果

- 安装 [Custom Icons](https://github.com/AlbusGuo/albus-custom-icons) 后, 可直接通过其公开 API 选择 Logo 和快捷方式图标.
- 未安装 Custom Icons 时, Logo 自动退回系统文件选择器, 其他图标退回 Obsidian 默认选择能力.
- 2D 视图支持交互式粒子 Logo, 彩色逐像素采样, 自定义统一颜色, 粒子密度, 大小, 缩放, 扰动范围和扰动强度.
- 提供波浪, 浮动, 错落浮动, 心跳, 涟漪与呼吸等低开销默认动画.
- 3D 视图使用紧凑 Logo 与小标题, 并与搜索框保持垂直对齐.

### 文件与日期统计

- 内置文件数量和库空间统计.
- 自定义文件统计支持类似 Obsidian Bases 的嵌套条件组, 属性联想, 多种比较运算符和真实库属性来源.
- 纪念日可选择今天或过去的日期. 新建倒数日默认不重复, 也可按周、月或年重复. 已有倒数日仍按年计算
- 纪念日和一次性倒数日可分段编辑年、月、日. 点击数字打开月历, 可直接键入、用方向键调整或粘贴完整日期. 单箭头翻月, 双箭头翻年. 按 Enter 确认日期或按 Esc 还原, 也可直接点选日历中的日期. 最后点添加或保存
- 主页按本地自然日显示 "还有 N 天"、"就在今天" 或 "已经 N 天". 一次性倒数日过后自动转为累计天数, 重复倒数日次日切换到下一次. 每月 31 日和每年 2 月 29 日会跳过不存在的日期. 选择每月最后一天可覆盖所有月份
- 每年倒数用月日双列选择器, 每月倒数用单列选择器. 点击分段可选值, 也可键入数字或用方向键调整. 按 Esc 收起浮层, 点添加或保存后生效
- 在统计设置的默认分组中开启节日, 即可离线轮换 [lunar-typescript](https://github.com/6tail/lunar-typescript) 的主要公历和农历节日, 以及清明和冬至. 同日节名合并显示, 不计算放假和调休. 已添加过节日的配置自动开启, 其他配置默认关闭
- 2D 和 3D 主页的统计名称与数值会按可用宽度自动缩小以完整显示
- 点击自定义文件统计项可以打开匹配文件列表.
- 统计项支持拖拽交换位置, 2D 与 3D 视图使用各自匹配的排序动画.
- 内置统计, 自定义文件统计和日期统计具有稳定且可区分的颜色语义.

### 2D 与 3D 年度热力图

- 数据来源可以选择文件创建时间, 修改时间或笔记中的日期属性.
- 支持自定义颜色分段和空白格颜色.
- 点击有效日期可以查看当日文件列表.
- 年份按钮紧邻年份显示, 2D 和 3D 视图分别使用连续的小格与柱体过渡动画.
- Tooltip 使用 Obsidian 官方交互样式.

## 使用要求

- Obsidian `1.11.4` 或更高版本.
- 仅支持桌面端.
- 选择在 Obsidian 内查看本地 HTML 时, 需要启用 Web Viewer 核心插件.
- Custom Icons 是可选依赖. 未安装时插件仍可正常使用.

## 安装

### Obsidian 社区插件市场

1. 打开 `设置 -> 第三方插件 -> 浏览`.
2. 搜索 `Custom About Blank`.
3. 安装并启用插件.

### BRAT

在 BRAT 中添加以下仓库:

```text
https://github.com/AlbusGuo/albus-custom-about-blank
```

### 手动安装

从 [Releases](https://github.com/AlbusGuo/albus-custom-about-blank/releases) 下载以下三个文件, 放入库中的 `.obsidian/plugins/albus-custom-about-blank/`:

```text
main.js
manifest.json
styles.css
```

然后重新加载 Obsidian 并启用插件.

## 基本使用

1. 打开一个新的空白标签页.
2. 点击页首按钮切换 2D 或 3D 新标签页样式.
3. 在插件设置中配置快捷方式, Logo, 粒子效果, 统计项目和热力图数据来源.
4. 直接拖拽快捷方式或统计项调整顺序.

所有核心组件由布局统一管理. 插件不会要求用户分别维护多套组件开关.

## 兼容性与边界

- 同一时间启用多个 "替换新标签页" 的插件可能产生冲突.
- 插件只增强 Obsidian 空白视图, 不会修改普通 Markdown 页面.
- Web Viewer 通过临时回环地址读取本地 HTML 及其目录中的资源. 请只打开可信页面. 系统打开仅支持本机路径, 不支持网络共享、程序、脚本或系统快捷方式.
- 语义搜索和外部模型不包含在当前版本中. 搜索仍使用 Obsidian 原生能力.

## 开发

```bash
npm install
npm run build
```

生产构建会执行 TypeScript 检查并生成 `main.js` 和 `styles.css`.

## 致谢与参考

- 本项目 fork 自 [About Blank](https://github.com/Ai-Jani/about-blank) `1.2.0`, 原项目由 [Ai-Jani](https://github.com/Ai-Jani) 开发并以 MIT 许可证发布.
- [Home Tab Plus](https://github.com/Moyf/home-tab-plus) 为新标签页的信息组织, 搜索入口和粒子字标体验提供了重要参考.
- [Home Tab](https://github.com/olrenso/Obsidian-home-tab) 是 Home Tab Plus 的原始项目, 其浏览器式新标签页理念同样给予了启发.
- 粒子交互概念参考了 [Arknights-FlowingPoints](https://github.com/BlackCoder0/Arknights-FlowingPoints). 本插件针对 Obsidian DOM, 多窗口环境与性能边界进行了独立实现.
- 3D 热力图的视觉方向参考了 [github-badge-collection](https://github.com/AlbusGuo/github-badge-collection) 中的等距提交日历.
- 感谢 Obsidian 社区及以上项目的作者和贡献者.

## 许可证

[MIT License](LICENSE). Copyright (c) 2025 Ai-Jani and 2026 Albus.
