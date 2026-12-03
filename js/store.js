/**
 * Store - 数据持久化层
 * 使用 localStorage 自动保存所有数据
 * 任何数据变更立即写入，无需手动保存
 */

const Store = (function () {
    const LS_KEY = 'review_planner_data_v1';

    /** 获取今天日期字符串 YYYY-MM-DD */
    function todayStr() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    /** 获取指定天数前的日期字符串 */
    function daysAgoStr(n) {
        const d = new Date();
        d.setDate(d.getDate() - n);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    /** 默认数据结构 */
    function defaultData() {
        return {
            currentProjectId: null,
            projects: []
        };
    }

    /** 默认项目结构 */
    function defaultProject(name) {
        return {
            id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            name: name || '新项目',
            examName: '',
            deadline: '',          // YYYY-MM-DD
            dailyHours: 2,
            tasks: [],
            checkIns: {},          // { 'YYYY-MM-DD': true } 打卡日期
            createdAt: Date.now()
        };
    }

    /** 默认任务结构 */
    function defaultTask(name, hours, difficulty, note) {
        return {
            id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            name: name || '',
            estimatedHours: hours || 1,
            difficulty: difficulty || 'medium',   // easy | medium | hard
            note: note || '',
            done: false,
            completedHours: 0,      // 已完成时长（小时）
            history: []             // 完成记录 [{ date, minutes }]
        };
    }

    /** 读取全部数据 */
    function load() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            if (!raw) {
                const data = defaultData();
                const demo = defaultProject('示例项目');
                demo.examName = '我的目标考试';
                data.projects.push(demo);
                data.currentProjectId = demo.id;
                save(data);
                return data;
            }
            const data = JSON.parse(raw);
            // 兼容校验
            if (!data.projects) data.projects = [];
            if (!data.currentProjectId && data.projects.length > 0) {
                data.currentProjectId = data.projects[0].id;
            }
            return data;
        } catch (e) {
            console.error('Store load error:', e);
            return defaultData();
        }
    }

    /** 写入全部数据 */
    function save(data) {
        try {
            localStorage.setItem(LS_KEY, JSON.stringify(data));
        } catch (e) {
            console.error('Store save error:', e);
        }
    }

    /** 全局数据引用（每次修改后都要 save） */
    let _data = null;

    function ensureLoaded() {
        if (!_data) _data = load();
        return _data;
    }

    /** 获取当前项目 */
    function getCurrentProject() {
        const data = ensureLoaded();
        return data.projects.find(p => p.id === data.currentProjectId) || null;
    }

    /** 获取全部项目 */
    function getAllProjects() {
        const data = ensureLoaded();
        return data.projects.slice();
    }

    /** 切换当前项目 */
    function switchProject(id) {
        const data = ensureLoaded();
        if (data.projects.some(p => p.id === id)) {
            data.currentProjectId = id;
            save(data);
        }
    }

    /** 新建项目 */
    function createProject(name) {
        const data = ensureLoaded();
        const p = defaultProject(name);
        data.projects.push(p);
        data.currentProjectId = p.id;
        save(data);
        return p;
    }

    /** 删除项目 */
    function deleteProject(id) {
        const data = ensureLoaded();
        const idx = data.projects.findIndex(p => p.id === id);
        if (idx === -1) return false;
        data.projects.splice(idx, 1);
        if (data.currentProjectId === id) {
            data.currentProjectId = data.projects.length > 0 ? data.projects[0].id : null;
        }
        save(data);
        return true;
    }

    /** 更新项目基础信息 */
    function updateProjectInfo(patch) {
        const p = getCurrentProject();
        if (!p) return;
        if (patch.examName !== undefined) p.examName = patch.examName;
        if (patch.deadline !== undefined) p.deadline = patch.deadline;
        if (patch.dailyHours !== undefined) p.dailyHours = Number(patch.dailyHours) || 0;
        save(ensureLoaded());
    }

    /** 添加任务 */
    function addTask(name, hours, difficulty, note) {
        const p = getCurrentProject();
        if (!p) return null;
        const t = defaultTask(name, hours, difficulty, note);
        p.tasks.push(t);
        save(ensureLoaded());
        return t;
    }

    /** 更新任务 */
    function updateTask(taskId, patch) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        if (patch.name !== undefined) t.name = patch.name;
        if (patch.estimatedHours !== undefined) t.estimatedHours = Number(patch.estimatedHours) || 0;
        if (patch.difficulty !== undefined) t.difficulty = patch.difficulty;
        if (patch.note !== undefined) t.note = patch.note;
        save(ensureLoaded());
    }

    /** 切换任务完成状态 */
    function toggleTaskDone(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        t.done = !t.done;
        if (t.done) {
            // 标记完成时，将剩余时长也计入
            t.completedHours = t.estimatedHours;
        }
        save(ensureLoaded());
    }

    /** 删除任务 */
    function deleteTask(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        p.tasks = p.tasks.filter(t => t.id !== taskId);
        save(ensureLoaded());
    }

    /** 给任务追加完成时长（番茄计时结束时调用） */
    function addTaskProgress(taskId, minutes) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        const hours = minutes / 60;
        t.completedHours = Math.min(t.estimatedHours, t.completedHours + hours);
        t.history.push({ date: todayStr(), minutes: minutes });
        if (t.completedHours >= t.estimatedHours && t.estimatedHours > 0) {
            t.done = true;
        }
        // 同时打卡今天
        p.checkIns[todayStr()] = true;
        save(ensureLoaded());
    }

    /** 手动打卡今天 */
    function checkInToday() {
        const p = getCurrentProject();
        if (!p) return;
        p.checkIns[todayStr()] = true;
        save(ensureLoaded());
    }

    /** 重置当前项目的完成记录（保留任务结构，清零进度） */
    function resetProjectProgress() {
        const p = getCurrentProject();
        if (!p) return;
        p.tasks.forEach(t => {
            t.done = false;
            t.completedHours = 0;
            t.history = [];
        });
        p.checkIns = {};
        save(ensureLoaded());
    }

    /** 清空全部数据 */
    function clearAll() {
        localStorage.removeItem(LS_KEY);
        _data = null;
    }

    /** 导出数据为 JSON 字符串 */
    function exportJSON() {
        return JSON.stringify(ensureLoaded(), null, 2);
    }

    return {
        load,
        getCurrentProject,
        getAllProjects,
        switchProject,
        createProject,
        deleteProject,
        updateProjectInfo,
        addTask,
        updateTask,
        toggleTaskDone,
        deleteTask,
        addTaskProgress,
        checkInToday,
        resetProjectProgress,
        clearAll,
        exportJSON,
        todayStr,
        daysAgoStr
    };
})();
