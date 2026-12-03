/**
 * Planner - 自动规划与计算服务
 * 所有计算逻辑集中在此，不直接操作 DOM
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
        if (h < 1) return Math.round(h * 60) + '分';
        return h.toFixed(1) + 'h';
    }

    /** 计算项目统计 */
    function projectStats(project) {
        if (!project) return null;

        const tasks = project.tasks || [];
        let totalHours = 0;
        let doneHours = 0;
        let doneCount = 0;

        tasks.forEach(t => {
            totalHours += t.estimatedHours || 0;
            doneHours += t.completedHours || 0;
            if (t.done || (t.estimatedHours > 0 && t.completedHours >= t.estimatedHours)) {
                doneCount++;
            }
        });

        const remainHours = Math.max(0, totalHours - doneHours);
        const days = daysLeft(project.deadline);
        const dailyHours = Number(project.dailyHours) || 0;

        let dailyNeed = null;
        let overloaded = false;
        if (days > 0 && dailyHours > 0) {
            dailyNeed = remainHours / days;
            overloaded = dailyNeed > dailyHours * 1.01;  // 容差 1%
        }

        const percent = totalHours > 0 ? Math.round((doneHours / totalHours) * 100) : 0;

        // 连续打卡天数
        const streak = calcStreak(project.checkIns || {});

        return {
            totalHours,
            doneHours,
            remainHours,
            daysLeft: days,
            dailyHours,
            dailyNeed,
            overloaded,
            percent,
            doneCount,
            taskCount: tasks.length,
            streak
        };
    }

    /** 计算连续打卡天数（含今天，如果今天还没打卡则从昨天算起） */
    function calcStreak(checkIns) {
        if (!checkIns || Object.keys(checkIns).length === 0) return 0;

        let streak = 0;
        const d = new Date();
        d.setHours(0, 0, 0, 0);

        // 如果今天没打卡，从昨天开始算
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

    /** 日期转 YYYY-MM-DD */
    function dateKey(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    /** 生成日历数据：某月每天的信息 */
    function buildCalendar(year, month /* 0-11 */, checkIns, taskPlans) {
        // taskPlans 是规划的每日任务 { 'YYYY-MM-DD': [taskIds...] }
        const firstDay = new Date(year, month, 1);
        const firstWeekday = firstDay.getDay(); // 0 = 周日
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells = [];
        // 前置占位
        for (let i = 0; i < firstWeekday; i++) {
            cells.push({ empty: true });
        }
        // 每日
        const today = dateKey(new Date());
        for (let d = 1; d <= daysInMonth; d++) {
            const key = dateKey(new Date(year, month, d));
            cells.push({
                empty: false,
                date: d,
                key,
                month: month,
                year: year,
                isToday: key === today,
                isPlan: !!(taskPlans && taskPlans[key]),
                isDone: !!(checkIns && checkIns[key])
            });
        }
        return cells;
    }

    /** 生成每日任务规划（简单贪心：按每日可用时长均匀分配） */
    function buildDailyPlan(project) {
        const tasks = (project.tasks || []).filter(t => !t.done);
        const days = daysLeft(project.deadline);
        const dailyHours = Number(project.dailyHours) || 0;
        const plan = {};

        if (!tasks.length || !isFinite(days) || days <= 0 || dailyHours <= 0) {
            return plan;
        }

        const remainHours = tasks.reduce((s, t) => s + (t.estimatedHours || 0), 0);
        const totalSlots = days;
        // 每个任务每天分多少
        const taskShare = {};
        tasks.forEach(t => {
            taskShare[t.id] = (t.estimatedHours || 0) / totalSlots;
        });

        // 从明天开始规划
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

    /** 难点任务复盘日期（已完成的 hard 任务，按 1/3/7 天间隔提醒） */
    function reviewCandidates(project) {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const intervals = [1, 3, 7];
        const list = [];

        (project.tasks || []).forEach(t => {
            if (t.difficulty !== 'hard') return;
            if (!t.done) return;
            // 找最近一次完成记录
            let lastDate = null;
            if (t.history && t.history.length) {
                t.history.forEach(h => {
                    if (!lastDate || h.date > lastDate) lastDate = h.date;
                });
            }
            if (!lastDate) return;

            intervals.forEach(interval => {
                const planned = new Date(lastDate);
                planned.setDate(planned.getDate() + interval);
                planned.setHours(0, 0, 0, 0);
                const diffDays = Math.round((planned.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                if (diffDays === 0) {
                    list.push({
                        taskId: t.id,
                        taskName: t.name,
                        interval,
                        lastDate,
                        label: `${interval}天复盘 · 今天`
                    });
                }
            });
        });
        return list;
    }

    /** 生成纯文本导出 */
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
            lines.push(`总进度：${stats.percent}%（${fmtHours(stats.doneHours)} / ${fmtHours(stats.totalHours)}）`);
            lines.push(`剩余天数：${stats.daysLeft === Infinity ? '未设截止' : stats.daysLeft + '天'}`);
            lines.push(`剩余时长：${fmtHours(stats.remainHours)}`);
            if (stats.dailyNeed !== null) {
                lines.push(`日均需学：${fmtHours(stats.dailyNeed)} / 可用 ${fmtHours(stats.dailyHours)}`);
            }
            lines.push(`任务完成：${stats.doneCount} / ${stats.taskCount}`);
            lines.push(`连续打卡：${stats.streak} 天`);
            lines.push('');
        }
        lines.push(`--- 任务列表 ---`);
        (project.tasks || []).forEach((t, i) => {
            const status = t.done ? '✓' : '○';
            const diffMap = { easy: '简单', medium: '中等', hard: '难点' };
            lines.push(`${i + 1}. ${status} ${t.name}  [${diffMap[t.difficulty] || t.difficulty}]  ${t.completedHours.toFixed(1)}/${t.estimatedHours.toFixed(1)}h`);
            if (t.note) lines.push(`   备注：${t.note}`);
        });
        lines.push('');
        lines.push('导出时间：' + new Date().toLocaleString('zh-CN'));
        return lines.join('\n');
    }

    return {
        daysLeft,
        fmtHours,
        projectStats,
        calcStreak,
        dateKey,
        buildCalendar,
        buildDailyPlan,
        reviewCandidates,
        exportText
    };
})();
