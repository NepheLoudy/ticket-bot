# DEVLOG · ticket-bot（工单系统机器人）

版本隔离单位：一次 `npm run push`（= 一次 git 提交 + 一次部署）。v1~v42 于 2026-09-04 按提交历史回溯编号，此后每次 push 在文末追加新版本（规则见顶层 [AGENTS.md](../../AGENTS.md)）。

当前最新：**v100**（2026-12-17，9c7640e，硬件/电控拆群——硬件组独立 hwcontributers 字段+部门名归一化，十一套全绿）。上一版 v99（2026-11-25，动态广场审查卫生批——stub-test-revoke 死字段 PLAZA_ENABLED 清除，十套全绿）。上一版 v98（2026-11-22，随本提交落地，安全审计 P2 收口——discover.js BITABLE_APP_TOKEN 环境变量化 fail-closed（字面量兜底清除+resolveAppToken 纯函数+缺失非零退出）+src/config.js plaza 块字面量双清（appToken/tableId 纯 env）+新桩 stub-test-discover-env 8 断言接链，npm test 八套→十套全绿）。上一版 v97（2026-11-21，8fbf193，工单播报池/机制池多群共享——梯队培训群与机械组群共享「机械组」别：GROUP_ROUTES 同组别多路由+collectMultiNoticeTargets 全量遍历修复，9 套 152 断言全绿）。上一版 v96（2026-11-16，356459a，工单附图上卡——审批实例附图转 image_key 上卡，15 断言）。上一版 v95（2026-11-05，全量审查收口——by-group 回传 unconfirmedHours 真相源+push.js PM2 常量化，8 套全绿）。上一版 v94（2026-11-03，对账卡死 48.8h 事故修复批——出站 fetch 无界清零 + 定时任务看门狗闸门，新增 stub-test-task-gate 6 断言，全量 8 套全绿；v93 sanitize 同批补落地现网）。
上一版：**v92**（2026-10-15，DDL 播报「已指派待确认」分桶联动批，随本提交落地）。
上一版：**v91**（锚 61512b1；v154 审查批校正头部指针滞后——该高频复发项第 4 次）。上上版 v90（2026-10-10，quietHours 积压身份键唯一化批——git 先行入库，部署待小电脑上线补跑）。上一版 v89（2026-10-07，NAS_*→DEPLOY_* 连接键改名批）。上一版 v88（2026-09-27，`502ad50`，已上线——09-27 22:17 部署批，含 v87；ensure-ticket-fields 已于部署前执行）。上一版 v87（第二轮对抗审查修复批）。上一版 v86（组别系数注释）。上一版 v85（全量审查批，`d722e26`）。上一版 v83（workload 单级 groups，`45a35d2`）。上一版 v82（workload-by-person 按人端点，`6e3f348`）。）

## 阶段十二 · 无人接单升级 + 结单提醒只私聊（2026-09-05）

### v50 · 2026-09-05 · 随本提交落地 · feat
**超时检查下辖分支：第 2 轮无人接单私聊对应组长 + 结单提醒移除转群兜底（只私聊）**
- **无人接单升级**（需求：群聊工单长期/第二轮提醒无人接单 → 回溯私聊本群对应的负责人）：`src/cron/index.js` 超时检查（每小时）处理工单时计轮次（`timeoutRoundState`）；**第 2 轮起**在常规分支动作之外私聊「面向组别」对应的组长（`nudgeGroupLeaders`）——多组别工单的多个组长各收一条，同一组长名下多组合并为一条；文案含组名/工单标题/超时小时数/接单指引（群内 @机器人 发「接单」或组长本人接单）/工单详情链接。同一工单对组长的私聊间隔不小于 **3 小时**（`leaderNudgeState`），避免每小时轰炸。
- 组长标识兼容：`GROUP_LEADERS` 值支持 open_id（`ou_` 开头直通）与 user_id（`/contact/v3/users/:id?user_id_type=user_id` 解析出 open_id，结果缓存；解析失败 fail-closed 跳过该组长并打告警）。当前 .env 配的是 user_id，已实测解析成功（机械组组长）。附带发现：超时重问询卡里 @组长 用的是卡片 `<at id>` 语法，配 user_id 时 @ 可能无效（LOGIC-MAP 已知限制 #10，该分支本身很少触达，暂未动）。
- **结单提醒改只私聊**（用户裁定：私聊链路已跑通，不需要「先私聊后转群」兜底）：`handleClosingTicket` 改为只私聊当前处理人一次即止（`closingRemindState` 去掉 groupNotified 状态机），删除群引导分支与 `buildCloseReminderCard`（`src/feishu/bot.js` 同步下线）；未结单工单的持续曝光由 pm-robot 每日 DDL 播报的「工单结单」分栏承担。全库排查确认这是最后一条私聊→转群链路（pm-robot 的 DDL 确认群聊降级已在 v51 删除）。
- 轮次/间隔/解析/提醒状态均在内存（48h 淘汰）：重启清零仅使升级推迟一轮或重私聊一次，不涉及写库故不落表；组长私聊先于当轮常规分支动作执行且自带 try/catch，失败不影响既有提醒。
- 文档：LOGIC-MAP.md §1.4 超时检查/结单提醒行重写 + 已知限制 #3/#8/#9 更新。

## 阶段十一 · 多组别漏播修复 + 多人接单（2026-09-05）

### v49 · 2026-09-05 · 随本提交落地 · feat
**多组别工单漏播修复（审批节点拆段匹配）+ 多人接单续接窗口 + 评审批修**
- **漏播根因修复**：并行审批流的「审批节点」字段会把同层多分支节点名以「；」拼接写入（5 组别工单=同值×5 段），整串精确匹配判为非触发节点 → 创建不播报、对账不补播，手动补播同门槛（202609050003 即此因）。新增 `config.matchNodeValue/splitNodeValues`（按 `;；,，、|` 拆段任一段命中即命中），替换 `isActivationNode`/`isAssignAcceptNode`/审批联动同意守卫/超时检查（超时检查改全量拉取后本地过滤）；存量漏播单「已播报」标记为空，部署后由对账 1 分钟内自动补播。
- **多人接单**（`config.multiAccept`，新 env `MULTI_ACCEPT_FIELD/MULTI_ACCEPT_YES_VALUE/MULTI_ACCEPT_WINDOW_HOURS/MULTI_ACCEPT_WINDOW_FIELD`，见 .env.example）：工单表「是否允许多人接单」=是 时——接单**不即时通过审批**；写「多人接单截止」=now+6h（工单级计时器，多组别共享；字段自动创建，跨重启恢复）；向已有人接单的群（各接单人组别群 ∪ 接单发生群）发「👥 多人接单进行中」卡（人数/名单/截止/续接方式）；窗口内再有人接单 → 合并补充负责人 + 重置计时 + 再次通告；到期由每分钟对账自动通过全部触发节点任务并向已接单的群发「✅ 多人接单结束」卡（10 分钟节流，失败下轮重试）。补充负责人接单时改**合并写入**（原第二人覆盖第一人）。指定负责人工单不走多人分支。**上线前提**：审批表单→表格同步自动化需映射「是否允许多人接单」（列已在，近期记录值为空；映射前一律按"否"走现状）。
- **审批联动批量通过**（`approvalLinkService.js`）：待审任务缓存改 `{申请编号 → {taskId → 任务}}`，`autoApproveForTicket` 逐个通过该实例**全部**待审任务（并行分支全过流程才汇合流转；单任务场景行为不变）；对账新增非多人单「接单后审批补通过」补偿（指定负责人工单不代通过，公示即绑定必须等本人确认）。
- **评审批修**：接单确认改整句精确匹配（去空白后等于「接单/确认接单」；含「接单」但非整句如"还没人接单吗""我不想接单"只回提示不触发，防误接单/误自动通过）；接单回退池仅收触发节点且命中候选全部升序入列（原只入一条且含回执单节点，重启后 stray"接单"会错配已接单工单）；超时分支文案按"无人接单"语义修正（分支1 不再引导发起人去"结单"）、补充负责人/是否指定/面向组别改走 config、发起时间统一 `getCreatedTime`（发起时间→创建时间回退）；播报开关收敛 `isBroadcastEnabled()`（create/update 共用语义注释）。
- 新增诊断脚本：`scripts/probe-latest-nodes.js`（最新记录+审批节点分布）、`probe-fields.js`（列名+原始值）、`probe-ticket.js`（按申请编号定位+播报判定模拟）。
- 附带：工作区归拢（ticket-pm/）后的 AGENTS.md/DEVLOG.md 相对路径修正随本批提交。

## 阶段十 · 24h 追问与私聊确认（2026-09-05）

### v48 · 2026-09-05 · 随本提交落地 · feat
**指定负责人 24h 未确认私聊追问 + 私聊回「接单」确认链路；DDL 分桶多人名字拼接（修3）**
- 用户裁定补充：公示即绑定后超 24h 无人确认 → 私聊负责人追问「是否知道工单」，其私聊回复「接单」与群内 @机器人 接单等效，共同补充「负责人确认消息后通过」节点的通过判定；管理层群只同步工单发布与问询（DDL 分栏维持不含管理层，hub 仅读四个播报群键）；DDL 卡片负责人多人用「、」拼接。
- `src/cron/index.js`：新增每小时「确认追问」任务（`runAssigneeNudgeCheck`）——节点仍在「负责人确认消息后通过」+ 已绑定（补充负责人==指定负责人）+ 距发起超 `ASSIGN_NUDGE_HOURS`（默认 24h）→ 私聊负责人；同工单追问间隔不小于该时长，状态 7 天淘汰；`/api/bot/test-nudge` 手动触发。
- `src/services/ticketService.js`：新增 `handleAssigneeDmConfirm`——按发送者定位「已绑定未确认」工单，登记到公示群待接单映射后复用 `handleAcceptOrder`（本人校验/状态推进/群内回执/审批联动一条链）。
- `src/services/chatService.js`：新增 p2p+接单 分支（网关 v11 路由配套）；`message_id` 去重（防网关重启窗口/飞书重投导致接单重复处理）。
- `src/services/unclosedService.js`：handlerName 多人拼接；注释写明 DDL 口径（指定→补充负责人，不取当前处理人）与管理层/未匹配组别不进分栏的设计。
- 联动：feishu-gateway v11（chatType 匹配器 + p2p 接单路由 + 路由日志补 chat_id）同批部署。
- 排查备忘：机械组接单漏回执=旧卡片引导 @自动型（webhook 无事件）+ v47 删除回扫的过渡期现象，非新链路 bug；应用机器人须在 6 个组别群内（`im:chat:readonly` 权限未开通，暂无法 API 探测成员身份）。

## 阶段九 · 指定负责人链路闭环（2026-09-05）

### v47 · 2026-09-05 · 随本提交落地 · feat
**播报与接单回执回归对话型应用机器人（删除每分钟消息回扫）+ 指定负责人「公示即绑定」**
- 用户裁定：每分钟回扫群消息太耗费算力；webhook 自定义机器人收不到事件是回扫存在的根源，卡片按钮回调是应用级配置（五机器人共用一个应用会互相干扰）——故播报与接单触发整体回归对话型（架构铁律钦定的工单域例外，v38 前的原路）。
- `src/feishu/bot.js`：`sendCardToTarget` 改 chat_id 优先（应用机器人 IM API），失败回退 webhook；接单指引统一改「在群内 @爆米花机-对话型 并发送『接单』」。**要求应用机器人在各组别群内**。
- `src/services/chatService.js`：重开事件驱动接单——网关路由（含「接单」且 @机器人 → ticket-bot）转来的事件中，群聊 + 二次校验 @本应用机器人（`isSelfMention`：app/self/bot+名称多信号）→ `handleAcceptOrder`；失败原因以文本回复到群。
- `src/services/ticketService.js`：删除 `backfillAccepts`/`listBotMentions`（每分钟 IM 消息列表轮询下线）；新增 `bindAssignedTicket`「公示即绑定」——指定负责人工单播报成功后仅写补充负责人 + 按组别合并看板人员字段，**状态推进与审批自动通过仍由本人 @机器人 确认触发**（用户明确裁定）；对账循环增加绑定补偿（已播报未绑定的补绑定，计数 `bound`）；接单回退查询放行「已绑定未确认」（补充负责人==指定负责人）工单。
- `src/config.js`：新增 `approvalNode.assignAcceptValue`（`APPROVAL_NODE_ASSIGN_ACCEPT_VALUE`，默认「负责人确认消息后通过」）；删除 `broadcast.acceptBotName`（`ACCEPT_BOT_NAME` 下线）。
- 文档：README 播报/接单章节与架构备注、`.env.example`、AGENTS.md 交互契约行同步。
- 注意：**应用机器人必须在组别群内**，否则该群卡片走 webhook 兜底且接单事件不可达（日志有回退告警）。

### v46 · 2026-09-05 · 随本提交落地 · fix
**审批联动缓存缺失兜底落地：按申请编号反查实例列表定位待审任务（存量工单/重启后也能自动通过）**
- v40 留下的「缓存缺失兜底」只有注释没有实现（缓存 miss 直接返回失败）——v45 部署重启后，已在触发节点待审的存量工单缓存为空，接单时审批联动会落空。
- `src/services/approvalLinkService.js` 新增 `findPendingTaskByApplicationNo`：缓存 miss 时按 `APPROVAL_CODE` 反查近 14 天实例列表（POST /approval/v4/instances），逐实例比对表单「申请编号」，定位白名单审批人名下的 PENDING 任务并回填缓存后自动通过；仍找不到才返回待重试。同意层审批节点守卫先行，反查不会触碰回执单等其它节点。

### v45 · 2026-09-05 · 随本提交落地 · feat
**指定负责人工单：通讯录查组别群内公示 + 本人 @机器人 确认 + 机器代理通过「负责人确认消息后通过」（白名单管理员）**
- 参照无指定负责人代理审批监听链路（v38~v42），把「有指定负责人」分支补成同款闭环。
- `src/services/ticketService.js`：指定负责人分支播报后同样登记待接单映射（`expectedAssigneeId` 绑定本人）；接单确认三路径（内存/回退/回扫补录）加本人校验——指定负责人工单仅限本人 @爆米花机_自动型 确认，他人 @ 忽略；回退匹配补「负责人组别求交」（播报群来自负责人组别解析，可能不在面向组别）；回扫补录按负责人组别定位播报群；确认时重查源表为准（授权门禁，拉取失败按拒绝等下轮回扫重试）。
- `src/services/approvalLinkService.js`：联动扩为双分支——未指定负责人→「群内有组员接单后通过」（组员确认即通过），指定负责人（本人确认）→「负责人确认消息后通过」；审批人白名单支持单值+多值（`APPROVAL_AUTO_APPROVER_IDS` 取并集），名单外任务到达打印审批人 open_id 留痕；同意前新增审批节点守卫（工单须仍在触发节点，防实例推进到回执单后误自动通过）；审批意见区分 组员/负责人。
- `src/feishu/bot.js`：指定负责人公示卡片加「接单方式：仅限本人 @机器人 确认接单」指引。
- `.env`：激活 `APPROVAL_AUTO_APPROVER_ID`（白名单管理员本人，取自私聊白名单管理员 open_id；若实际审批人不符，按「跳过非联动审批人」日志修正）。
- 踩坑：接单回退匹配原把工单 push 进未挂回 Map 的临时数组，仅当次调用生效——已挂回持久化；事件不带审批节点名，联动靠「审批人白名单（缓存层）+ 工单审批节点校验（同意层）」双层防误同。

## 阶段八 · 指令边界收紧（2026-09-05）

### v44 · 2026-09-05 · docs（随本提交落地，无独立哈希） · feat
**指令仅群内触发；私聊指令仅管理员白名单可用（与 hub 同套规则）**
- `src/services/chatService.js`：/ticket-* 指令在非群聊会话命中白名单（`P2P_COMMAND_OPEN_IDS`/`P2P_COMMAND_CHAT_IDS`，open_id 与 p2p chat_id 任一命中）才执行，其余私聊指令回复「仅支持在群聊中使用」；群内指令照旧回复到来源群。
- `src/config.js` 新增 `p2pCommandAllow` 白名单配置；`.env.example` 补充说明。本地 .env 已配置管理员 open_id。
- 同批补交 v43 建档条目（昨日「当前最新」头部与阶段七段落遗留未提交）。

## 阶段七 · 开发历史建档（2026-09-04）

### v43 · 2026-09-04 · `918a2d5` · docs
**新增 DEVLOG 开发历史 v1~v42（按 push 回溯建档）**
- 本 DEVLOG 诞生：v1~v42 按提交历史回溯编号，此后每次 push 追加一版（规则见顶层 AGENTS.md「开发日志（DEVLOG）」节）。

## 阶段一 · 诞生与部署链路磨合（2026-08-28）

### v1 · 2026-08-28 · `0722202` · init
**init: ticket-bot - 工单系统机器人，含多维表格事件订阅、category门控搬运、群聊分支播报、接单确认与超时提醒**
- 首提即带完整骨架：`src/feishu/`（client/bot/bitable/eventSubscription）、`src/services/`（chat/sync/ticket）、cron、5 个 scripts 探针脚本，CI + Actions 部署俱全。

### v2 · 2026-08-28 · `1d2f251` · feat
**添加一键部署脚本 push.js（提交到 GitHub 并部署到 NAS）**
- `npm run push` 链路首次成形，此后所有版本以此为隔离单位。

### v3 · 2026-08-28 · `f54aa40` · fix
**部署改用 SSH 协议访问 GitHub（NAS 443 端口不通）**

### v4 · 2026-08-28 · `cfa1f90` · feat
**添加 SFTP 直传部署脚本（本地无法访问 GitHub 时绕过部署）**

### v5 · 2026-08-28 · `eeaad1e` · feat
**统一部署脚本（代码进git+配置进NAS+部署一步完成）**
- push.js 收敛为唯一部署入口，deploy-sftp 等被吸收。

## 阶段二 · 多维表格事件与播报联调（2026-08-29）

### v6 · 2026-08-29 · `7d3ff76` · fix
**修正多维表格事件名 drive.file.bitable_record_changed_v1 并添加云文档事件订阅**
- 附带临时排查脚本 diag.js（v7 即删）。

### v7 · 2026-08-29 · `f77835e` · chore
**移除临时排查脚本 diag.js**

### v8 · 2026-08-29 · `8dc1b88` · fix
**修正多维表格事件体解析（action_list 结构）**

### v9 · 2026-08-29 · `9672b77` · fix
**播报时机改为申请状态进入审批中时触发（新建/更新均支持）**

### v10 · 2026-08-29 · `f1acdc2` · fix
**修复卡片 elements 元素格式（markdown 对象而非字符串）**
- 引入 trigger.js 手动触发调试。

### v11 · 2026-08-29 · `4f6beff` · feat
**监听审批节点、结单提醒、卡片文案/字段/日期优化**

### v12 · 2026-08-29 · `093bac7` · feat
**接单确认写入补充负责人字段**

### v13 · 2026-08-29 · `0a0ada1` · docs
**更新 README 与 .env.example 至当前逻辑**

## 阶段三 · 对账兜底与看板同步（2026-08-31）

### v14 · 2026-08-31 · `2e11304` · fix
**指定负责人工单播报支持「负责人确认消息后通过」节点，新增补播接口**

### v15 · 2026-08-31 · `864c8de` · feat
**播报对账兜底（每分钟扫描触发节点工单补播/补搬运，源表写已播报标记防重播）**
- 可靠性里程碑：漏播不再依赖人工发现，cron 对账自动补。

### v16 · 2026-08-31 · `2f3ebe8` · fix
**搬运字段缺失自动建字段，对账搬运不依赖播报标记**

### v17 · 2026-08-31 · `e0c1b3a` · docs
**目标表源记录ID字段自动创建说明**

### v18 · 2026-08-31 · `7f36066` · style
**统一两条播报链路卡片配色与图标（蓝色📬新工单提醒，以指定负责人卡片为准）**

### v19 · 2026-08-31 · `9ae61ea` · feat
**看板人员字段按人员实际组别映射（负责人/接单人），抽取公共组别解析模块**
- `src/utils/personFields.js` 诞生，后被 DDL 分桶、看板搬运等多处复用。

### v20 · 2026-08-31 · `3b85381` · feat
**看板子项目 name 统一为（category支持项目）格式，通讯录部门名已可读**

### v21 · 2026-08-31 · `8d3c481` · feat
**看板 status 状态机（已通过→completed，等待接单/确认→waiting，回执单→in_progress），upsert 防倒退**

### v22 · 2026-08-31 · `62473c5` · fix
**对账支持回执单节点状态推进，接单确认内存映射空时回退查源表**

### v23 · 2026-08-31 · `5da065a` · fix
**接单确认回退查询支持回执单节点工单（补录接单人）**

### v24 · 2026-08-31 · `0eccf4c` · feat
**对账回扫群@消息补录被分流的接单，播报前重查防已接单重复问询**

### v25 · 2026-08-31 · `0e5c045` · fix
**审批群消息不再抢接单——新增 IGNORE_CHAT_IDS 忽略群配置**

## 阶段四 · 接入统一网关（2026-09-01）

### v26 · 2026-09-01 · `f444852` · fix
**结单提醒/填写引导改用申请编号自带的审批实例链接**

### v27 · 2026-09-01 · `90331ef` · feat
**接入统一事件网关改为 HTTP 消费；部署脚本与密钥分离（push.js 统一入口）**
- 架构转折点：自有长连接下线，改为 feishu-gateway 的 CONSUMERS；deploy*.js 全删。

### v28 · 2026-09-01 · `226ec9e` · feat
**结单提醒改为理想结单时间过后1天触发，文案同步调整**

### v29 · 2026-09-01 · `13747b5` · fix
**push.js 增加 NAS git fetch 失败自动转 SFTP 直传的兜底**

### v30 · 2026-09-01 · `2999472` · feat
**新增未结单工单按负责人组别分桶 API（供 DDL 播报分组分栏）**
- `src/services/unclosedService.js` 新增，/api/tickets/unclosed-by-group 成为 pm-robot DDL 卡片的数据源。

### v31 · 2026-09-01 · `7109f60` · fix
**补充 dayjs 依赖（未结单分组服务需要）**
- 教训：新依赖必须随代码同次 push，否则 NAS 起不来又挂。

### v32 · 2026-09-01 · `6c4ca40` · fix
**移除 Actions 旧式部署（Secrets 回写 .env 与 push.js 冲突），统一走 push.js**

## 阶段五 · 财务周播报误发与回退、边界文档（2026-09-02 ~ 09-03）

### v33 · 2026-09-02 · `b442876` · feat
**播报改纯定时，新增财务周播报（催发票/制单/转账），统计改本周；修复已接单仍超时播报与接单回执无姓名**
- 财务周播报属误发需求（本域归 approval-bot）。

### v34 · 2026-09-02 · `aa53d94` · revert
**Revert v33 全部改动**

### v35 · 2026-09-02 · `e9aa76f` · revert
**revert: 财务周播报为误发需求整体回退，保留已接单跳过超时播报与接单回执姓名解析两个修复**
- 净效果 = v33 − 财务域内容。

### v36 · 2026-09-02 · `853b6a3` · docs
**增加项目职能边界声明（发错会话防护，需求错位即提醒停手）**

### v37 · 2026-09-03 · `4ee5941` · docs
**AGENTS.md 增加「顶层规则与交互性」段（独立会话内联交互契约，开工先读顶层总表）**

## 阶段六 · 接单精准化与审批联动（2026-09-04）

### v38 · 2026-09-04 · `84f85b2` · feat
**接单监听改为回扫匹配@爆米花机_自动型（mention结构匹配），对话型不再触发接单**
- 与对话型机器人（hub）彻底解耦，接单只认自动型 @。

### v39 · 2026-09-04 · `1947770` · chore
**审批节点「有组员接单后通过」更名为「群内有组员接单后通过」，新旧值并存兼容存量工单**

### v40 · 2026-09-04 · `ce7a1ef` · fix
**接单回退多组别匹配 bug（电控/硬件共群互踩）+ dkyj 人员字段合并语义防对账覆盖 + 审批联动（接单自动通过）+ body 2mb**
- `src/services/approvalLinkService.js` 诞生：接单确认自动通过对应审批任务。

### v41 · 2026-09-04 · `4b33fd2` · feat
**配置工单审批 code（8A028329）+ 联动空值守卫（未配审批人时安全关闭）**

### v42 · 2026-09-04 · `b436a35` · feat
**审批联动未激活态记录任务审批人（用于 open_id 配置激活）**

---

**备注**：顶层 monorepo 中还留有一份本项目的旧快照副本（2026-08-31 `5e61ac3` 归档时点），以本仓库为准；顶层副本的滞后不影响部署（部署走本仓库 push.js）。

## 阶段七 · 全项目审查修复批次（2026-09-06）

### v50 · 2026-09-06 · 随本提交落地 · fix
**全项目审查修复：审批联动申请编号口径 + 接单确认守卫 + 拆段匹配统一 + 文档对齐**
- approvalLinkService：申请编号为超链接字段（{text,link}）时被 formatFieldValue 渲染成 `[text](link)` markdown，与审批表单里的纯文本编号永不匹配——缓存不命中、反查不命中，接单自动通过/对账补通过全链路有失效风险；改 formatFieldText 取纯文本（纯文本字段同样兼容）。
- 接单确认补三道守卫（以源表最新状态为准）：审批节点已推进→拒绝、本人已确认过→拒绝、非多人单已被他人接单→拒绝——堵跨群陈旧条目产生虚假接单回执/重复写表的洞；registerPendingOrders 幂等（播报复试/补播不再产生重复登记）。
- syncService mapStatus 改 matchNodeValue 拆段匹配（并行分支「；」拼接节点判不出 waiting/in_progress，v49 整改漏改处）；cron 24h 追问同步改为全量拉取+拆段匹配（原服务端等值过滤在拼接值下静默失效），发起时间缺失/非数值跳过本轮（原 NaN 比较恒 false 会误判超时立即追问）。
- DEFAULT_CHAT_ID 支持裸 chat_id / webhook:URL（原 parseRouteTargets 要求「名字=」格式，裸值被静默丢弃致兜底群永久失效）；isSelfMention 放宽为 mentioned_type=app/bot 即命中（群内机器人显示名与配置名不一致时接单不再被静默丢弃，与 pm-robot 同款）。
- 文档对齐：README 删失效命令（deploy:check/deploy:config）与幽灵 deploy 脚本、补 /api/bot/test-nudge 与 9 个脚本说明、配置表补 MULTI_ACCEPT_*/ASSIGN_NUDGE_HOURS/APPROVAL_NODE_ASSIGN_ACCEPT_VALUE；.env.example 补 FIELD_MAPPING/WATCHED_FIELDS/IGNORE_CHAT_IDS 占位；scripts/verify-nas.js（上轮漏播排查工具）随批入库。
- 版本线备注：v43~v49 期间条目未及时入档，版本号以 git 提交消息为准（9dcbc8d=v49），本条起恢复逐 push 记录。

## 阶段十三 · 晚间静默——播报时段限制（2026-09-06）

### v51 · 2026-09-06 · 随本提交落地 · feat
**02:00–09:00（Asia/Shanghai）静默窗口：定时/自动播报积压到 09:00 统一补发（可配可关）**
- 新增 `src/utils/quietHours.js` 通用闸门（顶层 AGENTS.md「晚间静默」规则的本仓实现）：窗口 `[QUIET_HOURS_START, QUIET_HOURS_END)`（默认 2→9，支持跨午夜写法，`QUIET_HOURS_DISABLED=1` 关闭）内播报不直接发送，积压持久化到 `.quiet-backlog.json`（重启不丢），启动时过点立即补冲刷、未过点调度到 09:00；冲刷失败单条保留重试 ≤3 次。
- 按任务形态接线（挤压要为挤压之后的事情负责）：①超时检查/结单提醒/确认追问（每小时）静默内**整轮跳过**——不计轮次、不写提醒/节流状态，09:00 整点轮次天然就是冲刷；②工单播报 `broadcastTicket` 静默内**直接顺延且零副作用**（不发送/不写播报标记/不公示即绑定/不登记待接单），每分钟对账在 09:00 后第一个 tick 自然补播，播报前重查兜住夜间已接单/节点推进；③每日汇总 `gateTask` 按触发槽位登记、冲刷重跑（取补发时刻数据）；④多人单结束通告 `gatePayload` 原样落盘卡片载荷按序补发（审批自动通过本身不延迟，只延后通告）。
- 豁免：对话/指令回复（接单确认等交互回路）与人工当下主动触发（`/api/bot/rebroadcast` 单条补播 `bypassQuiet=true`、`/test-*` 手动接口）。
- 其他：`/api/bot/cron-status` 附 `quietHours` 状态（窗口/是否静默/积压条数/下次冲刷）；`.quiet-backlog.json` 进 .gitignore；.env.example 补 `QUIET_HOURS_*` 占位。
- 版本线备注：v50 在历史中出现两次（`0607a21` fix 审查修复批次 + `28efc2b` feat 无人接单升级），历史条目不改写，本条起自 v51 续增。
- 文档：ticket-pm/LOGIC-MAP.md §1.4 注 + 新增 §1.7；顶层 AGENTS.md 新增「晚间静默」规则段。

## 阶段十四 · 群内问询节流 + DDL「无人接单」分栏（2026-09-06）

### v52 · 2026-09-06 · 随本提交落地 · feat
**无负责人工单群内问询改 6h×2 封顶 + unclosed API 新增无人接单分桶（v51 晚间静默同批上线）**
- 超时分支 2.2（无指定负责人）的群内重问询从「每小时一次、无上限」改为**每 6 小时一次、每单封顶 2 次**（≈发起后 6h、12h 各问询一次）：新增 `TIMEOUT_REASK` + `reaskState`（内存计数，重启清零、48h TTL，与轮次状态同款取舍）；至少一群发送成功才占用额度（全失败不消耗，下轮重试）；间隔未到/已达封顶的轮次只跳过群内问询卡——第 2 轮起的「无人接单升级」组长私聊照常（≥3h 间隔），封顶后由它承担持续提醒。**多人单不受限**：有人接单即合并写补充负责人、天然退出本检查；续接窗口的续接询问（ticketService 接单路径）与到期自动通过（对账路径）不经此处。
- `unclosedService.getUnclosedByGroup` 新增 `unclaimed` 分桶：节点 ∈ 触发节点（拆段匹配）+ 补充负责人为空 + 距发起 ≥6h（与超时检查阈值对齐，刚发布的不曝光）；无负责人可解析，按工单「面向组别」直连 `GROUP_ROUTES` 映射播报群；按已发布时长降序。返回结构 additive（每 chatId 增加一键，pm-robot 旧读法兼容），供 pm-robot DDL 卡「无人接单」分栏取数。
- 顺带修复：结单分桶原走服务端等值过滤（`审批节点 = "回执单：是否结单"`），并行分支「；」拼接节点值匹配不上会**静默漏桶**——随本批改全量拉取 + `matchNodeValue` 拆段匹配（与超时检查/确认追问 v50 同款整改）。
- 文档：ticket-pm/LOGIC-MAP.md §1.4（超时检查行）/§1.6（API 口径）、pm-robot 侧 §2.2(4)；顶层 DEVLOG v31 联动摘要。

## 阶段十五 · 例行维护纠偏（2026-09-06）

### v53 · 2026-09-06 · 随本提交落地 · fix
**全仓例行 debug 扫描——「；」拼接拆段匹配残留 2 处整改 + 状态文案修正 + README 对齐 v50~v52**
- `checkClosingTickets`（结单提醒）原走服务端等值过滤 `审批节点 = "回执单：是否结单"`：并行分支拼接节点值永不相等，**多组别工单的结单私聊永不触发**——改全量拉取 + `matchNodeValue` 拆段匹配（与确认追问 v50 / unclosed 结单分桶 v52 同款整改的最后一处）。
- 播报对账（ticketService）「回执单」节点判定原为整串精确比对 `node === closeValue`，多段拼接的结单工单每分钟对账不做补搬运/状态推进——改 `config.matchNodeValue` 拆段匹配（mapStatus v50 已改，此处闸门漏改）。
- `/api/bot/cron-status` 结单提醒展示文案「提前 N 天提醒结单」与实际语义（理想结单时间**过后** N 天）相反，修正。
- README 对齐：§4 超时处理补 v50 组长私聊升级 / v52 问询 6h×2 封顶 / 补充负责人非空跳过守卫、分支1 改「无人接单」文案口径；§5 结单提醒删已下线的转群兜底（v50，仅私聊一次，持续曝光由 pm-robot DDL 分栏承担）；§3 补「晚间静默」配置节（QUIET_HOURS_*）；§五 API 表补 `GET /api/tickets/unclosed-by-group`；§九 结构树补 `src/utils/quietHours.js`。

## 阶段十六 · 接单阻断修复 + 续接询问收窄（2026-09-06）

### v54 · 2026-09-06 · 2df1b23 · fix
**有人接单却仍在超时播报——接单主流程被看板缺失阻断（recvulRfoRHhsI 事故）+ 多人单续接询问仅发接单群**
- 事故链路：群内 @机器人 发「接单」→ `handleAcceptOrder` 第 1 步 `syncService.updateProjectStatus`（写看板 in_progress）在项目看板查不到对应记录，`findTargetRecordByKey` 落空后 throw「未找到对应项目记录」→ 被外层 catch 整体吞掉、按接单失败返回（群里只回 `⚠️ 未找到对应项目记录: recvulRfoRHhsI`）→ **补充负责人没写、确认卡/看板人员字段/审批联动/多人窗口全部跳过**；而每小时超时检查只认「补充负责人非空」跳过（cron §超时检查首道守卫），该单于是在全部面向组别群继续超时问询+组长私聊。看板记录为何缺失：搬运走 category 门控（`CATEGORY_FIELD=category`），category 为空的工单本来就不进看板，而对账的补搬运同样过这道门——看板是派生视图，不该做接单的前置条件。
- 修复①：`handleAcceptOrder` 看板状态更新改 try/catch 降级（失败仅打警告，不阻断），接单事实源回归源表（补充负责人 + 审批节点）；看板人员字段写入本就是缺失即跳过的非致命路径，不动。
- 修复②（用户裁定）：多人单续接询问卡（「⏳ 开放续接至 xx」）从「各接单人组别群 ∪ 本次接单群」改为**只发本次接单发生的群**——原实现里 `resolvePersonGroups` 解析失败会回退到工单「面向组别」，等于把"还有要接单吗"广播给全部组；窗口结束通告仍走 `collectMultiNoticeTargets`（收尾知会，保留组别口径），该函数注释同步收窄。
- 部署后补救：事故单 recvulRfoRHhsI 当时接单中止、无任何副作用（补充负责人为空、节点未动），在原群重新 @机器人 发「接单」即可正常完成；补充负责人写上后超时播报自然停止。
- 文档：README §4 接单确认链路补一句「看板状态更新失败不阻断接单」。

### v55 · 2026-09-06 · 89d23c8 · fix
**审批联动上线以来从未成功过的五连 bug 全修（接单后审批节点滞留触发节点的根因）**
- 背景：v54 部署后 recvulRfoRHhsI 重新接单成功（17:48，补充负责人已写、超时播报全停），但审批节点滞留「群内有组员接单后通过」，error 日志每 10 分钟刷 `查询审批实例列表失败: field validation failed (99992402)`。回溯日志确认审批联动两条链路（事件缓存 + 反查兜底）从未成功过——「接单→自动通过审批」一直是空转，此前工单的审批都是人工过的。
- NAS 直连探针逐参数二分，定位五个独立问题（`src/services/approvalLinkService.js`）：
  ① `getInstanceDetail` 硬编码 `locale=zh_cn`（下划线非法）→ 详情接口恒 99992402；合法写法是 `zh-CN` 或不传，删掉。响应体实例对象在 `data` 顶层（`task_list/form` 直接挂在 data 上），原代码取 `data.instance` 恒 undefined → 即使去掉 locale 也全链路 no-op，改为 `data.instance || data` 兜底。
  ② 反查用的旧「批量获取实例ID」`POST /approval/v4/instances` 对本应用恒 99992402（毫秒/秒时间戳、offset、page_size、去 user_id_type 全试过都一样），换实例搜索接口 `POST /approval/v4/instances/query`，且 `approval_code` 必须传字符串——传数组报 `9499 Invalid parameter type`。
  ③ 详情接口 `form` 是 **JSON 字符串**，`extractLinkInfo` 直接 `for...of` 迭代拿到的是单个字符，申请编号永远匹配不上 → 事件路径的缓存 key 恒空；先 `JSON.parse` 再迭代。
  ④ `task_list` 审批人是 **user_id 格式**（如 `778a737g`，`user_id_type=open_id` 也不改变返回），白名单 `APPROVAL_AUTO_APPROVER_ID` 配的是 open_id → 永不相等被 fail-closed 跳过，且 approve 接口按 `user_id_type=open_id` 调用传 user_id 必错。新增 `resolveToOpenId`（通讯录 user_id→open_id 解析，带缓存，同 v50 组长解析模式），事件缓存与反查兜底两路入库前统一归一。
  ⑤ 匹配口径改按搜索接口返回的 `serial_id`（审批编号 == 工单表申请编号），不再逐实例拉详情解析表单，反查从 O(n) 详情请求降为 1 次详情。
- 实测验证（NAS 探针全链路）：真实实例 `81AFF507-…`（202609050003）detail code=0，4 个并行 PENDING 任务审批人 `778a737g` 解析后命中白名单 `ou_2499…`；另确认工单卡 applink 里的 `instanceId=7682036685…` **不是** API 实例 code（detail 报 1390003），不能用于详情/同意调用。
- 部署后动作：重启清掉 10 分钟节流，对账兜底会对 202609050003 反查定位 4 个待审任务并批量同意（同意接口是全链路唯一未实测步骤，结果随部署验证记录）。

### v56 · 2026-09-06 · b8bad0f · docs
**v55 部署验证结果记录（docs，无代码改动）**
- 202609050003 审批联动闭环确认：手动触发对账后日志 `缓存缺失，已按申请编号反查定位 4 个待审任务` → `已自动通过审批: 202609050003（4/4 个任务）`；审批实例 timeline 四条 PASS 带批注「接单人已在群内确认接单，审批自动通过（对账补偿）」，并行分支汇合流转，**回执单节点的任务已生成**待发起人处理——同意接口（`POST /approval/v4/tasks/approve`）实测通过，v55 五处修复全链路生效。
- 源表「审批节点」字段由审批侧的同步自动化回写，同意成功数分钟后暂未刷新——工单侧无依赖（补充负责人非空已跳过超时检查；节点同步到「回执单」后该单自然进 DDL 结单分栏，由杨彬意作为接单人曝光），留意其自动刷新即可，非本仓问题。
- 附带确认：每分钟对账的「审批补通过」补偿（v49 引入、因本批 bug 一直空转）现已真正生效，存量「已接单但审批滞留触发节点」的工单会被逐分钟对账自动补通过（本次扫描 36 条仅 202609050003 一条符合，无积压）。

## 阶段十七 · 接单排队——同群多张待接单工单的序号区分（2026-09-08）

### v57 · 2026-09-08 · 2f464ea · feat
**同群多张待接单工单时接单监听撞车——按序号「接单N」排队区分 + 已发卡片接单词自动改写**
- 问题：一个群内同时存在多张「等待接单关键词」的工单（无人接单、多人单等待续接、指定负责人待本人确认）时，群里有人 @机器人 发「接单」固定命中最新一张（旧实现：内存映射从队尾取最新、非本人单静默顺延），无法表达接哪张、老单永远排不上——撞听。
- 排队规则（按用户裁定）：群内**只有一张**待接单工单 → 提示「接单」；**复数张** → 各工单卡片提示「接单1」「接单2」…（**最新播报的为「接单1」**，与队列头一致），发「接单N/确认接单N」指定接单，复数张时发裸「接单」会被拒并提示序号范围（不再静默错接）；有人接单或多人单窗口结束、工单离开队列后，剩余工单序号前移（接单2→接单1），仅剩一张时回落「接单」——**跟排队一样**；指定负责人的排队只对本人生效，且私聊确认（p2p+接单）不受群内排队影响（显式指定工单 ID，不用序号词）。
- 实现（`src/services/ticketService.js`）：
  - 内存待接单映射（`pendingOrdersByChat`/回退拉表补池）整体删除，改为**按源表数据实时推导各群队列** `computeAcceptQueues`——候选口径与旧回退查询完全一致（触发节点拆段匹配 + 无人接单/指定即绑定未确认/多人单续接窗口内），按创建时间倒序（最新=「接单1」）；序号不落库，跨重启稳定一致，天然兼容对账补播后入队（补播走 broadcastTicket 同一入口自动带序号）；
  - 接单关键词精确匹配扩为 `接单|接单N|确认接单|确认接单N`（chatService），序号超范围/不存在时明确提示当前数量；
  - 队列变化（新播报入队/接单出队/多人单窗口结束/节点推进）后**自动改写已发卡片**里的接单提示行：`keywordCardRegistry` 登记各群各工单最近一张带接单提示的卡片（播报卡/多人续接询问卡/超时重问询卡，IM 消息发送成功带 message_id 才登记），整卡重建后走飞书 `PATCH /im/v1/messages/:message_id`（bot.js 新增 `updateCardToChat`）改写；连续失败 5 次放弃该卡片（消息被删等），由每分钟对账刷新兜底；webhook 兜底发送的卡片无 message_id 不登记，只对新卡生效；
  - 指定负责人工单「公示即绑定」写补充负责人后仍可被本人确认（队列成员资格含绑定未确认态）；绑定后该单也在队列中，多单并存时本人在公示群按「接单N」或等它排到唯一时发「接单」均可；
  - 对账（`reconcileBroadcasts`）与接单/播报路径统一调 `refreshAcceptKeywordCards`，幂等（无变化零写操作）；
  - 面向多组别的工单按群独立编号、按群克隆队列成员（同单在不同群可带不同序号）；webhook-only 群不入队（收不到消息事件无接单链路）。
- 文案适配：超时重问询卡与组长私聊/指定负责人私信引导改述「按工单卡片提示发『接单N』，仅一张时发『接单』」；多人单续接询问卡、私聊无待办提示同步。
- 文档：README §2 播报分支、§3.3 新增「接单排队」小节、§十 注意事项（原「内存映射重启清空」描述改为实时推导口径）；DEVLOG 头部当前最新改 v57。
- 验证：离线桩测试全流程通过（老单独处=接单 → 新多人单入队后老卡 PATCH 成接单2 → 裸「接单」被拒提示 → 接单2 精确接老单 → 新单卡 PATCH 回落「接单」→ 裸「接单」命中唯一新单；第三单入队后多人续接询问卡 PATCH 成接单2）。部署验证记录随部署补记。

### v58 · 2026-09-08 · 67614fc · docs
**v57 部署验证结果记录（docs，无代码改动）**
- 部署：commit `2f464ea` 已推送 GitHub 并经 push.js 同步 NAS（/opt/ticket-bot），pm2 restart 后 ticket-bot online（重启计数 +1），NAS 侧 `git log -1` = 2f464ea 与本地一致；本地 .env 覆盖上传前已确认 `FEISHU_USE_LONG_CONNECTION=false`。
- 验证清单：`GET /api/health` 200（botName 爆米花机-对话型）；启动日志含「已配置为不使用长连接模式，跳过启动（需通过HTTP回调接收事件）」；`GET /api/tickets/unclosed-by-group` 返回 `{"result":{}}`（当前无未结单分桶数据，接口正常）；`POST /api/bot/test-nudge` 返回 success（checked 0）；重启后日志检索无 TypeError/ReferenceError（仅 2mb body 放宽前遗留的 PayloadTooLargeError 历史行，非本次引入）。
- 功能验证：离线桩测试（不落库/不发真实消息）覆盖全部排队场景——老单独处=「接单」→ 新多人单入队后老卡 PATCH 成「接单2」→ 裸「接单」被拒并提示序号范围 → 「接单2」精确接走老单 → 新单卡 PATCH 回落「接单」→ 裸「接单」命中唯一新单；第三单入队后多人续接询问卡（multi 类）PATCH 成「接单2」且重建含接单人（显示 open_id，与既有 POST 行为一致）。卡片 PATCH 接口为全链路唯一未真发验证的步骤，真实群内触发（多单并存自然场景）由线上事件驱动验证，次日看日志。

## 阶段十八 · 多人单卡单 + 指定负责人确认被误拒修复（2026-09-10）

### v59 · 2026-09-10 · d654c92 · fix
**两张工单卡死机械组群的根因修复：窗口截止写入字段类型不符（TextFieldConvFail）+ 指定负责人本人确认被当成「已确认」误拒**
- **事故现场**（机械组群 202609080001 / 202609100003，日志与源表核对）：① 202609080001 是多人单（「是否允许多人接单」=是），2026-09-08 17:18 白名单管理员接单、窗口开到 23:18:50，但源表「多人接单截止」恒为空 → 每分钟对账 `deadlineTs=0` 恒判「窗口未到期」→ **审批永不自通过**，该单在机械组群一直显示待接单（队列里还挂着「接单N」提示）——「卡工单」；② 202609100003 是指定负责人单，公示即绑定已写补充负责人=本人，白名单管理员在群内发「接单1」被回「你已确认过该工单」，本人确认被拒 → 节点永卡「负责人确认消息后通过」，审批同样不通过。
- **根因①：窗口截止写文本字段传了数字**。`writeMultiWindowDeadline` 把 `Date.now()+6h`（毫秒数字）写进「多人接单截止」——该字段由 `ensureWindowField` 以默认**文本型**创建（v57 上线时当场创建），飞书直接拒收：`更新记录失败: TextFieldConvFail (code: 1254060)`；错误被 try/catch 吞成一行 error 日志，接单流程继续走完（续接询问卡照发），**字段永远为空 → 对账永远判不出到期**。修复：写**带 +08:00 偏移的 ISO 文本**（`formatWindowDeadline`，飞书接受、表格可读），读取统一走 `parseWindowDeadline`（兼容 ISO 文本与历史数字串）。
- **根因②：v50 的「已确认过」守卫把「公示即绑定」当成已确认**。指定负责人单在绑定阶段就会写补充负责人=本人，守卫 `supNow.some(p=>p.id===userId) → 拒绝` 于是把本人挡在门外——而本人确认正是该链路的既定动作（绑定≠确认），**本人永远无法完成确认**（v45/v47 设计的闭环在这道守卫下从未跑通）。修复：`boundAssigneeSelf`（指定负责人单且补负含本人）放行确认；本人短窗（10 分钟）重复消息由内存 `assigneeConfirmState` 拦截（确认成功才登记；审批联动偶发失败时本人稍后可重试，见 LOGIC-MAP 已知限制 #11）。
- **配套加固（同类卡单不再可能）**：① 窗口截止写入改为返回成败，**写失败即降级为「接单即自动通过」**且不发续接询问（窗口是假的，绝不据此卡单）；② 对账遇多人单**截止缺失**（修复前存量/字段被清）不再静默跳过——重新计时回写 now+6h（写失败下轮重试），保证窗口最终闭合；③ 接单队列推导：多人单**截止已过即出队**（卡片不再提示接单，对账 1 分钟内关闭窗口）；④ 卡片重建的截止显示改走 `parseWindowDeadline`。
- **存量补救**：202609080001 的「多人接单截止」已按日志真实值回填 `2026-09-08T23:18:50+08:00`（脚本写入并回读校验），部署后首轮对账即自动通过审批并发「✅ 多人接单结束」卡；202609100003 需白名单管理员在机械组群重发一次「接单」（该单为指定负责人单，设计上只认本人确认，对账不代通过）——修复后该消息将正常完成确认、联动自动通过并回落队列序号（届时群内仅剩这一张，提示「接单」）。
- 验证：离线桩测试（stub 全部外部依赖，不落库/不发真实消息）20/20 通过——多人单到期对账→自动通过+结束卡；截止缺失→重新计时不误通过；窗口未到期→零动作；指定负责人本人确认→放行且联动角色「负责人」；短窗重复→拒绝；多人单接单→截止以 ISO 文本落库、不即时通过；写入失败→降级自动通过、不发续接询问；截止已过单出队/缺截止单在队。
- 文档：README §3 接单确认（多人单分支与写入失败降级、绑定≠已确认）、§3.3（到期出队）、配置表（窗口字段为文本型 ISO）；ticket-pm/LOGIC-MAP.md §1.3（群内链路守卫、多人单分支写入口径与自愈）、已知限制 #11。

### v60 · 2026-09-10 · 1884ea0 · docs
**v59 部署验证结果记录（docs，无代码改动）**
- 部署：commit `d654c92` 已推送 GitHub 并经 push.js 同步 NAS（/opt/ticket-bot），pm2 restart 后 ticket-bot online（重启计数 22）；本地 `.env` 原样覆盖上传（本次无新配置项，`.env.example` 不动）。
- 验证清单：`GET /api/health` 200；启动日志含「已配置为不使用长连接模式，跳过启动」；err.log 尾部 `fetch failed` 计数跨一个完整 cron 轮次不变（67→67，重启窗口期/历史遗留），每分钟对账持续输出「扫描 38 条」，无 TypeError/ReferenceError。
- 功能验证（真实链路，非桩）：`POST /api/bot/reconcile` 返回 `multiClosed:1`；日志依次为 `[审批联动] 缓存缺失，已按申请编号反查定位 1 个待审任务: 202609080001` → `已自动通过审批: 202609080001（1/1 个任务）` → `[多人接单] 窗口结束，审批已自动通过并通知 1 个群: recvuCqiEqUSFJ`。审批实例核对：触发节点任务 `APPROVED`，流程已推进并生成「回执单：是否结单」任务（待发起人处理）——**卡单闭环，机械组群不再挂着这张待接单工单**。源表「审批节点」字段暂未回写属预期（由审批侧同步自动化刷新，v56 已记录；工单侧无依赖，字段落回前每 10 分钟节流重试一次自动通过、失败只留一行日志，不会重复发结束通告）。
- 端到端写入验证：修复版写入格式（ISO 文本）经飞书接受（回填 202609080001 截止时实测「写入成功→回读一致」）；离线回归测试 `scripts/stub-test-multi-accept.js` 随本批入库（20 项断言全过，全外部依赖走桩，不落库不发真实消息）。
- 存量待办（非本仓代码问题）：**202609100003（recvuPkRyCNJCb，指定负责人=白名单管理员）** 需本人在机械组群（或私聊机器人）重发一次「接单」——该单设计上只认本人确认（对账不代通过指定负责人单），修复后该确认将正常完成：写补充负责人（已在）→ 看板状态推进 → 群内回执 → 自动通过「负责人确认消息后通过」→ 流程推进。届时该群待接单工单清零，卡片提示回落「接单」。

### v61 · 2026-09-12 · f6f73e2 · fix

**多人接单批次收尾：出站调用全量超时加固 + 审批人解析失败不缓存自愈 + 接单队列免二次拉表 + 静默积压挪址 + 历史文档隐私清洗**

- 出站网络加固：`src/feishu/bot.js` 群 webhook 发送与 `src/feishu/client.js` requestAPI 均加 15s `AbortSignal.timeout`——无超时的 fetch 挂起会拖住播报链路、拖死每分钟对账与全部 cron；client.js 对非 JSON 响应抛可读错误（带 HTTP 状态码与 path），不再吞成晦涩的 parse 报错。
- 审批人解析自愈：`approvalLinkService.resolveToOpenId` 失败的 null 不再写缓存——缓存住会让该审批人的任务在事件缓存与反查兜底两路同时 fail-closed，对账补偿也无法自愈（工单卡在触发节点直到重启）；瞬时失败留给下个审批事件/下轮对账重试。顺手修正「未激活」日志与注释里 user_id/open_id 的误标。
- 接单队列免二次拉表：`broadcastTicket` 首轮拉取的全量记录复用给 `computeAcceptQueues` 与 `refreshAcceptKeywordCards`（两函数签名 v57/v59 已支持 records 入参），同一次播报链路少一次全表拉取；首轮失败时传 null 走函数内现查，行为不回退。
- 静默积压挪址：quietHours 积压文件支持 `QUIET_BACKLOG_FILE` 挪到项目目录外（push.js SFTP 兜底部署 rm -rf 清空目录会丢积压；本仓主路径 git fetch + reset --hard 保留未跟踪文件，兜底路径才受影响），本仓 `.env` 配置 `/home/qianli/ticket-bot-data/quiet-backlog.json`，quietHours 加载时自动建目录；`.env.example` 同步补键（补齐「新增配置同步改 example」欠账）。
- 隐私清洗：DEVLOG 历史条目（v44/v45/v59 等）与 `scripts/stub-test-multi-accept.js` 中的真实姓名改为通用称谓（白名单管理员/测试员甲乙）——.env 不进 git，但文档与测试脚本会。
- 已知待办：`GET /api/tickets/policy` 定制窗口仍未在本批落地（顶层 registry 注记同步改写为待后续批次）。

### v62 · 2026-09-12 · b9178d5 · feat

**动态广场事件流接入（工单播报/接单/结单/审批自动通过 → 机器人项目看板）**

- 新增 `src/services/plaza.js`：关键业务事件写机器人项目看板「动态广场」表（`config.plaza` 默认表已内置，`PLAZA_BITABLE_TABLE_ID` 可覆盖）；失败仅 warn 绝不影响主流程，未配置表整体静默。
- 插桩三点：`broadcastTicket` 成功播报（工单播报）、接单确认（工单接单，含角色）、对账多人单窗口到期自动通过（工单结单）与补通过（审批自动通过）。
- 测试：`scripts/stub-test-multi-accept.js` 补 `PLAZA_BITABLE_TABLE_ID=''` 隔离（防测试污染生产表），20/20 回归全过。

### v63 · 2026-09-12 · 2a2b45e · docs

**全量 debug 批：文档补齐 + DEVLOG 哈希回填（无代码改动）**

- README §6 晚间静默变量表补 `QUIET_BACKLOG_FILE` 键（v61 落地时漏记模板行）。
- DEVLOG 哈希回填：v54（2df1b23）/ v55（89d23c8）/ v56（b8bad0f）/ v57（2f464ea）/ v58（67614fc）/ v59（d654c92）/ v60（1884ea0）/ v61（f6f73e2）/ v62（b9178d5）；头部「当前最新」指针 v60 → v63。

### v64 · 2026-09-13 · 随本提交落地 · fix

**同群并发接单串行化（修复补充负责人互相覆盖）+ 定制窗口 `/api/tickets/policy` 上线**

- 接单是「读全量记录 → 合并写补充负责人」的读改写链路：两个并发接单同时读到同一底版时后写覆盖先写（丢人，设计意图待定项 #20）。现按群 chatId **进程内串行化**整个接单流程（`withAcceptLock` Promise 链尾排队；单实例部署下完备，飞书表格无条件写/CAS 不可用）。并发效果：先到者接单成功，后到者读到其写入——普通单被守卫礼貌拒绝，多人单走续接合并，两人都保留。
- 定制窗口 `GET /api/tickets/policy`（只读全景）：播报路由/兜底目标（webhook 只露标志不露 URL）/审批节点/多人单窗口/结单提醒/组长映射/门禁白名单计数/审批联动状态；运维台「功能激活」面板已接通（dashboard fetchActivity 增探针）。
- 测试：stub-test-multi-accept 升级——桩 updateRecord 写后可见（对齐真实表格语义），新增并发接单用例（`Promise.all` 双接单 → 串行后最终补充负责人合并包含两人，无覆盖丢失），22/22。
- README：API 表补 policy 行、接单确认节补串行化说明。

### v65 · 2026-09-13 · 随本提交落地 · refactor

**搬运人员口径变更：废止指定负责人专项搬运，看板人员一律来自「补充负责人」全员（用户拍板）**

- 自指定负责人工单也走群内播报（公示即绑定写入补充负责人）后，源表「指定负责人」的专项搬运失去意义：`syncService` 删除指定负责人→看板人员字段的搬运分支（buildTargetFields 第 8 步与 syncRecord 的 assigneeGroups 解析），看板人员一律由「补充负责人」驱动——同组多人并集、跨组各归字段，`mergePersonFields` 与看板已有人员合并不互覆。category（项目性质）门控保留不变。
- 顺带修复 `mergePersonFields` 折叠丢键：跨组多补充负责人折叠时，只存在于累积侧的组别字段（如先折叠的 owner）会在下一轮合并被丢弃——现回带既有人员字段（仅人员字段，非人员字段不碰；写回同值幂等无害）。
- 时序说明：创建事件先搬运后公示绑定，指定工单首次搬运到绑定之间存在秒级人员空窗，由绑定写表触发的更新事件与每分钟补搬运自然填上（口径变更已接受）。
- 测试：新增 `scripts/stub-test-sync.js`（12 项：同组并集/指定负责人不入看板/跨组归字段/更新路径保留历史人员/门控判定）；`mergePersonFields` 修复后 multi-accept 回归 22/22 不受影响。
- 文档：README 简介/测试清单、LOGIC-MAP §1.2 搬运口径与已知限制 #1 收窄（搬运链路不再受限，公示链路仍取首位）。

### v66 · 2026-09-13 · 随本提交落地 · feat

**接单按群门禁：无单群不监听接单及其变式（用户拍板，遗留待办销项）**

- 口径：哪个群有单，哪个群才接单——群内接单类消息（`isAcceptRelatedText`，含「接单/确认接单/接单N」及口语变式）先查 `hasPendingAcceptInGroup(chatId)`（复用 `computeAcceptQueues` 实时推导该群队列）：**队列为空即静默忽略**——非工单群（如值日群）与当前无单的组别群不再收到「⚠️ 无待接单工单」/「💡 接单确认请单独发送」等噪音回复。
- 有单的群行为不变：整句接单/接单N 走既有排队与确认流程，非整句含「接单」回使用提示；指定负责人 p2p 私聊确认链路不经此门禁，完全不受影响；IGNORE_CHAT_IDS 群门禁照旧。
- 网关路由不改（全局转发保留、响应收窄在 ticket-bot 端用实时数据判定，比静态群清单更准：组别群当前没单时同样安静）。
- 回归：stub-test-multi-accept 22/22、stub-test-sync 12/12（既有流程无变化，门禁在 chatService 层）。
- 文档：ticket-pm/AGENTS 契约 7 改「已落地」、LOGIC-MAP §1.3/契约 6、registry notes、桌面 HTML FAQ、维护者手册、意图待定项销项并记入已定口径。

### v67 · 2026-09-13 · 随本提交落地 · docs

**文档重审订正：README 搬运字段表与接单门禁（全量文档重审批，无代码改动）**

- §6 字段映射表「指定负责人 → 人员字段」改为 v65 废止注（看板人员由补充负责人全员统驱）；§3 接单确认补「接单按群门禁：无单群静默」说明（v66 落地时 README 漏跟）。

### v68 · 2026-09-13 · 随本提交落地 · fix

**深度代码审查批：通讯录查询失败负缓存移除**

- personFields 通讯录查询失败会把空结果永久写入缓存——单次 API 抖动后该成员整个进程生命周期组别解析退化到兜底列，接单/搬运把人写错看板人员列。改为失败不缓存（下次重试），与 approvalLinkService「失败不缓存」既定口径对齐。

### v69 · 2026-09-13 · 随本提交落地 · feat

**管理端点鉴权 + 部署前测试闸门（体系推荐 R2/R4）**

- 新增 src/auth.js：/api/sync 与 /api/bot/*（test-summary/rebroadcast/test-nudge/reconcile）触发/写端点需 X-API-Token（fail-closed）。运维台代理自动带头。
- push.js 加部署前测试闸门：multi-accept + sync 两套全过才部署。

### v70 · 2026-09-15 · 554354f · fix

**全项目深度审查修复批：负缓存回归收尾 + 部署目标迁移适配入库**

- 部署目标迁移适配正式入库（上次会话遗留未提交的 push.js+README 改动）：远端路径 /opt/ticket-bot、/tmp → /c/qianli/opt/ticket-bot、/c/qianli（git-bash 路径，SFTP 用 WIN 变体）；README 部署节同步（服务路径漏改处本批补齐）。
- 组长解析负缓存回归修复（v68 漏改第三处）：cron resolveLeaderOpenId 解析失败也把 null 写入 leaderOpenIdCache（无 TTL）——一次通讯录 API 抖动后，该组长的「无人接单升级」私聊整个进程生命周期被静默跳过。改为失败不缓存，与 personFields/approvalLinkService 同口径。
- push.js restart 步骤补 PATH 导出：小电脑 SSH 非交互 shell 默认 PATH 无 node/pm2，原写法三个 pm2 命令全部 127，代码已传但服务不重启；npmInstall 同款显式 PATH。
- 测试闸门聚合：package.json 新增 test/test:multi-accept/test:sync script，push.js 闸门改调 npm test（后续加测试不再改 push.js）。
- DEVLOG 头部指针修正：v66 → v69（1ded69d，此前指针漂移）。
- 双套桩测试（multi-accept 22 项 / sync 12 项）全过。

### v71 · 2026-09-15 · 77cb8ec · fix

**R12 跨群接单并发锁 + 鉴权/卫生批（全项目审查推荐落地批）**

- 接单锁粒度从 chatId 收敛为全局（R12）：多组别工单同时进多个群的队列，两群成员几乎同时接同一单时走不同 chatId 锁，「读全量→合并写补充负责人」仍可互相覆盖丢人（v64 修复只对同群成立，其注释自述「完备」仅在该前提下成立）。接单低频，全局串行无性能影响，单实例部署形态下完备。stub-test-multi-accept 新增跨群并发回归（24 项：两群同时接同一多组别单 → 串行合并不丢人；组别路由覆盖用后还原防污染用例）。
- .env：FEISHU_VERIFICATION_TOKEN 补配共享密钥——/api/feishu/event 的 token 校验此前因密钥为空整体跳过（fail-open），LAN 可伪造事件驱动接单写表/审批自动通过；现网关转发帧注入同一密钥，校验真实生效。
- .env：QUIET_BACKLOG_FILE POSIX 路径显式化 C:/home（防 cwd 换盘静默漂移）。

### v72 · 2026-09-16 · 8f40cb7 · docs

**push.js 部署目标文案清扫（docs，无行为变更）**

- 「上传/连接到 NAS」等 13 处用户可见文案 → 「部署目标」；实际目标一直是小电脑（/c/qianli/opt/ticket-bot），NAS_* 变量名保留（历史命名）。

### v73 · 2026-09-17 · 随本提交落地 · fix

**全量 debug 批：双播关闭 + 搬运 priority 打回修复 + 脱敏与 fail-closed（九处审查修复）**

- 动态广场播报文案 `sentChatIds.size`（Array 无 size）改去重 `.length`，「已播报至 undefined 个群」修复。
- 搬运 syncRecord update 分支不再重提 `priority:'low'`（仅 create 写默认；此前每分钟对账持续打回人工/pm-robot 的优先级编辑）。
- 播报并发双播关闭：reconcile 加模块级 running 守卫（重叠 tick 跳过）；broadcastTicket 加 per-recordId `withBroadcastLock`（仿 withAcceptLock，锁内 fresh 重查+发送+标记）。
- `/api/sync/config`、`/api/bot/routes` webhook URL 脱敏（maskTarget 同款，遮 url/token 留 viaWebhook）。
- 审批实例反查补 `page_token` 翻页（超 100 条实例不再截断静默失败）。
- `/api/feishu/event` fail-closed：verification token 未配置时对 im.message/approval_task 帧回 403（url_verification 照常）。
- 搬运字段名接 config（申请状态/补充负责人/理想结单时间/面向组别 四个已有键，其余字面量保留）。
- push.js 远端 node 路径探测（`ls -d /c/tools/node-v*` 失败回落原字面量；npm install/pm2 restart/pm2 list 三处）。
- .env.example：QUIET_BACKLOG_FILE 示例显式化 C:/home（与 v71 实配一致）；NAS 三键（v70 遗留工作区改动）随本批入库。
- 测试：test:multi-accept 24 + test:sync 12 全过；改动文件 node --check 全过。
- DEVLOG 头部指针 v69→v73，v70/v71/v72 占位哈希回填（554354f / 77cb8ec / 8f40cb7）。

### v74 · 2026-09-17 · 随本提交落地 · fix

**DDL 分栏标题口径修复（只显示编号 → 需求优先）+ 字段细则扩充**

- 标题口径：`title` 改需求文本优先（需求1/需求，截 40 字防爆行），申请编号降为 `code` 标注字段——此前 title 首选申请编号，pm-robot DDL 分栏每行只显示编号看不到需求内容（用户反馈修复）；两者都空回退 工单-后6位。
- 无人接单桶补 `groups`（面向组别）字段——hub 卡片组别标注此前恒空（字段从未提供）。
- 新增 `scripts/stub-test-unclosed.js`（11 项：需求优先/编号作 code/urgent-week 分桶与组别路由互不串栏/超期负 daysLeft/无人接单 6h 阈值/groups 透传/长需求截断），入 npm test 链（push.js 测试闸门随 npm test 自动覆盖）；全套 24+12+11 全绿。

### v75 · 2026-09-17 · 随本提交落地 · feat

**waiting 等回执分栏：回执节点工单不再静默漏播（用户口径：等回执=没做完）**

- 回执结单节点上不满足 urgent/week 条件的工单（无指定/补充负责人、未填理想结单时间、超 7 日窗口）此前被三类 continue 静默跳过——现全部进新增 `waiting` 桶。
- 无负责人工单按「面向组别」直分播报群（与无人接单桶同款兜底），不再因解不出负责人而消失。
- waiting 桶排序：有结单时间在前（升序）、未填时间殿后。
- API additive 扩展：`result[chatId]` 增 `waiting: []`，旧读法兼容。
- 测试：stub-test-unclosed 扩到 16 项（无负责人兜底分组/超7日/未填时间/不重复进 urgent-week/排序）。

### v76 · 2026-09-17 · 随本提交落地 · fix

**搬运缺行修补兜底（recvvdsjSTQoKl 基建支持工单漏搬事故）**

- 事故：李妍接单的基建支持工单（202609150001）已播报、补充负责人已写入，但项目看板始终无对应行——已播报工单的搬运依赖单次事件（首播 reconcile / 更新事件），事件在重启窗口/网关抖动中丢失即永久漏搬，且无任何兜底巡检。
- 现场排查：直接对该工单执行 syncRecord 成功建行（recvvpZMrSGGax，并自动挂上父项目 recvvvdlIVPSMYp）——搬运逻辑本身无 bug，纯事件丢失。
- 兜底：新增 `repairMissingTargets()` 缺行修补（syncService）+ 小时级巡检任务（`SYNC_REPAIR_SCHEDULE`，默认每小时 :15）——只对 category 门控记录做「看板缺行」检查并补跑 syncRecord，已有行不重写（防自身写表触发更新事件回环）；纯数据对账无播报，不过静默闸门。
- 测试：stub-test-sync 扩到 17 项（补建/幂等/已有行不重写），全套 24+17+16 全绿。

## v77 · 2026-09-20 · 随本提交落地 · fix

**全量 debug 批：对账写放大 diff 门控 + 缺行修补扩展缺 parentId + 过滤公式转义**

- **对账 diff 门控**：每分钟对账此前对每条活跃工单无条件 `updateRecord` 重写目标行——白烧共用飞书应用写配额、加剧整点限频（duty 快递表 1254290 / 本仓查父项目 15s 超时同源压力）。syncRecord 现对已存在行做归一化字段比较（保守：形状对不上即视为有差异照常写），无实质变化返回 `action:'unchanged'` 跳写；syncAll 计数补 `unchanged` 桶。
- **缺行修补扩展「缺 parentId」**：`repairMissingTargets` 此前只补「看板缺行」——查父项目超时恰发生在工单最后一次同步时，该行的父项目关联会长期缺失（repair 的 `if (existing) continue` 跳过它）。现扩展为「缺行或缺 parentId」双条件补跑 syncRecord；parentId 齐全的行仍不重写防回环。
- **过滤公式值转义**：`findParentProject`/`findTargetRecordByKey` 的过滤公式此前裸拼值，项目名含 `"` 时过滤永久报错 → 永久缺 parentId；统一 `escapeFilterValue` 转义。
- 桩测试 stub-test-sync §5 升级锁新口径（齐全行不动 / 缺行补建 / 缺 parentId 补挂 / 二轮幂等）；三套 24+18+16 全过。

## v78 · 2026-09-20 · 126f995 · chore

**用户拍板：动态广场机器人停写（PLAZA_ENABLED 开关）**

- 2026-09-20 用户拍板：动态广场相关功能由用户自维护，机器人只对各自现有业务看板负责。plaza.js `enabled()` 加 `PLAZA_ENABLED` 开关（默认关，显式设 `1` 才恢复写入）——停写后即使用户把「动态广场」表从回收站恢复/重建，机器人也不会往里灌数据；表在回收站期间的 TableIdNotFound warn 同步终结（工单播报/结单/审批通过/接单四处钩子保留代码不动，仅由开关关断）。
- `.env.example` 补注释。三套桩测试全过。

## v79 · 2026-09-23 · 随本提交落地 · fix

**搬运可靠性批：parentId diff 门控修复 + 查父项目降频 + key 落库校验 + 孤儿行收养（李妍基建支持工单「长期未接单一接单搬运就坏」事故链根治）**

- **事故复盘（现场取证）**：李妍的基建支持工单（202609150001/大符/recvvdsjSTQoKl）看板上有两条（基建支持项目）行——正行（带源记录ID）09-17 手动补建后一切正常；**无 key 孤儿行**（recvvdsr2W2lbO，09-15 01:18 播报当刻由对账同步创建）永卡 waiting，查重永远查不到它，还卡住 pm-robot「children 全完成→父项目收尾」判定（父项目大符至今 in_progress）。v76「纯事件丢失」的结论不成立：行当时就建了，只是 key 未落库导致查重不可见（飞书 createRecord 对不存在字段是整单报错 1254045、不会静默忽略，故 key 缺失只能发生在写入链路之外的环境因素——旧日志已轮转无法定案到唯一原因）。同形态孤儿行共 3 条（202608310001/202609040001/202609150001 各一）。
- **活体病灶（error log 实锤）**：v77 的对账 diff 门控被 parentId 归一化不对称击穿——关联字段读回是 `{record_ids,text}` 对象、补丁侧是裸 record id，归一化结果永不相等 → 每分钟无条件 updateRecord 重写看板行（recvviSwpIJa7C 每分钟一条 updated 日志）→ 共享 base 被自家写满 → 1254607 Data not ready / 查父项目 15s 超时风暴，**接单瞬间的搬运调用（updateProjectStatus/人员写入）跟着超时 = 用户侧「一接单搬运就坏」**。
- **修复（syncService）**：① normalizeFieldValue 摊平关联字段 record_ids 再比，已挂对父项目的行零写操作；② 查重先行 + 父项目查找仅在建行/缺 parentId/父项目改名（已挂 text ≠ 源 name）时执行，每分钟对账不再重查；③ 建行后读回校验 key 确已落库，缺失当场 force 补建字段+补写并打 ⚠️ 告警（ensureKeyField 支持 force，失败不再静默闩死）；④ 建行前收养无 key 孤儿行（同名+key 空+ddl/fileToken/category/父项目严格匹配，防认错行），补 key 后按最新源数据补字段——`action:'adopted'`，syncAll 计数带 adopted 桶。
- **测试**：stub-test-sync 17→31 项（parentId 门控回归/查父项目零调用断言/丢 key 模拟补写/孤儿收养正反例/syncAll adopted 桶；桩升级：bitable 按 name 过滤、createRecord 返回真实读回形态）。三套 31+24+16 全绿。
- **待办（用户确认后执行）**：看板 3 条存量孤儿行（recvtNL9QOO5fh / recvuaW3GMsSYk / recvvdsr2W2lbO）各自已有带 key 正行，属纯垃圾重复行，删除需用户点头（运行时数据保护铁律）。

### v80 · 2026-09-24 · 随本提交落地 · fix

**auth 废除 ?token= 查询串传参（R10② 同口径，全仓复查批）**

- 提交说明：fix: auth 废除 ?token= 查询串传参（R10② 同口径）
- src/auth.js 删除 req.query.token 回退——token 会进访问/代理日志；gateway/duty-bot/wecom 已废，本仓为同款模板漂移收口。管理端点一律走 X-API-Token 头（运维台代理本就带头，无消费方受影响）。
- 测试：npm test 三套桩全过（multi-accept 24 / sync 31 / unclosed 16）。

### v81 · 2026-09-24 · 随本提交落地 · feat

**按用户拍板移除工单每日汇总播报（CRON_SCHEDULE 从未配置启用，属休眠功能清理）**

- 提交说明：feat: 移除工单每日汇总播报（用户拍板不需要）
- 删除面：cron 的 getSummaryTargets / runSummary / runSummaryWithRetry（连带仅汇总链使用的 RETRY_CONFIG / isFrequencyLimitError / sleep）、startCronJobs 的 summaryTask 注册与 quietHours gateTask(daily_summary) 冲刷执行器、stopCronJobs 的 summaryTask 清理；bot.js 的 buildDailySummaryCard；/api/bot/test-summary 端点；/api/bot/history 的 summary 字段（无消费方）；config.cron.schedule（CRON_SCHEDULE 键）。
- 保留：broadcastHistory（其它播报类型共用）、ticketService.getTicketStats / getPendingTickets（通用数据接口）、quietHours 的 gateTask 机制本身（工具模块，未来播报任务可复用）。
- 文档同步：README（静默闸段落 / test-summary API 行 / 目录结构注释）、ticket-pm/LOGIC-MAP（webhook 通道说明、定时任务表、运维 API 清单、静默闸对照表）、.env.example（每日汇总段）。两份使用指南 MD/HTML 从未记载该功能，成员无感知，不需同步。
- 测试：三套桩 71 断言全过 + 模块加载冒烟（config/cron/bot require）。

## v82 · 2026-09-24 · `6e3f348` · feat

**新增未结单工单按人展开端点（负载视角，团队负载看板数据源）+ 顺手修 policy 端点 cron 残留引用**

- 提交说明：feat: 新增 GET /api/tickets/workload-by-person（按人负载明细）+ policy 端点 cron 残留修复
- **unclosedService 重构**：抽共享取数层 `collectUnclosedTickets()`（一次全量拉取+节点判定+字段提取，closing/unclaimed 两类中间结构），`getUnclosedByGroup()`（播报视角）改为消费该结构，**行为不变**——stub-test-unclosed 16 断言回归全过。
- **新增 `getWorkloadByPerson()` + `GET /api/tickets/workload-by-person`**（pm-robot `/api/hub/workload` 聚合数据源 → 运维台「团队负载」看板，2026-09-24 三仓联动批）：urgent/week/waiting 桶按同一分桶规则判定后摊到「指定∪补充负责人」每人（open_id 粒度，`persons` 键即 open_id，跨仓与项目表人员对齐的主键）；与播报视角的口径差异（勿当 bug）：①**不做播报路由过滤**——管理层等无路由工单的负责人照样计负载不丢弃；②无负责人回执单进 `orphanTickets`（带面向组别）；③每人输出组别并集（resolvePersonGroups 同款解析）；④tickets 带 `createdMs/deadlineMs/daysLeft/shareCount`——shareCount=负责人总数，供消费侧多人摊薄。
- **policy 端点修复（v81 遗留）**：v81 删除 `config.cron`（CRON_SCHEDULE）后 `/api/tickets/policy` 仍引用 `config.cron.schedule` 必抛 TypeError → 500（运维台活跃看板 ticket 域一直探测失败）。改为 `getCronStatus()`（真实定时任务全景：timeout/closeReminder/assignNudge 的 running/schedule/config）。
- 测试：`scripts/stub-test-workload.js` 18 断言（按人摊派/指定∪补充去重/shareCount/无路由不丢单/unclaimed 单列/组别解析/时效原料透传），挂入 `npm test` 链（push.js 闸门自动覆盖）；全套 4 套桩全过。README（API 行+脚本工具+测试说明）同步。

## v83 · 2026-09-24 · `45a35d2` · feat

**workload-by-person 工单明细补单级「面向组别」groups（算法升级批配套）**

- 提交说明：feat: workload 端点工单明细补单级面向组别 groups（消费侧组别系数原料）
- `getWorkloadByPerson()` 的 tickets 明细项补 `groups` 字段（=该单「面向组别」routeGroups）：pm-robot 负载评分的组别系数（宣运组 ×0.5 等）按**单级**组别判定，此前只有 person 级组别并集、单级无原料。只动自家新端点（v82），不碰 unclosed-by-group（DDL 卡契约零影响）。
- 测试：stub-test-workload.js 补断言（单级 groups 透传），全套 4 套桩全过后部署。

## v84 · 2026-09-25 · `eba5451` · fix+docs

**getCronStatus 补报搬运缺行修补任务 + 全量审查文档批**

- 提交说明：fix: getCronStatus 补 syncRepairTask（可观测性缺口）+ README/LOGIC-MAP/AGENTS 文档批
- **可观测性修复**：`getCronStatus()` 漏列 syncRepairTask（每小时 :15 搬运缺行修补）——`/api/bot/cron-status` 与 `/api/tickets/policy` 的 cron 视图少报一个在跑任务，补齐（2026-09-25 全量审查发现）。
- **文档批**：README 全局串行锁口径（v71 收敛，原写按 chatId）、workload-by-person 补 groups 字段（v83）、项目结构补搬运缺行修补；ticket-pm/LOGIC-MAP §0 架构图/§1.3/§1.4 定时任务表/§1.6 workload 契约/§3 联动契约同步、bot.js 行号引用修正；AGENTS 删本仓不存在的 /api/chat/command 模板残留、职能补 workload-by-person、速览补 duty/wecom。
- **测试**：npm test 四套桩全过（multi-accept/sync/unclosed/workload）；改动为状态上报字段与文档，无业务分支变化。

## v85 · 2026-09-26 · `d722e26` · fix

**七仓全量审查修复批（本仓无 P0/P1）**

- 提交说明：fix: 全量审查批——事件帧 fail-closed+回环监听、时区截断、内存与死代码清理
- 安全收口：未配置 FEISHU_VERIFICATION_TOKEN 时事件帧（含 bitable 表格帧）一律 403（原表格帧不校验直接消费，LAN 伪造帧可伪造播报；已核实 gateway withToken 注入帧 body token、两仓 token 同值，fail-closed 不破坏生产链路）；listen 绑 127.0.0.1（对齐 approval-bot v51，gateway/hub 消费方均在本机）。
- 其余：cron 私有 broadcastHistory 只写不读且部分路径无上限（慢性内存增长）→ 删除；toDateOnlyTimestamp 改固定 UTC+8 截零点（原按部署机本地时区，非 +8 主机看板 ddl 偏移一天）；quietHours 无调用方的 shanghaiStamp 删除（模块头补保留工具清单）；getTicketApprovalUrl 直读「申请编号」（原经 titleField 默认空串实读 fields[''] 审批链接从未生效）；syncService 未用导入与 handleRecordUpdate 未用形参清理。
- 测试：四套全绿（multi-accept 24/sync 31/unclosed 16/workload 19）。

## v86 · 2026-09-26 · `4bb8baf` · docs

**消费侧组别系数示例注释随 pm-robot v119 口径同步（宣运×0.5→×0.25）**

- 提交说明：docs: unclosedService 注释组别系数示例同步 pm-robot v119（宣运×0.25）
- `src/services/unclosedService.js` workload-by-person 载荷 `groups` 字段注释里的系数示例值同步——系数本体在 pm-robot `workloadService.js`（其 v119），本仓无行为变化；纯注释，随下次 ticket-bot 部署生效。

## v87 · 2026-09-27 · 随本提交落地 · fix

**第二轮全量对抗审查修复批（表编辑代通过审批的信任模型收紧）**

- 提交说明：fix: 对抗审查——接单痕迹 gating 对账代通过/补充负责人写失败 fail-closed/静默冲刷竞态等
- **P1**：对账代通过（maybeAutoApproveOnReconcile）只看「补充负责人非空+节点在触发值」，全是队员可编辑字段——表编辑补充负责人→下分钟对账即代通过审批。修：接单成功写「接单确认时间」痕迹字段（scripts/ensure-ticket-fields.js 幂等建列，写失败仅 warn 不阻断接单），对账代通过加痕迹 gating（无痕迹整轮不动作；消息触发的即时自动通过不变——有真实接单消息为证）。
- **P2**：approvalLink 帧缺 approval_code 时改 fail-closed 不进缓存（原绕过审批定义过滤）；补充负责人写失败改 fail-closed 中止确认链路（原继续推进造成「审批已过、表里无人接单」分裂态+超时误问询）；多人单结束通告加已发标记（补通过不再重发）；quietHours runFlush 收尾前重读文件剔除已结算条目（冲刷期间新积压不再被覆盖丢失）；超时/结单/追问三整点任务加 running 互斥；isSelfMention 启动拉本应用 open_id 精确比对（防成员改名撞 botName 兜底）；接单失败对外固定话术+非精确接单提示群级 60s 频控；孤儿收养剔除 priority；markBroadcast 失败重试一次升告警。
- 测试：五套全绿（multi-accept 35/sync 31/unclosed 16/workload 19/quiet-flush 新增 5，共 106 断言）。
- 部署须知：上线前先跑 ensure-ticket-fields.js。

## v88 · 2026-09-27 · 随本提交落地 · feat

**工单终态联动撤回接单提醒（用户需求：工单撤回时把接单提醒也撤回）**

- 提交说明：feat: 工单终态联动——撤回/拒绝等死亡终态即时撤回各群接单提醒卡 + 播报守卫 + 队列剔除
- **撤回提醒**：`bot.js` 新增 `deleteMessage`（DELETE /im/v1/messages/:message_id，机器人撤回自己发的卡片）；`ticketService.js` 新增 `revokeTicketReminderCards`——「申请状态」命中死亡终态（已撤回/已拒绝/已取消/已终止/已删除，口径同 syncService.STATUS_MAPPING 的 died 映射，新增 `isDiedStatus` 导出）时按 `keywordCardRegistry` 登记逐条撤回并清登记。事件路径（`handleRecordUpdate` 步骤 0）即时撤，每分钟对账（`reconcileBroadcasts` 新增补偿段+`revoked` 计数）兜底撤——覆盖长连接 1/N 分发漏事件的窗口，双路径天然幂等。
- **播报守卫**：`broadcastTicketLocked` 发送前重查加终态拦截——撤回单即使审批节点字段仍是触发值也不补播（防「提醒刚撤掉、对账又播出新卡」，静默顺延窗口的撤回单尤其需要）。
- **队列剔除**：`isTicketAwaitingKeyword` 加终态短路——终态单不进接单队列、不占「接单N」序号，同群剩余工单接单词不再被多占一位。
- **失败分支**：消息不存在/已撤回（code 230001/230020）清登记不重试；瞬时失败保留登记由对账重试，连续失败达 KEYWORD_CARD_MAX_FAILS(5) 放弃。webhook 兜底卡无 message_id 天然不可撤（随终态自然失效）。
- 已知边界：登记为内存态且每群×工单只存最近一张卡——超时重问询/多人续接卡覆盖首播卡登记后，更早的消息无法追撤；重启后登记清空同理。属既有登记机制固有限制，未扩大改动。
- 测试：新增 `scripts/stub-test-revoke.js`（19 断言：事件撤回幂等/播报守卫/对账补偿 revoked/队列剔除/230020 清登记/瞬时失败对账重试/口径同源），`stub-test-multi-accept.js` 的 syncService 桩补 `isDiedStatus`；六套全绿（35+31+16+19+5+19=125 断言）。
- 文档：README §1 新增「工单终态联动撤回提醒」小节 + 测试清单补两行（顺带修正「四套→六套」过时描述）。
- 部署须知：同 v87——上线前先跑 node scripts/ensure-ticket-fields.js（本版不新增字段，仅沿用提醒）。

## v89 · 2026-10-07 · 随本提交落地 · chore

**NAS_*→DEPLOY_* 连接键改名批（旧 NAS 残留清理，曼波定）**

- push.js 读键/注释/报错文案、.env.example、本地 .env 键改名（push 时覆盖部署目标同批生效）；
- scripts/verify-nas.js → verify-deploy.js（排查工具随批改名，内部读键同步；README 命令行更新）；
- DEVLOG 头部重复句修正（上批遗留）；不影响运行时行为。

## v90 · 2026-10-10 · f81b10e · fix

全量审查修复批（quietHours 家族五仓联动）。

- **积压条目身份键唯一化**：原身份键 type+name+fireKey+queuedAt 在同一毫秒入队的两条积压上碰撞——冲刷时同轮结算的一对会被 settledKeys 误吞（本轮基线跑批 stub-test-quiet-flush 偶发失败实锤，产线同毫秒两条通知即触发丢积压）。gateTask/gatePayload 入队签发 crypto.randomUUID() 作身份键，存量无 id 条目回落旧键兼容。
- stub-test-quiet-flush 补 3 组同毫秒回归断言（带 id 不互吞/无 id remaining 兜底/冲刷期间落盘与已结算同戳不误吞），5 场景 10 断言全过。
- npm test 七套全过。部署状态：git 先行入库，SFTP 部署因小电脑离线挂起（本机不在实验室网段 + Radmin 对端不通）——上线后重跑 npm run push 补部署，无新版本。

## v91 · 2026-10-12 · 随本提交落地 · chore

**wecom-attendance-bot 项目废止清理联动（顶层 v146 批）**：仅 AGENTS.md 顶层职能速览行去除 wecom-attendance-bot 段（项目整体废止，详见顶层 DEVLOG v146）。本仓代码零改动。

- v91 补记（同日实测）：凌晨跑批 `test:revoke` 16/3 挂，定位=静默闸门顺延播报致撤回链断言假挂（日志明写「晚间静默…播报顺延」），实现无 bug；测试补 `QUIET_HOURS_DISABLED=1`（require 前设置）后 19/0 全绿。与 duty quiet-flush 同根：**播报类桩测试凌晨跑批必假挂，应在 require 前统一禁用静默**。

## v92 · 2026-10-15 · 随本提交落地 · feat

**DDL 播报新增「已指派待确认」分桶（unconfirmed）——指定负责人公示绑定后超 24h 未确认的单次日公开曝光（曼波需求，pm-robot v132 同批联动）**

- 背景：指定负责人工单「公示即绑定」后滞留「负责人确认消息后通过」节点超 24h 的单，此前两头不进——unclosedService 的 unclaimed 桶按「已接单」（补充负责人非空）跳过、结单三桶只收「回执单：是否结单」节点，DDL 播报完全不可见；唯一触达是每小时确认任务的私聊追问（`ASSIGN_NUDGE_HOURS`=24h），无公开渠道。
- `src/services/unclosedService.js`：`collectUnclosedTickets` 新增第三类 `unconfirmed`——判定与确认追问 `checkUnconfirmedAssignedTickets` 完全同口径（节点=负责人确认消息后通过拆段匹配 + 是否指定负责人=是 + 补充负责人已含指定负责人 + 距发起 ≥24h，阈值读 `config.assignNudge.hours`）；`getUnclosedByGroup` 新增同名桶——按工单「面向组别」直分播报群（公示目标群=面向组别群）、滞留时长降序；多人单续接中（触发节点+已绑定但非指定负责人流）与未绑定单（对账补绑前）不进本桶；**不计负载**（`getWorkloadByPerson` 不消费，与 unclaimed 同口径归组别待接）。
- API `/api/tickets/unclosed-by-group` 返回形状 additive 扩展（`[chatId].unconfirmed`，带 `assigneeName/elapsedHours/groups`），旧读法兼容。
- 测试：`stub-test-unclosed.js` 补 unconfirmed 桶 6 断言（30h 进桶带姓名/时长、2h 不播、多人单排除、不误入无人接单桶、不串结单三桶），五套全绿（35+31+21+19+19=125 断言）。
- 文档：README API 表行更新（unconfirmed 纳入口径与字段细则）+ 测试清单行「三桶→五桶」；LOGIC-MAP §1.6 补分桶条目与返回形状；ticket-pm/AGENTS.md 联动契约第 1 条补五桶口径与两仓同步义务。
- 部署顺序：先本仓（v92 数据源）后 pm-robot（v132 卡片渲染同批上线）。

## v93 · 2026-10-30 · 随本提交落地 · fix

**播报卡消毒（全量审查批 P1：hub 修了下游没修源头的跨仓缺口补齐）**

- 背景：2026-09-27 对抗审查 #1 给 hub 侧卡片加了 sanitizeCardText（工单 title/组别等队员可控文本直拼卡片 markdown 会渲染 `<at id=all>` @所有人或 `[文本](url)` 钓鱼链），但工单播报的**源头**（本仓四播报群开单卡/指定负责人卡/超时重问卡）未盖——本次把同款消毒推广到源头。
- 新增 `src/utils/sanitize.js`（与 hub 同款 20 行单文件）：剥 `<at>` 标签 / `[文本](url)` 链接（还原纯文本）/ 行首标题符；正常中文/括号/书名号零误伤。
- `bot.js` 四处接入：getTicketTitle（title/需求摘要）、buildTicketFieldLines（全部展示字段行，消毒在截断前）、buildTicketAssignCard 的 assignee.name（buildAtTag 的有意 @ 不经过消毒）；ticketBrief 为纯文本消息不渲染 markdown，无需消毒。
- 测试：新增 `scripts/stub-test-card-sanitize.js` 11 断言（纯函数 8 + 开单卡/指定负责人卡集成 3），全量 7 套全绿。

## v94 · 2026-11-03 · 随本提交落地 · fix

**对账卡死 48.8h 事故修复——出站 fetch 无界清零 + 定时任务看门狗闸门**

- **事故链**（2026-11-01 00:04 → 11-03 01:18）：11-01 凌晨实验室网络故障（小电脑 DNS 解析 open.feishu.cn 反复 ENOTFOUND，同窗口网关长连接反复断连）；00:04 一轮播报对账的某个出站请求永久悬挂，互斥标志 reconcileRunning 恒 true，每分钟对账 tick 全部「跳过」——兜底补播通道停摆 48.8h。曼波 11-01 18:17 提的宣运组工单（reczz28UVdw6cZmI「给千里论坛设计个群头像」）create 事件恰又被网关断连窗口吞掉（ticket-bot 当日收 409 条源表事件中 create=0），双通道全灭 → 工单不播报。11-03 排障：手动 POST /api/bot/reconcile 成功补播（broadcast=1，顺带关闭多人单窗口 reczz28TeU4fA0He），证明现网 IO 已恢复、仅旧轮 promise 僵尸；pm2 restart 清场后 cron 对账即恢复正常节奏。
- **挂点定性**（取证后未能 100% 实锤，重启清场后现场不可再取）：全仓无自造 promise/定时器等待；fetch 有 undici connectTimeout(10s)/headersTimeout/bodyTimeout(300s) 与 requestAPI 的 AbortSignal.timeout(15s) 多层有界，TCP connect 悬挂实测 10.6s 必断（SYN 黑洞实验）；唯一无 signal 的出站 fetch 是 client.js 的 token 请求，DNS 悬挂型故障不受 connectTimeout 覆盖（net.connect 的 timeout 不覆盖 getaddrinfo 阶段）为最可能挂点；事件循环存活（cron tick 照跑）+ CPU 空闲（0.6~1.2%）排除死循环翻页。
- **修复三件套**：① client.js token fetch 补 AbortSignal.timeout(15s)——出站 fetch 无界清零（bot.js webhook fetch 的 signal 已在 v93 批改好，本次随部署一并落地现网）；② 新增 src/utils/taskGate.js 互斥闸门（tryEnter/leave + 看门狗强制复位 + 令牌防误复位——看门狗复位后旧轮迟到的 finally 携旧令牌不会误清新一轮标志），cron 五个任务（对账 10 分钟/缺行修补 30 分钟/超时检查+结单提醒+确认追问 3 小时）全部接入，单轮悬挂超阈值即强制放行并打 ⚠️ 告警，兜底机制不再因一轮卡死整体停摆（僵尸 promise 有界、重启即清）；③ README 测试清单/LOGIC-MAP §1.4 同步。
- **v93 批遗留一并补齐**：bot.js sanitize 与 webhook signal 此前提交但未部署成功（现网 md5 落后 HEAD 一版，本次 push 补落地）；stub-test-card-sanitize 漏挂 npm test 链，本次补挂。
- 测试：新增 scripts/stub-test-task-gate.js 6 组断言（空闲令牌/重入拒绝/正常收尾/看门狗强制复位/令牌防误复位/出站 fetch 无裸奔——后两者为防回归的源码断言），全量 8 套全绿（35+31+21+19+19+11+6 组+静默冲刷套）；npm test 链补挂 test:task-gate 与 test:card-sanitize。
## v95 · 2026-11-05 · 随本提交落地 · fix

**全量审查收口批（2026-11-04 深夜全量审查 ticket-bot 域——审查结论「高健康、无 P0/P1」，本批收契约加固与一致性）**

- **P2 unclosed-by-group 增量回传 unconfirmedHours（src/index.js）**：响应增量加 `unconfirmedHours: config.assignNudge.hours`——pm-robot（主路径+降级直读链路）以此作 unconfirmed 老化阈值的单一真相源，终结「ASSIGN_NUDGE_HOURS vs TICKET_ASSIGN_NUDGE_HOURS 两仓异键仅靠文档同步」的静默漂移隐患。增量字段向后兼容（现有消费方解构 result 不受影响）。
- **P2 push.js PM2 名常量化**：`'ticket-bot'` 硬编码改 PM2_NAME 常量（与其它仓一致）；同文件 tearingDown 守卫已随 2026-11-05 主线批先行落地（收尾 ECONNRESET 误报不再自证失败）。
- **测试**：8 套桩全绿（card-sanitize/multi-accept/quiet-flush/revoke/sync/task-gate/unclosed/workload）。
## v96 · 2026-11-16 · 随本提交落地 · feat

**工单附图上卡（曼波令：附图在机器人回复中只显示「N 张图片」文本）**

- **根因**：工单从审批流发起，附图存审批实例 form 的 image 控件（CDN 签名直链）；工单表「相关说明」只存 previewAttachment 链接+「N 张图片」文本（approval/admin 域名，队员无权限点开）——播报卡照抄字段值即现「一张图片」占位。取证链：工作区全量 grep 无该文案→工单表 26 条「相关说明」实锤审批附件链接形态→applink 解析 instanceId 不可见→instances/query 字段名纠偏（instance_list 非 instances，approval-bot 注释同坑）。
- **实现**：新增 src/services/approvalImageService.js——申请编号 serial → instances/query（TICKET_APPROVAL_CODE 定义 code+30 天窗分片，起点=工单发起时间字段）→ 实例详情 form（**单条 JSON 字符串**，parse 后 image 控件 value=CDN URL 数组）→ 下载 → uploadImImage（client.js 新增，/im/v1/images multipart）→ image_key。缓存 serial→keys 永久（image_key 不随 CDN 签名过期）+ inflight 并发去重 + 失败 warn 一次防刷屏；未配置/任何失败降级现状文本，不炸播报主链。
- **接线**：bot.js 三卡（Open/Assign/Reannounce）加 imageKeys 参数+buildImageElements（img 元素，单卡上限 9 张）；ticketService 播报循环外预取一次、rebuildKeywordCard async 化（接单词刷新走缓存命中）。
- **测试**：stub-test-approval-images.js 15 断言（serial 提取/form 解析/分片查询/全链转存/缓存/降级/并发去重）；task-gate 出站 fetch 守卫 2→3 处（uploadImImage 带 30s signal 合规）；全套 9 套 152 断言全绿。
- **调试轶事**：同毫秒窗口竞态——发起时间与查询同毫秒时 `while (start < now)` 死不进循环、`end<=start` 兜底误放查询前把窗口又挡掉（`<=`+查询后兜底才对）；deferred 化 inflight 注册（IIFE 首个 await 让出后才 set 的微任务时序在同步 mock 下摇摆）。生产无此场景但边界语义已修正。
- **实证**：真单 202611140001 全链 3s→image_key（回读 200 image/jpeg 129KB）；卡元素 {tag:img, img_key, alt:工单附图}。
## v97 · 2026-11-21 · 8fbf193 · feat

**工单播报池/机制池多群共享（曼波定：梯队培训群 oc_e8092d051 与机械组群共享「机械组」别）**

- **配置层**：GROUP_ROUTES 支持同组别多条路由——追加「机械组=oc_e8092d051df682b18a3c3c59fd9d9bea」（裸 chat_id，应用机器人 im 直发卡片；sendCardToTarget 的 chatId 优先/webhook 回退语义天然支持）。
- **机制层修复**：collectMultiNoticeTargets 的多人单 acceptors 通告此前 `find` 只取同 value 第一条路由——共享群收不到多人单通告；改全量遍历同 value 路由（collectTargets 主播报/computeAcceptQueues 接单队列本就是全量遍历，天然多群）。
- **机制池成立性核查**（全链）：群内接单指令=gateway「contains 接单+mention→ticket」不限群 ✓；ticket-bot chatService 无群白名单（仅 ignoreChatIds 排除）✓；接单队列/接单词按群独立派生（computeAcceptQueues→collectTargets 全量遍历）✓；结单/撤回/刷新按 registry chatId ✓。新群零额外配置即获完整机制池。
- **部署验证**：生产 config 读回机械组路由 2 条（机械组群 webhook + 梯队培训群应用直发）；全量 9 套 152 断言全绿。
## v98 · 2026-11-22 · 随本提交落地 · fix（安全审计 P2 收口）

**资源 ID 字面量兜底清除——discover.js 环境变量化 fail-closed + plaza 配置同族清理（2026-11-22 git 体检批）**

- **scripts/discover.js**：BITABLE_APP_TOKEN 字面量兜底移除（换 base 漏改隐患），新增 resolveAppToken 纯函数——trim 空白视同缺失、main() 首行校验先于任何网络请求、缺失打印键名/含义/行内指定用法并 exit 1（fail-closed）；require.main 守卫 + module.exports 供离线桩。键名裁定：沿仓内约定 BITABLE_APP_TOKEN（8 个 probe 兄弟脚本与 src/config 同键），不另立 APP_TOKEN 防配置分叉。
- **src/config.js plaza 块**：PLAZA_BITABLE_APP_TOKEN / PLAZA_BITABLE_TABLE_ID 字面量兜底双清（同族资源 ID 隐患）——纯 env 读取空串兜底；PLAZA_ENABLED 默认关零行为变化，启用而未配键时 fail-closed。
- **测试**：新增 stub-test-discover-env.js 8 断言（fetch 桩验 env 值进请求 URL 走查 + 子进程置空 env 验非零退出与错误文案）接进 npm test 链（八套→十套）；全套 10 套 159 断言全绿。
- **文档**：.env.example BITABLE_APP_TOKEN 注释增强（=机器人项目看板 base 的 app_token，资源标识符非密钥，现网值见项目 AGENTS.md）；README 测试节补 approval-images（v96 漏登记）与 discover-env 两行、口径改「十套全跑」。

## v99 · 2026-11-25 · 随本提交落地 · chore

**动态广场审查卫生批（曼波令「都修理」）——stub-test-revoke plazaStub 死字段清除**

- scripts/stub-test-revoke.js:63 plazaStub 死字段 `PLAZA_ENABLED: false` 删除（无任何消费方读取，易误导为开关本体；开关语义本体在 src/services/plaza.js）
- npm test 十套全绿（含 test:revoke）；停写行为零变化

## v100 · 2026-12-17 · 9c7640e · feat

**硬件/电控拆群——硬件组独立 hwcontributers 字段 + 部门名归一化（曼波拆群需求，新硬件群 b4dedac4/oc_839e56e3）**

- 背景：硬件组与电控组分群（新硬件群 webhook b4dedac4…/chat_id oc_839e56e3…，曼波 2026-12-17 给）。原「电控/硬件 → dkyjcontributers」同字段映射拆开：硬件组写独立字段 hwcontributers（项目看板需同步建该人员字段），电控组保持 dkyjcontributers；工单播报路由（GROUP_ROUTES 硬件组=新群）与接单/搬运写看板人员字段随映射自然分流。
- src/utils/personFields.js：GROUP_TO_PERSON_FIELD 硬件组 → hwcontributers；新增 normalizeGroupName（关键字归一化：「硬件梯队」「硬件组」等效命中，GROUP_NAME_KEYWORDS 数组导出）——通讯录部门名不规范（实测「硬件梯队」）与「面向组别」兜底值全过归一化；buildPersonFieldsByGroups 对未归一化输入兜底再归一一次。
- src/services/syncService.js：折叠回带字段清单 +hwcontributers（跨组多补充负责人折叠时硬件字段不丢，2026-09-13 merge 修复的延伸）。
- 新桩 scripts/stub-test-person-fields.js 21 断言（归一化矩阵/拆字段映射/兜底链/未识别归 owner/merge 回带含 hwcontributers），npm test 十套→十一套全绿。
- 生产 .env：GROUP_ROUTES 硬件组路由 → oc_839e56e386e8ab6c67338f5738dcbf5d|hook/b4dedac4-01c4-41f9-8d30-0567d5a1fe4b（电控组路由不变=老 dkyj 群）；.env.bak-20261217-dkyj-split 备份留存项目外 gitignore（.gitignore 本版加 .env.bak* 规则——此前的 .env.bak 曾误入一次本地提交，GitHub Push Protection 拦截后已 amend 抹除，密钥未上远端）。
- 部署：2026-12-17 20:0x npm run push 上线，pm2 ticket-bot online，health 200。
