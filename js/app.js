/**
 * App v2 - 看板 + 任务详情双视图
 * 任务卡片网格、每任务独立打卡、糖果色区分
 */

(function () {
    'use strict';

    // 视图状态
    let calYear, calMonth;       // 全局日历年月
    let detCalYear, detCalMonth; // 详情日历年月
    let detailTaskId = null;     // 当前查看详情的任务 id（null = 看板视图）
    let editingTaskId = null;    // 正在编辑的任务 id（null = 新建）
    let toastTimer = null;

    // DOM 引用集合
    let DOM = {};
    function getEl(id) { return document.getElementById(id); }

    // ===== 初始化 =====
    function init() {
        Store.load();
        bindDOM();
        // 日历年月初始化为本月
        const now = new Date();
        calYear = detCalYear = now.getFullYear();
        calMonth = detCalMonth = now.getMonth();
        bindEvents();
        renderAll();
    }

    function bindDOM() {
        DOM = {
            // 项目
            projectSelect: getEl('projectSelect'),
            btnNewProject: getEl('btnNewProject'),
            btnDeleteProject: getEl('btnDeleteProject'),
            // 基础信息
            inputExamName: getEl('inputExamName'),
            inputDeadline: getEl('inputDeadline'),
            inputDailyHours: getEl('inputDailyHours'),
            statDaysLeft: getEl('statDaysLeft'),
            statHoursLeft: getEl('statHoursLeft'),
            statDailyNeed: getEl('statDailyNeed'),
            statStreak: getEl('statStreak'),
            warnBox: getEl('warnBox'),
            // 环形进度
            ringFg: getEl('ringFg'),
            ringPercent: getEl('ringPercent'),
            sumDone: getEl('sumDone'),
            sumRemain: getEl('sumRemain'),
            sumTask: getEl('sumTask'),
            // 全局日历
            calPrev: getEl('calPrev'),
            calNext: getEl('calNext'),
            calTitle: getEl('calTitle'),
            calendarGrid: getEl('calendarGrid'),
            // 看板
            boardCard: getEl('boardCard'),
            taskGrid: getEl('taskGrid'),
            taskForm: getEl('taskForm'),
            taskName: getEl('taskName'),
            taskHours: getEl('taskHours'),
            taskDifficulty: getEl('taskDifficulty'),
            taskNote: getEl('taskNote'),
            btnAddTask: getEl('btnAddTask'),
            btnSaveTask: getEl('btnSaveTask'),
            btnCancelTask: getEl('btnCancelTask'),
            emptyHint: getEl('emptyHint'),
            // 详情
            detailCard: getEl('detailCard'),
            btnBackToBoard: getEl('btnBackToBoard'),
            detailHeader: getEl('detailHeader'),
            detailDailyPlan: getEl('detailDailyPlan'),
            detailCalendarGrid: getEl('detailCalendarGrid'),
            detCalPrev: getEl('detCalPrev'),
            detCalNext: getEl('detCalNext'),
            detCalTitle: getEl('detCalTitle'),
            btnEditDetail: getEl('btnEditDetail'),
            btnResetDetail: getEl('btnResetDetail'),
            detailStats: getEl('detailStats'),
            // 难点复盘
            reviewCard: getEl('reviewCard'),
            reviewList: getEl('reviewList'),
            // 底部
            btnExportText: getEl('btnExportText'),
            btnResetProject: getEl('btnResetProject'),
            btnClearAll: getEl('btnClearAll'),
            // 弹窗 + toast
            newProjectModal: getEl('newProjectModal'),
            newProjectName: getEl('newProjectName'),
            btnConfirmNewProject: getEl('btnConfirmNewProject'),
            btnCancelNewProject: getEl('btnCancelNewProject'),
            toast: getEl('toast')
        };
    }

    // ===== 事件绑定 =====
    function bindEvents() {
        // 项目切换
        DOM.projectSelect.addEventListener('change', e => {
            Store.switchProject(e.target.value);
            detailTaskId = null;
            renderAll();
        });
        DOM.btnNewProject.addEventListener('click', openNewProjectModal);
        DOM.btnDeleteProject.addEventListener('click', () => {
            const p = Store.getCurrentProject();
            if (!p) return;
            if (!confirm(`确定删除项目「${p.name}」吗？所有任务和打卡记录都会被清空，无法恢复。`)) return;
            Store.deleteProject(p.id);
            detailTaskId = null;
            renderAll();
            showToast('项目已删除');
        });

        // 基础信息（实时保存）
        DOM.inputExamName.addEventListener('input', () => {
            Store.updateProjectInfo({ examName: DOM.inputExamName.value });
        });
        DOM.inputDeadline.addEventListener('change', () => {
            Store.updateProjectInfo({ deadline: DOM.inputDeadline.value });
            renderStats();
            renderCalendar();
            if (detailTaskId) renderDetailPanel();
        });
        DOM.inputDailyHours.addEventListener('change', () => {
            Store.updateProjectInfo({ dailyHours: DOM.inputDailyHours.value });
            renderStats();
        });

        // 全局日历导航
        DOM.calPrev.addEventListener('click', () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderCalendar(); });
        DOM.calNext.addEventListener('click', () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderCalendar(); });

        // 看板：添加/编辑任务表单
        DOM.btnAddTask.addEventListener('click', () => {
            editingTaskId = null;
            DOM.taskForm.classList.remove('hidden');
            DOM.taskName.value = '';
            DOM.taskHours.value = '';
            DOM.taskDifficulty.value = 'medium';
            DOM.taskNote.value = '';
            DOM.taskName.focus();
            DOM.btnSaveTask.textContent = '保存';
        });
        DOM.btnCancelTask.addEventListener('click', () => {
            DOM.taskForm.classList.add('hidden');
            editingTaskId = null;
        });
        DOM.btnSaveTask.addEventListener('click', () => handleSaveTask());

        // 任务卡片网格（事件委托）
        DOM.taskGrid.addEventListener('click', e => {
            const tgt = e.target.closest('[data-action]');
            if (!tgt) {
                // 点击卡片本体 → 进入详情
                const card = e.target.closest('.task-card');
                if (card) {
                    openDetail(card.dataset.taskId);
                }
                return;
            }
            const taskId = tgt.dataset.taskId;
            const action = tgt.dataset.action;
            switch (action) {
                case 'toggle':
                    e.stopPropagation();
                    Store.toggleTaskDone(taskId);
                    renderAll();
                    break;
                case 'edit':
                    e.stopPropagation();
                    openEditTask(taskId);
                    break;
                case 'delete':
                    e.stopPropagation();
                    if (!confirm('确定删除这个任务吗？')) return;
                    Store.deleteTask(taskId);
                    if (detailTaskId === taskId) detailTaskId = null;
                    renderAll();
                    showToast('已删除');
                    break;
            }
        });

        // 详情：返回看板
        DOM.btnBackToBoard.addEventListener('click', () => {
            detailTaskId = null;
            renderAll();
        });
        DOM.btnEditDetail.addEventListener('click', () => {
            if (!detailTaskId) return;
            openEditTask(detailTaskId);
            // 打开表单后隐藏详情面板，等保存后切回看板
            DOM.detailCard.classList.add('hidden');
            DOM.boardCard.classList.remove('hidden');
            DOM.taskForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
        DOM.btnResetDetail.addEventListener('click', () => {
            if (!detailTaskId) return;
            const p = Store.getCurrentProject();
            const t = p && p.tasks.find(x => x.id === detailTaskId);
            if (!t) return;
            if (!confirm(`确定重置任务「${t.name}」的打卡记录吗？任务本身会保留。`)) return;
            Store.resetTaskCheckIns(detailTaskId);
            renderAll();
            showToast('已重置该任务打卡');
        });

        // 详情日历导航
        DOM.detCalPrev.addEventListener('click', () => { detCalMonth--; if (detCalMonth < 0) { detCalMonth = 11; detCalYear--; } renderDetailCalendar(); });
        DOM.detCalNext.addEventListener('click', () => { detCalMonth++; if (detCalMonth > 11) { detCalMonth = 0; detCalYear++; } renderDetailCalendar(); });

        // 详情日历：点击日期切换打卡
        DOM.detailCalendarGrid.addEventListener('click', e => {
            const cell = e.target.closest('.cal-day:not(.cal-empty)');
            if (!cell || !detailTaskId) return;
            const key = cell.dataset.key;
            Store.toggleTaskCheckIn(detailTaskId, key);
            // 立即刷新所有相关面板
            renderAll();
            showToast('打卡已更新');
        });

        // 底部操作
        DOM.btnExportText.addEventListener('click', handleExportText);
        DOM.btnResetProject.addEventListener('click', () => {
            if (!confirm('确定重置当前项目所有任务的打卡记录吗？任务本身会保留。')) return;
            Store.resetProjectProgress();
            renderAll();
            showToast('已重置');
        });
        DOM.btnClearAll.addEventListener('click', () => {
            if (!confirm('⚠ 这会清空所有项目、任务、打卡记录，无法恢复！确定继续吗？')) return;
            if (!confirm('最后确认：真的要清空全部数据吗？')) return;
            Store.clearAll();
            location.reload();
        });

        // 新建项目弹窗
        DOM.btnConfirmNewProject.addEventListener('click', () => {
            const name = DOM.newProjectName.value.trim();
            if (!name) { showToast('请输入项目名称'); return; }
            Store.createProject(name);
            DOM.newProjectModal.classList.add('hidden');
            DOM.newProjectName.value = '';
            detailTaskId = null;
            renderAll();
        });
        DOM.btnCancelNewProject.addEventListener('click', () => {
            DOM.newProjectModal.classList.add('hidden');
            DOM.newProjectName.value = '';
        });
    }

    // ===== 渲染总调度 =====
    function renderAll() {
        // 项目切换
        renderProjectSelect();
        renderProjectInfo();
        // 顶部总览
        renderStats();
        renderProgress();
        // 全局日历（合并所有任务打卡）
        renderCalendar();
        // 看板 vs 详情
        if (detailTaskId) {
            DOM.boardCard.classList.add('hidden');
            DOM.detailCard.classList.remove('hidden');
            renderDetailPanel();
        } else {
            DOM.boardCard.classList.remove('hidden');
            DOM.detailCard.classList.add('hidden');
            renderTaskGrid();
        }
        // 难点复盘
        renderReviewList();
    }

    function renderProjectSelect() {
        DOM.projectSelect.innerHTML = '';
        Store.getAllProjects().forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            DOM.projectSelect.appendChild(opt);
        });
        const cur = Store.getCurrentProject();
        if (cur) DOM.projectSelect.value = cur.id;
    }

    function renderProjectInfo() {
        const p = Store.getCurrentProject();
        if (!p) {
            DOM.inputExamName.value = '';
            DOM.inputDeadline.value = '';
            DOM.inputDailyHours.value = 2;
            return;
        }
        DOM.inputExamName.value = p.examName || '';
        DOM.inputDeadline.value = p.deadline || '';
        DOM.inputDailyHours.value = p.dailyHours || 2;
    }

    // ===== 统计 =====
    function renderStats() {
        const p = Store.getCurrentProject();
        if (!p) return;
        const s = Planner.projectStats(p);
        if (!s) return;

        DOM.statDaysLeft.textContent = !isFinite(s.daysLeft) ? '未设截止' : s.daysLeft + '天';
        DOM.statHoursLeft.textContent = Planner.fmtHours(s.remainHours);
        DOM.statDailyNeed.textContent = s.dailyNeed === null ? '--' : Planner.fmtHours(s.dailyNeed);
        DOM.statStreak.textContent = s.streak + '天';

        if (s.overloaded) {
            DOM.warnBox.textContent = `任务量超支啦！日均需学习 ${Planner.fmtHours(s.dailyNeed)}，但每天只有 ${s.dailyHours}h，建议减少任务或延长每日时长～`;
            DOM.warnBox.classList.remove('hidden');
        } else {
            DOM.warnBox.classList.add('hidden');
        }
    }

    function renderProgress() {
        const p = Store.getCurrentProject();
        if (!p) return;
        const s = Planner.projectStats(p);
        if (!s) return;

        const CIRC = 2 * Math.PI * 52;
        const offset = CIRC * (1 - s.percent / 100);
        DOM.ringFg.setAttribute('stroke-dasharray', CIRC.toFixed(1));
        DOM.ringFg.style.strokeDashoffset = offset.toFixed(1);
        DOM.ringPercent.textContent = s.percent + '%';

        DOM.sumDone.textContent = Planner.fmtHours(s.doneHours);
        DOM.sumRemain.textContent = Planner.fmtHours(s.remainHours);
        DOM.sumTask.textContent = `${s.doneCount} / ${s.taskCount}`;
    }

    // ===== 全局日历 =====
    function renderCalendar() {
        const p = Store.getCurrentProject();
        const merged = p ? Planner.mergeTaskCheckIns(p) : {};
        const plan = p ? Planner.buildDailyPlan(p) : {};
        const cells = Planner.buildCalendar(calYear, calMonth, merged, plan);
        DOM.calTitle.textContent = `${calYear}年 ${calMonth + 1}月`;

        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        DOM.calendarGrid.innerHTML = '';
        weekdays.forEach(w => {
            const label = document.createElement('div');
            label.className = 'cal-day-label';
            label.textContent = w;
            DOM.calendarGrid.appendChild(label);
        });
        cells.forEach(c => {
            const cell = document.createElement('div');
            if (c.empty) {
                cell.className = 'cal-day cal-empty';
            } else {
                cell.className = 'cal-day';
                cell.textContent = c.date;
                if (c.isToday) cell.classList.add('cal-today');
                if (c.isDone) cell.classList.add('cal-done');
                else if (c.isPlan) cell.classList.add('cal-plan');
                cell.title = c.isDone ? '已打卡' : (c.isPlan ? '有安排' : '');
                if (c.isPlan && !c.isDone) {
                    const dot = document.createElement('i');
                    dot.className = 'dot-indicator';
                    cell.appendChild(dot);
                }
            }
            DOM.calendarGrid.appendChild(cell);
        });
    }

    // ===== 看板：任务卡片网格 =====
    function renderTaskGrid() {
        const p = Store.getCurrentProject();
        DOM.taskGrid.innerHTML = '';
        if (!p || !p.tasks.length) {
            DOM.emptyHint.classList.remove('hidden');
            return;
        }
        DOM.emptyHint.classList.add('hidden');

        const diffMap = { easy: '简单', medium: '中等', hard: '难点' };
        p.tasks.forEach(t => {
            const candy = Store.getCandyColor(t.colorIndex);
            const bg = candy;
            const est = t.estimatedHours || 0;
            const checkDays = Object.keys(t.checkIns || {}).length;
            const perDay = est > 0 ? Math.max(est / 7, 0.1) : 0;
            const doneHours = Math.min(est, checkDays * perDay);
            const percent = est > 0 ? Math.round((doneHours / est) * 100) : 0;

            const card = document.createElement('div');
            card.className = 'task-card' + (percent >= 100 || t.done ? ' task-done' : '');
            card.dataset.taskId = t.id;
            card.style.background = bg;
            card.innerHTML = `
                <div class="task-card-top">
                    <span class="task-difficulty-chip ${t.difficulty}">${diffMap[t.difficulty] || t.difficulty}</span>
                    <div class="task-card-check ${percent >= 100 || t.done ? 'checked' : ''}" data-action="toggle" data-task-id="${t.id}" title="标记完成">
                        <svg viewBox="0 0 24 24"><polyline points="5 12 10 17 19 8"></polyline></svg>
                    </div>
                </div>
                <div class="task-card-name">${escapeHTML(t.name)}</div>
                <div class="task-card-info">
                    <span>预估 ${est}h</span>
                    <span>已打卡 ${checkDays}天</span>
                </div>
                <div class="task-card-bar">
                    <div class="task-card-bar-fill" style="width:${percent}%"></div>
                </div>
                <div class="task-card-actions">
                    <button data-action="edit" data-task-id="${t.id}">编辑</button>
                    <button data-action="delete" data-task-id="${t.id}">删除</button>
                </div>
            `;
            DOM.taskGrid.appendChild(card);
        });
    }

    // ===== 详情面板 =====
    function openDetail(taskId) {
        detailTaskId = taskId;
        DOM.taskForm.classList.add('hidden');
        renderAll();
        // 滚到顶部
        DOM.detailCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function renderDetailPanel() {
        const p = Store.getCurrentProject();
        const t = p && p.tasks.find(x => x.id === detailTaskId);
        if (!t) {
            DOM.detailCard.classList.add('hidden');
            DOM.boardCard.classList.remove('hidden');
            return;
        }
        // 标题
        const candy = Store.getCandyColor(t.colorIndex);
        const diffMap = { easy: '简单', medium: '中等', hard: '难点' };
        DOM.detailHeader.style.background = candy;
        DOM.detailHeader.innerHTML = `
            <div class="detail-header-name">${escapeHTML(t.name)}</div>
            <div class="detail-header-meta">
                <span class="task-difficulty-chip ${t.difficulty}">${diffMap[t.difficulty] || t.difficulty}</span>
                <span>预估 ${t.estimatedHours}h</span>
                <span>打卡 ${Object.keys(t.checkIns || {}).length} 天</span>
            </div>
            ${t.note ? `<div class="detail-header-note">📝 ${escapeHTML(t.note)}</div>` : ''}
        `;

        // 每日排布方案
        const plan = Planner.buildTaskDailyPlan(p, t);
        DOM.detailDailyPlan.innerHTML = '';
        if (plan.length === 0) {
            DOM.detailDailyPlan.innerHTML = '<div class="daily-plan-empty">请先在基础信息里填写截止日期和每日可用时长～</div>';
        } else {
            plan.forEach(item => {
                const div = document.createElement('div');
                div.className = 'daily-plan-item';
                if (item.completed) div.classList.add('completed');
                if (item.isToday) div.classList.add('today');
                div.innerHTML = `
                    <span class="daily-plan-date">${escapeHTML(item.label)} · ${item.date.slice(5)}</span>
                    <span class="daily-plan-hours">${item.hours.toFixed(2)}h / 天${item.completed ? ' ✓' : ''}</span>
                `;
                DOM.detailDailyPlan.appendChild(div);
            });
        }

        // 详情日历
        renderDetailCalendar();

        // 详情统计
        const ts = Planner.taskStats(p, t.id);
        if (ts) {
            DOM.detailStats.innerHTML = `
                <div class="detail-stat">
                    <div class="detail-stat-label">预估时长</div>
                    <div class="detail-stat-value">${ts.est.toFixed(1)}h</div>
                </div>
                <div class="detail-stat">
                    <div class="detail-stat-label">已折算</div>
                    <div class="detail-stat-value">${ts.doneHours.toFixed(1)}h</div>
                </div>
                <div class="detail-stat">
                    <div class="detail-stat-label">打卡天数</div>
                    <div class="detail-stat-value">${ts.checkDays} 天</div>
                </div>
                <div class="detail-stat">
                    <div class="detail-stat-label">连续打卡</div>
                    <div class="detail-stat-value">${ts.streak} 天</div>
                </div>
            `;
        }
    }

    function renderDetailCalendar() {
        if (!detailTaskId) return;
        const p = Store.getCurrentProject();
        const t = p && p.tasks.find(x => x.id === detailTaskId);
        if (!t) return;

        DOM.detCalTitle.textContent = `${detCalYear}年 ${detCalMonth + 1}月`;

        // 构造 cells（复用 Planner.buildCalendar）
        const cells = Planner.buildCalendar(detCalYear, detCalMonth, t.checkIns, null);
        // 但我们要把 date-key 存在 cell.dataset 里，方便点击用
        DOM.detailCalendarGrid.innerHTML = '';
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        weekdays.forEach(w => {
            const label = document.createElement('div');
            label.className = 'cal-day-label';
            label.textContent = w;
            DOM.detailCalendarGrid.appendChild(label);
        });
        cells.forEach(c => {
            const cell = document.createElement('div');
            cell.dataset.key = c.key;
            if (c.empty) {
                cell.className = 'cal-day cal-empty';
            } else {
                cell.className = 'cal-day';
                cell.textContent = c.date;
                if (c.isToday) cell.classList.add('cal-today');
                if (c.isDone) cell.classList.add('cal-done');
                cell.title = c.isDone ? '已打卡（点击取消）' : '点击打卡';
            }
            DOM.detailCalendarGrid.appendChild(cell);
        });
    }

    // ===== 任务表单操作 =====
    function handleSaveTask() {
        const name = DOM.taskName.value.trim();
        if (!name) { showToast('请填写任务名称'); return; }
        const hours = Number(DOM.taskHours.value) || 1;
        const difficulty = DOM.taskDifficulty.value;
        const note = DOM.taskNote.value.trim();

        if (editingTaskId) {
            Store.updateTask(editingTaskId, { name, estimatedHours: hours, difficulty, note });
            showToast('已更新');
        } else {
            Store.addTask(name, hours, difficulty, note);
            showToast('已添加');
        }
        DOM.taskForm.classList.add('hidden');
        editingTaskId = null;
        renderAll();
    }

    function openEditTask(taskId) {
        const p = Store.getCurrentProject();
        const t = p && p.tasks.find(x => x.id === taskId);
        if (!t) return;
        editingTaskId = taskId;
        DOM.taskForm.classList.remove('hidden');
        DOM.taskName.value = t.name;
        DOM.taskHours.value = t.estimatedHours;
        DOM.taskDifficulty.value = t.difficulty;
        DOM.taskNote.value = t.note || '';
        DOM.btnSaveTask.textContent = '更新';
        DOM.taskForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // ===== 难点复盘 =====
    function renderReviewList() {
        const p = Store.getCurrentProject();
        if (!p) { DOM.reviewCard.classList.add('hidden'); return; }
        const list = Planner.reviewCandidates(p);
        if (!list.length) { DOM.reviewCard.classList.add('hidden'); return; }
        DOM.reviewCard.classList.remove('hidden');
        DOM.reviewList.innerHTML = '';
        list.forEach(r => {
            const item = document.createElement('div');
            item.className = 'review-item';
            item.innerHTML = `
                <div class="review-name">${escapeHTML(r.taskName)}</div>
                <div class="review-info">上次完成：${r.lastDate}</div>
                <span class="review-mark">${r.label}</span>
            `;
            DOM.reviewList.appendChild(item);
        });
    }

    // ===== 导出 =====
    function handleExportText() {
        const p = Store.getCurrentProject();
        if (!p) return;
        const s = Planner.projectStats(p);
        const text = Planner.exportText(p, s);
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${p.name}_复习计划_${Planner.dateKey(new Date())}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('已导出文本');
    }

    // ===== 工具 =====
    function openNewProjectModal() {
        DOM.newProjectModal.classList.remove('hidden');
        setTimeout(() => DOM.newProjectName.focus(), 50);
    }

    function showToast(msg) {
        DOM.toast.textContent = msg;
        DOM.toast.classList.remove('hidden');
        void DOM.toast.offsetWidth;
        DOM.toast.classList.add('show');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            DOM.toast.classList.remove('show');
            setTimeout(() => DOM.toast.classList.add('hidden'), 250);
        }, 1800);
    }

    function escapeHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ===== 启动 =====
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
