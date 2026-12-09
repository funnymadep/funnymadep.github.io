"use strict";

async function copyToolValue(field, status) {
    if (!field.value) return;

    try {
        await navigator.clipboard.writeText(field.value);
        status.textContent = '已复制。';
    } catch {
        field.focus();
        field.select();
        status.textContent = '已选中，请手动复制。';
    }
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

    download.addEventListener('click', () => {
        const link = document.createElement('a');
        const url = URL.createObjectURL(new Blob([note.value], { type: 'text/plain;charset=utf-8' }));
        link.href = url;
        link.download = '便签.txt';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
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

function setupTextTools() {
    const input = document.querySelector('#text-input');
    const output = document.querySelector('#text-output');
    const count = document.querySelector('#text-count');
    const trim = document.querySelector('#text-trim');
    const blank = document.querySelector('#text-blank');
    const unique = document.querySelector('#text-unique');
    const copy = document.querySelector('#text-copy');
    const status = document.querySelector('#text-status');
    const segmenter = Intl.Segmenter ? new Intl.Segmenter('zh-CN') : null;

    function updateText() {
        let characters = 0;
        for (const character of segmenter ? segmenter.segment(input.value) : input.value) {
            characters += 1;
        }
        const lines = input.value ? input.value.split('\n') : [];
        count.textContent = `${characters} 个字符 · ${lines.length} 行`;

        let cleaned = trim.checked ? lines.map((line) => line.trim()) : lines;
        if (blank.checked) cleaned = cleaned.filter((line) => line.trim() !== '');
        if (unique.checked) cleaned = [...new Set(cleaned)];
        output.value = cleaned.join('\n');
        copy.disabled = !output.value;
        status.textContent = '';
    }

    input.addEventListener('input', updateText);
    document.querySelector('#text-options').addEventListener('change', updateText);
    copy.addEventListener('click', () => copyToolValue(output, status));
    updateText();
}

setupNotes();
setupTimer();
setupConverter();
setupPasswords();
setupTextTools();
document.querySelector('#toolbox').hidden = false;
