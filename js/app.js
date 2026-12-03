/**
 * App - UI 渲染层与事件交互
 * 所有 DOM 操作和事件绑定集中在此
 */

(function () {
    'use strict';

    // 状态：日历当前显示的年月
    let calYear, calMonth;
    // 编辑任务时暂存的 taskId（null 表示新建）
    let editingTaskId = null;
    // toast 定时器
    let toastTimer = null;

    /** DOM 快捷引用（在 init 中绑定） */
    let DOM = {};

    function getEl(id) { return document.getElementById(id); }

    // ===== 初始化 =====
    function init() {
        // 加载数据
        Store.load();

        // 绑定 DOM
        DOM = {
            projectSelect: getEl('projectSelect'),
            btnNewProject: getEl('btnNewProject'),
            btnDeleteProject: getEl('btnDeleteProject'),
            inputExamName: getEl('inputExamName'),
            inputDeadline: getEl('inputDeadline'),
            inputDailyHours: getEl('inputDailyHours'),
            statDaysLeft: getEl('statDaysLeft'),
            statHoursLeft: getEl('statHoursLeft'),
            statDailyNeed: getEl('statDailyNeed'),
            statStreak: getEl('statStreak'),
            warnBox: getEl('warnBox'),
            ringFg: getEl('ringFg'),
            ringPercent: getEl('ringPercent'),
            sumDone: getEl('sumDone'),
            sumRemain: getEl('sumRemain'),
            sumTask: getEl('sumTask'),
            calPrev: getEl('calPrev'),
            calNext: getEl('calNext'),
            calTitle: getEl('calTitle'),
            calendarGrid: getEl('calendarGrid'),
            btnAddTask: getEl('btnAddTask'),
            btnSaveTask: getEl('btnSaveTask'),
            btnCancelTask: getEl('btnCancelTask'),
            taskForm: getEl('taskForm'),
            taskName: getEl('taskName'),
            taskHours: getEl('taskHours'),
            taskDifficulty: getEl('taskDifficulty'),
            taskNote: getEl('taskNote'),
            taskList: getEl('taskList'),
            emptyHint: getEl('emptyHint'),
            timerDisplay: getEl('timerDisplay'),
            btnTimerStart: getEl('btnTimerStart'),
            btnTimerPause: getEl('btnTimerPause'),
            btnTimerReset: getEl('btnTimerReset'),
            timerTaskSelect: getEl('timerTaskSelect'),
            btnExportText: getEl('btnExportText'),
            btnResetProject: getEl('btnResetProject'),
            btnClearAll: getEl('btnClearAll'),
            newProjectModal: getEl('newProjectModal'),
            newProjectName: getEl('newProjectName'),
            btnConfirmNewProject: getEl('btnConfirmNewProject'),
            btnCancelNewProject: getEl('btnCancelNewProject'),
            toast: getEl('toast'),
            reviewCard: getEl('reviewCard'),
            reviewList: getEl('reviewList')
        };

        // 初始化日历年月
        const now = new Date();
        calYear = now.getFullYear();
        calMonth = now.getMonth();

        // 初始化番茄计时器
        Timer.init({
            onTick: handleTimerTick,
            onFinish: handleTimerFinish
        });
        Timer.setMinutes(25);

        // 绑定事件
        bindEvents();

        // 渲染
        renderAll();
    }

    // ===== 事件绑定 =====
    function bindEvents() {
        // 项目切换 / 新建 / 删除
        DOM.projectSelect.addEventListener('change', e => {
            Store.switchProject(e.target.value);
            renderAll();
        });
        DOM.btnNewProject.addEventListener('click', openNewProjectModal);
        DOM.btnDeleteProject.addEventListener('click', handleDeleteProject);

        // 基础信息输入（实时保存）
        DOM.inputExamName.addEventListener('input', () => {
            Store.updateProjectInfo({ examName: DOM.inputExamName.value });
        });
        DOM.inputDeadline.addEventListener('change', () => {
            Store.updateProjectInfo({ deadline: DOM.inputDeadline.value });
            renderStats();
            renderCalendar();
        });
        DOM.inputDailyHours.addEventListener('change', () => {
            Store.updateProjectInfo({ dailyHours: DOM.inputDailyHours.value });
            renderStats();
        });

        // 日历导航
        DOM.calPrev.addEventListener('click', () => {
            calMonth--;
            if (calMonth < 0) { calMonth = 11; calYear--; }
            renderCalendar();
        });
        DOM.calNext.addEventListener('click', () => {
            calMonth++;
            if (calMonth > 11) { calMonth = 0; calYear++; }
            renderCalendar();
        });

        // 任务表单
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
        DOM.btnSaveTask.addEventListener('click', () => {
            handleSaveTask();
        });

        // 任务列表事件委托
        DOM.taskList.addEventListener('click', e => {
            const target = e.target.closest('[data-action]');
            if (!target) return;
            const taskId = target.dataset.taskId;
            const action = target.dataset.action;
            switch (action) {
                case 'toggle': Store.toggleTaskDone(taskId); renderAll(); break;
                case 'edit': openEditTask(taskId); break;
                case 'delete': handleDeleteTask(taskId); break;
                case 'note': toggleTaskNote(taskId); break;
            }
        });

        // 番茄计时器
        DOM.btnTimerStart.addEventListener('click', () => {
            Timer.start();
            DOM.btnTimerStart.disabled = true;
            DOM.btnTimerPause.disabled = false;
        });
        DOM.btnTimerPause.addEventListener('click', () => {
            Timer.pause();
            DOM.btnTimerStart.disabled = false;
            DOM.btnTimerPause.disabled = true;
            DOM.btnTimerStart.textContent = '继续';
        });
        DOM.btnTimerReset.addEventListener('click', () => {
            Timer.reset();
            DOM.btnTimerStart.disabled = false;
            DOM.btnTimerPause.disabled = true;
            DOM.btnTimerStart.textContent = '开始';
        });
        document.querySelectorAll('.preset').forEach(btn => {
            btn.addEventListener('click', () => {
                const min = Number(btn.dataset.min);
                Timer.setMinutes(min);
                document.querySelectorAll('.preset').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                DOM.btnTimerStart.disabled = false;
                DOM.btnTimerPause.disabled = true;
                DOM.btnTimerStart.textContent = '开始';
            });
        });
        DOM.timerTaskSelect.addEventListener('change', () => {});

        // 底部操作
        DOM.btnExportText.addEventListener('click', handleExportText);
        DOM.btnResetProject.addEventListener('click', handleResetProgress);
        DOM.btnClearAll.addEventListener('click', handleClearAll);

        // 新建项目弹窗
        DOM.btnConfirmNewProject.addEventListener('click', () => {
            const name = DOM.newProjectName.value.trim();
            if (!name) {
                showToast('请输入项目名称');
                return;
            }
            Store.createProject(name);
            DOM.newProjectModal.classList.add('hidden');
            DOM.newProjectName.value = '';
            renderAll();
        });
        DOM.btnCancelNewProject.addEventListener('click', () => {
            DOM.newProjectModal.classList.add('hidden');
            DOM.newProjectName.value = '';
        });
    }

    // ===== 整体渲染 =====
    function renderAll() {
        renderProjectSelect();
        renderProjectInfo();
        renderStats();
        renderProgress();
        renderCalendar();
        renderTaskList();
        renderTaskSelectOptions();
        renderReviewList();
    }

    function renderProjectSelect() {
        const projects = Store.getAllProjects();
        DOM.projectSelect.innerHTML = '';
        projects.forEach(p => {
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

    // ===== 统计与进度 =====
    function renderStats() {
        const p = Store.getCurrentProject();
        if (!p) return;
        const s = Planner.projectStats(p);
        if (!s) return;

        DOM.statDaysLeft.textContent = !isFinite(s.daysLeft) ? '未设截止' : s.daysLeft + '天';
        DOM.statHoursLeft.textContent = Planner.fmtHours(s.remainHours);
        DOM.statDailyNeed.textContent = s.dailyNeed === null ? '--' : Planner.fmtHours(s.dailyNeed);
        DOM.statStreak.textContent = s.streak + '天';

        // 预警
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

        // 环形进度
        const CIRC = 2 * Math.PI * 52; // ≈ 326.7
        const offset = CIRC * (1 - s.percent / 100);
        DOM.ringFg.setAttribute('stroke-dasharray', CIRC.toFixed(1));
        DOM.ringFg.style.strokeDashoffset = offset.toFixed(1);
        DOM.ringPercent.textContent = s.percent + '%';

        // 汇总数字
        DOM.sumDone.textContent = Planner.fmtHours(s.doneHours);
        DOM.sumRemain.textContent = Planner.fmtHours(s.remainHours);
        DOM.sumTask.textContent = `${s.doneCount} / ${s.taskCount}`;
    }

    // ===== 日历 =====
    function renderCalendar() {
        const p = Store.getCurrentProject();
        const checkIns = p ? (p.checkIns || {}) : {};
        const plan = p ? Planner.buildDailyPlan(p) : {};
        const cells = Planner.buildCalendar(calYear, calMonth, checkIns, plan);

        // 标题
        DOM.calTitle.textContent = `${calYear}年 ${calMonth + 1}月`;

        // 表头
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
                cell.title = buildCellTitle(c);
                if (c.isPlan && !c.isDone) {
                    const dot = document.createElement('i');
                    dot.className = 'dot-indicator';
                    cell.appendChild(dot);
                }
            }
            DOM.calendarGrid.appendChild(cell);
        });
    }

    function buildCellTitle(c) {
        const parts = [c.key];
        if (c.isDone) parts.push('已打卡');
        else if (c.isPlan) parts.push('有安排');
        return parts.join(' · ');
    }

    // ===== 任务列表 =====
    function renderTaskList() {
        const p = Store.getCurrentProject();
        DOM.taskList.innerHTML = '';
        if (!p || !p.tasks.length) {
            DOM.emptyHint.classList.remove('hidden');
            return;
        }
        DOM.emptyHint.classList.add('hidden');

        const difficultyMap = { easy: '简单', medium: '中等', hard: '难点' };

        p.tasks.forEach(t => {
            const item = document.createElement('div');
            item.className = 'task-item' + (t.done ? ' task-done' : '');
            item.dataset.taskId = t.id;

            const percent = t.estimatedHours > 0 ? Math.min(100, Math.round((t.completedHours / t.estimatedHours) * 100)) : 0;

            item.innerHTML = `
                <div class="task-header">
                    <div class="task-check" data-action="toggle" data-task-id="${t.id}" title="${t.done ? '标记未完成' : '标记完成'}">
                        <svg viewBox="0 0 24 24" class="${t.done ? '' : 'hidden'}"><polyline points="5 12 10 17 19 8"></polyline></svg>
                    </div>
                    <div class="task-body">
                        <div class="task-name">${escapeHTML(t.name)}</div>
                        <div class="task-meta">
                            <span class="difficulty-tag ${t.difficulty}">${difficultyMap[t.difficulty] || t.difficulty}</span>
                            <span>${t.completedHours.toFixed(1)} / ${t.estimatedHours.toFixed(1)} h</span>
                        </div>
                        ${t.note ? `<div class="task-note">${escapeHTML(t.note)}</div>` : ''}
                        <div class="task-progress-mini">
                            <div class="mini-bar">
                                <div class="mini-bar-fill ${percent >= 100 ? 'done' : ''}" style="width:${percent}%"></div>
                            </div>
                            <div class="mini-bar-text">进度 ${percent}%</div>
                        </div>
                    </div>
                    <div class="task-actions">
                        <button data-action="edit" data-task-id="${t.id}" title="编辑">编辑</button>
                        <button data-action="note" data-task-id="${t.id}" title="备注">${t.note ? '备注' : '加备注'}</button>
                        <button data-action="delete" data-task-id="${t.id}" class="btn-del" title="删除">删</button>
                    </div>
                </div>
            `;
            DOM.taskList.appendChild(item);
        });
    }

    function renderTaskSelectOptions() {
        const p = Store.getCurrentProject();
        DOM.timerTaskSelect.innerHTML = '<option value="">不关联任务</option>';
        if (!p) return;
        p.tasks.filter(t => !t.done).forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = t.name;
            DOM.timerTaskSelect.appendChild(opt);
        });
    }

    // ===== 难点复盘 =====
    function renderReviewList() {
        const p = Store.getCurrentProject();
        if (!p) {
            DOM.reviewCard.classList.add('hidden');
            return;
        }
        const list = Planner.reviewCandidates(p);
        if (!list.length) {
            DOM.reviewCard.classList.add('hidden');
            return;
        }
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

    // ===== 任务表单操作 =====
    function handleSaveTask() {
        const name = DOM.taskName.value.trim();
        if (!name) {
            showToast('请填写任务名称');
            return;
        }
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

    function toggleTaskNote(taskId) {
        const p = Store.getCurrentProject();
        const t = p && p.tasks.find(x => x.id === taskId);
        if (!t) return;
        const note = prompt('编辑备注：', t.note || '');
        if (note === null) return;
        Store.updateTask(taskId, { note });
        renderTaskList();
        showToast('备注已保存');
    }

    function handleDeleteTask(taskId) {
        if (!confirm('确定删除这个任务吗？')) return;
        Store.deleteTask(taskId);
        renderAll();
        showToast('已删除');
    }

    function handleDeleteProject() {
        const p = Store.getCurrentProject();
        if (!p) return;
        if (!confirm(`确定删除项目「${p.name}」吗？所有任务和打卡记录都会被清空，无法恢复。`)) return;
        Store.deleteProject(p.id);
        renderAll();
        showToast('项目已删除');
    }

    // ===== 项目弹窗 =====
    function openNewProjectModal() {
        DOM.newProjectModal.classList.remove('hidden');
        setTimeout(() => DOM.newProjectName.focus(), 50);
    }

    // ===== 计时器回调 =====
    function handleTimerTick(remaining, total) {
        DOM.timerDisplay.textContent = Timer.format(remaining);
        const presets = document.querySelectorAll('.preset');
        presets.forEach(b => b.classList.remove('active'));
    }

    function handleTimerFinish(totalSeconds) {
        const mins = Math.round(totalSeconds / 60);
        const taskId = DOM.timerTaskSelect.value;
        if (taskId) {
            Store.addTaskProgress(taskId, mins);
            showToast(`计时结束！已给任务 +${mins} 分钟～`);
            renderAll();
        } else {
            Store.checkInToday();
            showToast(`计时结束！已打卡 +${mins} 分钟～`);
            renderStats();
            renderCalendar();
        }
        // 提示音（轻响）
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
                const ctx = new Ctx();
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.connect(g); g.connect(ctx.destination);
                o.frequency.value = 880;
                o.type = 'sine';
                g.gain.setValueAtTime(0.2, ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
                o.start(ctx.currentTime);
                o.stop(ctx.currentTime + 0.4);
            }
        } catch (e) { /* 忽略音频错误 */ }
    }

    // ===== 底部操作 =====
    function handleExportText() {
        const p = Store.getCurrentProject();
        if (!p) return;
        const s = Planner.projectStats(p);
        const text = Planner.exportText(p, s);
        // 下载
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

    function handleResetProgress() {
        if (!confirm('确定重置当前项目的所有完成记录吗？任务本身会保留，但完成时长、打卡记录会清零。')) return;
        Store.resetProjectProgress();
        renderAll();
        showToast('已重置');
    }

    function handleClearAll() {
        if (!confirm('⚠ 这会清空所有项目、任务、打卡记录，无法恢复！确定继续吗？')) return;
        if (!confirm('最后确认：真的要清空全部数据吗？')) return;
        Store.clearAll();
        location.reload();
    }

    // ===== 工具函数 =====
    function showToast(msg) {
        DOM.toast.textContent = msg;
        DOM.toast.classList.remove('hidden');
        // 强制回流才能触发过渡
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
