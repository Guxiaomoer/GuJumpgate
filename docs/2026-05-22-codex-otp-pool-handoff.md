---
type: handoff
title: CodeX OTP 接码池 UI 交接记录
created: 2026-05-22
tags: [gujumpgate, codex, otp-url-pool, sidepanel, handoff]
---

# CodeX OTP 接码池 UI 交接记录

## 用户真实诉求

用户不是要一个简单 textarea，也不是要把 CodeX 接码池藏在底部 `接码设置` 折叠区。

用户要的是：

- **新增一个独立的 `CodeX 接码池` 卡片**，不要理解成它和 PayPal `Hosted 接码池` 有业务关系。
- 它只是视觉位置和管理交互可以参考 `Hosted 接码池`，但数据、使用记录、显示逻辑、fallback 清理都必须独立。
- `CodeX 接码池` 在 Plus 配置区域直接展示。
- 展示形态、管理能力要完整，包括：
  - 展开 / 收起
  - 刷新
  - 清空次数
  - 全部删除
  - 导入号码
  - 已加载数量 / 有使用记录数量 / 累计使用次数
  - 搜索号码 / 接口
  - 筛选：全部 / 当前 / 0 次 / 已使用 / 异常
  - 每条记录显示手机号、验证码接口、使用次数
  - 每条记录支持：次数 +1 / 清零 / 删除

用户原话方向：

> 就是新加一个卡片啊和 Hosted 接码池 一样的展示出来啊

后续实现不要再只放一个 `textarea`。

## 已经完成的上下文

### 1. OTP URL 池底层能力已存在

相关文件：

- `phone-sms/providers/otp-url-pool.js`

已有能力：

- provider id：`otp-url-pool`
- 配置字段：`otpUrlPoolText`
- 使用记录字段：`otpUrlPoolUsage`
- 号码池格式：
  - `手机号----验证码接口URL`
  - 可选历史格式：`手机号----验证码接口URL----已用次数`
- 每个手机号最多成功使用 3 次。
- provider 选择号码时会读取 `otpUrlPoolUsage`。
- 成功完成验证码后 `finishActivation()` 会写回 `otpUrlPoolUsage`。

注意：CodeX OTP provider 的 usage key 不是 `手机号----URL`，而是：

```js
`${手机号数字}::${token}`
```

对应逻辑在 `phone-sms/providers/otp-url-pool.js`：

```js
function buildUsageKey(phoneNumber = '', token = '') {
  const digits = getPhoneDigits(phoneNumber);
  const rawToken = parseOtpToken(token);
  return `${digits}::${rawToken}`;
}
```

使用次数字段名是：

```js
usedCount
```

不是 Hosted 管理器默认使用的 `useCount`。

### 2. `接码设置` 看不见的历史根因已处理

曾经 `sidepanel/sidepanel.css` 顶部有强隐藏：

```css
#ip-proxy-section,
#phone-verification-section {
  display: none !important;
}
```

已改为只隐藏：

```css
#ip-proxy-section {
  display: none !important;
}
```

所以 `phone-verification-section` 不再被 CSS 压死。

### 3. `codex` flow 能力映射已处理

相关文件：

- `shared/flow-capabilities.js`

已把 `activeFlowId='codex'` 规范化为 OpenAI 能力，避免 CodeX 下 `canShowPhoneSettings=false`。

### 4. 昨晚已经把 CodeX 池放到了 Plus 区域，但只是 textarea

相关文件：

- `sidepanel/sidepanel.html`

当前已经在 `Hosted 接码池` 后面加了：

```html
<div class="data-row data-check-row" id="row-otp-url-pool" style="display:none;">
  <span class="data-label">CodeX 接码池</span>
  <div class="hotmail-import-box hosted-sms-pool-box">
    <div class="section-mini-header">
      <div class="section-mini-copy">
        <span class="section-label">CodeX 接码池</span>
        <span class="data-value">CodeX/OAuth 手机验证号码和验证码接口按行绑定</span>
      </div>
    </div>
    <textarea id="input-otp-url-pool" class="data-textarea mono" rows="4"
      placeholder="手机号----CodeX 验证码接口 URL&#10;手机号----https://otp.985008.xyz?token=...----已用次数可选"></textarea>
  </div>
</div>
```

这个实现不满足用户要求，需要改成 Hosted 同款管理 UI。

### 5. 底部旧入口已改成提示

底部 `CodeX 接码设置` 内旧 textarea 已改成 note：

```html
<div class="data-row" id="row-otp-url-pool-note" style="display:none;">
  <span class="data-label">CodeX 接码号码池</span>
  <span class="data-value">请在上方 Plus 区域的 CodeX 接码池中配置。</span>
</div>
```

这点可以保留，避免出现两个配置入口。

## 当前中断点

正在尝试把 `sidepanel/hosted-sms-pool-manager.js` 参数化，让它既能管理 PayPal Hosted 接码池，也能管理 CodeX OTP URL 池。

已经新增了两个测试到：

- `tests/sidepanel-hosted-sms-pool-manager.test.js`

新增测试名：

```js
test('hosted sms pool manager can be configured for CodeX OTP URL pool labels and phone normalization', async () => { ... })

test('hosted sms pool manager stores CodeX usage with OTP provider keys when incrementing usage', async () => { ... })
```

当前测试状态：

```bash
node --test tests\sidepanel-hosted-sms-pool-manager.test.js
```

预期当前失败，失败原因是现有 manager 仍硬编码 Hosted 行为：

- 空状态文案仍是 `导入 PayPal Hosted 接码号码...`
- 手机号规范化仍按 PayPal 美国号码剪掉开头 `1`
- 使用记录 key 仍是 `phone----url`
- 使用次数字段仍是 `useCount`

注意：刚才尝试用脚本重写 `hosted-sms-pool-manager.js` 失败了，原因是脚本内模板字符串嵌套反引号导致 Node 解析错误。失败发生在脚本执行阶段，目标文件没有被改写。当前 `sidepanel/hosted-sms-pool-manager.js` 仍是原始 Hosted 专用实现。

## 后续推荐实现路线

### 目标

不要把 CodeX 池挂到 Hosted 池业务逻辑上。可选做法有两种：

1. 抽一个通用池管理器，让 Hosted 和 CodeX 各自独立实例化。
2. 或新增一个独立 `otp-url-pool-manager.js`，复制必要交互但不依赖 Hosted 业务字段。

推荐优先选 1，但命名和接入必须体现“通用池管理器”，不要让后续维护者以为 CodeX 和 Hosted 有业务关系。

### Step 1：参数化 `sidepanel/hosted-sms-pool-manager.js`

文件：

- `sidepanel/hosted-sms-pool-manager.js`

建议新增/支持的 `constants`：

```js
{
  poolLabel: 'CodeX 接码池',
  emptyListText: '还没有 CodeX 接码号码，先导入一批号码再开始。',
  emptySummaryText: '导入 CodeX 接码号码，每行一个号码和验证码接口。',
  updatingSummaryText: '正在更新 CodeX 号池...',
  refreshSummaryText: '正在刷新 CodeX 号池...',
  importEmptyText: '请先粘贴 CodeX 接码号码，每行一个号码和验证码接口。',
  deleteEntryTitle: '删除 CodeX 接码号码',
  clearUsedTitle: '清空 CodeX 使用次数',
  clearUsedMessage: '确认清空 CodeX 接码池的使用次数吗？号码本身会保留。',
  deleteAllTitle: '删除 CodeX 接码池',
  deleteAllMessage: '确认删除当前全部 CodeX 接码号码吗？此操作不可撤销。',
  normalizePhone: (value) => String(value || '').replace(/\D+/g, ''),
  formatPhoneHint: () => '',
  usageCountProperty: 'usedCount',
  buildUsageKey: (phone, url) => {
    const digits = String(phone || '').replace(/\D+/g, '');
    const parsed = new URL(url);
    const token = String(parsed.searchParams.get('token') || parsed.searchParams.get('t') || '').trim();
    return `${digits}::${token}`;
  }
}
```

Hosted 默认不传这些参数时，行为必须保持现状。

关键改造点：

1. 文案不要硬编码 `Hosted` / `PayPal Hosted`。
2. `normalizePoolPhone()` 默认仍走 `normalizeUsHostedPhoneDigits()`，但如果 `constants.normalizePhone` 存在，则使用它。
3. `buildKey()` 默认仍返回 `phone----url`，但如果 `constants.buildUsageKey` 存在，则用它。
4. `normalizeUsage()` 要兼容 `useCount` 和 `usedCount`：

```js
const useCount = Math.max(0, Math.floor(Number(
  usage.useCount ?? usage.usedCount ?? usage.usageCount ?? legacyUsedCount
) || 0));
```

5. 写 usage 时，Hosted 写 `useCount`，CodeX 写 `usedCount`：

```js
nextUsage[entry.key] = {
  ...(nextUsage[entry.key] || {}),
  [usageCountProperty]: nextCount,
  usedAt: Date.now(),
  lastAttemptAt: ...,
  lastError: ...,
};
```

6. UI 中 `PayPal 填 xxx` 只对 Hosted 默认显示；CodeX 通过 `formatPhoneHint: () => ''` 关闭。

### Step 2：把 CodeX 卡片 HTML 改成 Hosted 同款结构

文件：

- `sidepanel/sidepanel.html`

把当前 `row-otp-url-pool` 内的简单 textarea 改为类似 Hosted 的结构，但 ID 独立：

建议 ID：

```html
btn-toggle-otp-url-pool
otp-url-pool-shell
input-otp-url-pool
btn-otp-url-pool-refresh
btn-otp-url-pool-clear-used
btn-otp-url-pool-delete-all
input-otp-url-pool-import
btn-otp-url-pool-import
otp-url-pool-summary
input-otp-url-pool-search
select-otp-url-pool-filter
otp-url-pool-list
```

注意：`input-otp-url-pool` 应继续作为隐藏/持久化 textarea 使用，像 Hosted 的 `input-hosted-checkout-sms-pool` 一样。导入框应使用 `input-otp-url-pool-import`。

结构应类似：

```html
<textarea id="input-otp-url-pool" class="data-textarea mono" hidden></textarea>
...
<button id="btn-toggle-otp-url-pool">展开</button>
...
<div id="otp-url-pool-shell" class="hosted-sms-pool-shell is-collapsed" hidden>
  <button id="btn-otp-url-pool-refresh">刷新</button>
  <button id="btn-otp-url-pool-clear-used">清空次数</button>
  <button id="btn-otp-url-pool-delete-all">全部删除</button>
  <textarea id="input-otp-url-pool-import" ...></textarea>
  <button id="btn-otp-url-pool-import">导入号码</button>
  <div id="otp-url-pool-summary">导入 CodeX 接码号码，每行一个号码和验证码接口。</div>
  <input id="input-otp-url-pool-search" ... />
  <select id="select-otp-url-pool-filter">...</select>
  <div id="otp-url-pool-list" class="luckmail-list"></div>
</div>
```

### Step 3：在 `sidepanel.js` 绑定 CodeX DOM

文件：

- `sidepanel/sidepanel.js`

在 Hosted DOM 常量附近新增：

```js
const btnToggleOtpUrlPool = document.getElementById('btn-toggle-otp-url-pool');
const otpUrlPoolShell = document.getElementById('otp-url-pool-shell');
const btnOtpUrlPoolRefresh = document.getElementById('btn-otp-url-pool-refresh');
const btnOtpUrlPoolClearUsed = document.getElementById('btn-otp-url-pool-clear-used');
const btnOtpUrlPoolDeleteAll = document.getElementById('btn-otp-url-pool-delete-all');
const inputOtpUrlPoolImport = document.getElementById('input-otp-url-pool-import');
const btnOtpUrlPoolImport = document.getElementById('btn-otp-url-pool-import');
const otpUrlPoolSummary = document.getElementById('otp-url-pool-summary');
const inputOtpUrlPoolSearch = document.getElementById('input-otp-url-pool-search');
const selectOtpUrlPoolFilter = document.getElementById('select-otp-url-pool-filter');
const otpUrlPoolList = document.getElementById('otp-url-pool-list');
```

需要确认 `inputOtpUrlPool` 已存在，当前应该在文件中已有：

```js
const inputOtpUrlPool = document.getElementById('input-otp-url-pool');
```

### Step 4：实例化第二个 pool manager

文件：

- `sidepanel/sidepanel.js`

在 `hostedSmsPoolManager` 创建后，创建 `otpUrlPoolManager`：

```js
const otpUrlPoolManager = window.SidepanelHostedSmsPoolManager?.createHostedSmsPoolManager({
  dom: {
    btnHostedSmsPoolRefresh: btnOtpUrlPoolRefresh,
    btnHostedSmsPoolClearUsed: btnOtpUrlPoolClearUsed,
    btnHostedSmsPoolDeleteAll: btnOtpUrlPoolDeleteAll,
    inputHostedSmsPoolImport: inputOtpUrlPoolImport,
    btnHostedSmsPoolImport: btnOtpUrlPoolImport,
    hostedSmsPoolSummary: otpUrlPoolSummary,
    inputHostedSmsPoolSearch: inputOtpUrlPoolSearch,
    selectHostedSmsPoolFilter: selectOtpUrlPoolFilter,
    hostedSmsPoolList: otpUrlPoolList,
  },
  helpers: {
    copyTextToClipboard,
    escapeHtml,
    openConfirmModal,
    showToast,
  },
  state: {
    getText: () => normalizeHostedCheckoutSmsPoolTextValue(inputOtpUrlPool?.value || latestState?.otpUrlPoolText || ''),
    setText: (text) => {
      const normalized = normalizeHostedCheckoutSmsPoolTextValue(text);
      if (inputOtpUrlPool) inputOtpUrlPool.value = normalized;
      syncLatestState({ otpUrlPoolText: normalized });
    },
    getUsage: () => latestState?.otpUrlPoolUsage || {},
    setUsage: (usage) => {
      syncLatestState({ otpUrlPoolUsage: usage && typeof usage === 'object' ? usage : {} });
    },
    getCurrentEntry: () => latestState?.currentPhoneVerificationActivation || null,
    isVisible: () => Boolean(rowOtpUrlPool) && rowOtpUrlPool.style.display !== 'none',
  },
  actions: {
    persistPool: async () => {
      markSettingsDirty(true);
      await saveSettings({ silent: true });
    },
    clearFallback: () => {},
  },
  constants: {
    poolLabel: 'CodeX 接码池',
    emptyListText: '还没有 CodeX 接码号码，先导入一批号码再开始。',
    emptySummaryText: '导入 CodeX 接码号码，每行一个号码和验证码接口。',
    updatingSummaryText: '正在更新 CodeX 号池...',
    refreshSummaryText: '正在刷新 CodeX 号池...',
    importEmptyText: '请先粘贴 CodeX 接码号码，每行一个号码和验证码接口。',
    deleteEntryTitle: '删除 CodeX 接码号码',
    clearUsedTitle: '清空 CodeX 使用次数',
    clearUsedMessage: '确认清空 CodeX 接码池的使用次数吗？号码本身会保留。',
    deleteAllTitle: '删除 CodeX 接码池',
    deleteAllMessage: '确认删除当前全部 CodeX 接码号码吗？此操作不可撤销。',
    normalizePhone: (value) => String(value || '').replace(/\D+/g, ''),
    formatPhoneHint: () => '',
    usageCountProperty: 'usedCount',
    buildUsageKey: (phone, url) => {
      const digits = String(phone || '').replace(/\D+/g, '');
      try {
        const parsed = new URL(url);
        const token = String(parsed.searchParams.get('token') || parsed.searchParams.get('t') || '').trim();
        return token ? `${digits}::${token}` : `${digits}::${url}`;
      } catch {
        return `${digits}::${url}`;
      }
    },
  },
});
```

并绑定：

```js
const queueOtpUrlPoolRefresh = otpUrlPoolManager?.queueRefresh || (() => {});
const resetOtpUrlPoolManager = otpUrlPoolManager?.reset || (() => {});
const bindOtpUrlPoolEvents = otpUrlPoolManager?.bindEvents || (() => {});
bindOtpUrlPoolEvents();
```

### Step 5：加 CodeX 展开/收起状态

参考 Hosted 的：

```js
const HOSTED_SMS_POOL_EXPANDED_STORAGE_KEY = '...';
let hostedSmsPoolExpanded = false;
function updateHostedSmsPoolCollapseUI(...) { ... }
```

为 CodeX 加：

```js
const OTP_URL_POOL_EXPANDED_STORAGE_KEY = 'multipage-otp-url-pool-expanded';
let otpUrlPoolExpanded = false;
```

函数：

```js
function updateOtpUrlPoolCollapseUI(expanded = otpUrlPoolExpanded) { ... }
function setOtpUrlPoolExpanded(expanded) { ... }
```

逻辑同 Hosted：

- 按钮文字：展开 / 收起
- shell hidden / class `is-collapsed`
- 展开后 `queueOtpUrlPoolRefresh()`

### Step 6：显示/隐藏时刷新或 reset

文件：

- `sidepanel/sidepanel.js`

当前 `updatePlusModeUI()` 已把 `rowOtpUrlPool` 放进 PayPal Plus rows：

```js
typeof rowOtpUrlPool !== 'undefined' ? rowOtpUrlPool : null,
```

需要在 Hosted 管理器之后加同样逻辑：

```js
if (typeof rowOtpUrlPool !== 'undefined' && rowOtpUrlPool) {
  if (enabled && selectedMethod === paypalValue) {
    if (otpUrlPoolExpanded && typeof queueOtpUrlPoolRefresh === 'function') {
      queueOtpUrlPoolRefresh();
    }
  } else if (typeof resetOtpUrlPoolManager === 'function') {
    resetOtpUrlPoolManager();
  }
}
```

是否仅 PayPal Plus 时显示 CodeX 池：不要因为 CodeX 卡片位置靠近 Hosted，就把它视为 PayPal Hosted 子功能。显示条件应按 CodeX/OAuth 需要独立判断；如果短期仍放在 Plus 区域，至少不要复用 PayPal fallback、PayPal 电话、Hosted 当前号码等状态。

## 测试与验证命令

### 1. 当前 RED 测试

```powershell
cmd /c node --test tests\sidepanel-hosted-sms-pool-manager.test.js
```

目标：所有测试通过。

### 2. HTML ID 去重 + JS 语法

```powershell
cmd /c node -e "const fs=require('fs');const html=fs.readFileSync('sidepanel/sidepanel.html','utf8');const ids=[...html.matchAll(/id=\"([^\"]+)\"/g)].map(m=>m[1]);const dup=ids.filter((id,i)=>ids.indexOf(id)!==i);if(dup.length){console.error([...new Set(dup)].join('\n'));process.exit(1)};if(!html.includes('id=\"row-otp-url-pool\"')||!html.includes('id=\"input-otp-url-pool\"')) process.exit(2);" && node -c sidepanel\sidepanel.js && node -c shared\flow-capabilities.js && node -c sidepanel\hosted-sms-pool-manager.js
```

### 3. 相关能力测试

```powershell
cmd /c node --test tests\flow-capabilities-module.test.js tests\sidepanel-hosted-sms-pool-manager.test.js
```

### 4. 手工验收

重载扩展后，在 Plus PayPal 区域应看到：

```text
Hosted 接码池
CodeX 接码池
```

展开 `CodeX 接码池` 后，应具备和 Hosted 同款能力：

```text
刷新
清空次数
全部删除
导入号码
已加载 N 个号码，M 个有使用记录，累计使用 X 次。
搜索号码 / 接口
全部 / 当前 / 0 次 / 已使用 / 异常
次数 +1
清零
删除
```

## 风险和注意事项

- 不要打印 `data/debug_rt.txt`，之前记忆里标记它可能包含敏感 token-like 内容。
- 不要把 CodeX 使用记录写成 Hosted 的 `phone----url` key，否则 provider 不会识别使用次数。
- 不要把 CodeX 使用次数字段写成 `useCount`，provider 读取的是 `usedCount`。
- 不要再增加第三个入口。用户要的是 Plus 区域**独立**单独卡片；底部 `CodeX 接码设置` 只保留提示即可。
- 不要把 CodeX 接码池和 Hosted 接码池建立业务关系；它们只是 UI 形态相似。
- 不要改动 OTP provider 的核心轮换逻辑，当前问题是 UI 管理能力缺失，不是 provider 选号逻辑。
- `line-clamp` CSS warning 是旧 warning，和本任务无关。

## 当前文件状态摘要

已修改/新增过的关键文件：

- `shared/flow-capabilities.js`
  - `codex` flow 映射到 OpenAI 能力。
- `sidepanel/sidepanel.css`
  - 去掉 `#phone-verification-section` 的 `display:none !important`。
- `sidepanel/sidepanel.html`
  - 已新增 `row-otp-url-pool`，但目前还是简单 textarea，需要改成 Hosted 同款 UI。
  - 已把底部旧号码池输入替换为 `row-otp-url-pool-note` 提示。
- `sidepanel/sidepanel.js`
  - 已有 `rowOtpUrlPool` / `rowOtpUrlPoolNote`。
  - `updatePlusModeUI()` 已把 `rowOtpUrlPool` 放到 PayPal Plus rows 中显示。
- `tests/sidepanel-hosted-sms-pool-manager.test.js`
  - 已新增两个 CodeX RED 测试，等待实现通过。

## 推荐下一步

1. 先决定实现方式：抽通用池管理器，或新增独立 `otp-url-pool-manager.js`；不要把 CodeX 当 Hosted 的子功能。
2. 如果抽通用管理器，用中性命名，避免 `Hosted` 命名继续污染 CodeX 逻辑。
3. 先让两个新增 CodeX 管理测试通过。
4. 再改 HTML 和 `sidepanel.js` 接入独立 CodeX 卡片实例。
5. 最后跑验证命令并让用户截图确认。
