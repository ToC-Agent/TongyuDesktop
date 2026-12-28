# Electron 独立窗口规范

本规范适用于可以拖出 Tongyu 主窗口的操作系统级窗口。页面内 `el-dialog`、Drawer 和 Popover 继续遵守 `COMPONENTS.md`。

## 使用边界

使用 Desktop Tool Window：

- 表单较长，用户需要调整窗口尺寸；
- 用户需要同时对照主页面内容；
- 预览、配置或监控可能持续较长时间；
- 功能不属于主侧栏信息架构，但页面内弹层空间不足。

继续使用页面内 Dialog：

- 删除和危险操作确认；
- 少量字段的创建或编辑；
- 简单选择、快速预览和一次性反馈；
- Command Palette。

使用独立页面而不是工具窗口：

- 功能需要稳定 URL、侧栏入口和可恢复导航；
- 是高频、长期存在的一级业务域；
- 是持续工作的完整工作区。

## 窗口类型

| 类型 | parent | modal | 行为 |
| --- | --- | --- | --- |
| Desktop Tool Window | 有 | false | 可移出主窗口，父窗口仍可操作，默认单例 |
| Modal Desktop Window | 有 | true | 阻断父窗口，必须完成或取消 |
| Independent Workspace | 无 | false | 独立最小化和生命周期，仅经专项设计后使用 |

默认选择 Desktop Tool Window。不得为了“更像桌面应用”把所有 Dialog 窗口化。

## 架构契约

```text
Vue 入口
  -> contextBridge 白名单 API
  -> IPC
  -> electron/main/window-manager.ts
  -> BrowserWindow
  -> /windows/<type> 专用 Vue 路由
```

- 所有 `BrowserWindow` 只能由主进程窗口管理器创建。
- 渲染进程只提交已声明的语义窗口类型，不提交 URL、preload 路径或 `webPreferences`。
- 窗口类型必须是编译期联合类型和运行时白名单。
- 相同语义对象默认使用稳定单例键；再次打开时恢复、显示并聚焦已有窗口。
- 独立窗口使用专用路由和轻量外壳，不渲染主侧栏、主顶栏、最近记录和命令面板。

## 安全规则

- 必须保持 `contextIsolation: true` 和 `nodeIntegration: false`。
- preload 只暴露具体方法，禁止暴露完整 `ipcRenderer`。
- 未知窗口类型、超长参数和无法识别的父窗口必须拒绝。
- 禁止加载远程任意 URL；开发环境只允许项目固定 Vite 地址，生产环境只加载打包内的 `index.html`。
- Token、API Key、文件内容和完整业务对象不得放入 URL/hash/query。
- 启动上下文通过受限 IPC 返回；业务对象通常只传 ID，窗口通过现有 API 读取最新状态。
- 打开外部网站不属于独立业务窗口，必须经过单独的 URL 白名单与系统浏览器策略。

## 数据与通信

- 独立窗口复用现有 API 和校验逻辑，不复制新的业务协议。
- 保存成功后发送语义事件，例如 `model-config-saved`，主窗口收到后刷新 store。
- 窗口事件只表达“发生了什么”，不传递 API Key 或完整配置。
- 不在主窗口和子窗口长期维护两份可编辑业务状态。
- 父窗口销毁后，所属工具窗口随父窗口关闭；完全独立窗口需要另行定义退出策略。

## 生命周期

每个窗口必须明确：

1. 单例键；
2. 默认、最小和恢复尺寸；
3. 是否允许调整大小；
4. 重复打开时聚焦还是新建；
5. 未保存内容的关闭确认；
6. 保存中是否允许关闭；
7. 保存、取消和窗口右上角关闭的结果；
8. 父窗口退出后的行为；
9. 主窗口需要刷新的数据；
10. 崩溃与加载失败日志。

未保存状态由窗口显式通知主进程。用户点击系统关闭按钮时，由主进程显示原生确认框；保存成功先清除 dirty 状态，再关闭窗口。

## 视觉结构

独立工具窗口只包含：

```text
Window Header：标题、说明、可选状态
Scrollable Content：表单、详情或预览
Sticky Footer：保存状态、取消、主要动作
```

- 使用现有 `--ty-*` token 和主题语义色；
- 标准内容边距为 24–32px，窄窗口降为 16px；
- Footer 中主要动作位于最右；
- 窗口使用系统边框和拖动能力，不在页面内模拟第二套标题栏；
- Loading、Empty、Error、Ready、Saving 和 Dirty 状态必须可见。

## 验收

- Vite 开发环境与生产 `loadFile` 均能正确进入专用路由；
- 窗口可拖出主窗口，可调整到最小尺寸且内容仍可操作；
- 重复点击入口不创建重复窗口；
- 主窗口与工具窗口可并行操作，模态窗口按定义阻断；
- Token 不出现在 URL、日志和页面可见参数中；
- 保存后主窗口刷新，取消不写数据；
- Dirty 状态点击系统关闭按钮会确认；
- 键盘 Tab、Enter、Escape、焦点和屏幕缩放可用；
- 浅色、深色和 Windows 多屏/DPI 场景完成实际渲染验证；
- `pnpm typecheck`、`pnpm build` 通过，但不能替代原生窗口验收。
