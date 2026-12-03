/**
 * Timer - 简易番茄计时器
 * 支持开始/暂停/重置、预设时长、结束回调（同步计入任务完成量）
 */

const Timer = (function () {
    let totalSeconds = 25 * 60;   // 总时长（秒）
    let remaining = totalSeconds;  // 剩余时长
    let intervalId = null;
    let running = false;
    let startTime = null;          // 本次启动的时间戳（用于计算真实流逝）
    let onTick = null;
    let onFinish = null;

    function init(opts) {
        onTick = opts.onTick || null;
        onFinish = opts.onFinish || null;
    }

    function setMinutes(mins) {
        stop();
        totalSeconds = mins * 60;
        remaining = totalSeconds;
        tick();
    }

    function start() {
        if (running) return;
        running = true;
        startTime = Date.now();
        intervalId = setInterval(tick, 250);
    }

    function pause() {
        if (!running) return;
        stop();
    }

    function reset() {
        stop();
        remaining = totalSeconds;
        tick();
    }

    function stop() {
        if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
        }
        running = false;
    }

    function tick() {
        if (running && startTime) {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            const newRemain = remaining - elapsed;
            if (newRemain <= 0) {
                remaining = 0;
                stop();
                if (typeof onFinish === 'function') onFinish(totalSeconds);
            }
        }
        if (typeof onTick === 'function') {
            onTick(remaining, totalSeconds);
        }
    }

    function isRunning() {
        return running;
    }

    function getRemaining() {
        return remaining;
    }

    function format(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    return {
        init,
        setMinutes,
        start,
        pause,
        reset,
        isRunning,
        getRemaining,
        format
    };
})();
