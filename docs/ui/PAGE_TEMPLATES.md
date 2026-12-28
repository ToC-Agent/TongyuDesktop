# 页面模板

页面模板约束信息层级和主要区域，不规定具体业务文案。一个页面只能有一个主模板，局部可以组合共享组件。

## DashboardPage

适用于首页、概览和“继续工作”入口。

```text
PageHeader（可省略重复标题）
Primary Task / Hero
Quick Actions
Recent Items / Summary
```

- 主要任务必须最醒目，快捷入口不超过一屏可理解范围。
- 不把所有业务对象都复制成首页卡片；首页负责开始或继续工作。

## ListPage

适用于同类对象的浏览、筛选、排序和批量操作。

```text
PageHeader
Tabs（可选）
Toolbar：Search / Filter / Batch Actions
List or Table
Pagination / Load More
```

- 搜索和筛选保持在列表上方。
- 行级动作靠近记录；低频动作收入更多菜单。
- 选择态、Hover 和键盘焦点必须区分。

## ListDetailPage

适用于任务、资料等“选择对象后查看详情”的场景。

```text
PageHeader
Toolbar（可选）
┌──────────────┬────────────────────┐
│ List         │ Inspector / Detail │
└──────────────┴────────────────────┘
```

- 左侧负责定位对象，右侧负责对象详情和动作。
- 未选择对象时，详情区显示引导空态而不是空白。
- 不大于 960px 时改为上下布局，或使用可返回列表的单区切换；不得直接丢弃详情。

## CatalogPage

适用于专家、技能、连接器等能力目录。

```text
PageHeader
Tabs / Category + Search
Responsive Card Grid
Detail Inspector or Dialog（可选）
```

- 使用响应式网格，卡片表达独立且可比较的对象。
- 分类、搜索和结果数量位于同一个工具栏语境。
- 卡片详情多且需要持续对照时用 Inspector；短信息可用 Dialog。

## WorkspacePage

适用于聊天、任务执行、编辑器等需要持续停留的核心工作区。

```text
Context Sidebar（可选）
Workspace Header
Scrollable Content / Result
Persistent Composer or Action Bar
```

- 明确唯一的主滚动区域。
- 输入区或操作栏固定时，不得遮挡内容末尾。
- 状态和错误靠近其影响的工作区域。
- 页面可放宽内容宽度，但仍使用应用骨架和统一外边距。

## SettingsPage

适用于账号、连接、设备、主题、工作区和诊断能力。

```text
PageHeader
Settings Sections
  Section Title + Description
  Fields / Status / Actions
```

- 按用户目标分组，不按后端接口分组。
- 状态展示和修改动作放在同一分组。
- 危险操作独立分区并明确后果。
- 窄窗口下卡片单列，标签与值允许换行。

## FormDialog

适用于创建、编辑、确认等短流程。

```text
Dialog Title
Description（可选）
Form Fields
Inline Validation
Footer: Cancel / Primary Action
```

- 单次完成、字段适量、无需持续对照页面内容时使用 Dialog。
- 多步、字段很多或需要预览时，改用 Drawer 或独立页面。
- 取消在左、主要提交在右；提交期间防止重复触发。
- Escape 可以关闭无未保存内容的弹层；有未保存内容时先确认。

## 选择模板的顺序

1. 用户是在“浏览对象”“选择后查看详情”“挑选能力”“持续工作”还是“配置系统”？
2. 该任务是否需要独立 URL 和可恢复上下文？
3. 是否需要同时对照多个区域？
4. 流程完成后用户是否应回到原页面？

优先使用最简单且能完整承载任务的模板。
