/**
 * 离线桩测试 · 人员组别解析与看板字段映射（2026-12-17 硬件/电控拆群批）：
 *   覆盖 部门名归一化（硬件梯队→硬件组等）/ GROUP_TO_PERSON_FIELD 拆字段
 *   （电控→dkyjcontributers、硬件→hwcontributers）/ resolvePersonGroups 三级
 *   兜底链归一化（USER_GROUPS → 通讯录部门 → 面向组别）/ 未识别组别兜底归 owner。
 * 纯函数直测 + client 打桩（通讯录查询），不触飞书；全通过退出码 0。
 */
process.env.PLAZA_BITABLE_TABLE_ID = ''; // 测试禁用动态广场写表
process.env.USER_GROUPS = ''; // 归一化断言不走手动映射

const path = require('path');
const Module = require('module');

const ROOT = path.join(__dirname, '..');

// ---- 桩：飞书 client（requestAPI 按路径返回通讯录假数据）----
const deptNames = {
  dept_hw: '硬件梯队', // 非标准名：验证归一化
  dept_dk: '电控组',
  dept_misc: '正式',
};
const userDepts = {}; // openId → [deptId]

const stubs = {
  [path.join(ROOT, 'src/feishu/client.js')]: {
    requestAPI: async (method, reqPath) => {
      const m = reqPath.match(/^\/contact\/v3\/users\/(ou_[a-z_]+)\?/);
      if (m) {
        return { code: 0, data: { user: { department_ids: userDepts[m[1]] || [] } } };
      }
      const d = reqPath.match(/^\/contact\/v3\/departments\/(dept_[a-z]+)\?/);
      if (d) {
        return { code: 0, data: { department: { name: deptNames[d[1]] || '' } } };
      }
      throw new Error(`桩未覆盖的请求: ${reqPath}`);
    },
  },
};

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  if (request.startsWith('.') && parent?.filename) {
    const abs = path.resolve(path.dirname(parent.filename), request);
    for (const key of Object.keys(stubs)) {
      if (abs === key || abs === key.replace(/\.js$/, '')) return key;
    }
  }
  return origResolve.call(this, request, parent, ...rest);
};
for (const [key, value] of Object.entries(stubs)) {
  require.cache[key] = new Module(key, null);
  require.cache[key].exports = value;
  require.cache[key].loaded = true;
}

const {
  GROUP_TO_PERSON_FIELD,
  normalizeGroupName,
  resolvePersonGroups,
  buildPersonFieldsByGroups,
  mergePersonFields,
} = require(path.join(ROOT, 'src/utils/personFields.js'));

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name} ${extra}`); }
}

(async () => {
  console.log('== 1. 部门名归一化 ==');
  check('硬件梯队 → 硬件组', normalizeGroupName('硬件梯队') === '硬件组');
  check('硬件组 → 硬件组（幂等）', normalizeGroupName('硬件组') === '硬件组');
  check('电控组 → 电控组', normalizeGroupName('电控组') === '电控组');
  check('机械组 → 机械组', normalizeGroupName('机械组') === '机械组');
  check('正式（无关键字）→ 原值', normalizeGroupName('正式') === '正式');
  check('空值 → 空串', normalizeGroupName('') === '');

  console.log('== 2. 字段映射拆分 ==');
  check('电控组 → dkyjcontributers', GROUP_TO_PERSON_FIELD['电控组'] === 'dkyjcontributers');
  check('硬件组 → hwcontributers（独立字段）', GROUP_TO_PERSON_FIELD['硬件组'] === 'hwcontributers');
  check('机械组/管理层 → owner', GROUP_TO_PERSON_FIELD['机械组'] === 'owner' && GROUP_TO_PERSON_FIELD['管理层'] === 'owner');
  check('视觉组 → sjcontributers', GROUP_TO_PERSON_FIELD['视觉组'] === 'sjcontributers');
  check('宣运组 → xycontributers', GROUP_TO_PERSON_FIELD['宣运组'] === 'xycontributers');

  console.log('== 3. resolvePersonGroups 兜底链（通讯录部门归一化） ==');
  userDepts['ou_hw'] = ['dept_hw'];
  userDepts['ou_dk'] = ['dept_dk'];
  userDepts['ou_misc'] = ['dept_misc'];
  const hwGroups = await resolvePersonGroups(null, { id: 'ou_hw', name: '硬件队员' });
  check('通讯录「硬件梯队」→ 解析为「硬件组」', hwGroups.includes('硬件组'), JSON.stringify(hwGroups));
  const dkGroups = await resolvePersonGroups(null, { id: 'ou_dk', name: '电控队员' });
  check('通讯录「电控组」原样解析', dkGroups.includes('电控组'), JSON.stringify(dkGroups));
  const miscGroups = await resolvePersonGroups(null, { id: 'ou_misc', name: '未分队员' });
  check('部门「正式」不误判为硬件/电控', !miscGroups.includes('硬件组') && !miscGroups.includes('电控组'), JSON.stringify(miscGroups));

  console.log('== 4. 面向组别兜底归一化 ==');
  const fallback = await resolvePersonGroups(['硬件梯队'], { id: 'ou_none', name: '通讯录查不到的人' });
  check('兜底「硬件梯队」→「硬件组」', fallback.includes('硬件组'), JSON.stringify(fallback));

  console.log('== 5. buildPersonFieldsByGroups 拆字段 ==');
  const f1 = buildPersonFieldsByGroups(['硬件组'], 'ou_a');
  check('硬件 → hwcontributers', !!f1.hwcontributers && !f1.dkyjcontributers, JSON.stringify(f1));
  const f2 = buildPersonFieldsByGroups(['电控组'], 'ou_b');
  check('电控 → dkyjcontributers', !!f2.dkyjcontributers && !f2.hwcontributers, JSON.stringify(f2));
  const f3 = buildPersonFieldsByGroups(['硬件梯队'], 'ou_c'); // 原始部门名直传也命中
  check('未归一化「硬件梯队」直传 → hwcontributers', !!f3.hwcontributers, JSON.stringify(f3));
  const f4 = buildPersonFieldsByGroups(['正式'], 'ou_d');
  check('未识别组别 → 兜底 owner', !!f4.owner, JSON.stringify(f4));

  console.log('== 6. mergePersonFields 回带含 hwcontributers ==');
  const merged = mergePersonFields(
    { dkyjcontributers: [{ id: 'ou_b' }] },
    { hwcontributers: [{ id: 'ou_a' }] }
  );
  check('电控既有人员保留', (merged.dkyjcontributers || []).some((p) => p.id === 'ou_b'), JSON.stringify(merged));
  check('硬件新增人员并入', (merged.hwcontributers || []).some((p) => p.id === 'ou_a'), JSON.stringify(merged));

  console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((err) => {
  console.error('测试执行异常:', err);
  process.exit(1);
});
