/**
 * Planner - 自动规划与计算服务 v2
 * 支持每个任务独立打卡、独立每日排布
 */

const Planner = (function () {

    /** 计算剩余天数（不含今天） */
    function daysLeft(deadlineStr) {
        if (!deadlineStr) return Infinity;
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const end = new Date(deadlineStr);
        end.setHours(0, 0, 0, 0);
        const diff = end.getTime() - now.getTime();
        return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }

    /** 格式化小时数 */
    function fmtHours(h) {
        if (!isFinite(h)) return '--';
        if (h <= 0) return '0h';
        if (h < 1) return Math.round(h * 60) + '分';
        return h.toFixed(1) + 'h';
    }

    /** 日期转 YYYY-MM-DD */
    function dateKey(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    /**
     * 把所有任务的 checkIns 合并成一个"项目全局打卡"对象
     * 任何一个任务在某日打卡，就算项目全局在该日打卡
     */
    function mergeTaskCheckIns(project) {
        const merged = {};
        (project.tasks || []).forEach(t => {
            Object.keys(t.checkIns || {}).forEach(k => {
                merged[k] = true;
            });
        });
        // 项目级 notes 里的日期也视为"有学习记录"
        Object.keys((project && project.notes) || {}).forEach(k => {
            merged[k] = true;
        });
        // 打卡时填写的实际学习时长同样算作打卡
        Object.keys((project && project.progressLog) || {}).forEach(k => {
            merged[k] = true;
        });
        return merged;
    }

    /** 计算连续打卡天数（含今天，如果今天还没打卡则从昨天算起） */
    function calcStreak(checkIns) {
        if (!checkIns || Object.keys(checkIns).length === 0) return 0;
        let streak = 0;
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        const todayKey = dateKey(d);
        if (!checkIns[todayKey]) {
            d.setDate(d.getDate() - 1);
        }
        while (true) {
            const key = dateKey(d);
            if (checkIns[key]) {
                streak++;
                d.setDate(d.getDate() - 1);
            } else {
                break;
            }
        }
        return streak;
    }

    // ====== 项目级统计 ======
    // 进度口径（全部来自真实记录，不做任何按天数/预估的自动折算）：
    //   完成百分比 = 已勾选完成的待办 / 待办总数
    //   累计学习   = 打卡时手动填写的实际学习时长之和
    function projectStats(project) {
        if (!project) return null;
        const tasks = project.tasks || [];
        const todos = project.todos || [];

        const totalTodos = todos.length;
        const doneTodos = todos.filter(t => t.done).length;
        const remainTodos = totalTodos - doneTodos;

        // 实际学习时长累计
        let doneHours = 0;
        const progressLog = project.progressLog || {};
        Object.keys(progressLog).forEach(k => {
            const h = Number(progressLog[k]);
            if (isFinite(h) && h > 0) doneHours += h;
        });

        // 逾期未完成待办
        const todayKey = dateKey(new Date());
        const overdueTodos = todos.filter(t => !t.done && t.due && t.due < todayKey).length;

        const days = daysLeft(project.deadline);
        const dailyHours = Number(project.dailyHours) || 0;

        // 预计总学习时长（固定分母：创建日→截止日 总天数 × 每日时长，不随"今天"变化）
        let plannedHours = 0;
        if (project.deadline && project.createdAt && dailyHours > 0) {
            const created = new Date(project.createdAt);
            const dl = new Date(project.deadline + 'T00:00:00');
            if (isFinite(created.getTime()) && isFinite(dl.getTime())) {
                const totalDays = Math.max(1, Math.round((dl - created) / 86400000));
                plannedHours = totalDays * dailyHours;
            }
        }
        const studyRate = plannedHours > 0 ? Math.min(100, (doneHours / plannedHours) * 100) : null;
        const todoRate = totalTodos > 0 ? (doneTodos / totalTodos) * 100 : null;

        // 完成率 = 学习投入 60% + 待办完成 40%（打卡学习稳步推动，不学不涨，也不会暴涨）
        let percent;
        if (studyRate !== null && todoRate !== null) {
            percent = Math.round(studyRate * 0.6 + todoRate * 0.4);
        } else if (studyRate !== null) {
            percent = Math.round(studyRate);
        } else if (todoRate !== null) {
            percent = Math.round(todoRate);
        } else {
            percent = 0;
        }
        // 待办全部完成 → 任务即完成，直接 100%（与剩余天数无关）
        if (totalTodos > 0 && doneTodos === totalTodos) percent = 100;
        const merged = mergeTaskCheckIns(project);
        const streak = calcStreak(merged);

        return {
            totalTodos, doneTodos, remainTodos, overdueTodos,
            doneHours, plannedHours, studyRate, todoRate,
            daysLeft: days, dailyHours,
            percent, streak,
            doneCount: doneTodos, taskCount: totalTodos,
            globalCheckIns: merged,
            hasTasks: tasks.length > 0
        };
    }

    // ====== 单任务统计 ======
    function taskStats(project, taskId) {
        if (!project) return null;
        const t = (project.tasks || []).find(x => x.id === taskId);
        if (!t) return null;
        const est = t.estimatedHours || 0;
        const checkDays = Object.keys(t.checkIns || {}).length;
        // 不再按打卡天数自动折算完成度，只认手动标记完成
        const percent = t.done ? 100 : 0;
        const doneHours = 0;
        const streak = calcStreak(t.checkIns || {});
        return {
            task: t,
            est, doneHours, remainHours: est,
            checkDays, percent, streak,
            perDayHours: 0
        };
    }

    // ====== 生成日历数据 ======
    function buildCalendar(year, month /* 0-11 */, checkIns, taskPlans) {
        const firstDay = new Date(year, month, 1);
        const firstWeekday = firstDay.getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const cells = [];
        for (let i = 0; i < firstWeekday; i++) cells.push({ empty: true });
        const today = dateKey(new Date());
        for (let d = 1; d <= daysInMonth; d++) {
            const key = dateKey(new Date(year, month, d));
            cells.push({
                empty: false, date: d, key, month, year,
                isToday: key === today,
                isPlan: !!(taskPlans && taskPlans[key]),
                isDone: !!(checkIns && checkIns[key])
            });
        }
        return cells;
    }

    // ====== 项目级每日任务规划（所有任务合并到每一天） ======
    function buildDailyPlan(project) {
        const tasks = (project.tasks || []).filter(t => !t.done);
        const days = daysLeft(project.deadline);
        const dailyHours = Number(project.dailyHours) || 0;
        const plan = {};
        if (!tasks.length || !isFinite(days) || days <= 0 || dailyHours <= 0) return plan;

        const totalSlots = days;
        const taskShare = {};
        tasks.forEach(t => { taskShare[t.id] = (t.estimatedHours || 0) / totalSlots; });

        const startDate = new Date();
        startDate.setDate(startDate.getDate() + 1);
        startDate.setHours(0, 0, 0, 0);

        for (let i = 0; i < Math.min(days, 30); i++) {
            const d = new Date(startDate);
            d.setDate(startDate.getDate() + i);
            const key = dateKey(d);
            const dayTasks = [];
            let acc = 0;
            tasks.forEach(t => {
                if (acc + taskShare[t.id] <= dailyHours * 1.01) {
                    dayTasks.push({ id: t.id, name: t.name, hours: taskShare[t.id] });
                    acc += taskShare[t.id];
                }
            });
            if (dayTasks.length) plan[key] = dayTasks;
        }
        return plan;
    }

    // ====== 单任务专属每日排布（详情面板用） ======
    // 返回 [{ date, label, hours, completed, isFuture, isPast, isToday }]
    function buildTaskDailyPlan(project, task) {
        if (!project || !task) return [];
        const days = daysLeft(project.deadline);
        const startDate = new Date();
        startDate.setDate(startDate.getDate() + 1);
        startDate.setHours(0, 0, 0, 0);
        const todayKey = dateKey(new Date());
        const results = [];
        const est = task.estimatedHours || 0;

        // 任务专属：从明天到截止日均匀拆分
        const totalSpan = Math.max(1, days);
        const perDay = est / totalSpan;
        // 同时考虑：已经过的日期也算"应该安排但没打卡"的
        const pCheckDays = Object.keys(task.checkIns || {}).length;
        const perDayReal = est > 0 ? Math.max(est / 7, 0.1) : 0;

        // 过去 7 天 + 今天 + 未来规划（总 14 天窗口）
        for (let i = -7; i < Math.min(days, 14); i++) {
            const d = new Date(startDate);
            d.setDate(startDate.getDate() + i);
            const key = dateKey(d);
            const isToday = key === todayKey;
            const completed = !!(task.checkIns && task.checkIns[key]);
            const label = (() => {
                if (isToday) return '今天';
                if (i < -1) return `${-i} 天前`;
                if (i === -1) return '昨天';
                if (i === 0) return '明天';
                if (i === 1) return '后天';
                return `${i} 天后`;
            })();
            results.push({
                date: key, label,
                hours: perDay > 0 ? perDay : perDayReal,
                completed,
                isToday,
                isPast: i < 0,
                isFuture: i > 0
            });
        }
        return results;
    }

    // ====== 难点任务复盘日期（已完成的 hard 任务，按 1/3/7 天间隔提醒） ======
    function reviewCandidates(project) {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const intervals = [1, 3, 7];
        const list = [];
        (project.tasks || []).forEach(t => {
            if (t.difficulty !== 'hard' || !t.done) return;
            // 找最近一次打卡日期
            let lastDate = null;
            Object.keys(t.checkIns || {}).forEach(k => {
                if (!lastDate || k > lastDate) lastDate = k;
            });
            if (!lastDate) return;
            intervals.forEach(interval => {
                const planned = new Date(lastDate);
                planned.setDate(planned.getDate() + interval);
                planned.setHours(0, 0, 0, 0);
                const diffDays = Math.round((planned.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                if (diffDays === 0) {
                    list.push({
                        taskId: t.id, taskName: t.name,
                        interval, lastDate, label: `${interval}天复盘 · 今天`
                    });
                }
            });
        });
        return list;
    }

    // ====== 生成纯文本导出 ======
    function exportText(project, stats) {
        if (!project) return '';
        const lines = [];
        lines.push(`📚 复习计划：${project.name}`);
        lines.push(`考试/目标：${project.examName || '未填'}`);
        lines.push(`截止日期：${project.deadline || '未填'}`);
        lines.push(`每日可用：${project.dailyHours} 小时`);
        lines.push('');
        if (stats) {
            lines.push(`--- 进度概览 ---`);
            lines.push(`总进度：${stats.percent}%（待办 ${stats.doneTodos} / ${stats.totalTodos}）`);
            lines.push(`剩余天数：${stats.daysLeft === Infinity ? '未设截止' : stats.daysLeft + '天'}`);
            lines.push(`累计学习：${fmtHours(stats.doneHours)}（打卡实时累计）`);
            lines.push(`剩余待办：${stats.remainTodos} 条`);
            lines.push(`连续打卡：${stats.streak} 天`);
            lines.push('');
        }
        const todos = project.todos || [];
        if (todos.length) {
            lines.push(`--- 待办清单 ---`);
            todos.forEach((td, i) => {
                lines.push(`${i + 1}. ${td.done ? '✓' : '○'} ${td.text}${td.due ? '  截止 ' + td.due : ''}`);
            });
            lines.push('');
        }
        lines.push(`--- 任务列表 ---`);
        (project.tasks || []).forEach((t, i) => {
            const status = t.done ? '✓' : '○';
            const diffMap = { easy: '简单', medium: '中等', hard: '难点' };
            const checkDays = Object.keys(t.checkIns || {}).length;
            lines.push(`${i + 1}. ${status} ${t.name}  [${diffMap[t.difficulty] || t.difficulty}]  预估 ${t.estimatedHours}h  打卡 ${checkDays}天`);
            if (t.note) lines.push(`   备注：${t.note}`);
        });
        lines.push('');
        lines.push('导出时间：' + new Date().toLocaleString('zh-CN'));
        return lines.join('\n');
    }

    return {
        daysLeft, fmtHours, dateKey,
        calcStreak, mergeTaskCheckIns,
        projectStats, taskStats,
        buildCalendar, buildDailyPlan, buildTaskDailyPlan,
        reviewCandidates, exportText
    };
})();
