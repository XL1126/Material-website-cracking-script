// ==UserScript==
// @name         QQ邮箱安全页自动跳转
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  自动触发QQ邮箱安全提示页的“继续访问”按钮；点击后若未跳转则自动关闭页面；可选清空原页面（纯白）防止误触
// @author       小狸
// @match        *://wx.mail.qq.com/xmspamcheck/xmsafejump*
// @run-at       document-start
// @grant        none
// ==/UserScript==

//---------------------------------------------------------------------------------------------
// 作用的网页：QQ邮箱安全页（规则: *://wx.mail.qq.com/xmspamcheck/xmsafejump*）
// 每次在邮箱内想跳转一下链接，都得点一下同意，这非常的麻烦，于是就开发了这个
//---------------------------------------------------------------------------------------------
// 感觉这个QQ邮箱页虽然是为了安全设计，但起码得有一个开关吧，同意什么协议也可以
// 这样的话也会让用户好受一点
//---------------------------------------------------------------------------------------------

(function() {
    'use strict';

    /* ================= 配置区 ================= */
    // 是否清空页面（改为纯白遮罩）
    const CLEAR_PAGE = true;
    // 清空后显示的标签页标题
    const LOADING_TITLE = '正在加载...';
    // 点击后等待多久再检查是否跳转（毫秒）
    const CHECK_DELAY = 3000;
    /* ========================================= */

    const originalUrl = window.location.href;

    /* ---------- 1. 标题管理 ---------- */
    function setTitle() {
        if (document.title !== LOADING_TITLE) {
            document.title = LOADING_TITLE;
        }
    }
    setTitle();

    // 持续监听，防止原页面把标题改回去
    const titleObserver = new MutationObserver(() => {
        if (document.title !== LOADING_TITLE) {
            document.title = LOADING_TITLE;
        }
    });
    titleObserver.observe(document.documentElement, {
        childList: true,
        characterData: true,
        subtree: true
    });

    /* ---------- 2. 移除 favicon ---------- */
    function removeFavicon() {
        // 移除已有图标 link
        document.querySelectorAll('link[rel*="icon"]').forEach(el => el.remove());
        // 用 1x1 透明 gif 覆盖，避免浏览器保留缓存图标
        const blank = document.createElement('link');
        blank.rel = 'icon';
        blank.type = 'image/gif';
        blank.href = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        (document.head || document.documentElement).appendChild(blank);
    }
    removeFavicon();

    /* ---------- 3. 页面遮罩（可开关） ---------- */
    function injectMaskStyle() {
        if (!CLEAR_PAGE) return;
        if (document.getElementById('__userscript_style__')) return;
        const style = document.createElement('style');
        style.id = '__userscript_style__';
        style.textContent = `
            html, body {
                background: #ffffff !important;
                overflow: hidden !important;
            }
            #__userscript_mask__ {
                position: fixed;
                top: 0; left: 0; right: 0; bottom: 0;
                background: #ffffff;
                z-index: 2147483647;
                cursor: default;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function addMaskElement() {
        if (!CLEAR_PAGE) return;
        if (!document.body) return;
        if (document.getElementById('__userscript_mask__')) return;
        const mask = document.createElement('div');
        mask.id = '__userscript_mask__';
        document.body.appendChild(mask);
    }

    injectMaskStyle();

    /* ---------- 4. 点击“继续访问” ---------- */
    function clickAccessBtn() {
        const btn = document.querySelector('#accessBtn');
        if (btn) {
            btn.click();
            return true;
        }
        return false;
    }

    /* ---------- 5. 检查是否跳转并关闭 ---------- */
    function scheduleCloseCheck() {
        setTimeout(() => {
            // 若脚本还能运行到这里，说明页面没有发生导航
            if (window.location.href === originalUrl) {
                window.close();
                // 兜底：若浏览器拦截了 window.close()，跳转到空白页
                setTimeout(() => {
                    if (window.location.href === originalUrl) {
                        window.location.href = 'about:blank';
                    }
                }, 500);
            }
        }, CHECK_DELAY);
    }

    /* ---------- 6. 启动逻辑 ---------- */
    function tryStart() {
        addMaskElement();
        if (clickAccessBtn()) {
            scheduleCloseCheck();
            return true;
        }
        return false;
    }

    if (!tryStart()) {
        let attempts = 0;
        const maxAttempts = 30; // 200ms × 30 ≈ 6 秒
        const timer = setInterval(() => {
            addMaskElement();
            if (clickAccessBtn()) {
                clearInterval(timer);
                scheduleCloseCheck();
                return;
            }
            if (++attempts >= maxAttempts) {
                clearInterval(timer);
            }
        }, 200);
    }

    // DOM 就绪后做一次兜底
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTitle();
            removeFavicon();
            addMaskElement();
        });
    }

})();
