/**
 * Supabase 同步客户端（单表方案：projects 存全部 JSONB）
 *
 * 表结构（在 Supabase SQL Editor 里执行一次）：
 * --------------------------------------------------------
 create table if not exists projects (
   id text primary key,
   data jsonb not null,
   updated_at bigint
 );
 alter table projects enable row level security;
 create policy "anon all" on projects for all using (true) with check (true);
 * --------------------------------------------------------
 */
(function () {
    'use strict';

    // ===== 连接配置 =====
    const SUPABASE_URL = 'https://xjxlzfihmbokyiodqhyx.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_z9fe4bJRlABSf2v3Tgwn3Q__jjGsK0Y';
    const TABLE = 'projects';
    const SYNC_ENABLED = true;   // 关掉这个就退回纯 localStorage 模式

    // SDK 可能是 ESM 模块，加载后 window.Supabase 不一定立即可用
    let client = null;
    let initPromise = null;

    function init() {
        if (client) return Promise.resolve(client);
        if (initPromise) return initPromise;
        initPromise = new Promise((resolve, reject) => {
            // CDN 是 ES module，window.Supabase 会异步注入
            let tries = 0;
            const check = () => {
                tries++;
                // UMD 全局变量名：supabase（小写）
                const lib = window.supabase || window.Supabase;
                if (lib && lib.createClient) {
                    try {
                        client = lib.createClient(SUPABASE_URL, SUPABASE_KEY, {
                            auth: { persistSession: false }
                        });
                        resolve(client);
                    } catch (e) { reject(e); }
                } else if (tries < 40) {
                    setTimeout(check, 150);   // 等最多 6s
                } else {
                    reject(new Error('Supabase SDK 加载超时（6s）'));
                }
            };
            check();
        });
        return initPromise;
    }

    // ===== 核心 API =====

    /** 拉取所有项目 */
    async function fetchAllProjects() {
        if (!SYNC_ENABLED) return { projects: [], error: null };
        try {
            const sb = await init();
            const { data, error } = await sb.from(TABLE).select('id, data, updated_at');
            if (error) throw error;
            const projects = (data || []).map(row => row.data).filter(Boolean);
            return { projects, error: null };
        } catch (e) {
            return { projects: [], error: e };
        }
    }

    /** 推送单个项目（upsert） */
    async function upsertProject(project) {
        if (!SYNC_ENABLED) return { ok: false, error: new Error('sync disabled') };
        try {
            const sb = await init();
            const row = {
                id: project.id,
                data: project,
                updated_at: Date.now()
            };
            const { data, error } = await sb.from(TABLE).upsert(row, { onConflict: 'id' });
            if (error) throw error;
            return { ok: true, error: null };
        } catch (e) {
            return { ok: false, error: e };
        }
    }

    /** 删除项目 */
    async function deleteProject(projectId) {
        if (!SYNC_ENABLED) return { ok: false, error: new Error('sync disabled') };
        try {
            const sb = await init();
            const { error } = await sb.from(TABLE).delete().eq('id', projectId);
            if (error) throw error;
            return { ok: true, error: null };
        } catch (e) {
            return { ok: false, error: e };
        }
    }

    /** 整库推送（覆盖远程） */
    async function pushAll(projects) {
        if (!SYNC_ENABLED) return { ok: false, error: new Error('sync disabled') };
        try {
            const sb = await init();
            const rows = projects.map(p => ({
                id: p.id,
                data: p,
                updated_at: Date.now()
            }));
            // 先全删再批量 upsert
            if (rows.length === 0) {
                const { error: delErr } = await sb.from(TABLE).delete().neq('id', '');
                if (delErr) throw delErr;
            } else {
                const { error } = await sb.from(TABLE).upsert(rows, { onConflict: 'id' });
                if (error) throw error;
            }
            return { ok: true, error: null };
        } catch (e) {
            return { ok: false, error: e };
        }
    }

    // 检查表是否存在（probe）
    async function probe() {
        if (!SYNC_ENABLED) return { ok: false, reason: 'disabled' };
        try {
            const sb = await init();
            const { error } = await sb.from(TABLE).select('id').limit(1);
            if (error && /relation.*does not exist/i.test(error.message)) {
                return { ok: false, reason: 'table_missing', hint: '请在 Supabase SQL Editor 执行建表 SQL' };
            }
            if (error) throw error;
            return { ok: true };
        } catch (e) {
            return { ok: false, reason: e.message };
        }
    }

    window.SB = {
        SYNC_ENABLED,
        init, fetchAllProjects, upsertProject, deleteProject, pushAll, probe
    };
})();
