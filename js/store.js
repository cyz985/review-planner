/**
 * Store - 数据持久化层 v3.1
 * 新增：默认激励语 25 条、项目级 notes（每日便签）、任务级 dailyNotes
 * 向后兼容 v1/v2/v3 自动迁移
 */

const Store = (function () {
    const LS_KEY_V1 = 'review_planner_data_v1';
    const LS_KEY_V2 = 'review_planner_data_v2';
    const LS_KEY_V3 = 'review_planner_data_v3';
    const LS_KEY = 'review_planner_data_v3_1';

    const CANDY_COLORS = [
        /* 粉橙系 */ '#FFC9D9', '#FFD6C0', '#F5C6E0', '#FFE0B5', '#FFE4A3', '#FFCBA4',
        /* 黄绿系 */ '#FFF0A8', '#E6F7B8', '#C8EDD5', '#B7E8D4', '#C9F0E8', '#DFF5B5',
        /* 蓝紫系 */ '#B8DCF0', '#C5D4F5', '#D4C4F5', '#E0C9F5', '#C9E0F5', '#B5C9F5',
        /* 玫瑰焦糖 */ '#F5D0D0', '#F5E0C8', '#F0D8E8', '#E8E0F5', '#D8F0E0', '#F5F0D8'
    ];

    // 扩展后的默认激励语（25 条）
    const DEFAULT_INSPIRATIONS = [
        '慢慢来，比较快',
        '今天比昨天多学一点就赢了',
        '你已经走了这么远',
        '休息是为了走更远的路',
        '每一次打卡都是在为未来铺路',
        '稳得住，就不怕',
        '专注当下，别想结果',
        '今天也是悄悄变好的一天',
        '小步快跑，积少成多',
        '你比自己想象的更坚强',
        '一步一步走，总能到',
        '别焦虑，学习是线性的过程',
        '相信长期主义的复利',
        '先完成，再完美',
        '每天前进 1%，一年就是 37 倍',
        '别怕笨功夫，最踏实',
        '把大目标拆成小任务',
        '你不需要很厉害才能开始',
        '开始了你就已经比 90% 的人强',
        '允许自己偶尔放空一下',
        '打卡不是目的，养成习惯才是',
        '未来的你会感谢现在的你',
        '自律给我自由',
        '把学习当成最好的投资',
        '加油，你值得更好的自己'
    ];

    function todayStr() {
        const d = new Date();
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    function defaultData() {
        return {
            currentProjectId: null,
            projects: [],
            inspirations: DEFAULT_INSPIRATIONS.slice()
        };
    }

    function defaultProject(name) {
        return {
            id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            name: name || '新项目',
            examName: '',
            deadline: '',
            dailyHours: 2,
            colorIndex: 0,
            tasks: [],
            notes: {},          // 项目级每日便签 { 'YYYY-MM-DD': text }
            todos: [],          // 项目总待办 [{ id, text, due: 'YYYY-MM-DD'|'', done: bool }]
            progressLog: {},    // 每日实际学习时长 { 'YYYY-MM-DD': 小时数 }（打卡时手动填写）
            createdAt: Date.now()
        };
    }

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
            checkIns: {},
            dailyNotes: {},     // 任务级每日便签 { 'YYYY-MM-DD': text }
            dailyTodos: {}      // 任务级每日待办 { 'YYYY-MM-DD': [{ id, text, done }] }
        };
    }

    function patchProjectColors(projects) {
        projects.forEach((p, idx) => {
            if (typeof p.colorIndex !== 'number') p.colorIndex = idx % CANDY_COLORS.length;
            if (!p.notes) p.notes = {};
            if (!Array.isArray(p.todos)) p.todos = [];
            if (!p.progressLog || typeof p.progressLog !== 'object') p.progressLog = {};
        });
    }

    function migrateFromOld(raw) {
        try {
            const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
            const data = defaultData();
            data.currentProjectId = v.currentProjectId || null;
            data.inspirations = Array.isArray(v.inspirations) ? v.inspirations.slice() : DEFAULT_INSPIRATIONS.slice();
            (v.projects || []).forEach((p, pIdx) => {
                const legacyGlobalCheckIns = p.checkIns || {};
                const np = {
                    id: p.id,
                    name: p.name || '新项目',
                    examName: p.examName || '',
                    deadline: p.deadline || '',
                    dailyHours: p.dailyHours || 2,
                    colorIndex: pIdx % CANDY_COLORS.length,
                    notes: p.notes || {},
                    todos: Array.isArray(p.todos) ? p.todos : [],
                    progressLog: (p.progressLog && typeof p.progressLog === 'object') ? p.progressLog : {},
                    tasks: (p.tasks || []).map((t, idx) => {
                        const fromHistory = (t.history || []).reduce((acc, h) => {
                            if (h && h.date) acc[h.date] = true;
                            return acc;
                        }, {});
                        const taskCheckIns = Object.keys(fromHistory).length > 0
                            ? fromHistory
                            : { ...legacyGlobalCheckIns, ...(t.checkIns || {}) };
                        return {
                            id: t.id,
                            name: t.name || '',
                            estimatedHours: t.estimatedHours || 1,
                            difficulty: t.difficulty || 'medium',
                            note: t.note || '',
                            colorIndex: idx % CANDY_COLORS.length,
                            done: !!t.done,
                            completedHours: t.completedHours || 0,
                            checkIns: taskCheckIns,
                            dailyNotes: t.dailyNotes || {},
                            dailyTodos: t.dailyTodos || {}
                        };
                    }),
                    createdAt: p.createdAt || Date.now()
                };
                data.projects.push(np);
            });
            return data;
        } catch (e) {
            console.error('migrateFromOld error:', e);
            return defaultData();
        }
    }

    function load() {
        try {
            let raw = localStorage.getItem(LS_KEY);
            if (!raw) {
                for (const oldKey of [LS_KEY_V3, LS_KEY_V2, LS_KEY_V1]) {
                    const old = localStorage.getItem(oldKey);
                    if (old) {
                        const data = migrateFromOld(old);
                        save(data);
                        return data;
                    }
                }
                const data = defaultData();
                const demo = defaultProject('示例项目');
                demo.examName = '我的目标考试';
                data.projects.push(demo);
                data.currentProjectId = demo.id;
                save(data);
                return data;
            }
            const data = JSON.parse(raw);
            if (!data.projects) data.projects = [];
            if (!data.currentProjectId && data.projects.length > 0) {
                data.currentProjectId = data.projects[0].id;
            }
            if (!Array.isArray(data.inspirations) || data.inspirations.length === 0) {
                data.inspirations = DEFAULT_INSPIRATIONS.slice();
            }
            patchProjectColors(data.projects);
            data.projects.forEach(p => {
                (p.tasks || []).forEach((t, idx) => {
                    if (typeof t.colorIndex !== 'number') t.colorIndex = idx % CANDY_COLORS.length;
                    if (!t.checkIns) t.checkIns = {};
                    if (!t.dailyNotes) t.dailyNotes = {};
                    if (!t.dailyTodos) t.dailyTodos = {};
                });
            });
            return data;
        } catch (e) {
            console.error('Store load error:', e);
            return defaultData();
        }
    }

    function save(data) {
        try { localStorage.setItem(LS_KEY, JSON.stringify(data)); }
        catch (e) { console.error('Store save error:', e); }
        // 异步推 Supabase（fire-and-forget，不让 UI 等）
        if (window.SB && window.SB.SYNC_ENABLED && window.SB.upsertProject && window.SB.init) {
            window.SB.init().then(() => {
                const p = data.projects && data.projects.find(x => x.id === data.currentProjectId);
                if (p) window.SB.upsertProject(p).then(r => {
                    if (r.error) console.warn('Supabase upsert fail:', r.error.message);
                });
            }).catch(() => {});
        }
    }

    /** 启动时从 Supabase 拉全量数据，与 localStorage 合并 */
    async function bootstrap() {
        // 先尝试远程（最多 3s）
        const SB_OK = window.SB && window.SB.SYNC_ENABLED;
        if (SB_OK) {
            const sbReady = await Promise.race([
                window.SB.init().then(() => true).catch(() => false),
                new Promise(r => setTimeout(() => r(false), 3000))
            ]);
            if (sbReady) {
                const { projects: remote, error } = await window.SB.fetchAllProjects();
                if (!error && remote.length > 0) {
                    // ✅ 远程有数据 → 多人共享！用远程覆盖本地
                    const remoteData = {
                        projects: remote,
                        currentProjectId: (remote[0] && remote[0].id) || null,
                        inspirations: DEFAULT_INSPIRATIONS.slice()
                    };
                    patchProjectColors(remoteData.projects);
                    remoteData.projects.forEach(p => { if (!Array.isArray(p.todos)) p.todos = []; });
                    _data = remoteData;
                    save(remoteData);
                    return { source: 'remote' };
                }
            }
        }

        // 远程不可用 → 走纯本地
        const localData = load();
        _data = localData;

        // 远程空但本地有数据 → 推上去
        if (SB_OK) {
            try { await window.SB.pushAll(localData.projects); } catch (e) {}
        }
        return { source: 'local' };
    }

    let _data = null;
    function ensureLoaded() {
        if (!_data) _data = load();
        return _data;
    }

    // ====== 项目 ======
    function getCurrentProject() {
        const data = ensureLoaded();
        return data.projects.find(p => p.id === data.currentProjectId) || null;
    }
    function getAllProjects() { return ensureLoaded().projects.slice(); }
    function switchProject(id) {
        const data = ensureLoaded();
        if (data.projects.some(p => p.id === id)) {
            data.currentProjectId = id;
            save(data);
        }
    }
    function createProject(name, examName, deadline, dailyHours) {
        const data = ensureLoaded();
        const colorIndex = data.projects.length % CANDY_COLORS.length;
        const p = defaultProject(name);
        p.colorIndex = colorIndex;
        if (examName !== undefined) p.examName = examName;
        if (deadline !== undefined) p.deadline = deadline;
        if (dailyHours !== undefined) p.dailyHours = dailyHours;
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
        if (patch.name !== undefined) p.name = patch.name;
        if (patch.examName !== undefined) p.examName = patch.examName;
        if (patch.deadline !== undefined) p.deadline = patch.deadline;
        if (patch.dailyHours !== undefined) p.dailyHours = Number(patch.dailyHours) || 0;
        save(ensureLoaded());
    }

    // ====== 任务 ======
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
    function toggleTaskDone(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        t.done = !t.done;
        if (t.done) {
            t.completedHours = t.estimatedHours;
            t.checkIns[todayStr()] = true;
        }
        save(ensureLoaded());
    }
    function toggleTaskCheckIn(taskId, dateStr) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        if (!t.checkIns) t.checkIns = {};
        if (t.checkIns[dateStr]) delete t.checkIns[dateStr];
        else t.checkIns[dateStr] = true;
        save(ensureLoaded());
    }
    function resetTaskCheckIns(taskId) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(t => t.id === taskId);
        if (!t) return;
        t.checkIns = {}; t.done = false; t.completedHours = 0; t.dailyNotes = {}; t.dailyTodos = {};
        save(ensureLoaded());
    }
    function resetProjectProgress() {
        const p = getCurrentProject();
        if (!p) return;
        p.tasks.forEach(t => { t.checkIns = {}; t.done = false; t.completedHours = 0; t.dailyNotes = {}; t.dailyTodos = {}; });
        p.notes = {};
        p.progressLog = {};
        save(ensureLoaded());
    }

    // ====== 每日实际学习时长（实时记录，不用估算） ======
    function setProjectProgress(dateStr, hours) {
        const p = getCurrentProject();
        if (!p) return;
        if (!p.progressLog) p.progressLog = {};
        const h = Number(hours);
        if (isFinite(h) && h > 0) p.progressLog[dateStr] = Math.round(h * 100) / 100;
        else delete p.progressLog[dateStr];
        save(ensureLoaded());
    }
    function getProjectProgress(dateStr) {
        const p = getCurrentProject();
        if (!p || !p.progressLog) return 0;
        return Number(p.progressLog[dateStr]) || 0;
    }

    // ====== 便签：项目级 / 任务级 ======
    function setProjectNote(dateStr, text) {
        const p = getCurrentProject();
        if (!p) return;
        if (!p.notes) p.notes = {};
        const t = (text || '').trim();
        if (t) p.notes[dateStr] = t;
        else delete p.notes[dateStr];
        save(ensureLoaded());
    }
    function getProjectNote(dateStr) {
        const p = getCurrentProject();
        if (!p || !p.notes) return '';
        return p.notes[dateStr] || '';
    }
    function setTaskNote(taskId, dateStr, text) {
        const p = getCurrentProject();
        if (!p) return;
        const t = p.tasks.find(x => x.id === taskId);
        if (!t) return;
        if (!t.dailyNotes) t.dailyNotes = {};
        const v = (text || '').trim();
        if (v) t.dailyNotes[dateStr] = v;
        else delete t.dailyNotes[dateStr];
        save(ensureLoaded());
    }
    function getTaskNote(taskId, dateStr) {
        const p = getCurrentProject();
        if (!p) return '';
        const t = p.tasks.find(x => x.id === taskId);
        if (!t || !t.dailyNotes) return '';
        return t.dailyNotes[dateStr] || '';
    }

    // ====== 激励语 ======
    function getInspirations() {
        const data = ensureLoaded();
        return (data.inspirations || DEFAULT_INSPIRATIONS.slice()).slice();
    }
    function addInspiration(text) {
        const data = ensureLoaded();
        if (!Array.isArray(data.inspirations)) data.inspirations = [];
        const t = (text || '').trim();
        if (t) { data.inspirations.push(t); save(data); }
    }
    function deleteInspiration(index) {
        const data = ensureLoaded();
        if (!Array.isArray(data.inspirations) || index < 0 || index >= data.inspirations.length) return;
        data.inspirations.splice(index, 1);
        save(data);
    }
    function updateInspiration(index, text) {
        const data = ensureLoaded();
        if (!Array.isArray(data.inspirations) || index < 0 || index >= data.inspirations.length) return;
        const t = (text || '').trim();
        if (t) { data.inspirations[index] = t; save(data); }
    }

    function clearAll() {
        [LS_KEY, LS_KEY_V1, LS_KEY_V2, LS_KEY_V3].forEach(k => localStorage.removeItem(k));
        _data = null;
    }
    function exportJSON() { return JSON.stringify(ensureLoaded(), null, 2); }
    function getCandyColor(colorIndex) { return CANDY_COLORS[colorIndex % CANDY_COLORS.length]; }
    function getCandyColors() { return CANDY_COLORS.slice(); }

    // ====== 项目总待办（每条一个目标日期） ======
    function getProjectTodos() {
        const p = getCurrentProject(); if (!p) return [];
        return (p.todos || []).slice();
    }
    function addProjectTodo(text, due) {
        if (!text || !text.trim()) return;
        const p = getCurrentProject(); if (!p) return;
        if (!p.todos) p.todos = [];
        p.todos.push({
            id: 'td_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            text: text.trim(),
            due: due || '',       // 'YYYY-MM-DD' 或空字符串
            done: false
        });
        save(ensureLoaded());
    }
    function toggleProjectTodo(todoId) {
        const p = getCurrentProject(); if (!p) return;
        const item = p.todos && p.todos.find(x => x.id === todoId);
        if (item) { item.done = !item.done; save(ensureLoaded()); }
    }
    function deleteProjectTodo(todoId) {
        const p = getCurrentProject(); if (!p || !p.todos) return;
        p.todos = p.todos.filter(x => x.id !== todoId);
        save(ensureLoaded());
    }

    return {
        bootstrap,
        load,
        getCurrentProject, getAllProjects, switchProject,
        createProject, deleteProject, updateProjectInfo,
        addTask, updateTask, deleteTask, toggleTaskDone,
        toggleTaskCheckIn, resetTaskCheckIns, resetProjectProgress,
        setProjectNote, getProjectNote,
        setTaskNote, getTaskNote,
        setProjectProgress, getProjectProgress,
        getProjectTodos, addProjectTodo, toggleProjectTodo, deleteProjectTodo,
        getInspirations, addInspiration, deleteInspiration, updateInspiration,
        clearAll, exportJSON, getCandyColor, getCandyColors, todayStr
    };
})();
