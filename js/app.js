/**
 * App v3 - 三界面路由
 * home（首页）→ projects（项目卡片）→ detail（项目详情含子任务）
 */

(function () {
    'use strict';

    // ===== 界面路由状态 =====
    const state = {
        view: 'home',          // home | projects | detail
        projectId: null,       // 当前进入 detail 的项目
        taskId: null,          // detail 视图下选中的子任务（null 显示子任务列表）
        calYear: 0, calMonth: 0,
        detCalYear: 0, detCalMonth: 0
    };

    let editingTaskId = null;
    let toastTimer = null;
    let DOM = {};
    function getEl(id) { return document.getElementById(id); }

    // 便签弹窗状态
    const noteState = {
        open: false,
        mode: 'project',   // 'project' | 'task'
        date: '',
        taskId: null
    };

    // ===== 启动 =====
    function init() {
        Store.load();
        const now = new Date();
        state.calYear = state.detCalYear = now.getFullYear();
        state.calMonth = state.detCalMonth = now.getMonth();

        bindDOM();
        bindEvents();
        routeTo('home');
    }

    function bindDOM() {
        DOM = {
            // 视图容器
            viewHome: getEl('home'),
            viewProjects: getEl('projects'),
            viewDetail: getEl('detail'),
            // 首页
            homeBg: getEl('homeBg'),
            homeQuotes: getEl('homeQuotes'),
            btnEnter: getEl('btnEnter'),
            btnRefreshQuotes: getEl('btnRefreshQuotes'),
            btnManageQuotes: getEl('btnManageQuotes'),
            quoteModal: getEl('quoteModal'),
            quoteEditList: getEl('quoteEditList'),
            newQuoteInput: getEl('newQuoteInput'),
            btnAddQuote: getEl('btnAddQuote'),
            btnCloseQuoteModal: getEl('btnCloseQuoteModal'),
            // 项目列表页
            btnNewProjectCard: getEl('btnNewProjectCard'),
            projectGrid: getEl('projectGrid'),
            projectEmptyHint: getEl('projectEmptyHint'),
            btnClearAllFromProjects: getEl('btnClearAllFromProjects'),
            // 新建项目弹窗
            newProjectModal: getEl('newProjectModal'),
            newProjectName: getEl('newProjectName'),
            newProjectExam: getEl('newProjectExam'),
            newProjectDeadline: getEl('newProjectDeadline'),
            newProjectDaily: getEl('newProjectDaily'),
            btnConfirmNewProject: getEl('btnConfirmNewProject'),
            btnCancelNewProject: getEl('btnCancelNewProject'),
            // 项目详情页
            detailTitle: getEl('detailTitle'),
            btnDeleteProjectFromDetail: getEl('btnDeleteProjectFromDetail'),
            inputProjectName: getEl('inputProjectName'),
            inputExamName: getEl('inputExamName'),
            inputDeadline: getEl('inputDeadline'),
            inputDailyHours: getEl('inputDailyHours'),
            btnSaveProjectEdit: getEl('btnSaveProjectEdit'),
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
            btnTodayCheckin: getEl('btnTodayCheckin'),
            btnAddTask: getEl('btnAddTask'),
            btnSaveTask: getEl('btnSaveTask'),
            btnCancelTask: getEl('btnCancelTask'),
            taskForm: getEl('taskForm'),
            taskName: getEl('taskName'),
            taskHours: getEl('taskHours'),
            taskDifficulty: getEl('taskDifficulty'),
            taskNote: getEl('taskNote'),
            taskGrid: getEl('taskGrid'),
            emptyHint: getEl('emptyHint'),
            // 子任务详情
            detailCard: getEl('detailCard'),
            btnBackToTasks: getEl('btnBackToTasks'),
            btnEditDetail: getEl('btnEditDetail'),
            btnResetDetail: getEl('btnResetDetail'),
            detailHeader: getEl('detailHeader'),
            detailDailyPlan: getEl('detailDailyPlan'),
            detailCalendarGrid: getEl('detailCalendarGrid'),
            detCalPrev: getEl('detCalPrev'),
            detCalNext: getEl('detCalNext'),
            detCalTitle: getEl('detCalTitle'),
            detailStats: getEl('detailStats'),
            reviewCard: getEl('reviewCard'),
            reviewList: getEl('reviewList'),
            btnExportText: getEl('btnExportText'),
            btnResetProject: getEl('btnResetProject'),
            btnClearAll: getEl('btnClearAll'),
            // 便签弹窗 + 贴纸板
            projectNoteBoard: getEl('projectNoteBoard'),
            noteModal: getEl('noteModal'),
            noteDateLabel: getEl('noteDateLabel'),
            noteTextarea: getEl('noteTextarea'),
            noteContext: getEl('noteContext'),
            btnNoteSave: getEl('btnNoteSave'),
            btnNoteDelete: getEl('btnNoteDelete'),
            btnNoteClose: getEl('btnNoteClose'),
            // toast
            toast: getEl('toast')
        };
    }

    // ===== 界面路由 =====
    function routeTo(viewName, extra) {
        state.view = viewName;
        state.taskId = null; // 每次切界面清掉任务详情
        DOM.viewHome.classList.toggle('hidden', viewName !== 'home');
        DOM.viewProjects.classList.toggle('hidden', viewName !== 'projects');
        DOM.viewDetail.classList.toggle('hidden', viewName !== 'detail');

        if (viewName === 'home') renderHome();
        else if (viewName === 'projects') renderProjectList();
        else if (viewName === 'detail') renderDetailView();

        window.scrollTo(0, 0);
    }

    function navigateToProject(projectId) {
        state.projectId = projectId;
        routeTo('detail');
    }

    // ===== 事件绑定 =====
    function bindEvents() {
        // 统一 data-nav 导航
        document.addEventListener('click', e => {
            const nav = e.target.closest('[data-nav]');
            if (!nav) return;
            const target = nav.dataset.nav;
            if (target === 'home') routeTo('home');
            else if (target === 'projects') routeTo('projects');
        });

        // ===== 首页 =====
        DOM.btnEnter.addEventListener('click', () => routeTo('projects'));
        DOM.btnRefreshQuotes.addEventListener('click', () => {
            renderHomeDecorations(true);
            showToast('已换一批～');
        });
        DOM.btnManageQuotes.addEventListener('click', openQuoteModal);
        DOM.btnCloseQuoteModal.addEventListener('click', () => DOM.quoteModal.classList.add('hidden'));
        DOM.btnAddQuote.addEventListener('click', () => {
            const text = DOM.newQuoteInput.value.trim();
            if (!text) return;
            Store.addInspiration(text);
            DOM.newQuoteInput.value = '';
            renderQuoteEditList();
            showToast('已添加');
        });

        // ===== 项目列表 =====
        DOM.btnNewProjectCard.addEventListener('click', () => openNewProjectModal());
        DOM.btnClearAllFromProjects.addEventListener('click', handleClearAll);

        DOM.projectGrid.addEventListener('click', e => {
            const card = e.target.closest('.project-card');
            if (!card) return;
            const projectId = card.dataset.projectId;
            const act = e.target.closest('.project-card-actions button');
            if (act) {
                const action = act.dataset.action;
                e.stopPropagation();
                if (action === 'edit') {
                    const p = Store.getAllProjects().find(x => x.id === projectId);
                    if (p) {
                        const name = prompt('修改项目名称：', p.name);
                        if (name && name.trim()) {
                            Store.updateProjectInfo({ name: name.trim() });
                            // 注意：updateProjectInfo 操作 currentProject
                            Store.switchProject(projectId);
                            Store.updateProjectInfo({ name: name.trim() });
                            renderProjectList();
                        }
                    }
                } else if (action === 'delete') {
                    const p = Store.getAllProjects().find(x => x.id === projectId);
                    if (!p) return;
                    if (!confirm(`确定删除项目「${p.name}」吗？`)) return;
                    Store.deleteProject(projectId);
                    renderProjectList();
                    showToast('已删除');
                }
                return;
            }
            Store.switchProject(projectId);
            navigateToProject(projectId);
        });

        // ===== 新建项目弹窗 =====
        DOM.btnConfirmNewProject.addEventListener('click', () => {
            const name = DOM.newProjectName.value.trim();
            if (!name) { showToast('请输入项目名称'); return; }
            const exam = DOM.newProjectExam.value.trim();
            const dl = DOM.newProjectDeadline.value;
            const daily = Number(DOM.newProjectDaily.value) || 2;
            Store.createProject(name, exam, dl, daily);
            DOM.newProjectModal.classList.add('hidden');
            DOM.newProjectName.value = '';
            DOM.newProjectExam.value = '';
            DOM.newProjectDeadline.value = '';
            DOM.newProjectDaily.value = '2';
            // 创建后直接导航到详情页
            const p = Store.getCurrentProject();
            if (p) navigateToProject(p.id);
            else routeTo('projects');
        });
        DOM.btnCancelNewProject.addEventListener('click', () => {
            DOM.newProjectModal.classList.add('hidden');
        });

        // ===== 项目详情页 - 基础信息 =====
        DOM.btnDeleteProjectFromDetail.addEventListener('click', () => {
            const p = Store.getCurrentProject();
            if (!p) return;
            if (!confirm(`确定删除项目「${p.name}」吗？所有数据都会被清空。`)) return;
            Store.deleteProject(p.id);
            routeTo('projects');
            showToast('已删除');
        });
        DOM.inputProjectName.addEventListener('input', () => {
            Store.updateProjectInfo({ name: DOM.inputProjectName.value });
        });
        DOM.inputExamName.addEventListener('input', () => {
            Store.updateProjectInfo({ examName: DOM.inputExamName.value });
        });
        DOM.inputDeadline.addEventListener('change', () => {
            Store.updateProjectInfo({ deadline: DOM.inputDeadline.value });
            renderStats();
            renderCalendar();
            if (state.taskId) renderTaskDetailPanel();
        });
        DOM.inputDailyHours.addEventListener('change', () => {
            Store.updateProjectInfo({ dailyHours: DOM.inputDailyHours.value });
            renderStats();
        });
        DOM.btnSaveProjectEdit.addEventListener('click', () => {
            Store.updateProjectInfo({
                name: DOM.inputProjectName.value,
                examName: DOM.inputExamName.value,
                deadline: DOM.inputDeadline.value,
                dailyHours: DOM.inputDailyHours.value
            });
            showToast('已保存');
        });

        // 全局日历
        DOM.calPrev.addEventListener('click', () => { state.calMonth--; if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; } renderCalendar(); });
        DOM.calNext.addEventListener('click', () => { state.calMonth++; if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; } renderCalendar(); });
        DOM.calendarGrid.addEventListener('click', e => {
            const cell = e.target.closest('.cal-day:not(.cal-empty)');
            if (!cell) return;
            const dateKey = cell.dataset.key;
            // 点击 → 弹便签（项目级）
            openNoteModal('project', dateKey, null);
        });
        // 快捷打卡今天
        DOM.btnTodayCheckin.addEventListener('click', () => {
            const now = new Date();
            const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            // 先切换到当月
            state.calYear = now.getFullYear();
            state.calMonth = now.getMonth();
            renderCalendar();
            openNoteModal('project', key, null);
        });

        // 子任务表单
        DOM.btnAddTask.addEventListener('click', () => {
            editingTaskId = null;
            DOM.taskForm.classList.remove('hidden');
            DOM.taskName.value = '';
            DOM.taskHours.value = '';
            DOM.taskDifficulty.value = 'medium';
            DOM.taskNote.value = '';
            DOM.btnSaveTask.textContent = '保存';
            DOM.taskName.focus();
        });
        DOM.btnCancelTask.addEventListener('click', () => {
            DOM.taskForm.classList.add('hidden');
            editingTaskId = null;
        });
        DOM.btnSaveTask.addEventListener('click', () => handleSaveTask());

        // 子任务卡片网格
        DOM.taskGrid.addEventListener('click', e => {
            const tgt = e.target.closest('[data-action], .task-card');
            if (!tgt) return;
            const act = tgt.dataset.action;
            const taskId = tgt.dataset.taskId || (tgt.classList.contains('task-card') ? tgt.dataset.taskId : null);
            if (act) {
                e.stopPropagation();
                const tId = tgt.dataset.taskId;
                switch (act) {
                    case 'toggle':
                        Store.toggleTaskDone(tId);
                        renderProgress(); renderCalendar();
                        renderTaskGrid(); renderReviewList();
                        break;
                    case 'delete':
                        if (!confirm('确定删除这个任务吗？')) return;
                        Store.deleteTask(tId);
                        renderAllOnDetail();
                        showToast('已删除');
                        break;
                }
                return;
            }
            // 点击卡片 → 进入任务专属详情
            if (tgt.classList.contains('task-card') && tgt.dataset.taskId) {
                state.taskId = tgt.dataset.taskId;
                renderAllOnDetail();
                DOM.detailCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });

        // 任务详情面板返回 / 重置 / 编辑
        DOM.btnBackToTasks.addEventListener('click', () => {
            state.taskId = null;
            renderAllOnDetail();
        });
        DOM.btnResetDetail.addEventListener('click', () => {
            if (!state.taskId) return;
            const p = Store.getCurrentProject();
            const t = p && p.tasks.find(x => x.id === state.taskId);
            if (!t) return;
            if (!confirm(`确定重置「${t.name}」的打卡记录吗？`)) return;
            Store.resetTaskCheckIns(state.taskId);
            renderAllOnDetail();
            showToast('已重置该任务打卡');
        });
        DOM.btnEditDetail.addEventListener('click', () => {
            if (!state.taskId) return;
            openEditTask(state.taskId);
        });

        // 任务详情日历
        DOM.detCalPrev.addEventListener('click', () => { state.detCalMonth--; if (state.detCalMonth < 0) { state.detCalMonth = 11; state.detCalYear--; } if (state.taskId) renderTaskDetailPanel(); });
        DOM.detCalNext.addEventListener('click', () => { state.detCalMonth++; if (state.detCalMonth > 11) { state.detCalMonth = 0; state.detCalYear++; } if (state.taskId) renderTaskDetailPanel(); });

        DOM.detailCalendarGrid.addEventListener('click', e => {
            const cell = e.target.closest('.cal-day:not(.cal-empty)');
            if (!cell || !state.taskId) return;
            openNoteModal('task', cell.dataset.key, state.taskId);
        });

        // 底部操作
        DOM.btnExportText.addEventListener('click', () => {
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
            showToast('已导出');
        });
        DOM.btnResetProject.addEventListener('click', () => {
            if (!confirm('确定重置此项目所有任务打卡吗？')) return;
            Store.resetProjectProgress();
            renderAllOnDetail();
            showToast('已重置');
        });
        DOM.btnClearAll.addEventListener('click', handleClearAll);

        // ===== 便签弹窗 =====
        DOM.btnNoteSave.addEventListener('click', () => saveCurrentNote());
        DOM.btnNoteDelete.addEventListener('click', () => deleteCurrentNote());
        DOM.btnNoteClose.addEventListener('click', () => closeNoteModal());
        DOM.noteModal.addEventListener('click', e => {
            if (e.target === DOM.noteModal) closeNoteModal();
        });
    }

    // ===== 首页 =====
    function renderHome() {
        renderHomeDecorations();
    }

    function renderHomeDecorations(randomizeQuotes) {
        // 清除旧
        DOM.homeBg.innerHTML = '';
        DOM.homeQuotes.innerHTML = '';

        const colors = Store.getCandyColors();

        /* ---------- 辅助：网格均匀分布 + 微抖动 ---------- */
        function* gridJitter(rows, cols, jitterPct = 12) {
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const baseX = ((c + 0.5) / cols) * 100;
                    const baseY = ((r + 0.5) / rows) * 100;
                    const jx = (Math.random() - 0.5) * 2 * jitterPct;
                    const jy = (Math.random() - 0.5) * 2 * jitterPct;
                    yield { left: Math.max(2, Math.min(98, baseX + jx)),
                            top:  Math.max(2, Math.min(98, baseY + jy)) };
                }
            }
        }
        /* 辅助：分段权重随机（返回 min~max 之间的值，按权重分布） */
        function weightedSize(ranges /* [[min,max,weight],...] */) {
            const total = ranges.reduce((s, r) => s + r[2], 0);
            let r = Math.random() * total;
            for (const [mn, mx, w] of ranges) {
                if ((r -= w) <= 0) return mn + Math.random() * (mx - mn);
            }
            const last = ranges[ranges.length - 1];
            return last[0] + Math.random() * (last[1] - last[0]);
        }

        // 1. 漂浮糖果气泡 —— 3×4 网格，避开中心标题区，颜色避开粉橙
        // 标题大约在视口 top 42%-58%, left 30%-70%，跳过这块并留 float 安全余量
        const BUBBLE_SAFE_LEFT = 25, BUBBLE_SAFE_RIGHT = 75;
        const BUBBLE_SAFE_TOP = 35, BUBBLE_SAFE_BOTTOM = 65;
        // 气泡专用色池：去掉粉/橙/玫瑰焦糖，只用黄+绿+蓝+紫
        const bubbleColors = colors.filter(c =>
            !/F4A7B9|FFC9D9|FFD6C0|F5C6E0|FFE0B5|FFE4A3|FFCBA4|F5D0D0|F5E0C8|F0D8E8|F5F0D8/i.test(c)
        );
        const bubblePositions = [...gridJitter(3, 4, 14)].filter(p =>
            !(p.left > BUBBLE_SAFE_LEFT && p.left < BUBBLE_SAFE_RIGHT &&
              p.top  > BUBBLE_SAFE_TOP  && p.top  < BUBBLE_SAFE_BOTTOM)
        );
        for (let i = 0; i < bubblePositions.length; i++) {
            const b = document.createElement('div');
            b.className = 'home-bubble';
            // 尺寸权重：20%很小(25-45) / 50%中等(50-90) / 20%偏大(95-130) / 10%超大(140-200)
            const size = weightedSize([[25, 45, 2], [50, 90, 5], [95, 130, 2], [140, 200, 1]]);
            b.style.width = size + 'px';
            b.style.height = size + 'px';
            b.style.left = bubblePositions[i].left + '%';
            b.style.top = bubblePositions[i].top + '%';
            b.style.background = bubbleColors[Math.floor(Math.random() * bubbleColors.length)];
            b.style.animationDuration = (6 + Math.random() * 6) + 's';
            b.style.animationDelay = (Math.random() * 4) + 's';
            DOM.homeBg.appendChild(b);
        }

        // 2. 呼吸光晕 —— 2×2 网格，避开中心标题区
        const pulsePositions = [...gridJitter(2, 2, 18)].filter(p =>
            !(p.left > 30 && p.left < 70 && p.top > 32 && p.top < 68)
        );
        for (let i = 0; i < pulsePositions.length; i++) {
            const p = document.createElement('div');
            p.className = 'home-pulse';
            const size = weightedSize([[150, 200, 3], [220, 280, 5], [300, 360, 2]]);
            p.style.width = size + 'px';
            p.style.height = size + 'px';
            p.style.left = pulsePositions[i].left + '%';
            p.style.top = pulsePositions[i].top + '%';
            p.style.background = colors[Math.floor(Math.random() * colors.length)];
            p.style.animationDuration = (5 + Math.random() * 4) + 's';
            p.style.animationDelay = (Math.random() * 3) + 's';
            DOM.homeBg.appendChild(p);
        }

        // 3. 飘落星点 —— 5×6 网格起点（从屏幕顶部开始飘落，网格控制起始 x 均匀）
        const sparkleKinds = [
            { cls: 's-char',  text: '✦',   ranges: [[8, 10, 3], [11, 16, 5], [18, 24, 2]] },
            { cls: 's-char',  text: '⋆',   ranges: [[8, 10, 3], [11, 16, 5], [18, 24, 2]] },
            { cls: 's-dot',   text: '',    ranges: [[2, 3, 3], [4, 6, 5], [7, 9, 2]] },
            { cls: 's-dot',   text: '',    ranges: [[2, 3, 3], [4, 6, 5], [7, 9, 2]] },
            { cls: 's-heart', text: '❤',   ranges: [[10, 12, 3], [13, 18, 5], [20, 26, 2]] },
        ];
        let si = 0;
        const sparklePositions = [...gridJitter(5, 6, 8)];
        for (let i = 0; i < sparklePositions.length; i++) {
            const s = document.createElement('div');
            const kind = sparkleKinds[si++ % sparkleKinds.length];
            s.className = 'home-sparkle ' + kind.cls;
            s.textContent = kind.text;
            if (kind.cls === 's-dot') {
                s.style.background = colors[Math.floor(Math.random() * colors.length)];
            }
            s.style.left = sparklePositions[i].left + '%';
            s.style.top = '-20px';
            s.style.animationDuration = (6 + Math.random() * 10) + 's';
            s.style.animationDelay = (Math.random() * 10) + 's';
            const sz = weightedSize(kind.ranges);
            if (kind.cls === 's-char' || kind.cls === 's-heart') {
                s.style.fontSize = sz + 'px';
                s.style.color = kind.cls === 's-char'
                    ? colors[Math.floor(Math.random() * colors.length)]
                    : 'rgba(244, 140, 170, 0.55)';
            } else {
                s.style.width = sz + 'px';
                s.style.height = sz + 'px';
            }
            DOM.homeBg.appendChild(s);
        }

        // 4. 糖块碎屑 —— 5×6 网格 30 个点，尺寸更丰富
        const chipPositions = [...gridJitter(5, 6, 15)];
        for (let i = 0; i < chipPositions.length; i++) {
            const c = document.createElement('div');
            c.className = 'home-chip';
            const size = weightedSize([[6, 9, 3], [10, 16, 5], [18, 24, 2]]);
            c.style.width = size + 'px';
            c.style.height = size + 'px';
            c.style.left = chipPositions[i].left + '%';
            c.style.top = chipPositions[i].top + '%';
            c.style.background = colors[Math.floor(Math.random() * colors.length)];
            c.style.animationDuration = (3 + Math.random() * 3) + 's';
            c.style.animationDelay = (Math.random() * 3) + 's';
            c.style.setProperty('--rot-start', (Math.random() * 360) + 'deg');
            DOM.homeBg.appendChild(c);
        }

        // 5. 螺旋糖棒 —— 2×3 网格 6 个点，大尺寸
        const swirlPositions = [...gridJitter(2, 3, 18)];
        for (let i = 0; i < swirlPositions.length; i++) {
            const w = document.createElement('div');
            w.className = 'home-swirl';
            const size = weightedSize([[45, 60, 3], [65, 85, 5], [90, 120, 2]]);
            const c1 = colors[Math.floor(Math.random() * colors.length)];
            let c2 = colors[Math.floor(Math.random() * colors.length)];
            while (c2 === c1) c2 = colors[Math.floor(Math.random() * colors.length)];
            w.style.width = size + 'px';
            w.style.height = size + 'px';
            w.style.left = swirlPositions[i].left + '%';
            w.style.top = swirlPositions[i].top + '%';
            w.style.background = `conic-gradient(${c1}, ${c2}, ${c1}, ${c2}, ${c1})`;
            w.style.animationDuration = (14 + Math.random() * 14) + 's';
            w.style.animationDelay = (Math.random() * 6) + 's';
            DOM.homeBg.appendChild(w);
        }

        // 6. 糖果爆炸粒子 —— 以 3×3 网格点为"爆炸源"，每个源点炸出 5-6 颗粒子
        const burstCenters = [...gridJitter(3, 3, 10)];
        burstCenters.forEach(({ left, top }) => {
            const burstCount = 5 + Math.floor(Math.random() * 3);
            for (let k = 0; k < burstCount; k++) {
                const p = document.createElement('div');
                p.className = 'home-particle';
                const size = weightedSize([[3, 5, 3], [6, 9, 5], [10, 14, 2]]);
                p.style.width = size + 'px';
                p.style.height = size + 'px';
                p.style.left = left + '%';
                p.style.top = top + '%';
                p.style.background = colors[Math.floor(Math.random() * colors.length)];
                const angle = Math.random() * Math.PI * 2;
                const dist = 40 + Math.random() * 120;
                p.style.setProperty('--px', Math.cos(angle) * dist + 'px');
                p.style.setProperty('--py', Math.sin(angle) * dist + 'px');
                p.style.animationDuration = (2.5 + Math.random() * 3) + 's';
                p.style.animationDelay = (Math.random() * 4) + 's';
                DOM.homeBg.appendChild(p);
            }
        });

        // 7. 激励语散布
        const quotes = Store.getInspirations();
        // 随机抽取 6-9 条
        const count = Math.min(quotes.length, 6 + Math.floor(Math.random() * 4));
        const shuffled = quotes.slice().sort(() => Math.random() - 0.5).slice(0, count);

        // 预定义若干位置区（左上、中上、右上、左中、右中、左下、中下、右下）
        const positions = [
            { top: '8%',  left: '5%' },
            { top: '14%', left: '55%' },
            { top: '10%', right: '4%' },
            { top: '32%', left: '3%' },
            { top: '36%', right: '5%' },
            { top: '48%', left: '8%' },
            { top: '52%', right: '12%' },
            { top: '70%', left: '12%' },
            { top: '72%', right: '6%' },
            { top: '85%', left: '30%' },
        ];

        shuffled.forEach((q, i) => {
            const span = document.createElement('div');
            span.className = 'home-quote';
            span.textContent = q;
            // 颜色洗牌后不重复分配（每种颜色在一次渲染里只出现一次）
            const shuffledColors = colors.slice().sort(() => Math.random() - 0.5);
            const color = shuffledColors[i % shuffledColors.length];
            span.style.background = color;
            span.style.color = pickTextColor(color);
            span.style.fontSize = (0.85 + Math.random() * 0.4) + 'rem';
            span.style.transform = `rotate(${(Math.random() * 6 - 3).toFixed(2)}deg)`;
            span.style.animationDelay = (Math.random() * 0.8).toFixed(2) + 's';

            const pos = positions[i % positions.length];
            span.style.top = pos.top;
            if (pos.left !== undefined) span.style.left = pos.left;
            if (pos.right !== undefined) span.style.right = pos.right;
            DOM.homeQuotes.appendChild(span);
        });
    }

    /** 基于背景色自动选择黑/白文字（简化：直接用深褐） */
    function pickTextColor(bg) {
        // 把 hex 拆成 rgb，算亮度
        const hex = bg.replace('#', '');
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const l = (r * 299 + g * 587 + b * 114) / 1000;
        return l > 180 ? '#6D4F4F' : '#FFFFFF';
    }

    function openQuoteModal() {
        renderQuoteEditList();
        DOM.quoteModal.classList.remove('hidden');
    }
    function renderQuoteEditList() {
        const quotes = Store.getInspirations();
        DOM.quoteEditList.innerHTML = '';
        quotes.forEach((q, i) => {
            const row = document.createElement('div');
            row.className = 'quote-edit-item';
            row.innerHTML = `
                <input type="text" value="${escapeHTML(q)}" data-idx="${i}">
                <button data-idx="${i}">删除</button>
            `;
            DOM.quoteEditList.appendChild(row);
        });
        DOM.quoteEditList.querySelectorAll('input').forEach(inp => {
            inp.addEventListener('change', () => {
                const idx = Number(inp.dataset.idx);
                Store.updateInspiration(idx, inp.value);
            });
        });
        DOM.quoteEditList.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.idx);
                if (confirm('删除这条？')) {
                    Store.deleteInspiration(idx);
                    renderQuoteEditList();
                }
            });
        });
    }

    // ===== 项目列表页 =====
    function renderProjectList() {
        const projects = Store.getAllProjects();
        DOM.projectGrid.innerHTML = '';
        if (!projects.length) {
            DOM.projectEmptyHint.classList.remove('hidden');
            return;
        }
        DOM.projectEmptyHint.classList.add('hidden');

        const diffMap = { easy: '简单', medium: '中等', hard: '难点' };
        projects.forEach(p => {
            const color = Store.getCandyColor(p.colorIndex);
            const s = Planner.projectStats(p);
            const days = !isFinite(s.daysLeft) ? '—' : (s.daysLeft + '天');
            const estHours = (p.tasks || []).reduce((acc, t) => acc + (t.estimatedHours || 0), 0);

            const card = document.createElement('div');
            card.className = 'project-card';
            card.dataset.projectId = p.id;
            card.style.background = color;
            card.innerHTML = `
                <div class="project-card-actions">
                    <button data-action="edit" data-project-id="${p.id}" title="改名">改名</button>
                    <button data-action="delete" data-project-id="${p.id}" title="删除" class="danger">删</button>
                </div>
                <div class="project-card-top">
                    <div class="project-card-name">${escapeHTML(p.name)}</div>
                </div>
                <div class="project-card-exam">${escapeHTML(p.examName || '未设置目标考试')}</div>
                <div class="project-card-stats">
                    <div class="project-card-stat">
                        <div class="project-card-stat-label">剩余天数</div>
                        <div class="project-card-stat-value">${days}</div>
                    </div>
                    <div class="project-card-stat">
                        <div class="project-card-stat-label">子任务</div>
                        <div class="project-card-stat-value">${p.tasks.length}</div>
                    </div>
                    <div class="project-card-stat">
                        <div class="project-card-stat-label">已打卡</div>
                        <div class="project-card-stat-value">${s.streak}天</div>
                    </div>
                </div>
                <div class="project-card-bar">
                    <div class="project-card-bar-fill" style="width:${s.percent}%"></div>
                </div>
                <div class="project-card-footer">
                    <span>截止：${p.deadline || '未设'} · ${estHours.toFixed(1)}h</span>
                    <span class="pct">${s.percent}%</span>
                </div>
            `;
            DOM.projectGrid.appendChild(card);
        });
    }

    function openNewProjectModal() {
        DOM.newProjectModal.classList.remove('hidden');
        setTimeout(() => DOM.newProjectName.focus(), 50);
    }

    // ===== 项目详情页 =====
    function renderDetailView() {
        const p = Store.getCurrentProject();
        if (!p) {
            routeTo('projects');
            return;
        }
        DOM.detailTitle.textContent = p.name;
        // 基础信息回填
        DOM.inputProjectName.value = p.name;
        DOM.inputExamName.value = p.examName || '';
        DOM.inputDeadline.value = p.deadline || '';
        DOM.inputDailyHours.value = p.dailyHours || 2;

        renderStats();
        renderProgress();
        renderCalendar();

        // 子任务列表 or 子任务详情
        if (state.taskId) {
            DOM.taskGrid.classList.add('hidden');
            DOM.emptyHint.classList.add('hidden');
            DOM.taskForm.classList.add('hidden');
            renderTaskDetailPanel();
        } else {
            DOM.detailCard.classList.add('hidden');
            renderTaskGrid();
        }
        renderReviewList();
    }

    function renderAllOnDetail() {
        if (state.view !== 'detail') return;
        renderStats();
        renderProgress();
        renderCalendar();
        if (state.taskId) renderTaskDetailPanel();
        else renderTaskGrid();
        renderReviewList();
    }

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
            DOM.warnBox.textContent = `任务量超支啦！日均需 ${Planner.fmtHours(s.dailyNeed)}，但每天只有 ${s.dailyHours}h`;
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

    function renderCalendar() {
        const p = Store.getCurrentProject();
        const merged = p ? Planner.mergeTaskCheckIns(p) : {};
        const plan = p ? Planner.buildDailyPlan(p) : {};
        const projectNotes = p && p.notes ? p.notes : {};
        const cells = Planner.buildCalendar(state.calYear, state.calMonth, merged, plan);
        DOM.calTitle.textContent = `${state.calYear}年 ${state.calMonth + 1}月`;

        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        DOM.calendarGrid.innerHTML = '';
        weekdays.forEach(w => {
            const l = document.createElement('div');
            l.className = 'cal-day-label';
            l.textContent = w;
            DOM.calendarGrid.appendChild(l);
        });
        cells.forEach(c => {
            const el = document.createElement('div');
            el.dataset.key = c.key;
            if (c.empty) {
                el.className = 'cal-day cal-empty';
            } else {
                el.className = 'cal-day';
                el.textContent = c.date;
                if (c.isToday) el.classList.add('cal-today');
                if (c.isDone) el.classList.add('cal-done');
                else if (c.isPlan) el.classList.add('cal-plan');
                if (projectNotes[c.key]) el.classList.add('has-note');
                if (c.isPlan && !c.isDone) {
                    const dot = document.createElement('i');
                    dot.className = 'dot-indicator';
                    el.appendChild(dot);
                }
            }
            DOM.calendarGrid.appendChild(el);
        });
        // 便签贴纸板
        renderProjectNoteBoard();
    }

    function renderTaskGrid() {
        const p = Store.getCurrentProject();
        DOM.taskGrid.innerHTML = '';
        if (!p || !p.tasks.length) {
            DOM.emptyHint.classList.remove('hidden');
            return;
        }
        DOM.emptyHint.classList.add('hidden');
        DOM.taskGrid.classList.remove('hidden');

        const diffMap = { easy: '简单', medium: '中等', hard: '难点' };
        p.tasks.forEach(t => {
            const candy = Store.getCandyColor(t.colorIndex);
            const est = t.estimatedHours || 0;
            const checkDays = Object.keys(t.checkIns || {}).length;
            const perDay = est > 0 ? Math.max(est / 7, 0.1) : 0;
            const doneHours = Math.min(est, checkDays * perDay);
            const percent = est > 0 ? Math.round((doneHours / est) * 100) : 0;
            const isDone = percent >= 100 || t.done;

            const card = document.createElement('div');
            card.className = 'task-card' + (isDone ? ' task-done' : '');
            card.dataset.taskId = t.id;
            card.style.background = candy;
            card.innerHTML = `
                <div class="task-card-top">
                    <span class="task-difficulty-chip ${t.difficulty}">${diffMap[t.difficulty] || t.difficulty}</span>
                    <div class="task-card-check ${isDone ? 'checked' : ''}" data-action="toggle" data-task-id="${t.id}" title="标记完成">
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
                    <button data-action="delete" data-task-id="${t.id}" title="删除">删除</button>
                </div>
            `;
            DOM.taskGrid.appendChild(card);
        });
    }

    // ===== 子任务专属详情 =====
    function renderTaskDetailPanel() {
        const p = Store.getCurrentProject();
        const t = p && p.tasks.find(x => x.id === state.taskId);
        if (!t) {
            state.taskId = null;
            DOM.detailCard.classList.add('hidden');
            return;
        }
        DOM.detailCard.classList.remove('hidden');
        DOM.taskGrid.classList.add('hidden');

        // 头部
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

        // 每日排布
        const plan = Planner.buildTaskDailyPlan(p, t);
        DOM.detailDailyPlan.innerHTML = '';
        if (plan.length === 0) {
            DOM.detailDailyPlan.innerHTML = '<div class="daily-plan-empty">请先填写截止日期和每日时长～</div>';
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
        DOM.detCalTitle.textContent = `${state.detCalYear}年 ${state.detCalMonth + 1}月`;
        const cells = Planner.buildCalendar(state.detCalYear, state.detCalMonth, t.checkIns, null);
        DOM.detailCalendarGrid.innerHTML = '';
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        weekdays.forEach(w => {
            const l = document.createElement('div');
            l.className = 'cal-day-label';
            l.textContent = w;
            DOM.detailCalendarGrid.appendChild(l);
        });
        cells.forEach(c => {
            const el = document.createElement('div');
            el.dataset.key = c.key;
            if (c.empty) {
                el.className = 'cal-day cal-empty';
            } else {
                el.className = 'cal-day';
                el.textContent = c.date;
                if (c.isToday) el.classList.add('cal-today');
                if (c.isDone) el.classList.add('cal-done');
                if (t.dailyNotes && t.dailyNotes[c.key]) el.classList.add('has-note');
                el.title = c.isDone ? '已打卡 · 点击编辑便签' : '点击打卡并写便签';
            }
            DOM.detailCalendarGrid.appendChild(el);
        });

        // 详情统计
        const ts = Planner.taskStats(p, t.id);
        DOM.detailStats.innerHTML = `
            <div class="detail-stat"><div class="detail-stat-label">预估时长</div><div class="detail-stat-value">${ts.est.toFixed(1)}h</div></div>
            <div class="detail-stat"><div class="detail-stat-label">已折算</div><div class="detail-stat-value">${ts.doneHours.toFixed(1)}h</div></div>
            <div class="detail-stat"><div class="detail-stat-label">打卡天数</div><div class="detail-stat-value">${ts.checkDays} 天</div></div>
            <div class="detail-stat"><div class="detail-stat-label">连续打卡</div><div class="detail-stat-value">${ts.streak} 天</div></div>
        `;
    }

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
                <div class="project-card-name" style="font-size:1rem;">${escapeHTML(r.taskName)}</div>
                <div class="project-card-exam">上次完成：${r.lastDate}</div>
                <span class="review-mark">${r.label}</span>
            `;
            DOM.reviewList.appendChild(item);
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
        renderAllOnDetail();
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

    // ===== 通用 =====
    function handleClearAll() {
        if (!confirm('⚠ 这会清空所有项目、任务、打卡、激励语，无法恢复！确定继续吗？')) return;
        if (!confirm('最后确认：真的要清空全部数据吗？')) return;
        Store.clearAll();
        location.reload();
    }

    // ===== 便签弹窗 =====
    function openNoteModal(mode, date, taskId) {
        noteState.open = true;
        noteState.mode = mode;
        noteState.date = date;
        noteState.taskId = taskId;

        // 自动把这天打卡（便签 = 打卡）
        if (mode === 'task' && taskId) {
            // 打/不打？ 便签保存时自动把这天标记为打卡，这里确保 checkIns[date] = true
            const p = Store.getCurrentProject();
            const t = p && p.tasks.find(x => x.id === taskId);
            if (t) {
                if (!t.checkIns) t.checkIns = {};
                t.checkIns[date] = true;
                // 同时把项目级便签"项目总打卡"里也补上这个日期（合并后项目全局也显示这一天有打卡）
                Store.save(Store.ensureLoaded());
            }
        }

        // 读取现有便签（若有）
        let existingText = '';
        if (mode === 'project') {
            existingText = Store.getProjectNote(date);
            DOM.noteContext.textContent = '项目便签';
        } else {
            existingText = Store.getTaskNote(taskId, date);
            const p = Store.getCurrentProject();
            const t = p && p.tasks.find(x => x.id === taskId);
            DOM.noteContext.textContent = '任务便签 · ' + (t ? t.name : '');
        }

        // 日期标签美化
        const d = new Date(date + 'T00:00:00');
        const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        DOM.noteDateLabel.textContent = `${date}  ${weekNames[d.getDay()]}`;

        DOM.noteTextarea.value = existingText;
        DOM.noteModal.classList.remove('hidden');
        // 滚动 textarea 到顶部
        setTimeout(() => {
            DOM.noteTextarea.focus();
            DOM.noteTextarea.scrollTop = 0;
        }, 50);
    }

    function saveCurrentNote() {
        const text = DOM.noteTextarea.value;
        if (noteState.mode === 'project') {
            Store.setProjectNote(noteState.date, text);
        } else {
            Store.setTaskNote(noteState.taskId, noteState.date, text);
        }
        closeNoteModal();
        // 刷新
        if (state.view === 'detail') {
            renderAllOnDetail();
        }
        showToast(text.trim() ? '便签已保存' : '已清空便签');
    }

    function deleteCurrentNote() {
        if (!confirm('确定清空这条便签吗？')) return;
        if (noteState.mode === 'project') {
            Store.setProjectNote(noteState.date, '');
        } else {
            Store.setTaskNote(noteState.taskId, noteState.date, '');
        }
        closeNoteModal();
        if (state.view === 'detail') renderAllOnDetail();
        showToast('已清空');
    }

    function closeNoteModal() {
        DOM.noteModal.classList.add('hidden');
        noteState.open = false;
    }

    // ===== 项目级便签贴纸板（渲染当月便签） =====
    function renderProjectNoteBoard() {
        const p = Store.getCurrentProject();
        if (!p || !p.notes) { DOM.projectNoteBoard.classList.add('hidden'); return; }

        // 过滤当月的便签
        const year = state.calYear;
        const month = state.calMonth;
        const inMonth = [];
        Object.keys(p.notes).forEach(date => {
            const d = new Date(date + 'T00:00:00');
            if (d.getFullYear() === year && d.getMonth() === month) {
                inMonth.push({ date, text: p.notes[date], sortKey: d.getTime() });
            }
        });
        inMonth.sort((a, b) => a.sortKey - b.sortKey);

        if (!inMonth.length) {
            DOM.projectNoteBoard.classList.add('hidden');
            return;
        }
        DOM.projectNoteBoard.classList.remove('hidden');

        // 6 种柔和便签纸色
        const PAPER_COLORS = ['#FFF9D9', '#FFE9E9', '#E9F3FF', '#E9FFE9', '#F3E9FF', '#FFE9F3'];

        DOM.projectNoteBoard.innerHTML = `
            <div class="note-board-title">📌 本月便签（${inMonth.length} 张）</div>
            <div class="note-board-wrapper"></div>
        `;
        const wrapper = DOM.projectNoteBoard.querySelector('.note-board-wrapper');

        inMonth.forEach((item, idx) => {
            const paperColor = PAPER_COLORS[idx % PAPER_COLORS.length];
            const rotate = (Math.random() * 6 - 3).toFixed(2);
            const div = document.createElement('div');
            div.className = 'sticky-note';
            div.style.background = paperColor;
            div.style.transform = `rotate(${rotate}deg)`;
            div.innerHTML = `
                <div class="sn-tape"></div>
                <div class="sn-date">${item.date.slice(5)}</div>
                <div class="sn-text"></div>
            `;
            // text 用 textContent 确保安全
            div.querySelector('.sn-text').textContent = item.text;
            div.addEventListener('click', () => {
                openNoteModal('project', item.date, null);
            });
            wrapper.appendChild(div);
        });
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

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
