/**
 * Store - 数据持久化层 v2
 * 使用 localStorage 自动保存所有数据
 * 任务支持独立打卡、独立糖果色
 * 从 v1 旧数据自动迁移升级
 */

const Store = (function () {
    const LS_KEY_V1 = 'review_planner_data_v1';
    const LS_KEY = 'review_planner_data_v2';

    // 8 个柔和马卡龙糖果色，循环分配给任务
    const CANDY_COLORS = [
        '#FFC9D9', // 草莓奶昔粉
        '#FFE0B5', // 蜜桃奶橙
        '#FFF0A8', // 柠檬奶油黄
        '#C8EDD5', // 薄荷奶油绿
        '#B8DCF0', // 云朵天空蓝
        '#D4C4F5', // 薰衣草奶油紫
        '#FFD6C0', // 桃子奶橘
        '#C9F0E8'  // 青柠奶油
    ];

    /** 获取今天日期字符串 YYYY-MM-DD */
    function todayStr() {
        const d = new Date();
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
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
            deadline: '',   // YYYY-MM-DD
            dailyHours: 2,
            tasks: [],
            createdAt: Date.now()
        };
    }

    /** 默认任务结构 */
    function defaultTask(name, hours, difficulty, note, colorIndex) {
        return {
            id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            name: name || '',
            estimatedHours: hours || 1,
            difficulty: difficulty || 'medium',
            note: note || '',
            colorIndex: typeof colorIndex === 'number' ? colorIndex : 0,
            done: false,
            completedHours: 0,
            checkIns: {}  // 每个任务独立打卡 { 'YYYY-MM-DD': true }
        };
    }

    /** 从 v1 旧数据迁移升级 */
    function migrateFromV1(rawV1) {
        try {
            const v1 = typeof rawV1 === 'string' ? JSON.parse(rawV1) : rawV1;
            const data = defaultData();
            data.currentProjectId = v1.currentProjectId || null;
            (v1.projects || []).forEach(p => {
                // 项目级全局打卡（v1 格式），作为每个任务 checkIns 的兜底基础
                const legacyGlobalCheckIns = p.checkIns || {};
                const np = {
                    id: p.id,
                    name: p.name || '新项目',
                    examName: p.examName || '',
                    deadline: p.deadline || '',
                    dailyHours: p.dailyHours || 2,
                    tasks: (p.tasks || []).map((t, idx) => {
                        // 优先用 t.history 里的日期作为该任务打卡
                        const fromHistory = (t.history || []).reduce((acc, h) => {
                            if (h && h.date) acc[h.date] = true;
                            return acc;
                        }, {});
                        // 如果 history 没数据，就用项目级全局打卡兜底（保持旧用户升级后连续打卡天数不丢失）
                        const taskCheckIns = Object.keys(fromHistory).length > 0
                            ? fromHistory
                            : { ...legacyGlobalCheckIns };
                        return {
                            id: t.id,
                            name: t.name || '',
                            estimatedHours: t.estimatedHours || 1,
                            difficulty: t.difficulty || 'medium',
                            note: t.note || '',
                            colorIndex: idx % CANDY_COLORS.length,
                            done: !!t.done,
                            completedHours: t.completedHours || 0,
                            checkIns: taskCheckIns
                        };
                    }),
                    createdAt: p.createdAt || Date.now()
                };
                data.projects.push(np);
            });
            return data;
        } catch (e) {
            console.error('migrateFromV1 error:', e);
            return defaultData();
        }
    }

    /** 读取全部数据 */
    function load() {
        try {
            // 优先读取 v2
            let raw = localStorage.getItem(LS_KEY);
            if (!raw) {
                // 尝试从 v1 迁移
                const rawV1 = localStorage.getItem(LS_KEY_V1);
                if (rawV1) {
                    const data = migrateFromV1(rawV1);
                    save(data);
                    return data;
                }
                // 全新初始化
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
            // 兼容老版本无 colorIndex / checkIns 的任务
            data.projects.forEach(p => {
                (p.tasks || []).forEach((t, idx) => {
                    if (typeof t.colorIndex !== 'number') t.colorIndex = idx % CANDY_COLORS.length;
                    if (!t.checkIns) t.checkIns = {};
                });
            });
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

    /** 全局数据引用 */
    let _data = null;
    function ensureLoaded() {
        if (!_data) _data = load();
        return _data;
    }

    // ====== 项目级 ======
    function getCurrentProject() {
        const data = ensureLoaded();
        return data.projects.find(p => p.id === data.currentProjectId) || null;
    }
    function getAllProjects() {
        return ensureLoaded().projects.slice();
    }
    function switchProject(id) {
        const data = ensureLoaded();
        if (data.projects.some(p => p.id === id)) {
            data.currentProjectId = id;
            save(data);
        }
    }
    function createProject(name) {
        const data = ensureLoaded();
        const p = defaultProject(name);
        data.projects.push(p);
        data.currentProjectId = p.id;
        save(data);
        return p;
    }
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
    function updateProjectInfo(patch) {
        const p = getCurrentProject();
        if (!p) return;
        if (patch.examName !== undefined) p.examName = patch.examName;
        if (patch.deadline !== undefined) p.deadline = patch.deadline;
        if (patch.dailyHours !== undefined) p.dailyHours = Number(patch.dailyHours) || 0;
        save(ensureLoaded());
    }

    // ====== 任务级 ======
    function addTask(name, hours, difficulty, note) {
        const p = getCurrentProject();
        if (!p) return null;
        const colorIndex = p.tasks.length % CANDY_COLORS.length;
        const t = defaultTask(name, hours, difficulty, note, colorIndex);
        p.tasks.push(t);
        save(ensureLoaded());
        return t;
    }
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
    function deleteTask(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        p.tasks = p.tasks.filter(t => t.id !== taskId);
        save(ensureLoaded());
    }

    /** 切换任务完成状态（整体勾完） */
    function toggleTaskDone(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        t.done = !t.done;
        if (t.done) {
            t.completedHours = t.estimatedHours;
            // 同时把今天也打卡
            t.checkIns[todayStr()] = true;
        }
        save(ensureLoaded());
    }

    /** 切换任务某一天的打卡 */
    function toggleTaskCheckIn(taskId, dateStr) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        if (!t.checkIns) t.checkIns = {};
        if (t.checkIns[dateStr]) {
            delete t.checkIns[dateStr];
        } else {
            t.checkIns[dateStr] = true;
        }
        // 重新计算 completedHours = 打卡天数 * (estimatedHours / 剩余天数规划)
        // 为简化，completedHours = 打卡天数 * (estimatedHours / 7) 兜底
        save(ensureLoaded());
    }

    /** 重置单个任务的打卡记录 */
    function resetTaskCheckIns(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        t.checkIns = {};
        t.done = false;
        t.completedHours = 0;
        save(ensureLoaded());
    }

    /** 重置当前项目所有任务的打卡 */
    function resetProjectProgress() {
        const p = getCurrentProject();
        if (!p) return;
        p.tasks.forEach(t => {
            t.checkIns = {};
            t.done = false;
            t.completedHours = 0;
        });
        save(ensureLoaded());
    }

    /** 清空全部数据 */
    function clearAll() {
        localStorage.removeItem(LS_KEY);
        localStorage.removeItem(LS_KEY_V1);
        _data = null;
    }

    /** 导出 JSON 字符串 */
    function exportJSON() {
        return JSON.stringify(ensureLoaded(), null, 2);
    }

    /** 取糖果色（按任务 colorIndex） */
    function getCandyColor(colorIndex) {
        return CANDY_COLORS[colorIndex % CANDY_COLORS.length];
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
        deleteTask,
        toggleTaskDone,
        toggleTaskCheckIn,
        resetTaskCheckIns,
        resetProjectProgress,
        clearAll,
        exportJSON,
        getCandyColor,
        todayStr
    };
})();
