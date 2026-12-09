"use strict";

const emailLink = document.querySelector('#contact-email');
const copyButton = document.querySelector('#copy-email');
const copyStatus = document.querySelector('#copy-status');
const form = document.querySelector('#contact-form');
const message = document.querySelector('#message');

copyButton.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(emailLink.textContent.trim());
        copyStatus.textContent = '邮箱已复制。';
    } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(emailLink);
        selection.removeAllRanges();
        selection.addRange(range);
        copyStatus.textContent = '请手动复制已选中的邮箱。';
    }
});

message.addEventListener('input', () => message.setCustomValidity(''));

form.addEventListener('submit', (event) => {
    event.preventDefault();

    const name = form.elements.name.value.trim();
    const body = message.value.trim().replace(/\r?\n/g, '\r\n');
    if (!body) {
        message.setCustomValidity('请填写留言内容。');
        message.reportValidity();
        return;
    }

    const subject = name ? `来自${name}的网站留言` : '网站留言';
    window.location.href = `${emailLink.href}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

copyButton.hidden = false;
document.querySelector('#contact-draft').hidden = false;
