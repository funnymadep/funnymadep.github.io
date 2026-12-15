"use strict";

async function copyToolValue(field, status) {
    if (!field.value) return;

    const value = field.value;
    try {
        await navigator.clipboard.writeText(value);
        if (field.value === value) status.textContent = '已复制。';
    } catch {
        if (field.value !== value) return;
        field.focus();
        field.select();
        status.textContent = '已选中，请手动复制。';
    }
}

function downloadText(value, filename) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([value], { type: 'text/plain;charset=utf-8' }));
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupNotes() {
    const note = document.querySelector('#note');
    const download = document.querySelector('#note-download');
    const status = document.querySelector('#note-status');
    const storageKey = 'funnymadep.tools.note';
    let savedNote = '';

    try {
        savedNote = window.localStorage.getItem(storageKey) ?? '';
        note.value = savedNote;
        status.textContent = note.value ? '已保存在当前浏览器。' : '输入后自动保存到当前浏览器。';
    } catch {
        status.textContent = '浏览器存储不可用，可以下载 TXT。';
    }
    download.disabled = !note.value;

    note.addEventListener('input', () => {
        download.disabled = !note.value;
        try {
            window.localStorage.setItem(storageKey, note.value);
            savedNote = note.value;
            status.textContent = '已保存在当前浏览器。';
        } catch {
            status.textContent = '保存失败，可以下载 TXT。';
        }
    });

    window.addEventListener('storage', (event) => {
        if (event.storageArea !== window.localStorage || (event.key !== storageKey && event.key !== null)) return;
        if (note.value !== savedNote) return;

        savedNote = window.localStorage.getItem(storageKey) ?? '';
        note.value = savedNote;
        download.disabled = !savedNote;
        status.textContent = savedNote ? '已同步当前浏览器中的便签。' : '输入后自动保存到当前浏览器。';
    });

    download.addEventListener('click', () => downloadText(note.value, '便签.txt'));
}

function setupTimer() {
    const form = document.querySelector('#timer-form');
    const minutes = document.querySelector('#timer-minutes');
    const seconds = document.querySelector('#timer-seconds');
    const display = document.querySelector('#timer-display');
    const toggle = document.querySelector('#timer-toggle');
    const reset = document.querySelector('#timer-reset');
    const sound = document.querySelector('#timer-sound');
    const status = document.querySelector('#timer-status');
    const pageTitle = document.title;
    let remaining = 0;
    let deadline = 0;
    let interval;
    let audio;

    function renderTimer() {
        const total = Math.ceil(remaining / 1000);
        const mm = String(Math.floor(total / 60)).padStart(2, '0');
        const ss = String(total % 60).padStart(2, '0');
        const value = `${mm}:${ss}`;
        if (display.textContent !== value) display.textContent = value;
        const title = deadline ? `${value} · ${pageTitle}` : pageTitle;
        if (document.title !== title) document.title = title;
    }

    function stopTicking() {
        window.clearInterval(interval);
        deadline = 0;
        toggle.textContent = remaining ? '继续' : '再计一次';
        renderTimer();
    }

    async function prepareAudio() {
        if (!sound.checked) return;

        try {
            audio ??= new AudioContext();
            await audio.resume();
        } catch {
            sound.checked = false;
            status.textContent = '当前浏览器无法播放提示音。';
        }
    }

    function tick() {
        if (!deadline) return;
        remaining = Math.max(0, deadline - Date.now());
        if (remaining) {
            renderTimer();
            return;
        }

        stopTicking();
        status.textContent = '时间到。';
        if (sound.checked && audio?.state === 'running') {
            const oscillator = audio.createOscillator();
            const volume = audio.createGain();
            const now = audio.currentTime;
            oscillator.frequency.value = 660;
            volume.gain.setValueAtTime(0.15, now);
            volume.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
            oscillator.connect(volume);
            volume.connect(audio.destination);
            oscillator.addEventListener('ended', () => {
                oscillator.disconnect();
                volume.disconnect();
            }, { once: true });
            oscillator.start(now);
            oscillator.stop(now + 0.55);
        }
    }

    function readDuration() {
        const duration = (minutes.valueAsNumber * 60 + seconds.valueAsNumber) * 1000;
        return Number.isFinite(duration) ? duration : 0;
    }

    function updateDuration() {
        seconds.setCustomValidity('');
        remaining = minutes.validity.valid && seconds.validity.valid ? readDuration() : 0;
        status.textContent = '';
        renderTimer();
    }

    minutes.addEventListener('input', updateDuration);
    seconds.addEventListener('input', updateDuration);
    sound.addEventListener('change', prepareAudio);

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (deadline) {
            tick();
            if (deadline) {
                stopTicking();
                status.textContent = '已暂停。';
            }
            return;
        }

        if (!remaining) remaining = readDuration();
        if (!remaining) {
            seconds.setCustomValidity('请设置大于零的时长。');
            seconds.reportValidity();
            return;
        }

        status.textContent = '';
        void prepareAudio();
        minutes.disabled = true;
        seconds.disabled = true;
        reset.disabled = false;
        deadline = Date.now() + remaining;
        toggle.textContent = '暂停';
        interval = window.setInterval(tick, 200);
        tick();
    });

    reset.addEventListener('click', () => {
        stopTicking();
        minutes.disabled = false;
        seconds.disabled = false;
        reset.disabled = true;
        toggle.textContent = '开始';
        updateDuration();
        toggle.focus();
    });

    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    updateDuration();
}

const unitGroups = {
    length: {
        '千米 (km)': 1000, '米 (m)': 1, '厘米 (cm)': 0.01, '毫米 (mm)': 0.001,
        '英里 (mi)': 1609.344, '英尺 (ft)': 0.3048, '英寸 (in)': 0.0254,
    },
    mass: {
        '千克 (kg)': 1, '克 (g)': 0.001, '斤': 0.5, '磅 (lb)': 0.45359237, '盎司 (oz)': 0.028349523125,
    },
    temperature: { '摄氏度 (°C)': 1, '华氏度 (°F)': 5 / 9, '开尔文 (K)': 1 },
    volume: { '升 (L)': 1, '毫升 (mL)': 0.001 },
    data: {
        'MB': 1e6, 'MiB': 2 ** 20, 'B': 1, 'KB': 1e3,
        'GB': 1e9, 'KiB': 2 ** 10, 'GiB': 2 ** 30,
    },
};

const temperatureOffsets = { '摄氏度 (°C)': 0, '华氏度 (°F)': 32, '开尔文 (K)': 273.15 };

function setupConverter() {
    const category = document.querySelector('#unit-category');
    const value = document.querySelector('#unit-value');
    const from = document.querySelector('#unit-from');
    const to = document.querySelector('#unit-to');
    const result = document.querySelector('#unit-result');
    const formatter = new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 10 });
    const scientific = new Intl.NumberFormat('zh-CN', { notation: 'scientific', maximumSignificantDigits: 10 });

    function updateResult() {
        const amount = value.valueAsNumber;
        if (!Number.isFinite(amount)) {
            result.textContent = '请输入数值';
            return;
        }

        const factors = unitGroups[category.value];
        const scale = factors[from.value] / factors[to.value];
        let converted = amount * scale;
        if (category.value === 'temperature' && from.value !== to.value) {
            converted = (amount - temperatureOffsets[from.value]) * scale + temperatureOffsets[to.value];
            // Subtracting temperature offsets can leave a floating-point residue at zero.
            const tolerance = Number.EPSILON * Math.abs(temperatureOffsets[to.value]) * 2;
            if (Math.abs(converted) <= tolerance) converted = 0;
        }
        if (!Number.isFinite(converted)) {
            result.textContent = '结果超出可显示范围';
            return;
        }
        const magnitude = Math.abs(converted);
        const format = magnitude >= 1e12 || (magnitude > 0 && magnitude < 1e-7) ? scientific : formatter;
        result.textContent = `${format.format(converted)} ${to.value}`;
    }

    function updateUnits() {
        const names = Object.keys(unitGroups[category.value]);
        from.replaceChildren(...names.map((name) => new Option(name)));
        to.replaceChildren(...names.map((name) => new Option(name)));
        to.selectedIndex = 1;
        updateResult();
    }

    category.addEventListener('change', updateUnits);
    value.addEventListener('input', updateResult);
    from.addEventListener('change', updateResult);
    to.addEventListener('change', updateResult);
    document.querySelector('#unit-swap').addEventListener('click', () => {
        [from.value, to.value] = [to.value, from.value];
        updateResult();
    });
    updateUnits();
}

const passwordCharacters = {
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{}:,.?',
};

function randomIndex(size, sample) {
    const limit = 2 ** 32 - (2 ** 32 % size);
    do {
        window.crypto.getRandomValues(sample);
    } while (sample[0] >= limit);
    return sample[0] % size;
}

function setupPasswords() {
    const form = document.querySelector('#password-form');
    const length = document.querySelector('#password-length');
    const options = [...form.querySelectorAll('input[type="checkbox"]')];
    const output = document.querySelector('#password-output');
    const copy = document.querySelector('#password-copy');
    const status = document.querySelector('#password-status');
    const sample = new Uint32Array(1);

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const groups = options.filter((option) => option.checked).map((option) => passwordCharacters[option.value]);
        if (!groups.length) {
            status.textContent = '请选择至少一种字符。';
            options[0].focus();
            return;
        }

        if (!window.crypto?.getRandomValues) {
            status.textContent = '当前浏览器无法生成随机密码。';
            return;
        }

        const alphabet = groups.join('');
        let password;
        do {
            password = Array.from({ length: length.valueAsNumber }, () => alphabet[randomIndex(alphabet.length, sample)]).join('');
        } while (groups.some((group) => ![...password].some((character) => group.includes(character))));

        output.value = password;
        output.scrollLeft = 0;
        copy.disabled = false;
        status.textContent = `已生成 ${password.length} 位密码。`;
    });

    form.addEventListener('input', () => {
        output.value = '';
        copy.disabled = true;
        status.textContent = '';
    });
    copy.addEventListener('click', () => copyToolValue(output, status));
}

const lineBreak = /\r\n|[\n\r\u0085\u2028\u2029]/u;
const horizontalWhitespace = /[\t\p{Zs}\uFEFF]+/gu;
const graphemes = Intl.Segmenter ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' }) : null;

function textStats(text) {
    const lines = text ? text.split(lineBreak) : [];
    let count = 0;
    let spaces = 0;
    for (const line of lines) {
        // Plain ASCII and common Chinese text need no grapheme segmentation.
        if (/^[\x20-\x7E\u4E00-\u9FFF\t]*$/.test(line)) {
            count += line.length;
            spaces += line.length - line.replace(/[ \t]/g, '').length;
        } else {
            const characters = graphemes ? graphemes.segment(line) : line;
            for (const character of characters) {
                count += 1;
                const segment = graphemes ? character.segment : character;
                if (!segment.trim()) spaces += 1;
            }
        }
    }
    return `${count} 个字符 · 不含空白 ${count - spaces} · ${lines.length} 行`;
}

function changeCase(text, mode) {
    switch (mode) {
        case 'upper': return text.toUpperCase();
        case 'lower': return text.toLowerCase();
        case 'title':
            return text.toLowerCase().replace(/\p{Cased}[\p{Cased}\p{M}'’]*/gu, (word) =>
                word.replace(/^\p{Cased}/u, (initial) => initial.toUpperCase()));
        case 'swap':
            return text.replace(/\p{Cased}/gu, (letter) =>
                letter === letter.toUpperCase() ? letter.toLowerCase() : letter.toUpperCase());
        default: return text;
    }
}

function setupTextTools() {
    const input = document.querySelector('#text-input');
    const output = document.querySelector('#text-output');
    const originalCount = document.querySelector('#text-count');
    const outputCount = document.querySelector('#text-output-count');
    const options = document.querySelector('#text-options');
    const blank = document.querySelector('#text-blank');
    const unique = document.querySelector('#text-unique');
    const reverse = document.querySelector('#text-reverse');
    const join = document.querySelector('#text-join');
    const find = document.querySelector('#text-find');
    const replacement = document.querySelector('#text-with');
    const matches = document.querySelector('#text-matches');
    const copy = document.querySelector('#text-copy');
    const download = document.querySelector('#text-download');
    const status = document.querySelector('#text-status');

    function updateText() {
        const source = input.value;
        let text = source;
        matches.textContent = '';
        if (find.value) {
            const parts = source.split(find.value);
            matches.textContent = '匹配 ' + (parts.length - 1) + ' 处';
            text = parts.join(replacement.value);
        }

        text = changeCase(text, options.elements.letterCase.value);
        const spaces = options.elements.spaces.value;
        if (spaces === 'remove' || spaces === 'collapse') {
            text = text.replace(horizontalWhitespace, spaces === 'remove' ? '' : ' ');
        }

        if (spaces === 'trim' || blank.checked || unique.checked || reverse.checked || join.checked) {
            let lines = text.split(lineBreak);
            if (spaces === 'trim') lines = lines.map((line) => line.trim());
            if (blank.checked) lines = lines.filter((line) => line.trim());
            if (unique.checked) lines = [...new Set(lines)];
            if (reverse.checked) lines.reverse();
            text = lines.join(join.checked ? '' : '\n');
        }

        output.value = text;
        outputCount.textContent = text === source ? originalCount.textContent : textStats(text);
        copy.disabled = !text;
        download.disabled = !text;
        status.textContent = source && !text ? '处理结果为空。' : '';
    }

    function updateSource() {
        originalCount.textContent = textStats(input.value);
        updateText();
    }

    input.addEventListener('input', updateSource);
    options.addEventListener('input', updateText);
    options.addEventListener('submit', (event) => event.preventDefault());
    document.querySelector('#text-reset').addEventListener('click', () => {
        options.reset();
        updateText();
    });
    copy.addEventListener('click', () => copyToolValue(output, status));
    download.addEventListener('click', () => downloadText(output.value, '处理结果.txt'));
    window.addEventListener('pageshow', updateSource);
    updateSource();
}

function setupDates() {
    const start = document.querySelector('#date-start');
    const end = document.querySelector('#date-end');
    const offset = document.querySelector('#date-offset');
    const difference = document.querySelector('#date-difference');
    const shifted = document.querySelector('#date-shifted');
    const day = 86400000;
    const dateLabel = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'full', timeZone: 'UTC' });

    function updateDates() {
        // Date inputs represent calendar dates at UTC midnight, including across DST changes.
        const days = (end.valueAsNumber - start.valueAsNumber) / day;
        difference.textContent = Number.isFinite(days) && start.validity.valid && end.validity.valid
            ? '相差 ' + Math.abs(days) + ' 天'
            : '请选择有效的起止日期';
        const target = new Date(start.valueAsNumber + offset.valueAsNumber * day);
        if (!start.value || !start.validity.valid || !Number.isInteger(offset.valueAsNumber)) {
            shifted.textContent = '请选择起始日期并输入整数天数';
        } else if (!(target.getUTCFullYear() >= 1 && target.getUTCFullYear() <= 9999)) {
            shifted.textContent = '日期超出范围';
        } else {
            shifted.textContent = dateLabel.format(target);
        }
    }

    start.value = localDateTime(new Date()).slice(0, 10);
    end.valueAsNumber = start.valueAsNumber + 7 * day;
    for (const field of [start, end, offset]) field.addEventListener('input', updateDates);
    updateDates();
}

function localDateTime(date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, -1);
}

function setupTimestamp() {
    const stamp = document.querySelector('#unix-value');
    const unit = document.querySelector('#unix-unit');
    const local = document.querySelector('#local-time');
    const status = document.querySelector('#unix-status');
    const copy = document.querySelector('#unix-copy');
    document.querySelector('#local-zone').textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;

    let instant;

    function setInstant(date, error = '') {
        instant = date;
        status.textContent = error;
        copy.disabled = !date;
    }

    function showStamp() {
        stamp.value = String(instant.getTime() / Number(unit.value));
    }

    function fromStamp() {
        const value = stamp.value.trim();
        const seconds = unit.value === '1000';
        const pattern = seconds ? /^-?\d+(?:\.\d{1,3})?$/ : /^-?\d+$/;
        const date = new Date(Math.round(Number(value) * Number(unit.value)));
        if (!pattern.test(value)) {
            local.value = '';
            setInstant(null, seconds ? '请输入秒数，最多三位小数。' : '请输入整数毫秒。');
        } else if (!(date.getFullYear() >= 1 && date.getFullYear() <= 9999)) {
            local.value = '';
            setInstant(null, '时间超出范围。');
        } else {
            local.value = localDateTime(date);
            setInstant(date);
        }
    }

    function fromLocal() {
        const date = new Date(local.value);
        // Reject nonexistent local times during a daylight-saving jump.
        if (!local.value || !local.validity.valid || !Number.isFinite(date.getTime())
            || Date.parse(localDateTime(date) + 'Z') !== local.valueAsNumber) {
            stamp.value = '';
            setInstant(null, '请选择有效的本地时间。');
            return;
        }
        setInstant(date);
        showStamp();
    }

    function now() {
        stamp.value = String(Math.floor(Date.now() / Number(unit.value)));
        fromStamp();
    }

    stamp.addEventListener('input', fromStamp);
    local.addEventListener('input', fromLocal);
    unit.addEventListener('change', () => {
        if (instant) {
            showStamp();
            status.textContent = '';
        } else {
            fromStamp();
        }
    });
    document.querySelector('#unix-now').addEventListener('click', now);
    copy.addEventListener('click', () => copyToolValue(stamp, status));
    now();
}

setupNotes();
setupTimer();
setupConverter();
setupPasswords();
setupTextTools();
setupDates();
setupTimestamp();
document.querySelector('#toolbox').hidden = false;
