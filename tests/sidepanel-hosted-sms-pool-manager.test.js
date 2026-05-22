const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('hosted sms pool manager deletes all entries and clears old fallback fields', async () => {
  const source = fs.readFileSync('sidepanel/hosted-sms-pool-manager.js', 'utf8');
  const windowObject = {};
  const api = new Function('window', `${source}; return window.SidepanelHostedSmsPoolManager;`)(windowObject);

  let text = '+15822452843----http://a.62-us.com/api/get_sms?key=old';
  let usage = { [text]: { useCount: 2, usedAt: 1, lastError: 'failed' } };
  let fallbackCleared = false;
  const handlers = {};
  const manager = api.createHostedSmsPoolManager({
    dom: {
      btnHostedSmsPoolRefresh: { disabled: false, addEventListener() {} },
      btnHostedSmsPoolClearUsed: { disabled: false, addEventListener() {} },
      btnHostedSmsPoolDeleteAll: {
        disabled: false,
        addEventListener(type, handler) {
          handlers[type] = handler;
        },
      },
      inputHostedSmsPoolImport: { disabled: false, addEventListener() {} },
      btnHostedSmsPoolImport: { disabled: false, addEventListener() {} },
      hostedSmsPoolSummary: { textContent: '' },
      hostedSmsPoolList: { innerHTML: '' },
    },
    helpers: {
      openConfirmModal: async () => true,
      showToast() {},
    },
    state: {
      getText: () => text,
      setText: (nextText) => {
        text = nextText;
      },
      getUsage: () => usage,
      setUsage: (nextUsage) => {
        usage = nextUsage;
      },
      getCurrentEntry: () => null,
      isVisible: () => true,
    },
    actions: {
      persistPool: async () => {},
      clearFallback: () => {
        fallbackCleared = true;
      },
    },
  });

  manager.bindEvents();
  await handlers.click();

  assert.equal(text, '');
  assert.deepEqual(usage, {});
  assert.equal(fallbackCleared, true);
});

test('hosted sms pool manager accepts phone and relay url as two-line import hint format', async () => {
  const source = fs.readFileSync('sidepanel/hosted-sms-pool-manager.js', 'utf8');
  const windowObject = {};
  const originalDocument = global.document;
  global.document = {
    createElement() {
      return {
        className: '',
        innerHTML: '',
        appendChild() {},
        querySelector() {
          return { addEventListener() {} };
        },
      };
    },
  };
  try {
    const api = new Function('window', `${source}; return window.SidepanelHostedSmsPoolManager;`)(windowObject);
    let text = '';
    let usage = {};
    const handlers = {};
    const manager = api.createHostedSmsPoolManager({
      dom: {
        btnHostedSmsPoolRefresh: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolClearUsed: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolDeleteAll: { disabled: false, addEventListener() {} },
        inputHostedSmsPoolImport: {
          value: '1234567890\n\nhttps://mail.test.com/api/text-relay/eca_tr_xxxxxxxxx',
          disabled: false,
          addEventListener() {},
        },
        btnHostedSmsPoolImport: {
          disabled: false,
          addEventListener(type, handler) {
            handlers[type] = handler;
          },
        },
        hostedSmsPoolSummary: { textContent: '' },
        hostedSmsPoolList: { innerHTML: '', appendChild() {} },
        inputHostedSmsPoolSearch: { value: '', addEventListener() {} },
        selectHostedSmsPoolFilter: { value: 'all', addEventListener() {} },
      },
      helpers: {
        openConfirmModal: async () => true,
        showToast() {},
      },
      state: {
        getText: () => text,
        setText: (nextText) => {
          text = nextText;
        },
        getUsage: () => usage,
        setUsage: (nextUsage) => {
          usage = nextUsage;
        },
        getCurrentEntry: () => null,
        isVisible: () => true,
      },
      actions: {
        persistPool: async () => {},
        clearFallback() {},
      },
    });

    manager.bindEvents();
    await handlers.click();

    assert.equal(text, '1234567890----https://mail.test.com/api/text-relay/eca_tr_xxxxxxxxx');
    assert.deepEqual(usage, {});
  } finally {
    global.document = originalDocument;
  }
});

test('hosted sms pool manager normalizes imported US numbers to 10 local digits', async () => {
  const source = fs.readFileSync('sidepanel/hosted-sms-pool-manager.js', 'utf8');
  const windowObject = {};
  const originalDocument = global.document;
  global.document = {
    createElement() {
      return {
        className: '',
        innerHTML: '',
        appendChild() {},
        querySelector() {
          return { addEventListener() {} };
        },
      };
    },
  };
  try {
    const api = new Function('window', `${source}; return window.SidepanelHostedSmsPoolManager;`)(windowObject);
    let text = '';
    let usage = {};
    const handlers = {};
    const manager = api.createHostedSmsPoolManager({
      dom: {
        btnHostedSmsPoolRefresh: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolClearUsed: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolDeleteAll: { disabled: false, addEventListener() {} },
        inputHostedSmsPoolImport: {
          value: '+15828228115\nhttps://mail.test.com/api/text-relay/us-plus',
          disabled: false,
          addEventListener() {},
        },
        btnHostedSmsPoolImport: {
          disabled: false,
          addEventListener(type, handler) {
            handlers[type] = handler;
          },
        },
        hostedSmsPoolSummary: { textContent: '' },
        hostedSmsPoolList: { innerHTML: '', appendChild() {} },
        inputHostedSmsPoolSearch: { value: '', addEventListener() {} },
        selectHostedSmsPoolFilter: { value: 'all', addEventListener() {} },
      },
      helpers: {
        openConfirmModal: async () => true,
        showToast() {},
      },
      state: {
        getText: () => text,
        setText: (nextText) => {
          text = nextText;
        },
        getUsage: () => usage,
        setUsage: (nextUsage) => {
          usage = nextUsage;
        },
        getCurrentEntry: () => null,
        isVisible: () => true,
      },
      actions: {
        persistPool: async () => {},
        clearFallback() {},
      },
    });

    manager.bindEvents();
    await handlers.click();

    assert.equal(text, '5828228115----https://mail.test.com/api/text-relay/us-plus');
    assert.deepEqual(usage, {});
  } finally {
    global.document = originalDocument;
  }
});


test('hosted sms pool manager can be configured for CodeX OTP URL pool labels and phone normalization', async () => {
  const source = fs.readFileSync('sidepanel/hosted-sms-pool-manager.js', 'utf8');
  const windowObject = {};
  const originalDocument = global.document;
  const appendedItems = [];
  global.document = {
    createElement() {
      return {
        className: '',
        innerHTML: '',
        appendChild() {},
        querySelector() {
          return { addEventListener() {} };
        },
      };
    },
  };
  try {
    const api = new Function('window', `${source}; return window.SidepanelHostedSmsPoolManager;`)(windowObject);
    let text = '';
    let usage = {};
    const handlers = {};
    const summary = { textContent: '' };
    const list = {
      innerHTML: '',
      appendChild(item) {
        appendedItems.push(item);
      },
    };
    const manager = api.createHostedSmsPoolManager({
      dom: {
        btnHostedSmsPoolRefresh: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolClearUsed: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolDeleteAll: { disabled: false, addEventListener() {} },
        inputHostedSmsPoolImport: {
          value: '+15828228115\nhttps://smscc.985008.xyz/smsrecord?token=abc&t=123',
          disabled: false,
          addEventListener() {},
        },
        btnHostedSmsPoolImport: {
          disabled: false,
          addEventListener(type, handler) {
            handlers[type] = handler;
          },
        },
        hostedSmsPoolSummary: summary,
        hostedSmsPoolList: list,
        inputHostedSmsPoolSearch: { value: '', addEventListener() {} },
        selectHostedSmsPoolFilter: { value: 'all', addEventListener() {} },
      },
      helpers: {
        openConfirmModal: async () => true,
        showToast() {},
      },
      state: {
        getText: () => text,
        setText: (nextText) => {
          text = nextText;
        },
        getUsage: () => usage,
        setUsage: (nextUsage) => {
          usage = nextUsage;
        },
        getCurrentEntry: () => null,
        isVisible: () => true,
      },
      actions: {
        persistPool: async () => {},
        clearFallback() {},
      },
      constants: {
        poolLabel: 'CodeX 接码池',
        emptyListText: '还没有 CodeX 接码号码，先导入一批号码再开始。',
        emptySummaryText: '导入 CodeX 接码号码，每行一个号码和验证码接口。',
        updatingSummaryText: '正在更新 CodeX 号池...',
        normalizePhone: (value) => String(value || '').replace(/\D+/g, ''),
        formatPhoneHint: () => '',
      },
    });

    manager.refresh();
    assert.equal(summary.textContent, '导入 CodeX 接码号码，每行一个号码和验证码接口。');

    manager.bindEvents();
    await handlers.click();

    assert.equal(text, '15828228115----https://smscc.985008.xyz/smsrecord?token=abc');
    assert.deepEqual(usage, {});
    assert.equal(summary.textContent, '已加载 1 个号码，0 个有使用记录，累计使用 0 次。');
    assert.equal(appendedItems.some((item) => String(item.innerHTML || '').includes('PayPal 填')), false);
  } finally {
    global.document = originalDocument;
  }
});


test('hosted sms pool manager stores CodeX usage with OTP provider keys when incrementing usage', async () => {
  const source = fs.readFileSync('sidepanel/hosted-sms-pool-manager.js', 'utf8');
  const windowObject = {};
  const originalDocument = global.document;
  const itemHandlers = {};
  global.document = {
    createElement() {
      return {
        className: '',
        innerHTML: '',
        appendChild() {},
        querySelector(selector) {
          return {
            addEventListener(type, handler) {
              itemHandlers[selector] = handler;
            },
          };
        },
      };
    },
  };
  try {
    const api = new Function('window', `${source}; return window.SidepanelHostedSmsPoolManager;`)(windowObject);
    let text = '';
    let usage = {};
    const handlers = {};
    const manager = api.createHostedSmsPoolManager({
      dom: {
        btnHostedSmsPoolRefresh: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolClearUsed: { disabled: false, addEventListener() {} },
        btnHostedSmsPoolDeleteAll: { disabled: false, addEventListener() {} },
        inputHostedSmsPoolImport: {
          value: '+15828228115\nhttps://smscc.985008.xyz/smsrecord?token=abc&t=123',
          disabled: false,
          addEventListener() {},
        },
        btnHostedSmsPoolImport: {
          disabled: false,
          addEventListener(type, handler) {
            handlers[type] = handler;
          },
        },
        hostedSmsPoolSummary: { textContent: '' },
        hostedSmsPoolList: { innerHTML: '', appendChild() {} },
        inputHostedSmsPoolSearch: { value: '', addEventListener() {} },
        selectHostedSmsPoolFilter: { value: 'all', addEventListener() {} },
      },
      helpers: {
        openConfirmModal: async () => true,
        showToast() {},
      },
      state: {
        getText: () => text,
        setText: (nextText) => {
          text = nextText;
        },
        getUsage: () => usage,
        setUsage: (nextUsage) => {
          usage = nextUsage;
        },
        getCurrentEntry: () => null,
        isVisible: () => true,
      },
      actions: {
        persistPool: async () => {},
        clearFallback() {},
      },
      constants: {
        normalizePhone: (value) => String(value || '').replace(/\D+/g, ''),
        formatPhoneHint: () => '',
        usageCountProperty: 'usedCount',
        buildUsageKey: (phone, url) => {
          const digits = String(phone || '').replace(/\D+/g, '');
          const parsed = new URL(url);
          return `${digits}::${parsed.searchParams.get('token') || ''}`;
        },
      },
    });

    manager.bindEvents();
    await handlers.click();
    await itemHandlers['[data-action="increment-usage"]']();

    assert.equal(usage['15828228115::abc'].usedCount, 1);
    assert.equal(Object.hasOwn(usage['15828228115::abc'], 'useCount'), false);
  } finally {
    global.document = originalDocument;
  }
});
