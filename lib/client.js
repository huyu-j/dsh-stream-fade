window.__ModuleLoader__.load({
  id: 'dsh-stream-fade',
  factory(require) {
    // DSH markup contract. Select by role and data attributes. Only use
    // Markdown/code classes together with their structural checks below.
    const attr = {
      stream: 'data-streaming',
      follow: 'data-chat-following-tail',
      flow: 'data-chat-flow',
      kind: 'data-chat-flow-kind',
      part: 'data-chat-group-part',
      key: 'data-chat-node-key',
      session: 'data-conversation-session',
      phase: 'data-content-phase',
      wrap: 'data-code-wrap',
    };
    const dom = {
      flow: `[${attr.flow}]`,
      row: `[${attr.kind}]`,
      step: `[${attr.kind}="assistant-step"]`,
      reasoning: `[${attr.part}="reasoning"]`,
      stream: `[${attr.stream}="true"]`,
      live: `[${attr.stream}]`,
      user: `[${attr.kind}="user"]`,
      echo: '[data-submission-echo]:not([data-pending-steering])',
      outlet: '[data-slot="conversation.chat.node"]',
      flowSlot: '[data-slot="conversation.chat.flow"]',
      content: '[data-conversation-content]',
      session: `[${attr.session}]`,
      scroller: '[data-conversation-scroll]',
      follow: `[${attr.follow}]`,
      embedded: '[data-conversation-variant="embedded"]',
      inactive: `[hidden],[${attr.phase}="inactive"]`,
      active: `[${attr.phase}="active"]`,
      seat: '[data-composer-seat]',
      composer: '[data-composer-card]',
      input: '[data-composer-input]',
      composing: '[data-composer-composing]',
      send: 'button[aria-busy="false"]:not(:disabled)',
      bubble: '[data-message-bubble]',
      legacyBubble: 'div[class$="_userRow"] > div[class$="_userStack"] > div[class$="_bubble"]',
      attachments: '[data-message-attachments]',
      handle: '[data-width-handle]',
      code: '.md-code-block > [data-code-block-content] > pre',
      codeBlock: '.md-code-block',
      markdown: '.markdown,[class*="_markdown"]',
      think: '[data-variant="think"]:not([data-expanded])',
      process: '[data-step-process-body]',
      hiddenProcess: '[data-turn-process-hidden]',
      inlineProcess: '[data-turn-process-inline]',
      closing: '[data-chat-motion="closing"]',
      chatMotion: '[data-chat-motion]',
      nonChatUI: '[data-menu-popup],[data-model-menu],[data-sidebar-scrollport],[data-slot="settings.section"],[data-conversation-region="composer"]',
    };
    const assistantStep = `${dom.step}:not(${dom.reasoning})`;
    const streamingReply = `${assistantStep} ${dom.stream}`;
    const prose = ':scope > div:first-child > div > :is(p, h1, h2, h3, h4, h5, h6, ul, ol, blockquote)';
    const conversation = dom.content + dom.session;
    // The 0.2 web bundle uses Vite's _markdown_<hash>_<line> CSS modules.
    const legacyMarkdown = name => /^_markdown_[\w-]+_\d+$/.test(name);
    const isMarkdown = el => el && [...el.classList].some(name =>
      name === 'markdown' || name.endsWith('_markdown') || legacyMarkdown(name));
    function displayNode(block) {
      if (block?.matches('.katex-display')) return block;
      // Legacy MarkdownText adds a single wrapper around the display.
      if (block?.childNodes.length === 1 && block.tagName === 'DIV' && isMarkdown(block) &&
          block.firstElementChild?.matches('.katex-display')) return block.firstElementChild;
    }
    function optional(read) {
      try { return read(); } catch { return undefined; }
    }
    const moduleOf = id => optional(() => require(id));
    const hasMethods = (object, ...names) => names.every(name => typeof object?.[name] === 'function');
    const supports = (...args) => optional(() => CSS.supports(...args)) === true;
    const canAnimate = () => hasMethods(window.Element?.prototype, 'animate');
    const reduceQuery = () => optional(() => window.matchMedia('(prefers-reduced-motion: reduce)'));

    // Report only observed contracts. A missing message on an empty page,
    // a disabled preference or a reader away from the tail proves nothing.
    const features = {
      fade: '基础动画', follow: '智能跟随', page: '首屏停靠', send: '用户发送动画',
      preview: '动画预览', width: '正文宽度', fast: '长回复增量排版', history: '历史正文优化',
      math: '公式增量渲染', code: '代码块优化', blocks: '性能优先',
    };
    const statusLabels = { ok: '正常', fallback: '已回退', unsupported: '暂不支持', unknown: '未知' };
    const compatibility = (() => {
      let state = {};
      const listeners = new Set();
      return {
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        snapshot: () => state,
        set(keys, value) {
          if (state[keys] === value) return;
          let changed = false;
          for (const key of keys.split(' ')) {
            if (state[key] === value) continue;
            if (!changed) state = { ...state };
            state[key] = value;
            changed = true;
          }
          if (changed) for (const fn of listeners) fn();
        },
      };
    })();
    const report = compatibility.set;

    // Isolate optional effects and unwind even a partially installed feature.
    function install(ctx, label, keys, start) {
      const cleanups = [];
      let closed = false;
      function dispose() {
        if (closed) return;
        closed = true;
        for (const off of cleanups.reverse()) optional(off);
      }
      function fail() {
        if (closed) return;
        dispose();
        if (keys) report(keys, 'fallback');
      }
      function guard(fn) {
        return (...args) => {
          if (closed) return;
          try { return fn(...args); } catch { fail(); }
        };
      }
      function defer(off) {
        if (typeof off !== 'function') return;
        if (closed) optional(off);
        else cleanups.push(off);
      }
      try {
        ctx.effect(() => {
          guard(() => defer(start({ guard, defer })))();
          return dispose;
        }, 'dsh-stream-fade: ' + label);
      } catch { fail(); }
    }

    const managed = 'data-dsh-stream-fade';
    const maskProperty = '--dsh-stream-fade-mask';
    const sizing = 'data-dsh-stream-reveal';
    const heightProperty = '--dsh-stream-reveal-height';
    const scrollMs = 400;
    const idleFillMs = 240;
    const rowMs = 850;
    const inkMs = 140;
    const holdMs = scrollMs;
    const releaseMs = 420;
    const maxFrameMs = 32;
    const maxRowsPerSecond = 14;
    const measureMs = 1000 / 60;
    const motionKey = 'dsh-stream-fade.motionMode';
    const firstPageKey = 'dsh-stream-fade.firstPage';
    const startTopKey = 'dsh-stream-fade.startAtTop';
    const startHeight = '--dsh-stream-start-height';
    const pageMark = 'data-dsh-stream-first-page';
    const motionModes = new Set(['native', 'standard', 'experimental']);
    const originMark = 'data-dsh-stream-fade-origin';
    const overlayMark = 'data-dsh-stream-fade-overlay';
    const activeMark = 'data-dsh-stream-fade-active';
    const expSegmentMs = 600;
    const expRenewMs = 200;
    const expReleaseMs = 420;
    const expHoldMs = 80;
    // All installed views share one motion preference. Unknown stored values
    // never disable the standard path or interrupt a stream with a guess.
    const motion = (() => {
      const listeners = new Set();
      let mode = 'standard';
      let firstPage = true;
      let startTop = false;
      const read = () => {
        try {
          firstPage = localStorage.getItem(firstPageKey) !== 'off';
          startTop = localStorage.getItem(startTopKey) === 'on';
          const stored = localStorage.getItem(motionKey);
          mode = motionModes.has(stored) ? stored : 'standard';
        } catch {
          mode = 'standard';
        }
      };
      const notify = () => {
        for (const fn of listeners) fn();
      };
      const sync = event => {
        if (event.key !== null && ![motionKey, firstPageKey, startTopKey].includes(event.key)) return;
        const previous = mode;
        const previousPage = firstPage;
        const previousTop = startTop;
        read();
        if (previous !== mode || firstPage !== previousPage || previousTop !== startTop) notify();
      };
      read();
      return {
        mount() {
          read();
          window.addEventListener('storage', sync);
          return () => window.removeEventListener('storage', sync);
        },
        get mode() { return mode; },
        pageSnapshot: () => firstPage,
        topSnapshot: () => startTop,
        setStartTop(enabled) {
          if (enabled === startTop) return;
          startTop = enabled;
          try { localStorage.setItem(startTopKey, enabled ? 'on' : 'off'); } catch {}
          notify();
        },
        setFirstPage(enabled) {
          if (enabled === firstPage) return;
          firstPage = enabled;
          try { localStorage.setItem(firstPageKey, enabled ? 'on' : 'off'); } catch {}
          notify();
        },
        snapshot: () => mode,
        subscribe(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        set(value) {
          const next = motionModes.has(value) ? value : 'standard';
          if (next === mode) return;
          try {
            localStorage.setItem(motionKey, next);
          } catch {
            // A disabled storage area must not leave the UI and controller disagreeing.
          }
          mode = next;
          notify();
        },
      };
    })();

    // Only the assistant view gets a delayed *display* snapshot. Never buffer
    // session events, replace shared Markdown exports, or alter slot children.
    const adaptive = (() => {
      const key = 'dsh-stream-fade.adaptive';
      const listeners = new Set();
      let ready = false, enabled = true;
      const notify = () => { for (const fn of listeners) fn(); };
      function read() {
        try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
      }
      function sync(event) {
        if (event.key !== null && event.key !== key) return;
        read();
        notify();
      }
      return {
        mount() {
          read();
          window.addEventListener('storage', sync);
          const off = motion.subscribe(notify);
          return () => { off(); window.removeEventListener('storage', sync); };
        },
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        ready: () => ready,
        enabled: () => enabled,
        active: () => ready && enabled && motion.mode !== 'native',
        available(value) {
          if (ready !== value) { ready = value; notify(); }
        },
        set(value) {
          enabled = value;
          try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
          notify();
        },
      };
    })();

    // Start-to-layout elapsed time includes other React work in the same
    // commit. Use it as a load signal, not as an exact parser measurement.
    function intervalFor(cost) {
      if (cost >= 18) return 50;
      if (cost >= 9) return 1000 / 30;
      if (cost >= 5) return 25;
      if (cost >= 3) return 1000 / 60;
      return 0;
    }

    const displayStatus = booleanPreference('dsh-stream-fade.renderStatus', false);

    const fastRootAttr = 'data-dsh-stream-fade-fast-root';
    const fastParaAttr = 'data-dsh-stream-fade-fast-paragraph';
    const fastTextDanger = /[`*_\[\]<&~|]/;

    const segmentAttr = 'data-dsh-stream-segment';
    const nativeReasons = new WeakMap();
    const fastViews = new WeakMap();
    const measuredMath = 'data-dsh-stream-math-measured';
    const mathHeight = '--dsh-stream-math-height';

    // Each finished parser block owns one element, separated by text nodes.
    // Only observe immutable, top-level display math. CSS decides what is far
    // enough offscreen to skip, including during reverse scrolling or search.
    function measureDisplays(root) {
      const measured = new Set();
      let cursor = 0, limit = 0, width, frame, batchTimer;
      let stopped = false;
      function stop() {
        if (stopped) return;
        stopped = true;
        clearTimeout(batchTimer);
        sizes.disconnect();
        document.fonts?.removeEventListener?.('loadingdone', invalidate);
        if (frame !== undefined) cancelAnimationFrame(frame);
        clear();
      }
      const safely = fn => (...args) => {
        if (stopped) return;
        try { fn(...args); } catch { stop(); }
      };
      const sizes = new ResizeObserver(safely(entries => {
        for (const entry of entries) {
          const el = entry.target;
          if (el === root) {
            const next = entry.contentRect.width;
            if (width !== undefined && Math.abs(next - width) > 0.5) invalidate();
            width = next;
            continue;
          }
          const height = entry.contentBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
          if (!(height > 0) || el.parentElement !== root || !el.isConnected) continue;
          sizes.unobserve(el);
          el.style.setProperty(mathHeight, height + 'px');
          el.setAttribute(measuredMath, '');
          measured.add(el);
        }
      }));
      function clear() {
        for (const el of measured) {
          el.removeAttribute(measuredMath);
          el.style.removeProperty(mathHeight);
        }
        measured.clear();
      }
      const invalidate = safely(() => {
        if (frame !== undefined) return;
        frame = requestAnimationFrame(safely(() => {
          frame = undefined;
          for (const el of measured) if (el.parentElement === root) sizes.observe(el);
          clear();
        }));
      });
      const flushBatch = safely(() => {
        clearTimeout(batchTimer);
        batchTimer = undefined;
        while (cursor < limit && cursor < root.childElementCount) {
          const el = root.children[cursor++];
          if (displayNode(el)) sizes.observe(el);
        }
      });
      safely(() => {
        sizes.observe(root);
        document.fonts?.addEventListener?.('loadingdone', invalidate);
      })();
      return {
        advance(end) {
          if (stopped) return;
          // These blocks have just left the tail buffer. Group size/style
          // writes instead of causing another layout on every appended line.
          limit = end;
          if (limit - cursor >= 8) flushBatch();
          else if (limit > cursor && batchTimer === undefined) batchTimer = setTimeout(flushBatch, 180);
        },
        stop,
      };
    }

    // The parser replaces its generation on any rewrite. During appends the
    // completed prefix is memoized, so validate only new blocks and the tail.
    function inspectFastView(root, snapshot, streaming) {
      let view = fastViews.get(root);
      if (!view || view.gen !== snapshot.gen) {
        view?.sizes?.stop();
        view = { gen: snapshot.gen, checked: 0, math: false };
        fastViews.set(root, view);
      }
      const count = root.childElementCount;
      const aligned = count === snapshot.count;
      view.segment = snapshot.segment;
      // A changed renderer can silently return an empty subtree instead
      // of throwing. Never leave a nonempty portal without visible output.
      if (snapshot.count && !count) return false;
      if (snapshot.hasMath && streaming) {
        const start = aligned ? view.checked : 0;
        let math = view.confirmedMath;
        for (let i = start; i < count; ++i) {
          const block = root.children[i];
          // A legacy renderer without math fences can return ordinary code
          // instead of a display. Let the host handle the original source.
          if (block.tagName === 'DIV' && isMarkdown(block) && !displayNode(block)) return false;
          if (block.matches('.katex-error') || block.querySelector('.katex-error')) return false;
          if (!math && (block.matches('.katex') || block.querySelector('.katex'))) math = true;
          if (aligned && i < snapshot.complete) view.confirmedMath = math;
        }
        view.math = math;
        view.checked = aligned ? snapshot.complete : 0;
      }
      if (streaming && aligned && snapshot.displays >= 24 && !root.classList.contains('dpb-cv') &&
          typeof ResizeObserver === 'function' && root.closest(dom.scroller) && supports('content-visibility', 'auto')) {
        view.sizes ??= optional(() => measureDisplays(root));
        view.sizes?.advance(Math.min(snapshot.complete, count - 4));
      } else if (view.sizes) {
        view.sizes.stop();
        view.sizes = null;
      }
      return true;
    }
    function markdownReason(text) {
      if (/(?:^|\n) {0,3}(?:`{3,}|~{3,})|(?:^|\n) {4}/.test(text)) return '代码块';
      if (text.includes('|')) return '表格或竖线';
      if (/(?:^|\n)#{1,6}(?:[ \t]|$)/.test(text)) return '标题';
      if (/(?:^|\n)\d+[.)](?:[ \t]|$)/.test(text)) return '有序列表';
      if (/(?:^|\n)[+*-] /.test(text)) return '无序列表';
      if (/(?:^|\n)>/.test(text)) return '引用';
      if (/https?:|www\.|\]\(/i.test(text)) return '链接';
      if (text.includes('**') || text.includes('__')) return '加粗';
      if (text.includes('\\') || text.includes('$')) return '公式边界';
      if (text.includes('`')) return '行内代码';
      return '复杂排版';
    }

    function copyFastKatexAsTex(event, root) {
      const selection = root.ownerDocument.getSelection();
      if (event.defaultPrevented || event.clipboardData === null || selection === null ||
          selection.rangeCount !== 1 || selection.isCollapsed) return;
      const range = selection.getRangeAt(0).cloneRange();
      if (!root.contains(range.commonAncestorContainer)) return;
      const closestFormula = node => {
        const element = node instanceof Element ? node : node.parentElement;
        return element?.closest('.katex-display') ?? element?.closest('.katex') ?? null;
      };
      const startFormula = closestFormula(range.startContainer);
      if (startFormula !== null) range.setStartBefore(startFormula);
      const endFormula = closestFormula(range.endContainer);
      if (endFormula !== null) range.setEndAfter(endFormula);
      const fragment = range.cloneContents();
      const formulas = [...fragment.querySelectorAll('.katex')];
      if (formulas.length === 0) return;
      for (const formula of formulas) {
        const tex = formula.querySelector('annotation[encoding="application/x-tex"]')?.textContent.trim();
        if (tex === undefined) continue;
        const delimiter = formula.closest('.katex-display') === null ? '$' : '$$';
        formula.replaceWith(`${delimiter}${tex}${delimiter}`);
      }
      const container = root.ownerDocument.createElement('div');
      container.style.cssText = 'position:fixed;top:0;left:-100000px;pointer-events:none';
      container.append(fragment);
      root.append(container);
      try {
        event.clipboardData.setData('text/plain', container.innerText);
        event.clipboardData.setData('text/html', container.innerHTML);
      } finally {
        container.remove();
      }
      event.preventDefault();
    }

    // Plain text and closed TeX math while a reply streams. The parser keeps
    // every completed block and only re-reads the unresolved tail; anything
    // Markdown could interpret differently hands the message back to the host.
    function createFastEngine(React, createPortal, MarkdownText, FenceMathBlock) {
      let generation = 0;
      const mathLabels = Object.freeze({});
      const InlineFormula = React.memo(function FastInlineFormula({ source }) {
        return React.createElement(MarkdownText, { text: source, streaming: false, labels: mathLabels });
      });
      const DisplayFormula = React.memo(function FastDisplayFormula({ tex }) {
        return React.createElement(FenceMathBlock, { code: tex });
      });
      const singleBar = /[A-Za-z0-9`\\]/;
      const lineTrigger = /^[#>\-+*`~|=]/;

      const Segment = React.memo(function Segment({ source, label }) {
        return React.createElement('div', { [segmentAttr]: label },
          React.createElement(MarkdownText, { text: source, streaming: false, labels: mathLabels }));
      });

      function renderBlock(block) {
        if (block.kind === 'segment') {
          return React.createElement(Segment, { key: block.key, source: block.source, label: block.label });
        }
        if (block.kind === 'display') {
          return React.createElement(DisplayFormula, { key: block.key, tex: block.tex });
        }
        if (block.kind === 'raw') {
          return React.createElement('p', { key: block.key }, block.text);
        }
        const children = [];
        for (const part of block.parts) {
          if (typeof part === 'string') children.push(part);
          else children.push(React.createElement(InlineFormula, { key: part.key, source: part.source }));
        }
        if (block.parts.some(part => typeof part !== 'string')) {
          return React.createElement('div', { key: block.key, [fastParaAttr]: '' }, children);
        }
        return React.createElement('p', { key: block.key }, children);
      }

      function dollarRun(text, at) {
        let end = at;
        while (text.charCodeAt(end) === 36) end++;
        return end - at;
      }

      function lineEndingInvalid(text, at) {
        let spaces = 0, p = at - 1;
        while (p >= 0 && text[p] === ' ') { spaces++; p--; }
        if (spaces >= 2) return true;
        let k = at + 1;
        while (k < text.length && (text[k] === ' ' || text[k] === '\t')) k++;
        return k < text.length && text[k] === '\n';
      }

      function scanMath(text, openStart, count, type) {
        const len = text.length;
        const contentStart = openStart + (type === 'paren' ? 2 : count);
        let i = contentStart;
        while (i < len) {
          const ch = text[i];
          if (ch === '\\') {
            if (i + 1 >= len) return { status: 'pending' };
            const next = text[i + 1];
            if (type === 'paren') {
              if (next === ')') {
                const tex = text.slice(contentStart, i);
                if (!/\S/.test(tex)) return { status: 'fail' };
                return { status: 'closed', tex, after: i + 2, opener: openStart, type, count };
              }
              if (next === '(' || next === '\n') return { status: 'fail' };
              i += 2;
              continue;
            }
            if (next === '\n') return { status: 'fail' };
            i += 2;
            continue;
          }
          if (type !== 'paren' && ch === '\n') {
            if (lineEndingInvalid(text, i)) return { status: 'fail' };
            i++;
            continue;
          }
          if (type === 'paren') {
            if (ch === '\n' && lineEndingInvalid(text, i)) return { status: 'fail' };
            i++;
            continue;
          }
          if (ch === '$') {
            const run = dollarRun(text, i);
            if (run < count) { i += run; continue; }
            if (run > count) return { status: 'fail' };
            const tex = text.slice(contentStart, i);
            if (!/\S/.test(tex)) return { status: 'fail' };
            const after = i + run;
            if (count === 1) {
              if (after >= len) return { status: 'closed', tex, after, opener: openStart, type, count };
              const next = text[after];
              if (next === '\\') {
                const afterNext = text[after + 1];
                if (afterNext === undefined || afterNext === '\n' || afterNext === '\r') {
                  return { status: 'closed', tex, after, opener: openStart, type, count };
                }
                return { status: 'fail' };
              }
              if (/[A-Za-z0-9`]/.test(next)) return { status: 'fail' };
            }
            return { status: 'closed', tex, after, opener: openStart, type, count };
          }
          i++;
        }
        return { status: 'pending' };
      }

      function rawBlock(parser, text, start) {
        return { kind: 'raw', key: `${parser.gen}:r:${start}`, start, text: text.slice(start) };
      }

      function displayBlock(parser, start, tex) {
        return { kind: 'display', key: `${parser.gen}:d:${start}`, start, tex };
      }

      function parseDisplay(parser, text, start) {
        const dollars = text.startsWith('$$', start);
        if (dollars) {
          if (text[start + 2] === '$') return { result: 'fallthrough' };
        } else if (!text.startsWith('\\[', start)) {
          return { result: 'fallthrough' };
        }
        const contentStart = start + 2;
        const len = text.length;
        let i = contentStart;
        while (i < len) {
          const ch = text[i];
          if (ch === '\\') {
            if (i + 1 >= len) return { result: 'pending', block: rawBlock(parser, text, start) };
            const next = text[i + 1];
            if (!dollars) {
              if (next === ']') {
                const tex = text.slice(contentStart, i);
                if (!/\S/.test(tex)) return { result: 'unsafe' };
                let k = i + 2;
                while (k < len && (text[k] === ' ' || text[k] === '\t')) k++;
                if (k >= len) return { result: 'current', block: displayBlock(parser, start, tex) };
                if (text[k] === '\n') return { result: 'complete', end: k + 1, block: displayBlock(parser, start, tex) };
                return { result: 'unsafe' };
              }
              if (next === '[') return { result: 'unsafe' };
            }
            i += 2;
            continue;
          }
          if (dollars && ch === '$') {
            const run = dollarRun(text, i);
            if (run === 2) {
              const tex = text.slice(contentStart, i);
              if (!/\S/.test(tex)) return { result: 'fallthrough' };
              let k = i + 2;
              while (k < len && (text[k] === ' ' || text[k] === '\t')) k++;
              if (k >= len) return { result: 'current', block: displayBlock(parser, start, tex) };
              if (text[k] === '\n') return { result: 'complete', end: k + 1, block: displayBlock(parser, start, tex) };
              return { result: 'fallthrough' };
            }
            if (run > 2) return { result: 'fallthrough' };
            i += run;
            continue;
          }
          i++;
        }
        return { result: 'pending', block: rawBlock(parser, text, start) };
      }

      function lineStartsUnsafe(text, at, continuation) {
        if (at >= text.length) return false;
        const ch = text[at];
        if (ch === '$') return continuation && text[at + 1] === '$';
        if (ch === '\\') return at + 1 < text.length && text[at + 1] !== '(';
        if (lineTrigger.test(ch)) return true;
        if (ch >= '0' && ch <= '9') {
          let j = at;
          while (j < text.length && j - at < 9 && text[j] >= '0' && text[j] <= '9') j++;
          if (j - at >= 1 && (text[j] === '.' || text[j] === ')')) {
            const next = text[j + 1];
            if (next === undefined || next === ' ' || next === '\t' || next === '\n') return true;
          }
        }
        return false;
      }

      function mathPart(parser, text, r) {
        parser.hasMath = true;
        let renderSource = text.slice(r.opener, r.after);
        if (r.type === 'dollar' && r.count === 2) {
          if (/\\[()]/.test(r.tex)) return null;
          renderSource = r.tex.includes('$') ? `\\(${r.tex}\\)` : `$${r.tex}$`;
        }
        return { kind: 'math', key: `${parser.gen}:m:${r.opener}`, source: renderSource };
      }

      function parseParagraph(parser, text, start) {
        const len = text.length;
        let i = start;
        const parts = [];
        let buffer = '';
        const flush = () => {
          if (!buffer) return;
          if (typeof parts[parts.length - 1] === 'string') parts[parts.length - 1] += buffer;
          else parts.push(buffer);
          buffer = '';
        };
        const finish = (complete, end) => {
          flush();
          const maybeMath = parts.some(p => typeof p !== 'string' || /[$\\]/.test(p));
          return {
            ok: true, complete, end,
            block: parts.length ? { kind: 'paragraph', key: `${parser.gen}:p:${start}`, start, parts, maybeMath } : null,
          };
        };
        let lineHasContent = false;
        let firstLine = true;
        while (i < len) {
          const ch = text[i];
          if (ch === ' ' || ch === '\t') {
            let j = i;
            while (j < len && (text[j] === ' ' || text[j] === '\t')) j++;
            if (!lineHasContent) {
              if (j >= len) return finish(false, len);
              if (text[j] === '\n') return finish(true, j);
              return { ok: false };
            }
            if (j >= len) { i = len; break; }
            if (text[j] === '\n') {
              const ws = text.slice(i, j);
              if (ws.includes('\t') || ws.length >= 2) return { ok: false };
              i = j;
              continue;
            }
            buffer += text.slice(i, j);
            i = j;
            continue;
          }
          if (ch === '\n') {
            if (i + 1 >= len) { i = len; break; }
            const next = text[i + 1];
            if (next === '\n' || text.startsWith('$$', i + 1) || text.startsWith('\\[', i + 1) ||
                (next === '#' && /^#{1,6}(?:[ \t\n]|$)/.test(text.slice(i + 1, i + 8)))) {
              return finish(true, i + 1);
            }
            if (next === ' ' || next === '\t') {
              let j = i + 1;
              while (j < len && (text[j] === ' ' || text[j] === '\t')) j++;
              if (j >= len) { i = len; break; }
              if (text[j] === '\n') return finish(true, j);
              return { ok: false };
            }
            buffer += '\n';
            i++;
            lineHasContent = false;
            firstLine = false;
            continue;
          }
          if (!lineHasContent) {
            lineHasContent = true;
            if (!firstLine && lineStartsUnsafe(text, i, true)) return { ok: false };
          }
          if (ch === '$') {
            const run = dollarRun(text, i);
            if (run >= 3) { buffer += text.slice(i, i + run); i += run; continue; }
            if (run === 2) {
              const r = scanMath(text, i, 2, 'dollar');
              if (r.status === 'closed') {
                const part = mathPart(parser, text, r);
                if (!part) return { ok: false };
                flush();
                parts.push(part);
                i = r.after;
                continue;
              }
              if (r.status === 'pending') { buffer += text.slice(i); i = len; break; }
              buffer += '$$';
              i += 2;
              continue;
            }
            const prev = i > 0 ? text[i - 1] : '';
            if (prev && singleBar.test(prev)) { buffer += '$'; i++; continue; }
            const r = scanMath(text, i, 1, 'dollar');
            if (r.status === 'closed') {
              const part = mathPart(parser, text, r);
              if (!part) return { ok: false };
              flush();
              parts.push(part);
              i = r.after;
              continue;
            }
            if (r.status === 'pending') { buffer += text.slice(i); i = len; break; }
            buffer += '$';
            i++;
            continue;
          }
          if (ch === '\\') {
            if (i + 1 === len) { buffer += ch; i++; break; }
            if (text[i + 1] === '(') {
              const r = scanMath(text, i, 0, 'paren');
              if (r.status === 'closed') {
                const part = mathPart(parser, text, r);
                if (!part) return { ok: false };
                flush();
                parts.push(part);
                i = r.after;
                continue;
              }
              if (r.status === 'pending') { buffer += text.slice(i); i = len; break; }
            }
            return { ok: false };
          }
          if (fastTextDanger.test(ch) || ch === '@') return { ok: false };
          if (ch === ':' && /https?$/.test(text.slice(Math.max(start, i - 5), i))) return { ok: false };
          if (ch === '.' && text.slice(Math.max(start, i - 3), i).toLowerCase() === 'www') return { ok: false };
          buffer += ch;
          i++;
        }
        return finish(false, i);
      }

      // Segment only context-independent Markdown. Keep links, code, raw
      // HTML, references, table syntax and indentation with the full document.
      function isolatedBlock(parser, text, start) {
        const lineEnd = text.indexOf('\n', start);
        const first = text.slice(start, lineEnd < 0 ? undefined : lineEnd);
        const heading = /^#{1,6}(?:[ \t]|$)/.test(first);
        const ordered = /^\d{1,9}[.)](?:[ \t]|$)/.test(first);
        const bullet = /^[-+*](?:[ \t]|$)/.test(first);
        const strong = first.includes('**') || first.includes('__') || first.endsWith('*') || first.endsWith('_');
        if (!heading && !ordered && !bullet && !strong) return null;
        const nextBlock = lineEnd >= 0 && (text.startsWith('$$', lineEnd + 1) ||
          text.startsWith('\\[', lineEnd + 1) || text[lineEnd + 1] === '#');
        const end = heading || (strong && !ordered && !bullet && nextBlock) ? lineEnd : text.indexOf('\n\n', start);
        const source = text.slice(start, end < 0 ? undefined : end);
        if (source.length > 6000 || /[<>&|`~\[\]@\r]|https?:|www\.|(?:^|\n)[ \t]|(?:^|\n)(?:---|\*\*\*|___)/i.test(source)) return null;
        // Inline and display formulas can use square brackets, ampersands or
        // other special characters outside this subset in separate blocks.
        if (!heading && !ordered && !bullet && /\n/.test(source.trimEnd()) && !/\n[$\\]$/.test(source)) return null;
        if ((ordered || bullet) && source.includes('\n')) {
          for (const line of source.trimEnd().split('\n').slice(1)) {
            if (!(ordered ? /^\d{1,9}(?:[.)](?:[ \t]|$)|$)/ : /^[-+*](?:[ \t]|$)/).test(line)) return null;
          }
        }
        if (/[$\\]/.test(source)) parser.hasMath = true;
        const label = heading ? '标题' : ordered ? '有序列表' : bullet ? '无序列表' : '加粗';
        return { complete: end >= 0, end: end < 0 ? text.length : end + 1,
          block: { kind: 'segment', label, key: parser.gen + ':s:' + start, source } };
      }

      class FastParser {
        constructor() {
          this.gen = ++generation;
          this.text = '';
          this.ok = true;
          this.blocks = [];
          this.elements = [];
          this.committed = 0;
          this.current = null;
          this.hasMath = false;
          this.last = null;
          this.failedText = null;
        }
        update(text) {
          if (text === this.text && this.last) return this.last;
          if (!this.ok) {
            // Keep the native fallback for as long as the failed text is only
            // being extended. A rewritten tail may become plain again.
            if (this.failedText && text.startsWith(this.failedText)) return { ok: false };
            this.ok = true;
            this.failedText = null;
            this.text = '';
            this.blocks = [];
            this.elements = [];
            this.committed = 0;
            this.current = null;
            this.hasMath = false;
            this.last = null;
            this.gen = ++generation;
          }
          if (this.text.length > text.length || (this.text.length > 0 && !text.startsWith(this.text))) {
            this.gen = ++generation;
            this.text = '';
            this.blocks = [];
            this.elements = [];
            this.committed = 0;
            this.current = null;
            this.hasMath = false;
            this.last = null;
          }
          // A long uninterrupted CJK/plain paragraph only needs its suffix
          // checked. Keep whitespace and possible cross-chunk syntax on the scanner.
          const current = this.current;
          if (this.text && current?.kind === 'paragraph' && current.parts.length === 1 &&
              typeof current.parts[0] === 'string' && this.text.length === current.start + current.parts[0].length &&
              !/[\\$]/.test(this.text.slice(-1)) && !/[$\\@.:\s`*_\[\]<&~|]/.test(text.slice(this.text.length)) &&
              !current.maybeMath && !/^[0-9]{1,9}$/.test(current.parts[0])) {
            current.parts[0] = text.slice(current.start);
          } else if (text.charCodeAt(0) === 0xFEFF ||
              text.indexOf('\r', this.text.length > 0 ? this.text.length - 1 : 0) !== -1) {
            this.ok = false;
            this.failedText = text;
            return { ok: false };
          } else if (!this.scan(text)) {
            this.ok = false;
            this.failedText = text;
            return { ok: false };
          }
          this.text = text;
          const children = [];
          let displays = 0, segment;
          for (let k = 0; k < this.blocks.length; k++) {
            const block = this.blocks[k];
            if (block.kind === 'display') displays++;
            if (!segment && block.kind === 'segment') segment = block.label;
            if (k) children.push('\n');
            if (!this.elements[k]) this.elements[k] = renderBlock(this.blocks[k]);
            children.push(this.elements[k]);
          }
          if (this.current) {
            if (this.blocks.length) children.push('\n');
            children.push(renderBlock(this.current));
          }
          const snapshot = { ok: true, children, hasMath: this.hasMath, gen: this.gen,
            displays, segment: segment ?? this.current?.label, complete: this.blocks.length,
            count: this.blocks.length + (this.current ? 1 : 0) };
          this.last = snapshot;
          return snapshot;
        }
        // Only reuse unambiguous closed math. Literal delimiters, incomplete
        // tails and unsupported Markdown require the host's final grammar.
        reusableMath(target) {
          if (!this.ok || !this.hasMath || !target?.isConnected || !target.hasAttribute(fastRootAttr)) return false;
          let count = 0;
          for (const block of this.current ? [...this.blocks, this.current] : this.blocks) {
            if (block.kind === 'raw' || block.kind === 'segment') return false;
            if (block.kind === 'display') {
              if (/\n[ \t]*\n|\$/.test(block.tex)) return false;
              count++;
            } else {
              for (const part of block.parts) {
                if (typeof part === 'string') {
                  if (/[$\\]/.test(part)) return false;
                } else {
                  if (/[\r\n]/.test(part.source)) return false;
                  count++;
                }
              }
            }
          }
          return count > 0 && target.querySelectorAll('.katex annotation[encoding="application/x-tex"]').length === count;
        }
        scan(text) {
          const len = text.length;
          let pos = this.committed;
          let current = null;
          while (pos < len) {
            if (text[pos] === '\n') { pos++; continue; }
            if (text[pos] === ' ' || text[pos] === '\t') {
              let j = pos;
              while (j < len && (text[j] === ' ' || text[j] === '\t')) j++;
              if (j >= len) break; // pending indentation, reconsider it with the next chunk
              if (text[j] === '\n') { pos = j + 1; continue; }
              return false;
            }
            if (text.startsWith('$$', pos) || text.startsWith('\\[', pos)) {
              const d = parseDisplay(this, text, pos);
              if (d.result === 'unsafe' || (d.result === 'fallthrough' && pos > 0 &&
                  text[pos - 1] === '\n' && text[pos - 2] !== '\n')) return false;
              if (d.result === 'pending' || d.result === 'current') {
                if (d.block.kind === 'display') this.hasMath = true;
                current = d.block;
                pos = len;
                break;
              }
              if (d.result === 'complete') {
                this.hasMath = true;
                this.blocks.push(d.block);
                pos = d.end;
                this.committed = pos;
                current = null;
                continue;
              }
            }
            let p = lineStartsUnsafe(text, pos, false) ? null : parseParagraph(this, text, pos);
            if (!p?.ok) {
              p = isolatedBlock(this, text, pos);
              if (!p) return false;
            }
            if (p.complete) {
              if (p.block) this.blocks.push(p.block);
              pos = p.end;
              this.committed = pos;
              current = null;
              continue;
            }
            current = p.block;
            pos = p.end;
            break;
          }
          if (pos >= len && current === null) this.committed = len;
          this.current = current;
          return true;
        }
      }

      function resolveTarget(cache, sessionId, key, replyOnly = false) {
        if (typeof document === 'undefined') return null;
        const cached = cache.target;
        if (!replyOnly && cached && cached.isConnected && cache.reply?.isConnected &&
            cache.reply.hasAttribute(attr.stream) &&
            (cached.hasAttribute(fastRootAttr) || cached.childNodes.length === 0)) return cached;
        cache.target = null;
        cache.reply = null;
        const keyText = String(key);
        const find = list => {
          let match = null, count = 0;
          for (const el of list) {
            if (el.getAttribute(attr.part) === 'reasoning') continue;
            if (el.getAttribute(attr.key) !== keyText) continue;
            count++;
            if (!match) match = el;
          }
          return count === 1 ? match : count > 1 ? undefined : null;
        };
        let reply = null;
        let steps = null;
        if (sessionId != null) {
          const containers = document.querySelectorAll(conversation);
          let scope = null;
          for (const container of containers) {
            if (container.getAttribute(attr.session) !== String(sessionId)) continue;
            if (scope) return null;
            scope = container;
          }
          if (containers.length && !scope) return null;
          if (scope) steps = scope.querySelectorAll(dom.step);
        }
        if (steps) {
          const step = find(steps);
          if (step === undefined) return null;
          if (step) reply = step.firstElementChild;
        } else {
          const all = document.querySelectorAll(dom.step);
          if (all.length > 0) {
            const step = find(all);
            if (step === undefined || step === null) return null;
            reply = step.firstElementChild;
          } else {
            const streaming = document.querySelectorAll(dom.stream);
            if (streaming.length === 1) reply = streaming[0];
          }
        }
        // rc.4 SlotOutlet wraps the keyed AssistantNodeView in a display:contents
        // anchor. Only unwrap that exact single-child outlet, never arbitrary descendants.
        if (reply?.matches(dom.outlet) && reply.childElementCount === 1) {
          reply = reply.firstElementChild;
        }
        if (!reply || !reply.matches(dom.stream)) return null;
        if (replyOnly) return reply;
        const body = reply.firstElementChild;
        const target = body?.lastElementChild;
        if (target?.tagName !== 'DIV' || !isMarkdown(target)) return null;
        if (!target.hasAttribute(fastRootAttr) && target.childNodes.length !== 0) return null;
        cache.reply = reply;
        cache.target = target;
        return target;
      }

      return {
        createParser: () => new FastParser(),
        createPortal,
        resolveTarget,
      };
    }

    function booleanPreference(key, initial) {
      const listeners = new Set();
      let enabled = initial;
      function read() {
        try {
          const value = localStorage.getItem(key);
          enabled = value === 'on' ? true : value === 'off' ? false : initial;
        } catch {}
      }
      read();
      function publish() { for (const listener of listeners) listener(); }
      return {
        snapshot: () => enabled,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        sync(event) {
          if (event.key !== null && event.key !== key) return;
          read();
          publish();
        },
        set(value) {
          enabled = value;
          try { localStorage.setItem(key, value ? 'on' : 'off'); } catch {}
          publish();
        },
      };
    }
    const historyMode = booleanPreference('dsh-stream-fade.historyWindow', true);
    const resizeMode = booleanPreference('dsh-stream-fade.resizeOptimization', true);
    const codeMode = booleanPreference('dsh-stream-fade.longCode', false);
    const performanceMode = booleanPreference('dsh-stream-fade.performanceMode', false);
    const sendMotion = booleanPreference('dsh-stream-fade.sendMotion', true);
    // Tuning changes apply to the next animation without restarting the
    // follow controller or releasing space under a short reply.
    function tuningPreference(key, initial, valid) {
      const listeners = new Set();
      function read() {
        try {
          const value = JSON.parse(localStorage.getItem(key));
          if (valid(value)) return value;
        } catch {}
        return initial;
      }
      let current = read();
      function publish(value) {
        current = value;
        for (const listener of listeners) listener();
      }
      return {
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        snapshot: () => current,
        set(value) {
          if (!valid(value) || value === current) return;
          try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
          publish(value);
        },
        sync(event) { if (event.key === key || event.key === null) publish(read()); },
      };
    }
    const sendDefaults = { distance: 32, speed: 85 };
    const sendTuning = tuningPreference('dsh-stream-fade.sendTuning', sendDefaults, value =>
      Number.isInteger(value?.distance) && value.distance >= 0 && value.distance <= 64 &&
      Number.isInteger(value.speed) && value.speed >= 50 && value.speed <= 150);
    const startDuration = tuningPreference('dsh-stream-fade.startDuration', 1, value =>
      Number.isFinite(value) && value >= 0.5 && value <= 2 && Number.isInteger(value * 10));

    // Share the exact same easing, speed and distance in the preview and chat.
    function animateSendBubble(target, tall, id) {
      const { distance, speed } = sendTuning.snapshot();
      const travel = tall ? Math.round(distance / 3) : distance;
      const scale = tall ? 1 : 1 - Math.min(0.025, distance / 1600);
      return target.animate([
        { opacity: 0, transform: 'translateY(' + travel + 'px) scale(' + scale + ')' },
        { opacity: 1, transform: 'none' },
      ], { id, duration: Math.round(32000 / speed), easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    }

    // A seat remains owned by ChatFlow. Only its assistant child can be
    // replaced, through React. The registry never stores the message text.
    let historyUnavailable = false;
    const historySeats = new Map();
    let refreshWindow;
    function seatKey(session, key) { return JSON.stringify([String(session), String(key)]); }
    function wrapHistory(React, Assistant, binding) {
      return React.memo(function HistoryAssistant(props) {
        const { node, sessionId, groupPart } = props;
        const data = node?.data;
        const eligible = binding.live && node?.kind === 'assistant-step' && sessionId != null && node.key != null &&
          node.visibility !== 'hidden' && (groupPart == null || groupPart === 'response') &&
          data?.status === 'settled' && !data.interrupted && !data.error &&
          Array.isArray(data.blocks) && data.blocks.some(b => b.kind === 'text' && b.text) &&
          data.blocks.every(b => b.kind === 'text' || (groupPart === 'response' && b.kind === 'reasoning'));
        const key = eligible ? seatKey(sessionId, node.key) : null;
        const [spacer, setSpacer] = React.useState(null);
        React.useLayoutEffect(() => {
          if (!key) return;
          const seat = {
            parked: false, live: true,
            sections(view) {
              if (!this.live || this.parked || this.view === view) return;
              this.view = view;
              setSpacer(view ? { view, key, data } : null);
            },
            display(height) {
              if (!this.live || this.parked === Boolean(height)) return;
              this.view = undefined;
              this.parked = Boolean(height);
              setSpacer(height ? { height, key, data } : null);
            },
          };
          const peers = historySeats.get(key) ?? new Set();
          historySeats.set(key, peers);
          peers.add(seat);
          refreshWindow?.();
          return () => {
            seat.live = false;
            peers.delete(seat);
            if (!peers.size) historySeats.delete(key);
            if (seat.parked || seat.view) setSpacer(null);
            refreshWindow?.();
          };
        }, [key, data]);
        if (key && spacer?.key === key && spacer.data === data) {
          // React owns the shell. Only the private, read-only copy inside it
          // is windowed. Never detach a child from the host's React tree.
          if (spacer.view) return React.createElement('div', {
            key: 'sections', 'data-dsh-history-sections': '', className: spacer.view.className, ref: spacer.view.mount,
          });
          return React.createElement('div', {
            'data-dsh-history-spacer': '', 'aria-hidden': 'true',
            style: { height: spacer.height + 'px', pointerEvents: 'none', overflow: 'hidden' },
          });
        }
        return React.createElement(Assistant, props);
      });
    }

    function wrapAssistant(React, Original, binding) {
      const idle = () => () => {};
      const inactive = () => false;
      const active = () => binding.live && adaptive.active();
      return React.memo(function StreamFadeAssistant(props) {
        const { node, sessionId, groupPart } = props;
        const data = node?.data;
        const blocks = data?.blocks;
        const tail = Array.isArray(blocks) && blocks.at(-1);
        const textStep = node?.kind === 'assistant-step' && node.visibility !== 'hidden' &&
          sessionId != null && node.key != null && (groupPart == null || groupPart === 'response') &&
          tail?.kind === 'text' && typeof tail.text === 'string' && tail.text.length > 0;
        const eligible = textStep && data?.status === 'running';
        const settled = textStep && data?.status === 'settled' && !data.interrupted && !data.error;
        const previousFast = React.useRef(null);
        const listen = eligible || (settled && previousFast.current !== null);
        const enabled = React.useSyncExternalStore(listen ? adaptive.subscribe : idle, listen ? active : inactive);
        const previous = React.useRef(null);
        const fast = binding.fast;
        const fastState = React.useRef(null);
        if (fastState.current === null) {
          fastState.current = {
            identity: '', parser: null, stored: 'host', blocked: false, hostCache: null, target: null, reply: null,
          };
        }
        const fs = fastState.current;
        const [, wake] = React.useReducer(n => n + 1, 0);
        const last = previous.current;
        const now = enabled ? performance.now() : 0;
        // Check the last *received* text too, so a rewrite within a pending
        // suffix (retry, replacement or rollback) is shown immediately.
        const same = enabled && last && last.sessionId === sessionId && last.key === node.key &&
          last.turn === data.turn && last.step === data.step && last.anchor === node.anchorSeq && last.time === data.time &&
          last.part === groupPart && last.blocks.length === blocks.length &&
          blocks.every((b, i) => i === blocks.length - 1 || b === last.blocks[i]) &&
          tail.text.startsWith(last.received);
        // Only host Markdown needs the old long-tail display throttle.
        const interval = same && eligible && tail.text.length >= 1024 && !previousFast.current
          ? intervalFor(last.cost) : 0;
        const holding = interval > 0 && now < last.start + interval &&
          tail.text !== last.blocks.at(-1).text;
        const shown = holding ? last.blocks : blocks;
        // rc.4 replaces the first token's time with the message completion
        // time. Preserve only the same committed step at this boundary. A new
        // block index or retry must establish a new target after host commit.
        const identity = JSON.stringify([sessionId, node?.key, data?.turn, data?.step, node?.anchorSeq,
          groupPart ?? '', blocks?.length]);
        const finishing = settled && data.finalNode != null && previousFast.current?.identity === identity &&
          !previousFast.current.retained && previousFast.current.text === tail.text;
        if (fs.identity !== identity || (fs.time !== data?.time && !finishing)) {
          fs.identity = identity;
          fs.stored = 'host';
          fs.parser = null;
          fs.blocked = false;
          fs.reason = null;
          fs.hostCache = null;
          fs.target = null;
          fs.reply = null;
        }
        fs.time = data?.time;
        const shownTail = Array.isArray(shown) ? shown.at(-1) : undefined;
        const presented = previousFast.current;
        const retain = enabled && fast && settled && !fs.blocked && fs.stored === 'portal' &&
          presented?.identity === identity && presented.text === tail.text && presented.size === blocks.length &&
          fs.parser?.text === tail.text && fs.reply?.firstElementChild?.lastElementChild === fs.target &&
          (presented.retained || fs.parser.reusableMath(fs.target));
        let snapshot = null;
        let wantFast = false;
        if (fast && enabled && eligible && !fs.blocked) {
          if (!fs.parser) fs.parser = fast.createParser();
          snapshot = fs.parser.update(shownTail.text);
          wantFast = snapshot.ok && (binding.math || !snapshot.hasMath);
        } else if (retain) {
          snapshot = presented.snapshot;
          wantFast = true;
        }
        const stored = fs.stored;
        // On handoff React removes the portal and restores the native Markdown
        // in one commit. An intermediate empty reply would let rc.4's parent
        // layout effect measure a collapsed floor and clamp scrollTop to it.
        const hostEmpty = wantFast;
        let target = null;
        if (stored === 'portal' && wantFast && fast) {
          target = retain ? fs.target : fast.resolveTarget(fs, sessionId, node.key);
        }
        const showPortal = stored === 'portal' && wantFast && target !== null && snapshot !== null;
        let renderProps = props;
        if (hostEmpty && shownTail?.kind === 'text') {
          const prefix = shown.slice(0, -1);
          const lastBlock = shown.at(-1);
          const version = `${identity}|${data?.status}|${data?.interrupted}|${node.visibility}|${data?.finalNode != null}|${data?.error != null}`;
          const cache = fs.hostCache;
          const valid = wantFast && !retain && cache && cache.version === version && cache.prefix.length === prefix.length &&
            cache.prefix.every((b, i) => b === prefix[i]) && cache.tailKind === lastBlock.kind;
          if (!valid) {
            const emptyNode = {
              ...node,
              data: { ...data, blocks: [...prefix, { ...lastBlock, text: '' }] },
            };
            fs.hostCache = { version, prefix, tailKind: lastBlock.kind, node: emptyNode };
          }
          renderProps = { ...props, node: fs.hostCache.node };
        } else if (holding) {
          renderProps = { ...props, node: { ...node, data: { ...data, blocks: shown } } };
        }
        React.useLayoutEffect(() => {
          previousFast.current = showPortal ? {
            identity, text: shownTail.text, size: shown.length, snapshot, retained: Boolean(retain),
          } : null;
          if (!enabled || !eligible) { previous.current = null; return; }
          const changed = !same || tail.text !== last.blocks.at(-1).text;
          const commit = performance.now();
          // Ignore the initial mount, idle re-renders and held snapshots.
          // Smooth the signal so one expensive commit won't pin a cheap tail.
          let cost = same ? last.cost : 0;
          if (same && changed && !holding) {
            cost = cost * 0.65 + Math.min(40, commit - now) * 0.35;
          }
          previous.current = {
            sessionId, key: node.key, turn: data.turn, step: data.step, anchor: node.anchorSeq, time: data.time,
            part: groupPart, received: tail.text, blocks: shown, cost,
            start: !holding && changed ? now : last.start,
          };
          if (!holding) return;
          // One fixed deadline per visible snapshot. The timer never captures
          // text. It re-renders the newest props even if the stream pauses.
          const timer = setTimeout(wake, Math.max(1, Math.ceil(last.start + interval - commit)));
          return () => clearTimeout(timer);
        });
        React.useLayoutEffect(() => {
          if (wantFast) {
            if (fs.stored === 'host') {
              fs.stored = 'portal';
              wake();
            } else if (fs.stored === 'portal' && target === null) {
              fs.blocked = true;
              fs.reason = '正文定位';
              report('fast', 'fallback');
              fs.stored = 'host';
              fs.hostCache = null;
              wake();
            }
          } else if (fs.stored === 'portal') {
            fs.stored = 'host';
            fs.hostCache = null;
          }
        });
        React.useLayoutEffect(() => {
          if (!showPortal || !target || !snapshot) return;
          target.setAttribute(fastRootAttr, '');
          const handler = event => optional(() => copyFastKatexAsTex(event, target));
          target.addEventListener('copy', handler);
          return () => {
            fastViews.get(target)?.sizes?.stop();
            fastViews.delete(target);
            target.removeEventListener('copy', handler);
            target.removeAttribute(fastRootAttr);
          };
        }, [showPortal, target]);
        React.useLayoutEffect(() => {
          if (showPortal) {
            if (!inspectFastView(target, snapshot, !retain && eligible)) {
              fs.blocked = true;
              fs.reason = '公式错误';
              report(snapshot.hasMath ? 'math' : 'fast', 'fallback');
              wake();
            } else {
              report('fast', 'ok');
              if (snapshot.hasMath && fastViews.get(target)?.math) report('math', 'ok');
            }
          }
          if (!showPortal && !eligible && fs.stored === 'host') {
            fs.parser = fs.hostCache = fs.target = fs.reply = null;
          }
        }, [showPortal, target, snapshot, eligible, retain]);
        // Record only a short category, never conversation text. Resolve the
        // host once per fallback, not once per token in a long Markdown reply.
        const rejected = fs.parser?.failedText;
        const failure = !enabled ? '优化关闭' : !fast ? '组件不可用' :
          fs.blocked ? fs.reason : !rejected || !eligible ? null :
          markdownReason(tail.text.slice(Math.max(fs.parser.committed, rejected.length - 240), rejected.length + 64));
        React.useLayoutEffect(() => {
          if (!eligible || !fast || showPortal || !failure) return;
          const reply = fast.resolveTarget({}, sessionId, node.key, true);
          if (!reply) return;
          nativeReasons.set(reply, failure);
          return () => nativeReasons.delete(reply);
        }, [eligible, identity, fast, showPortal, failure]);
        const originalElement = React.createElement(Original, renderProps);
        if (!showPortal || !fast) return originalElement;
        return React.createElement(React.Fragment, null, originalElement,
          fast.createPortal(snapshot.children, target));
      });
    }

    function assistantContract(entry) {
      const view = entry?.component;
      const child = name => entry.children?.['conversation.chat.' + name];
      if (view?.$$typeof !== Symbol.for('react.memo') || typeof view.type !== 'function' ||
          !Object.getOwnPropertyDescriptor(entry, 'component')?.writable) return false;
      // A renamed memo is safe only with the same assistant input and
      // Markdown handoff. Reject generic wrappers and other plugins' views.
      const source = Function.prototype.toString.call(view.type);
      const has = (...tokens) => tokens.every(token => source.includes(token));
      if (!has('node.data', 'data.blocks', 'data.status', 'groupPart')) return false;
      // 0.2 injects image rendering directly. Never treat a damaged modern
      // entry (missing a child slot) as the earlier component.
      if (entry.children === undefined && view.type.name === 'AssistantNodeView' &&
          !has('renderSlot') && has('AssistantMarkdown', 'useTurnData', 'usePresentation',
            'renderMessageImages', 'reasoningHidden', 'turnProcess')) return 'legacy';
      if (['reasoning.body', 'message.images'].every(name =>
          child(name)?.kind === 'single' && child(name).scope === 'session') &&
          has('renderSlot') && (view.type.name === 'AssistantNodeView' ||
            has('AssistantMarkdown', 'useTurnData', 'usePresentation', 'sessionId'))) return 'slots';
      return false;
    }

    // 0.2 exposes display math through settled Markdown only. One closed
    // fence per memoized formula keeps the host's KaTeX and copy semantics.
    function legacyFormula(React, MarkdownText) {
      return function LegacyDisplay({ code }) {
        let fence = '```';
        for (const [run] of code.matchAll(/`{3,}/g)) {
          if (run.length >= fence.length) fence = run + '`';
        }
        return React.createElement(MarkdownText, {
          text: fence + 'math\n' + code + '\n' + fence, streaming: false, labels: {},
        });
      };
    }

    function installAdaptive(ctx, { defer }) {
      const slots = ctx.slots, name = 'conversation.chat.node';
      const React = moduleOf('react');
      const affected = 'fast math history code';
      if (!hasMethods(slots, 'entriesOfSlot', 'subscribe') ||
          !hasMethods(React, 'Component', 'memo', 'createElement', 'useState', 'useRef',
            'useReducer', 'useLayoutEffect', 'useSyncExternalStore')) {
        return report(affected, 'unsupported');
      }
      let binding, stopped = false;
      function detach() {
        if (!binding) return;
        const { entry, original, wrapper } = binding;
        binding.live = false;
        binding = undefined;
        optional(() => { if (entry.component === wrapper) entry.component = original; });
        adaptive.available(false);
      }
      function reconcile() {
        if (stopped) return;
        try {
          const entry = slots.entriesOfSlot(name).find(e => e?.options?.key === 'assistant-step');
          if (binding && entry === binding.entry && entry.component === binding.wrapper) return;
          detach();
          if (!entry) return report(affected, 'unknown');
          const contract = assistantContract(entry);
          if (!contract) return report(affected, 'unsupported');
          const original = entry.component;
          // Child slots, FenceMathBlock and the separate primitives bundle
          // arrived in different releases. Probe each independently.
          const split = contract === 'slots' && moduleOf('@deepseek-ai/dsh-client-ui-primitives/client');
          const primitives = split || moduleOf('@deepseek-ai/dsh-client-ui-primitives');
          const reactDom = moduleOf('react-dom');
          const markdown = optional(() => primitives?.MarkdownText);
          const render = markdown?.$$typeof === Symbol.for('react.memo') ? markdown.type : markdown;
          const canRender = typeof render === 'function' && !!React.Fragment && hasMethods(reactDom, 'createPortal') &&
            Function.prototype.toString.call(render).includes('streaming');
          const fence = optional(() => primitives?.FenceMathBlock);
          // 0.2.1 and 0.2.2-rc.1 have child slots but still render display
          // math only through settled Markdown, just like 0.2.0.
          // A present but invalid export is a broken contract, not an old API.
          const useMarkdown = !split && canRender && !('FenceMathBlock' in primitives);
          const formula = useMarkdown ? legacyFormula(React, markdown) : fence;
          const math = useMarkdown || (typeof fence === 'function' &&
            Function.prototype.toString.call(fence).includes('code'));
          const fast = canRender ? createFastEngine(React, reactDom.createPortal, markdown, formula) : null;
          const next = { entry, original, live: true, fast, math };
          const Assistant = fast ? wrapAssistant(React, original, next) : original;
          const Optimized = wrapHistory(React, Assistant, next);
          // A render/lifecycle failure must re-render the untouched host props,
          // including the text temporarily handed off to a portal.
          next.wrapper = class SafeAssistant extends React.Component {
            state = { failed: false };
            static getDerivedStateFromError() { return { failed: true }; }
            componentDidCatch() {
              if (binding !== next) return;
              detach();
              report(affected, 'fallback');
            }
            render() {
              return React.createElement(this.state.failed || !next.live ? original : Optimized, this.props);
            }
          };
          binding = next;
          entry.component = next.wrapper;
          if (entry.component !== next.wrapper) {
            detach();
            return report(affected, 'unsupported');
          }
          report('fast', fast ? 'unknown' : 'fallback');
          report('math', fast && math ? 'unknown' : 'fallback');
          report('history', hasMethods(reactDom, 'flushSync') && typeof IntersectionObserver === 'function'
            && typeof ResizeObserver === 'function' ? 'unknown' : 'unsupported');
          adaptive.available(true);
        } catch {
          detach();
          report(affected, 'fallback');
        }
      }
      defer(() => { stopped = true; detach(); });
      defer(slots.subscribe(name, reconcile));
      reconcile();
    }

    // Scope observation to a local send gesture. Never inspect the draft,
    // intercept input, or walk message bodies on ordinary transcript updates.
    function installSendMotion({ defer, guard }) {
      const reduce = reduceQuery();
      if (!canAnimate() || !reduce || typeof MutationObserver !== 'function') {
        return report('send', 'unsupported');
      }
      const bodySelector = dom.content;
      const echo = dom.echo;
      const user = dom.user;
      const candidate = user + ',' + echo;
      let pending, composingUntil = 0;
      const running = new Set();

      function allowed() {
        const { dsmMotion, dsmChat } = document.documentElement.dataset;
        // Better UI Motion advertises both switches on the document root.
        return sendMotion.snapshot() && !reduce.matches && !document.hidden &&
          !(dsmMotion === 'on' && dsmChat !== 'off');
      }
      function stopWatching() {
        if (!pending) return;
        optional(() => pending.observer.disconnect());
        clearTimeout(pending.timer);
        pending = undefined;
      }
      function reset() {
        stopWatching();
        for (const animation of running) optional(() => animation.cancel());
        running.clear();
      }
      function play(target) {
        if (typeof target.animate !== 'function') return report('send', 'unsupported');
        const height = target.offsetHeight;
        if (!height) return;
        const viewport = target.closest(dom.scroller)?.clientHeight || innerHeight;
        const tall = height >= viewport * 0.8;
        const animation = animateSendBubble(target, tall, 'dsf-user-send');
        running.add(animation);
        report('send', 'ok');
        animation.onfinish = animation.oncancel = () => {
          running.delete(animation);
          if (pending?.animation === animation) stopWatching();
        };
        return animation;
      }

      function receive(records) {
        const ticket = pending;
        if (!ticket) return;
        const { body, session, flow, boundary } = ticket;
        if (!body.isConnected || body.closest(dom.inactive) ||
            (session && body.dataset.conversationSession !== session) || (flow && !flow.isConnected) ||
            (boundary && !boundary.isConnected)) {
          stopWatching();
          return;
        }
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node.nodeType !== 1 || !node.isConnected) continue;
            // DSH inserts either a local echo or the committed user row. A
            // newly opened empty conversation can insert the whole flow.
            let row = node.matches(candidate) ? node : null;
            if (!row && !boundary && (!flow || node.matches(dom.flowSlot))) {
              row = node.querySelector(candidate);
              if (row && row.parentElement.querySelectorAll(candidate).length !== 1) return stopWatching();
            }
            if (!row || row.closest(bodySelector) !== body) continue;
            const column = row.closest(dom.flow);
            if (!column || (flow && column !== flow)) continue;
            if (boundary && !(boundary.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
            if (ticket.echo && (ticket.echo.isConnected || !row.matches(user))) continue;
            if (!allowed()) return reset();
            const bubble = row.querySelector(dom.bubble) ?? row.querySelector(dom.legacyBubble);
            const attachments = row.querySelector(dom.attachments);
            const target = attachments && bubble ? bubble.parentElement : bubble || attachments;
            if (!target) { report('send', 'fallback'); return stopWatching(); }
            if (ticket.animation) {
              // Move the running effect, including its original clock. Do
              // not fade the committed bubble from zero a second time.
              if (ticket.animation.playState !== 'finished') ticket.animation.effect.target = target;
            } else if (row.matches(echo)) {
              ticket.echo = row;
              ticket.flow = column;
              ticket.session = body.dataset.conversationSession;
              ticket.animation = play(target);
              if (ticket.animation) return;
            } else {
              play(target);
            }
            return stopWatching();
          }
        }
      }

      const arm = guard(event => {
        const el = event.target;
        if (!(el instanceof Element)) return;
        if (event.type === 'keydown') {
          if (event.key !== 'Enter' || event.repeat || event.shiftKey || event.isComposing ||
              event.keyCode === 229 || performance.now() < composingUntil ||
              !el.closest(dom.input) || el.closest(dom.composing)) return;
        } else if (!el.closest(dom.send)) return;
        const card = el.closest(dom.composer);
        const body = card?.closest(bodySelector);
        if (!body || body.closest(`${dom.inactive},${dom.embedded}`) ||
            !allowed()) return;
        const session = card.dataset.composerSession || body.dataset.conversationSession;
        if (session && session !== body.dataset.conversationSession) return;
        stopWatching();
        const flow = body.querySelector(dom.flow);
        const list = flow?.querySelector(`:scope > ${dom.flowSlot}`) || flow;
        let boundary = list?.lastElementChild;
        while (boundary && !boundary.hasAttribute(attr.kind)) boundary = boundary.previousElementSibling;
        const observer = new MutationObserver(guard(receive));
        pending = { observer, body, session, flow, boundary, timer: setTimeout(stopWatching, 4000) };
        observer.observe(body, { childList: true, subtree: true, attributes: true,
          attributeFilter: [attr.phase, attr.session] });
      });
      function compositionEnd() { composingUntil = performance.now() + 10; }
      const configure = guard(() => {
        reset();
        const action = sendMotion.snapshot() && !reduce.matches ? 'addEventListener' : 'removeEventListener';
        window[action]('keydown', arm, true);
        window[action]('click', arm, true);
        window[action]('compositionend', compositionEnd, true);
      });
      defer(sendMotion.subscribe(configure));
      defer(() => {
        window.removeEventListener('storage', sendMotion.sync);
        window.removeEventListener('storage', sendTuning.sync);
        document.removeEventListener('visibilitychange', reset);
        reduce.removeEventListener?.('change', configure);
        window.removeEventListener('keydown', arm, true);
        window.removeEventListener('click', arm, true);
        window.removeEventListener('compositionend', compositionEnd, true);
        reset();
      });
      window.addEventListener('storage', sendMotion.sync);
      window.addEventListener('storage', sendTuning.sync);
      document.addEventListener('visibilitychange', reset);
      reduce.addEventListener?.('change', configure);
      configure();
    }

    // Use the host's shared axis so the composer, turn rail and dock probe
    // all see the same width. Leave its saved pixel preference untouched.
    let refreshLayout;
    function installLayout(ctx, { defer }) {
      const key = 'dsh-stream-fade.widthPercent';
      const min = 40;
      const max = 95;
      const body = `${conversation}:not(${dom.embedded})`;
      const style = document.createElement('style');
      style.dataset.plugin = 'dsh-stream-fade-layout';
      defer(() => style.remove());
      document.head.append(style);
      // DSH writes the column measurement inline. Only override bodies
      // with that measurement and a stylesheet consuming the user width.
      const measuredBody = `${body}[style*="--dsh-conversation-column-width:"]`;
      let widthRule;
      function widthContract() {
        const consumesWidth = rule => rule.style && ['--dsh-chat-content-width-resolved', '--dsh-chat-content-width']
          .some(name => rule.style.getPropertyValue(name).includes('var(--dsh-chat-user-width'));
        if (widthRule?.parentStyleSheet && consumesWidth(widthRule)) return true;
        for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]) {
          widthRule = optional(() => Array.prototype.find.call(sheet.cssRules, consumesWidth));
          if (widthRule) return true;
        }
        return false;
      }
      function detectWidth() {
        const found = document.querySelector(measuredBody);
        report('width', found && widthContract() ? 'ok' : document.querySelector(body) ? 'fallback' : 'unknown');
      }
      const listeners = new Set();
      let ratio = null;
      const subscribe = fn => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      };
      const snapshot = () => ratio;

      function applyWidth(value) {
        const n = Number(value);
        ratio = Number.isInteger(n) && n >= min && n <= max ? n : null;
        // The native column is width:100% with this maximum. At narrow
        // sizes it can still shrink below 640px and wrap as usual.
        style.textContent = ratio === null || !widthContract() ? '' : `
          ${measuredBody} {
            --dsh-chat-user-width: max(640px, calc(var(--dsh-conversation-column-width) * ${ratio / 100})) !important;
          }
          ${measuredBody} > ${dom.handle} { display: none; }
        `;
        for (const fn of listeners) fn();
      }

      function save(value) {
        try {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, String(value));
        } catch { /* Keep the setting usable for this window. */ }
        applyWidth(value);
      }
      function readWidth() {
        try { return localStorage.getItem(key); } catch { return null; }
      }
      function sync(event) {
        if (event.key === key || event.key === null) applyWidth(readWidth());
      }
      function currentPercent() {
        const active = document.querySelector(body + dom.active);
        const column = active?.querySelector(dom.flow);
        if (!column?.clientWidth || !active.clientWidth) return 64;
        return Math.max(min, Math.min(max, Math.round(column.clientWidth * 100 / active.clientWidth)));
      }
      applyWidth(readWidth());
      // Chat CSS may be loaded after the plugin when starting in settings.
      refreshLayout = () => {
        if (ratio !== null && !style.textContent && widthContract()) applyWidth(ratio);
      };
      defer(() => { refreshLayout = undefined; });
      defer(() => window.removeEventListener('storage', sync));
      window.addEventListener('storage', sync);
      const React = moduleOf('react');
      if (!hasMethods(ctx.slots, 'inject', 'register') ||
          !hasMethods(React, 'useId', 'useRef', 'useEffect', 'useState', 'useSyncExternalStore', 'createElement')) return;
      const query = reduceQuery();
      if (!query || !canAnimate()) report('preview', 'unsupported');

      // Keep settings rules separate from the frequently updated width rule.
      const ui = document.createElement('style');
      ui.dataset.plugin = 'dsh-stream-fade-settings';
      ui.textContent = `
        .dsf-prefs {
          --accent: var(--dsw-alias-brand-primary, #4d6bfe);
          --secondary: var(--dsw-alias-label-secondary, #727781);
          --surface: var(--dsw-alias-settings-card-fill, color-mix(in srgb, currentColor 5%, transparent));
          --rule: color-mix(in srgb, currentColor 9%, transparent);
          --focus: var(--dsw-focus-ring-color, var(--accent));
          color: var(--dsw-alias-label-primary, inherit);
          width: 100%; min-width: 0; padding: 6px 0 20px;
          font-size: 14px; line-height: 1.5; container-type: inline-size;
        }
        .dsf-prefs, .dsf-prefs * { box-sizing: border-box; }
        .dsf-prefs .dsf-compat { margin-top: 20px; }
        .dsf-prefs .dsf-compat summary { cursor: pointer; padding: 13px 0; font-weight: 500; }
        .dsf-prefs .dsf-compat .dsf-row { min-height: 34px; padding: 6px 0; font-size: 13px; }
        .dsf-prefs .dsf-result { color: var(--secondary); overflow-wrap: anywhere; text-align: right; }
        .dsf-prefs .dsf-result[data-state=ok] { color: var(--dsw-alias-label-primary, inherit); }
        .dsf-prefs .dsf-result[data-state]::before { content: '●'; margin-right: 6px; font-size: 10px; }
        .dsf-prefs .dsf-result[data-state=ok]::before { color: #269b70; }
        .dsf-prefs .dsf-result[data-state=fallback]::before { color: #cb8621; }
        .dsf-prefs .dsf-compat p { margin: 8px 0 14px; }
        .dsf-prefs h2 { font: inherit; font-weight: 600; font-size: 18px; margin: 0 0 16px; }
        .dsf-prefs h3 { font: inherit; font-size: 13px; font-weight: 500; color: var(--secondary); margin: 20px 4px 8px; }
        .dsf-prefs .dsf-group {
          border-radius: var(--dsw-radius-xl, 15px); background: var(--surface);
          padding: 0 16px; border: 1px solid var(--dsw-alias-settings-card-stroke, transparent);
        }
        .dsf-prefs .dsf-row { display: flex; align-items: center; gap: 18px; justify-content: space-between; }
        .dsf-prefs .dsf-row + .dsf-row, .dsf-prefs .dsf-tuning + .dsf-row { border-top: 1px solid var(--rule); }
        .dsf-prefs .dsf-help { display: block; margin: 3px 0 0; color: var(--secondary); font: inherit; font-size: 12px; line-height: 1.6; }
        .dsf-prefs .dsf-title { font-weight: 500; }
        .dsf-prefs .dsf-width { padding: 14px 0; }
        .dsf-prefs .dsf-width output { margin-left: 8px; color: var(--accent); font-weight: 500; font-variant-numeric: tabular-nums; }
        .dsf-prefs .dsf-reset { color: var(--accent); background: transparent; border: 0; padding: 3px 0 3px 8px; font: inherit; font-size: 12px; cursor: pointer; }
        .dsf-prefs .dsf-reset:disabled { color: var(--secondary); cursor: default; }
        .dsf-prefs .dsf-range { display: flex; gap: 12px; align-items: center; margin: 10px 0 6px; color: var(--secondary); font-size: 12px; }
        .dsf-prefs input[type=range] { flex: 1; min-width: 0; height: 22px; margin: 0; padding: 0; accent-color: var(--accent); cursor: pointer; }
        .dsf-prefs .dsf-tuning { border-top: 1px solid var(--rule); padding: 12px 0 14px; }
        .dsf-prefs .dsf-tuning .dsf-range { margin: 0 0 9px; gap: 14px; }
        .dsf-prefs .dsf-tuning .dsf-range label { font-size: 13px; color: var(--dsw-alias-label-primary, inherit); }
        .dsf-prefs .dsf-tuning output { width: 4.3em; text-align: right; color: var(--accent); font-variant-numeric: tabular-nums; }
        .dsf-prefs .dsf-sample { overflow: clip; border-radius: 11px; background: var(--dsw-alias-bg-base, Canvas);
          padding: 14px; min-height: 82px; display: flex; align-items: center; justify-content: flex-end; }
        .dsf-prefs .dsf-bubble { padding: 9px 14px; border-radius: 17px 17px 4px 17px; font-size: 13px;
          background: color-mix(in srgb, var(--accent) 13%, transparent); color: inherit; }
        .dsf-prefs .dsf-sample-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 4px 0 8px; }
        .dsf-prefs .dsf-sample-actions span { margin-right: auto; font-size: 12px; color: var(--secondary); }
        .dsf-prefs .dsf-sample-actions button { padding: 4px 0 4px 4px; }
        .dsf-prefs .dsf-modes { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 3px;
          background: color-mix(in srgb, currentColor 6%, transparent); border-radius: 11px; padding: 3px; }
        .dsf-prefs .dsf-mode { position: relative; min-width: 0; cursor: pointer; }
        .dsf-prefs .dsf-mode input { opacity: 0; position: absolute; inset: 0; margin: 0; width: 100%; height: 100%; cursor: pointer; }
        .dsf-prefs .dsf-mode span { display: block; padding: 6px 1px; font-size: 13px; text-align: center;
          color: var(--secondary); border-radius: 8px; }
        .dsf-prefs .dsf-mode input:checked + span { color: inherit; font-weight: 500; background: var(--dsw-alias-bg-base, Canvas);
          box-shadow: 0 1px 4px #0002; }
        .dsf-prefs .dsf-animation { display: block; padding: 14px 0 12px; }
        .dsf-prefs .dsf-animation .dsf-help { margin-top: 9px; }
        .dsf-prefs .dsf-option { min-height: 56px; padding: 12px 0; cursor: pointer; }
        .dsf-prefs .dsf-option[data-disabled] { cursor: default; opacity: .59; }
        .dsf-prefs .dsf-option input[role=switch] {
          appearance: none; flex: none; display: block; position: relative; width: 38px; height: 22px;
          border: 0; margin: 0; padding: 3px; border-radius: 999px; corner-shape: round;
          background: var(--dsw-alias-border-l3, color-mix(in srgb, currentColor 18%, transparent));
          color: inherit; cursor: inherit; transition: background-color 150ms ease;
        }
        .dsf-prefs .dsf-option input[role=switch]::before {
          content: ""; display: block; width: 16px; height: 16px; border-radius: 50%; corner-shape: round;
          background: var(--dsw-alias-switch-thumb, white); box-shadow: 0 1px 2px #0002;
          transition: transform 150ms ease;
        }
        .dsf-prefs .dsf-option input[role=switch]:checked { background: var(--accent); }
        .dsf-prefs .dsf-option input[role=switch]:checked::before { transform: translateX(16px); background: white; }
        .dsf-prefs input:focus-visible, .dsf-prefs button:focus-visible, .dsf-prefs .dsf-mode input:focus-visible + span {
          outline: 2px solid var(--focus); outline-offset: 2px;
        }
        @container (max-width: 370px) {
          .dsf-prefs .dsf-group { padding-inline: 12px; }
          .dsf-prefs .dsf-row { gap: 8px; }
          .dsf-prefs .dsf-mode span { font-size: 12px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .dsf-prefs .dsf-option input[role=switch], .dsf-prefs .dsf-option input[role=switch]::before { transition: none; }
        }
        @media (forced-colors: active) {
          .dsf-prefs .dsf-option input[role=switch] { appearance: auto; width: 22px; }
          .dsf-prefs .dsf-option input[role=switch]::before { display: none; }
          .dsf-prefs .dsf-mode input:checked + span { outline: 1px solid Highlight; }
        }
      `;
      defer(() => ui.remove());
      document.head.append(ui);

      // Read the boot release and the installed package.json version via
      // the same bundle metadata used by DSH's plugin manager, on demand.
      const version = value => typeof value === 'string' && value.trim() ? value.trim() : '未知';
      function legacyRelease() {
        // Before release metadata was added to the boot manifest the build
        // embedded its version in the General settings row. Read only the
        // literal on that row, never execute the component or infer a range.
        const row = ctx.slots.entriesOfSlot('settings.general.item')
          .find(entry => entry.options?.id === 'current-version');
        if (row?.component?.name !== 'CurrentVersionRow') return;
        return Function.prototype.toString.call(row.component)
          .match(/["']general\.currentVersion["'],\s*\{\s*version:\s*["'](\d+\.\d+\.\d+(?:-[\w.-]+)?)["']/)?.[1];
      }
      function CompatibilityInfo() {
        const h = React.createElement;
        const state = React.useSyncExternalStore(compatibility.subscribe, compatibility.snapshot);
        const [open, setOpen] = React.useState(false);
        const [plugin, setPlugin] = React.useState('未知');
        const release = open && optional(() => ctx.get('loader').internal.manifest.release.version);
        const host = open && (release || optional(legacyRelease));
        React.useEffect(() => {
          if (!open) return;
          let active = true;
          optional(detectWidth);
          async function readPackage() {
            const manager = (optional(() => ctx.get('remote')) ?? ctx.remote)?.pluginManager;
            // 0.2 validates the argument count and accepts no options.
            const result = await (!release || /^0\.2\./.test(release)
              ? manager?.listBundles() : manager?.listBundles({}));
            const bundle = result?.ok && result.value.find(item => item.name === 'dsh-stream-fade');
            if (active) setPlugin(version(bundle?.version));
          }
          readPackage().catch(() => {});
          return () => { active = false; };
        }, [open, release]);
        function row(key, label, value, status) {
          return h('div', { key, className: 'dsf-row' }, h('span', null, label),
            h('span', { className: 'dsf-result', 'data-state': status }, value));
        }
        return h('details', { className: 'dsf-group dsf-compat', onToggle: e => setOpen(e.currentTarget.open) },
          h('summary', null, '兼容性信息'),
          open && [
            row('host', 'DSH 版本', version(host)),
            row('plugin', 'Stream Fade', plugin),
            ...Object.entries(features).map(([key, label]) => {
              const status = state[key] ?? 'unknown';
              return row(key, label, statusLabels[status], status);
            }),
            h('p', { key: 'help', className: 'dsf-help' },
              '状态反映当前窗口检测到的能力。尚未遇到相应内容时可能显示未知。回退时由 DSH 显示原始内容。'),
          ]);
      }

      function SendSettings() {
        const h = React.createElement;
        const id = React.useId();
        const bubble = React.useRef(null);
        const tuning = React.useSyncExternalStore(sendTuning.subscribe, sendTuning.snapshot);
        const [replay, setReplay] = React.useState(0);
        const [reduced, setReduced] = React.useState(() => query?.matches);
        React.useEffect(() => {
          if (!hasMethods(query, 'addEventListener', 'removeEventListener')) return;
          const change = () => setReduced(query.matches);
          query.addEventListener('change', change);
          return () => query.removeEventListener('change', change);
        }, []);
        React.useEffect(() => {
          if (!query || reduced || !bubble.current?.animate) return;
          let animation;
          // Coalesce slider events so the bubble can finish a visible stroke.
          const timer = setTimeout(() => {
            if (!bubble.current) return;
            animation = optional(() => animateSendBubble(bubble.current, false, 'dsf-send-preview'));
            report('preview', animation ? 'ok' : 'fallback');
          }, 75);
          return () => { clearTimeout(timer); optional(() => animation?.cancel()); };
        }, [tuning, replay, reduced]);
        function range(key, label, min, max, step, text) {
          return h('div', { className: 'dsf-range' },
            h('label', { htmlFor: id + key }, label),
            h('input', { id: id + key, type: 'range', min, max, step, value: tuning[key],
              'aria-valuetext': text, onChange: event => sendTuning.set({ ...tuning, [key]: event.target.valueAsNumber }) }),
            h('output', { htmlFor: id + key }, text));
        }
        return h('div', { className: 'dsf-tuning' },
          range('distance', '上移幅度', 0, 64, 1, tuning.distance + ' px'),
          range('speed', '动画速度', 50, 150, 5, (tuning.speed / 100).toFixed(2) + '×'),
          h('div', { className: 'dsf-sample-actions' },
            h('span', null, !query || !canAnimate() ? '当前环境不支持预览' : reduced ? '系统已减少动态效果' : '动效预览'),
            h('button', { type: 'button', className: 'dsf-reset', disabled: !query || !canAnimate() || reduced,
              onClick: () => setReplay(n => n + 1) }, '重播'),
            h('button', { type: 'button', className: 'dsf-reset',
              disabled: tuning.distance === sendDefaults.distance && tuning.speed === sendDefaults.speed,
              onClick: () => sendTuning.set(sendDefaults) }, '恢复默认')),
          h('div', { className: 'dsf-sample', 'aria-hidden': true },
            h('span', { ref: bubble, className: 'dsf-bubble' }, '今天的天气怎么样？')));
      }

      function StartDurationSettings() {
        const h = React.createElement;
        const id = React.useId();
        const scale = React.useSyncExternalStore(startDuration.subscribe, startDuration.snapshot);
        const text = scale.toFixed(1) + '×';
        return h('div', { className: 'dsf-tuning' },
          h('div', { className: 'dsf-range' },
            h('label', { htmlFor: id }, '过渡时长'),
            h('input', { id, type: 'range', min: 0.5, max: 2, step: 0.1, value: scale,
              'aria-valuetext': text, 'aria-describedby': id + '-help',
              onChange: event => startDuration.set(event.target.valueAsNumber) }),
            h('output', { htmlFor: id }, text)),
          h('div', { className: 'dsf-sample-actions' },
            h('span', { id: id + '-help' }, '同时调整置顶和收起留白的时长，倍率越大越慢。'),
            h('button', { type: 'button', className: 'dsf-reset', disabled: scale === 1,
              onClick: () => startDuration.set(1) }, '恢复 1×')));
      }

      function LayoutSettings() {
        const h = React.createElement;
        const value = React.useSyncExternalStore(subscribe, snapshot);
        const native = value === null;
        const id = React.useId();
        const motionMode = React.useSyncExternalStore(motion.subscribe, motion.snapshot);
        const firstPage = React.useSyncExternalStore(motion.subscribe, motion.pageSnapshot);
        const startTop = React.useSyncExternalStore(motion.subscribe, motion.topSnapshot);
        const adaptiveReady = React.useSyncExternalStore(adaptive.subscribe, adaptive.ready);
        const detected = React.useSyncExternalStore(compatibility.subscribe, compatibility.snapshot);
        const historyReady = adaptiveReady && detected.history !== 'unsupported' && !historyUnavailable;
        const optimize = React.useSyncExternalStore(adaptive.subscribe, adaptive.enabled);
        const compact = React.useSyncExternalStore(historyMode.subscribe, historyMode.snapshot);
        const fastResize = React.useSyncExternalStore(resizeMode.subscribe, resizeMode.snapshot);
        const longCode = React.useSyncExternalStore(codeMode.subscribe, codeMode.snapshot);
        const prioritize = React.useSyncExternalStore(performanceMode.subscribe, performanceMode.snapshot);
        const showStatus = React.useSyncExternalStore(displayStatus.subscribe, displayStatus.snapshot);
        const animateSend = React.useSyncExternalStore(sendMotion.subscribe, sendMotion.snapshot);
        const motionId = React.useId();
        // Retain "experimental" as the persisted key for existing installations.
        const modes = [
          ['native', '原生', '使用 DSH 的输出方式，保留上方的宽度设置。'],
          ['standard', '标准渐显', '文字逐行出现，阅读位置平滑跟随新内容。'],
          ['experimental', '智能跟随', '自动调整滚动节奏，向上翻阅时暂停跟随。'],
        ];
        const animated = motionMode !== 'native';
        function option(key, title, help, checked, change, disabled = false) {
          const helpId = id + '-' + key;
          return h('label', { key, className: 'dsf-row dsf-option', 'data-disabled': disabled ? '' : undefined },
            h('span', null, h('span', { className: 'dsf-title' }, title),
              h('span', { id: helpId, className: 'dsf-help' }, help)),
            h('input', { type: 'checkbox', role: 'switch', checked, disabled,
              'aria-label': title, 'aria-describedby': helpId, onChange: event => change(event.target.checked) }));
        }
        return h('section', { className: 'dsf-prefs' },
          h('h2', null, '对话排版'),
          h('div', { className: 'dsf-group' },
            h('div', { className: 'dsf-width' },
              h('div', { className: 'dsf-row' },
                h('div', null, h('label', { htmlFor: id, className: 'dsf-title' }, '正文最大宽度'),
                  !native && h('output', { htmlFor: id }, value + '%')),
                h('button', { className: 'dsf-reset', type: 'button', disabled: native,
                  onClick: () => save(null) }, '跟随 DSH')),
              h('div', { className: 'dsf-range' }, h('span', null, min + '%'),
                h('input', { id, type: 'range', min, max, step: 1, value: value ?? currentPercent(),
                  'aria-describedby': id + '-help', 'aria-valuetext': native ? '跟随 DSH' : value + '%',
                  onChange: event => save(event.target.valueAsNumber) }),
                h('span', null, max + '%')),
              h('p', { className: 'dsf-help', id: id + '-help' }, native
                ? '拖动滑块可按会话区宽度同步调整正文和输入框。'
                : '窄窗口会自动换行。选择「跟随 DSH」可恢复两侧拖动。'))),
          h('h3', null, '消息发送'),
          h('div', { className: 'dsf-group' },
            option('send', '用户消息发送动画', '调整滑杆可预览发送效果，长消息会自动减小幅度。', animateSend, sendMotion.set),
            animateSend && h(SendSettings)),
          h('h3', { id: motionId }, '输出动画'),
          h('div', { className: 'dsf-group' },
            h('div', { className: 'dsf-row dsf-animation' },
              h('div', { className: 'dsf-modes', role: 'radiogroup', 'aria-labelledby': motionId },
                modes.map(([key, label]) => h('label', { className: 'dsf-mode', key },
                  h('input', { type: 'radio', name: motionId, value: key, checked: motionMode === key,
                    onChange: () => motion.set(key) }), h('span', null, label)))),
              h('p', { className: 'dsf-help' }, modes.find(([key]) => key === motionMode)[2])),
            motionMode === 'experimental' && option('start', '回复开始时自动置顶',
              '正文出现时首行平滑移到顶部，短回复下方保留空白。', startTop, motion.setStartTop),
            motionMode === 'experimental' && startTop && h(StartDurationSettings),
            motionMode === 'experimental' && option('first', '停在回复第一页',
              startTop ? '正文填满首屏后暂停。关闭后，填满首屏会继续跟随。'
                : '首行到达顶部时暂停，滚到底部后继续跟随。', firstPage, motion.setFirstPage),
            animated && option('status', '显示渲染状态',
              '生成时在窗口右上角显示动画和排版方式。', showStatus, displayStatus.set)),
          animated && h('h3', null, '长会话与性能'),
          animated && h('div', { className: 'dsf-group' },
            option('adaptive', '长回复优化', adaptiveReady
              ? detected.fast === 'fallback' ? '增量排版已回退至 DSH，历史正文优化仍可单独设置。'
                : '逐步排版文字、公式和列表，复杂内容交给 DSH。'
              : '当前聊天组件不兼容，已使用 DSH 原生排版。', adaptiveReady && optimize, adaptive.set, !adaptiveReady),
            option('history', '历史正文按需加载', !historyReady ? '当前环境使用 DSH 原生历史正文。' : !optimize
              ? '开启「长回复优化」后可用。'
              : '滚近时加载较早的回复。查找或辅助阅读不完整时可关闭。',
              compact, historyMode.set, !historyReady || !optimize),
            option('resize', '侧栏和窗口改宽优化', !historyReady || !optimize || !compact
              ? '开启「历史正文按需加载」后可用。'
              : '展开侧栏或拖动窗口时，等宽度稳定后再重排屏外文字。',
              fastResize, resizeMode.set, !historyReady || !optimize || !compact),
            option('code', '长代码块优化', '跳过屏外长代码的排版，保留复制和换行功能。',
              longCode, codeMode.set),
            option('performance', '性能优先', '减少屏外段落和公式的排版。回看时若有跳动或裁切，可关闭此项。',
              prioritize, performanceMode.set)),
          h(CompatibilityInfo));
      }
      const unregister = ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section', id: 'dsh-stream-fade', label: () => '对话排版', order: 43,
      }, LayoutSettings));
      defer(unregister);
    }

    function advance(elapsed, duration) {
      const t = Math.min(1, Math.max(0, elapsed / duration));
      return t * t * (3 - 2 * t);
    }

    // Each increment keeps its own clock. Further input adds to the motion
    // already in flight without restarting its acceleration.
    function moveTo(motion, target, time, duration) {
      const distance = target - motion.target;
      if (distance <= 0) return;
      motion.moves.push({ distance, time, duration });
      motion.target = target;
    }

    function sample(motion, now) {
      let position = motion.target;
      while (motion.moves.length && now - motion.moves[0].time >= motion.moves[0].duration) {
        motion.moves.shift();
      }
      for (const move of motion.moves) {
        position -= move.distance * (1 - advance(now - move.time, move.duration));
      }
      return position;
    }

    // When output resumes mid-line, keep the already readable prefix opaque.
    // This boundary stays on the same character throughout the reveal.
    function prefixBox(paragraph, length, bounds, lineHeight) {
      if (!length) return null;
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        if (length > text.length) {
          length -= text.length;
          continue;
        }
        const range = document.createRange();
        range.setStart(text, length - 1);
        range.setEnd(text, length);
        const rect = range.getBoundingClientRect();
        if (!rect.height) return null;
        const top = Math.max(0, (rect.top + rect.bottom - lineHeight) / 2 - bounds.top);
        return {
          top, bottom: Math.min(bounds.height, top + lineHeight),
          width: Math.max(0, rect.right - bounds.left),
        };
      }
      return null;
    }

    function measure(paragraph, start, previous, now) {
      const bounds = paragraph.getBoundingClientRect();
      const style = getComputedStyle(paragraph);
      if (!bounds.width || !bounds.height || style.direction === 'rtl') return null;
      const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4;
      // Measure the actual end of the line, including proportional fonts and
      // inline Markdown. Only read the caret when the text or width changes.
      const tail = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT).lastChild();
      let x = bounds.width;
      if (tail) {
        const caret = document.createRange();
        caret.setStart(tail, tail.length);
        caret.collapse(true);
        const rect = caret.getBoundingClientRect();
        if (rect.height) x = Math.max(0, Math.min(bounds.width, rect.right - bounds.left));
      }
      const prefix = prefixBox(paragraph, start, bounds, lineHeight);
      const sameRow = previous?.height === bounds.height && previous.width === bounds.width;
      const ink = sameRow ? previous.ink : [];
      const prefixOnRow = prefix && prefix.bottom >= bounds.height - 1;
      const from = sameRow ? previous.x : (prefixOnRow ? prefix.width : x);
      if (now !== undefined && from < x) {
        ink.push({ from, width: x - from, time: now });
      }
      return {
        height: bounds.height, width: bounds.width, lineHeight, start, prefix, x, ink,
      };
    }

    // Use one coordinate system for the whole reply, including paragraph gaps.
    // The last three line heights are the gradient, independent of chunk size.
    function positionRows(reply, state, now, resized = false) {
      const replyTop = reply.getBoundingClientRect().top;
      let first = Infinity;
      let bottom = 0;
      let lineHeight = 0;
      let fraction = 1;
      for (const [paragraph, animation] of state.animations) {
        animation.y = paragraph.getBoundingClientRect().top - replyTop;
        first = Math.min(first, animation.y + (animation.prefix?.bottom ?? 0));
        if (animation.y + animation.height >= bottom) {
          bottom = animation.y + animation.height;
          lineHeight = animation.lineHeight;
          fraction = animation.x / animation.width;
        }
      }

      const starting = !state.vertical;
      state.vertical ??= {
        bottom: first, target: first, height: first, front: first, moves: [],
        lastAppend: now, rowAt: now, tick: now, speed: 0, release: 0,
      };
      const flow = state.vertical;
      if (resized || bottom < flow.bottom) {
        // Reflow changes the coordinates of the entire message.
        flow.moves.length = 0;
        // Keep any unrevealed part buffered when the column changes width.
        const progress = flow.bottom ? Math.min(1, flow.height / flow.bottom) : 1;
        flow.height = flow.front = bottom * progress;
        flow.target = bottom;
      } else {
        // A wrap changes a nearly full line into a nearly empty one. Counting
        // the filled fraction makes those two positions almost identical.
        if (bottom > flow.bottom) flow.rowAt = now;
        const partial = bottom - lineHeight * (1 - fraction);
        const initial = starting ? Math.min(bottom, first + lineHeight * 0.9) : first;
        moveTo(flow, Math.max(initial, partial), now, scrollMs);
      }
      flow.bottom = bottom;
      flow.band = 3 * lineHeight;
      if (!resized) {
        flow.lastAppend = now;
        flow.release = 0;
      }
    }

    // The input curve can advance by many rows in one frame. Drain it in
    // visual line units, carrying any excess into subsequent frames. A slow
    // paint must not spend the whole time the renderer was blocked at once.
    function revealRows(flow, now, elapsed) {
      if (!elapsed) return;
      const line = flow.band / 3;
      const queued = Math.max(0, (flow.target - flow.height) / line);
      const seconds = elapsed / 1000;
      const acceleration = 80;
      const speed = Math.min(
        maxRowsPerSecond, 8 + queued * 0.85,
        flow.speed + acceleration * seconds,
        Math.sqrt(2 * acceleration * queued),
      );
      const available = Math.max(0, sample(flow, now) - flow.height);
      const step = Math.min(available, line * speed * seconds);
      flow.height += step;
      flow.speed = step / line / seconds;
    }

    function verticalEdges(state, now, streaming) {
      const flow = state.vertical;
      if (streaming) flow.settled = undefined;
      else flow.settled ??= now;
      const elapsed = Math.min(maxFrameMs, Math.max(0, now - flow.tick));
      flow.tick = now;
      // Let a slow line advance gradually even when only a few characters
      // arrive. Reserve the rest of its height until output actually pauses.
      const fillAt = Math.min(flow.lastAppend + idleFillMs, flow.settled ?? Infinity);
      const remaining = Math.max(0, 1 - (now - flow.rowAt) / rowMs);
      if (now >= fillAt) moveTo(flow, flow.bottom, fillAt, scrollMs);
      else moveTo(flow, flow.bottom - flow.band / 3 * remaining, now, scrollMs);
      revealRows(flow, now, elapsed);
      const height = flow.height;

      // Once output pauses, slide the entire band past the last row. Resuming
      // a stream during that release must not cover already readable lines.
      const releaseAt = Math.min(flow.lastAppend + holdMs, flow.settled ?? Infinity);
      if (height >= flow.bottom - 0.01 && now >= releaseAt) {
        flow.release += Math.min(elapsed, now - releaseAt);
      }
      const release = advance(flow.release, releaseMs);
      flow.front = Math.max(flow.front, height + flow.band * release);
      return {
        height,
        clear: flow.front - flow.band,
        front: flow.front,
        done: release === 1 && flow.moves.length === 0,
      };
    }

    function paintVertical(paragraph, animation, edge, now) {
      const { y, prefix, ink, height, lineHeight } = animation;
      // Waiting blocks share a static mask until the reveal reaches them.
      // Avoid repainting every queued paragraph on every frame.
      if (edge.front < y && !prefix) {
        if (animation.painted !== null) {
          paragraph.style.setProperty(maskProperty, 'linear-gradient(transparent, transparent)');
          animation.painted = null;
        }
        return;
      }
      const top = edge.clear - y;
      if (animation.painted === top && !ink.length) return;
      animation.painted = top;
      const band = edge.front - edge.clear;
      const at = fraction => (top + band * fraction).toFixed(2) + 'px';
      // The three row centers have 85%, 50% and 10% opacity.
      const mask = `linear-gradient(180deg,
        #000 ${at(0)}, rgb(0 0 0 / 85%) ${at(1 / 6)},
        rgb(0 0 0 / 50%) ${at(0.5)}, rgb(0 0 0 / 10%) ${at(5 / 6)},
        transparent ${at(1)})`;
      const layers = [];
      // Fade new text in place when it arrives on a partially visible line.
      // Keep these rectangles fixed; the only moving gradient is vertical.
      while (ink.length && now - ink[0].time >= inkMs) ink.shift();
      if (ink.length && edge.front - y > height - lineHeight) {
        layers.push(mask + ' subtract');
        for (const part of ink) {
          const alpha = (1 - advance(now - part.time, inkMs)).toFixed(3);
          const color = `rgb(0 0 0 / ${alpha})`;
          layers.push(`linear-gradient(${color}, ${color}) ${part.from}px bottom / ${part.width}px ${lineHeight}px no-repeat`);
        }
      } else {
        layers.push(mask);
      }
      if (prefix && prefix.bottom > top) {
        if (prefix.top > 0) {
          layers.unshift(`linear-gradient(#000, #000) 0 0 / 100% ${prefix.top}px no-repeat`);
        }
        layers.unshift(`linear-gradient(#000, #000) 0 0 / ${prefix.width}px ${prefix.bottom}px no-repeat`);
      }
      paragraph.style.setProperty(maskProperty, layers.join(', '));
    }

    // DSH's ResizeObserver pins the transcript to its current height. Grow the
    // reply at the same pace as the mask, leaving scroll ownership with DSH.
    function setRevealHeight(reply, height) {
      if (height === null) {
        if (!reply.hasAttribute(sizing)) return;
        reply.removeAttribute(sizing);
        reply.style.removeProperty(heightProperty);
        return;
      }
      // Only wake the host's layout and scroll observers when a physical
      // pixel changes. Keep the gradient itself at subpixel precision.
      const scale = window.devicePixelRatio || 1;
      const value = Math.round(height * scale) / scale + 'px';
      if (reply.style.getPropertyValue(heightProperty) !== value) {
        reply.style.setProperty(heightProperty, value);
      }
      if (!reply.hasAttribute(sizing)) reply.setAttribute(sizing, '');
    }

    function finish(state, paragraph) {
      if (!state.animations.delete(paragraph)) return;
      paragraph.removeAttribute(managed);
      paragraph.style.removeProperty(maskProperty);
    }

    function syncBaseline(reply, state) {
      for (const paragraph of [...state.animations.keys()]) finish(state, paragraph);
      state.animations.clear();
      state.vertical = null;
      state.pending = false;
      state.lastParagraph = null;
      setRevealHeight(reply, null);
      for (const paragraph of reply.querySelectorAll(prose)) {
        state.lastParagraph = paragraph;
        state.text.set(paragraph, paragraph.textContent);
      }
    }

    function updateReply(reply, state, now) {
      state.pending = false;
      state.measured = now;
      const paragraphs = reply.querySelectorAll(prose);
      // A renderer hand-off can replace every paragraph without adding any
      // characters. Never start a second reveal from y=0 on an existing reply.
      if (state.lastParagraph && !reply.contains(state.lastParagraph)) {
        syncBaseline(reply, state);
        return;
      }
      state.lastParagraph = paragraphs[paragraphs.length - 1] ?? null;
      let appended = false;
      for (const paragraph of state.animations.keys()) {
        if (!reply.contains(paragraph)) finish(state, paragraph);
      }

      // A single update can append several short blocks. Include the
      // previous tail as well, since the same batch can complete it.
      let first = Math.max(0, paragraphs.length - 3);
      while (first > 0 && !state.text.has(paragraphs[first])) first--;
      for (let i = first; i < paragraphs.length; i++) {
        const paragraph = paragraphs[i];
        const prior = state.text.get(paragraph) ?? '';
        const text = paragraph.textContent;
        if (text === prior) continue;
        state.text.set(paragraph, text);
        const previous = state.animations.get(paragraph);
        // Markdown may replace emphasis markers while more text arrives.
        // Keep the visible boundary if the edit is inside the buffered tail.
        const start = previous?.start ?? prior.length;
        if (text.length <= start || !text.startsWith(prior.slice(0, start)) ||
            paragraph.querySelector('img, svg, math, .katex, pre, table')) {
          finish(state, paragraph);
          continue;
        }

        const animation = measure(paragraph, start, previous, now);
        if (animation) {
          report('fade', 'ok');
          appended = true;
          state.animations.set(paragraph, animation);
          if (!previous) paragraph.setAttribute(managed, '');
        } else {
          finish(state, paragraph);
        }
      }
      if (appended) {
        positionRows(reply, state, now);
      }
      if (state.vertical) {
        // Do not clip a tool row, code block or other content after the prose.
        const body = reply.firstElementChild;
        state.vertical.atEnd = body && body.getBoundingClientRect().height <= state.vertical.bottom + 1;
      }
    }

    // Only smooth discrete downward gestures in the transcript. The host
    // still sees every scroll position and decides when to follow the tail.
    function bindPaging(scroller, guard) {
      let motion;
      let frame;

      function cancel() {
        if (frame !== undefined) cancelAnimationFrame(frame);
        motion = undefined;
        frame = undefined;
      }

      const step = guard(() => {
        frame = undefined;
        // Yield immediately to a scrollbar drag, navigation or host reposition.
        if (!scroller.isConnected || Math.abs(scroller.scrollTop - motion.last) > 1) return cancel();
        const top = sample(motion, performance.now());
        scroller.scrollTo({ top, behavior: 'instant' });
        motion.last = scroller.scrollTop;
        if (motion.moves.length) frame = requestAnimationFrame(step);
        else motion = undefined;
      });

      const down = guard(event => {
        const wheel = event.type === 'wheel';
        const target = event.target;
        if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
            event.altKey || event.shiftKey || !(target instanceof Element) ||
            target.closest(`${dom.seat}, ${dom.process}, input, textarea, select, [contenteditable]`)) {
          return cancel();
        }
        if (wheel) {
          if (event.deltaY <= 0 || event.deltaX) return cancel();
          // Keep fine pixel deltas and trackpad inertia native. Chromium on
          // Windows reports a 120-unit wheel tick or a 100px line group.
          const notch = event.wheelDeltaY && event.wheelDeltaY % 120 === 0;
          if (event.deltaMode === 0 && (event.deltaY < 60 || (!notch && Math.abs(event.deltaY - 100) > 1))) {
            return cancel();
          }
        } else if (event.key !== 'PageDown') return cancel();

        for (let node = target; node && node !== scroller; node = node.parentElement) {
          if (node.scrollHeight > node.clientHeight + 1 && /^(auto|scroll)$/.test(getComputedStyle(node).overflowY)) {
            return cancel();
          }
        }
        const top = scroller.scrollTop;
        const floor = scroller.scrollHeight - scroller.clientHeight;
        if (floor <= top + 0.5) return cancel();
        if (motion && Math.abs(top - motion.last) > 1) cancel();
        let distance;
        if (!wheel || event.deltaMode === 2) {
          const composer = scroller.querySelector(dom.seat);
          const page = Math.max(1, scroller.clientHeight - (composer?.offsetHeight ?? 0));
          distance = page * 0.88 * (wheel ? event.deltaY : 1);
        } else {
          distance = event.deltaY * (event.deltaMode === 1 ? 24 : 1);
        }
        event.preventDefault();
        motion ??= { moves: [], target: top, last: top };
        moveTo(motion, Math.min(floor, motion.target + distance), performance.now(), wheel ? 230 : 340);
        if (frame === undefined) frame = requestAnimationFrame(step);
      });

      scroller.addEventListener('wheel', down, { passive: false });
      scroller.addEventListener('keydown', down);
      scroller.addEventListener('pointerdown', cancel, true);
      scroller.addEventListener('touchstart', cancel, { passive: true, capture: true });
      return () => {
        cancel();
        scroller.removeEventListener('wheel', down);
        scroller.removeEventListener('keydown', down);
        scroller.removeEventListener('pointerdown', cancel, true);
        scroller.removeEventListener('touchstart', cancel, true);
      };
    }

    function mount({ guard, defer }) {
      if (typeof MutationObserver !== 'function' || typeof ResizeObserver !== 'function') {
        return report('fade follow page history code blocks', 'unsupported');
      }
      const query = reduceQuery();
      const reducedMotion = query ?? { matches: false };
      const fade = !!query && supports('mask-image', 'linear-gradient(180deg, black, transparent)');
      let follow = fade && canAnimate();
      if (!fade) report('fade', 'unsupported');
      if (!follow) report('follow page', 'unsupported');
      if (!supports('content-visibility', 'auto')) report('code blocks', 'unsupported');

      // Shared transcript observation stays alive when an optional worker
      // fails. Restore any parked content before dropping its observers.
      const failed = new Set();
      function isolate(key, cleanup) {
        return fn => guard((...args) => {
          if (failed.has(key)) return;
          try { return fn(...args); } catch {
            failed.add(key);
            report(key, 'fallback');
            cleanup();
          }
        });
      }
      historyUnavailable = false;
      const historyGuard = isolate('history', () => {
        historyUnavailable = true;
        clearWindows();
      });
      const codeGuard = isolate('code', clearCodes);
      const blockGuard = isolate('blocks', refreshBlocks);
      const followGuard = isolate('follow page', () => {
        follow = false;
        for (const move of startMoves.values()) stopStartMove(move);
        for (const space of startSpaces.values()) releaseStartSpace(space);
        for (const [reply, state] of replies) {
          cancelPageStart(state);
          if (state.page) clearPage(state.page, false);
          closeSlide(state);
          disposeExperimental(reply, state, '跟随不可用');
        }
        unbindExperimentalGuards();
      });
      const followLater = (fn, ms) => window.setTimeout(followGuard(fn), ms);
      const followFrame = fn => window.requestAnimationFrame(followGuard(fn));
      const later = (fn, ms) => window.setTimeout(guard(fn), ms);
      const nextFrame = fn => window.requestAnimationFrame(guard(fn));
      const observeSize = (fn, protect = guard) => new ResizeObserver(protect(fn));
      const observeChanges = (fn, protect = guard) => new MutationObserver(protect(fn));
      const stylesheet = document.createElement('style');
      stylesheet.dataset.plugin = 'dsh-stream-fade';
      const following = `${dom.follow} ${dom.flow} [${sizing}]`;
      stylesheet.textContent = `
        ${dom.flow}[data-dsh-stream-start] { min-height: var(${startHeight}); }
        [data-dsh-stream-slide] { overflow: clip; }
        [data-dsh-stream-slide] > div:first-child {
          padding-top: var(--dsh-slide-band);
          margin-top: calc(-1 * var(--dsh-slide-band));
          mask-image: linear-gradient(to top, transparent, rgb(0 0 0 / 12%) calc(var(--dsh-slide-band) / 6),
            rgb(0 0 0 / 50%) calc(var(--dsh-slide-band) / 2),
            rgb(0 0 0 / 88%) calc(5 * var(--dsh-slide-band) / 6), #000 var(--dsh-slide-band));
        }
        [${pageMark}="flat"] {
          mask-image: var(--dsh-stream-page-mask);
          mask-repeat: no-repeat;
          mask-size: 100% calc(2 * var(--dsh-stream-page-span));
        }
        [${pageMark}="pair"] { overflow: clip; }
        [${pageMark}="pair"] > div:first-child {
          padding-top: var(--dsh-stream-page-span);
          margin-top: calc(-1 * var(--dsh-stream-page-span));
          mask-image: var(--dsh-stream-page-mask);
          mask-repeat: no-repeat;
          will-change: transform;
        }
        [${pageMark}="pair"] > div:first-child > div:only-child { will-change: transform; }
        [${managed}] { mask: var(${maskProperty}); }
        @property ${maskProperty} { syntax: "*"; inherits: false; }
        @property ${heightProperty} { syntax: "*"; inherits: false; }
        ${following} {
          min-height: 0;
          max-height: var(${heightProperty});
          overflow: clip;
        }
        ${following} > div:first-child { flex-shrink: 0; }
        /* Leave computed text colors intact for the final layout sync.
           The mirror copies typography and colors, never opacity. */
        [${originMark}] { opacity: 0 !important; }
        @property --dsh-stream-fade-slide {
          syntax: "<length>";
          inherits: false;
          initial-value: 0px;
        }
        [${overlayMark}] {
          position: fixed;
          overflow: clip;
          pointer-events: none;
          user-select: none;
          -webkit-user-select: none;
          z-index: 20;
          contain: layout paint style;
        }
        [${overlayMark}] [data-dsh-stream-fade-mask] {
          position: absolute;
          inset: 0;
          overflow: clip;
          pointer-events: none;
        }
        /* 0.2 clears the first and last child's margins in every Markdown
           root. Keep the native inter-formula spacing on its extra wrapper. */
        [${fastRootAttr}] > div[class^="_markdown_"]:has(> .katex-display:only-child) { margin: 1em 0; }
        [${fastRootAttr}] [${segmentAttr}] { margin: 16px 0; }
        [${fastRootAttr}] [${segmentAttr}="标题"]:not(:first-child) { margin-top: 32px; }
        [${fastRootAttr}] [${segmentAttr}]:first-child { margin-top: 0; }
        [${fastRootAttr}] [${segmentAttr}]:last-child { margin-bottom: 0; }
        [${fastRootAttr}] [${fastParaAttr}] { margin: 16px 0; }
        [${fastRootAttr}] [${fastParaAttr}] > div {
          display: inline !important;
          margin: 0 !important;
          padding: 0 !important;
          font: inherit !important;
          line-height: inherit !important;
          color: inherit !important;
        }
        [${fastRootAttr}] [${fastParaAttr}] > div > p {
          display: inline !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        ${dom.stream}:not([${pageMark}]) [${fastRootAttr}]:not(.dpb-cv) > [${measuredMath}] {
          content-visibility: auto;
          contain-intrinsic-block-size: auto var(${mathHeight});
        }
        ${dom.code}[data-dsh-long-code]:not(.dpb-cv *):not(${dom.live} *) {
          content-visibility: auto;
          contain-intrinsic-block-size: var(--dsh-code-height);
        }
        /* Long conversations keep the outer turn containers mounted. Let the
           browser skip layout and paint for off-screen rows while leaving the
           live tail and a docked first page fully rendered. */
        @property --dsh-stream-fade-row-height { syntax: "<length>"; inherits: false; initial-value: 480px; }
        @property --dsh-block-height { syntax: "<length>"; inherits: false; initial-value: 0px; }
        [data-dsh-screen-block] {
          content-visibility: auto;
          contain-intrinsic-block-size: auto var(--dsh-block-height);
        }
        /* DSH uses hidden="until-found" to collapse intermediate replies. */
        [data-dsh-stream-fade-long-history] ${dom.row}[data-dsh-stream-fade-row-measured=""]:not([hidden]) {
          content-visibility: auto;
          contain-intrinsic-size: auto var(--dsh-stream-fade-row-height, 480px);
        }
      `;
      defer(() => stylesheet.remove());
      document.head.append(stylesheet);

      const replies = new Map();
      // A settled assistant step can resume on the same DOM nodes. Keep the
      // last text until those nodes are discarded, even between animations.
      const seenText = new WeakMap();
      const paging = new Map();
      let frame;
      let observing = false;
      let experimentGeneration = 0;
      let experimentalSyncFrame;
      let experimentalCheckFrame;
      const experimentalSyncQueue = new Set();

      function followingGeometry(reply) {
        const scroller = reply.closest(dom.scroller);
        if (!scroller?.isConnected) return null;
        const followIntent = Boolean(reply.closest(dom.follow));
        const bounds = scroller.getBoundingClientRect();
        const composer = scroller.querySelector(dom.seat)
          ?? document.querySelector(dom.seat);
        const composerBounds = composer?.getBoundingClientRect();
        const top = Math.max(0, bounds.top);
        let bottom = Math.min(window.innerHeight, bounds.bottom);
        if (composerBounds && composerBounds.height > 0 &&
            composerBounds.right > bounds.left && composerBounds.left < bounds.right &&
            composerBounds.top > top) {
          bottom = Math.min(bottom, composerBounds.top);
        }
        const floor = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        const pendingScroll = floor - scroller.scrollTop;
        return { scroller, top, bottom, pendingScroll, following: followIntent && Math.abs(pendingScroll) <= 16 };
      }

      let statusBadge;
      function updateStatus() {
        if (!displayStatus.snapshot() && !statusBadge) return;
        let line = '';
        if (displayStatus.snapshot()) {
          for (const [reply, state] of replies) {
            if (!reply.isConnected || !reply.matches(streamingReply)) continue;
            const exp = state.experimental;
            const phase = state.page ? (state.page.finished ? '首屏停留' : '首屏渐显') :
              state.slide ? (state.slide.paused ? '暂停跟随' : '合成动画') :
              exp.controller ? '独立动画' : state.animations.size ? '标准渐显' : '直接显示';
            const fastRoot = fastViews.get(reply.firstElementChild?.lastElementChild);
            const renderer = fastRoot ? (fastRoot.math ? '增量公式' : '增量渲染') : '原生渲染';
            const segment = fastRoot?.segment;
            const why = segment ? '分段处理（' + segment + '）' : !fastRoot && nativeReasons.get(reply);
            const reason = exp.status === 'fallback' && exp.reason && !why ? ' · ' + exp.reason : '';
            line = phase + ' · ' + renderer + (why ? ' · ' + why : '') + reason;
          }
        }
        if (!line) {
          statusBadge?.remove();
          statusBadge = undefined;
          return;
        }
        if (!statusBadge) {
          statusBadge = document.createElement('span');
          statusBadge.setAttribute('data-dsh-stream-fade-status', '');
          statusBadge.setAttribute('aria-hidden','true');
          statusBadge.style.cssText = 'position:fixed;right:14px;top:42px;z-index:25;pointer-events:none;' +
            'user-select:none;background:#253656ed;color:white;padding:4px 10px;border-radius:12px;font:12px/18px sans-serif';
          document.body.append(statusBadge);
        }
        if (statusBadge.textContent !== line) statusBadge.textContent = line;
      }

      // The host owns normal tail following. Only limit its travel once the
      // first line would otherwise disappear above the reading area.
      const pages = new Map();
      const usedTurns = new WeakMap();
      const tailAttr = attr.follow;
      const inset = 12;

      // Move the viewport to its real destination before paint, then ease
      // out the visual offset. The host can keep following throughout.
      // Use translate separately from the normal follow transform.
      const startMoves = new Map();
      function stopStartMove(move) {
        startMoves.delete(move.column);
        move.travel.cancel();
      }

      function arrivalMove(column) {
        const move = startMoves.get(column);
        return move?.distance > 0 ? move : null;
      }

      function startOffset(column) {
        const move = arrivalMove(column);
        return move ? layoutTravel(move) : 0;
      }

      function easeStart(space, distance) {
        const { column, scroller } = space;
        if (Math.abs(distance) < 4 || !canSmoothColumn(column, scroller) ||
            getComputedStyle(column).translate !== 'none') return;
        const baseDuration = distance < 0 ? Math.min(280, 170 - distance * 0.25)
          : Math.min(340, 210 + distance * 0.25);
        const duration = baseDuration * startDuration.snapshot();
        const travel = column.animate([{ translate: '0 ' + distance + 'px' }, { translate: '0 0' }],
          { duration, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards' });
        const move = { ...space, travel, distance, until: performance.now() + duration };
        startMoves.set(column, move);
        travel.onfinish = travel.oncancel = () => {
          if (startMoves.get(column) === move) startMoves.delete(column);
        };
      }

      // The minimum belongs to the flow, not to a message or DSH's own
      // scroll spacer. Real rows naturally consume it as the reply grows.
      // Keep it beyond settlement for short replies, independently of the mask.
      const startSpaces = new Map();
      function sameStartSession(space) {
        return space.step.isConnected && space.column.contains(space.step) &&
          !space.column.closest(dom.inactive) &&
          space.session === space.column.closest(dom.session)?.dataset.conversationSession;
      }

      function validStartSpace(space) {
        return space.host.hasAttribute(tailAttr) && sameStartSession(space);
      }

      function releaseStartSpace(space) {
        const { column } = space;
        if (startSpaces.get(column) !== space) return;
        startSpaces.delete(column);
        space.observer?.disconnect();
        if (space.frame !== undefined) cancelAnimationFrame(space.frame);
        column.removeAttribute('data-dsh-stream-start');
        column.style.removeProperty(startHeight);
      }

      // Removing the blank area clamps scrollTop to the new bottom. Undo
      // only that visual jump, leaving native wheel movement untouched.
      function collapseStartSpace(space) {
        const { column } = space;
        const before = column.getBoundingClientRect().top;
        const move = startMoves.get(column);
        if (move) stopStartMove(move);
        releaseStartSpace(space);
        const delta = before - column.getBoundingClientRect().top;
        if (delta < 0 && !document.hidden && sameStartSession(space)) easeStart(space, delta);
      }

      function fitStartSpace(space) {
        const { column, scroller, reply } = space;
        if (!validStartSpace(space) || !scroller.clientHeight) return releaseStartSpace(space);
        const first = firstReadableBlock(reply);
        if (!first?.getClientRects().length) return releaseStartSpace(space);
        const edge = Math.max(0, scroller.getBoundingClientRect().top) + inset;
        const target = Math.max(0, scroller.scrollTop + first.getBoundingClientRect().top - startOffset(column) - edge);
        const floor = () => scroller.scrollHeight - scroller.clientHeight;
        const height = column.offsetHeight;
        const natural = !space.minimum || height > space.minimum + 1;
        if (natural && floor() >= target - 1) return releaseStartSpace(space);
        // A short, new conversation may have no overflow yet. Measure once
        // with extra room to include the composer's real height and host gaps.
        const probe = !floor();
        if (probe) column.style.setProperty(startHeight, height + scroller.clientHeight + 'px');
        const minimum = Math.ceil(column.offsetHeight + target - floor());
        if (minimum <= 0 || minimum > height + scroller.clientHeight + 1) return releaseStartSpace(space);
        if (minimum !== space.minimum || probe) {
          column.style.setProperty(startHeight, minimum + 'px');
          space.minimum = minimum;
        }
        const end = floor();
        if (Math.abs(end - target) > 2) return releaseStartSpace(space);
        if (Math.abs(scroller.scrollTop - end) > 0.5) scroller.scrollTo({ top: end, behavior: 'instant' });
      }

      function startAtTop(reply, step, column, host, scroller, distance) {
        if (step.closest(dom.process) || column.closest(dom.inactive)) return;
        const moving = startMoves.get(column);
        if (moving) stopStartMove(moving);
        const previous = startSpaces.get(column);
        if (previous) releaseStartSpace(previous);
        const session = column.closest(dom.session)?.dataset.conversationSession;
        const space = { column, step, reply, host, scroller, session };
        startSpaces.set(column, space);
        column.setAttribute('data-dsh-stream-start', '');
        fitStartSpace(space);
        if (distance > 0) easeStart(space, distance);
        if (!startSpaces.has(column)) return;
        space.observer = observeSize(() => {
          if (space.frame !== undefined) return;
          space.frame = followFrame(() => {
            space.frame = undefined;
            if (startSpaces.get(column) === space) fitStartSpace(space);
          });
        }, followGuard);
        space.observer.observe(scroller);
        space.observer.observe(column);
        const seat = scroller.querySelector(dom.seat);
        if (seat) space.observer.observe(seat);
      }

      function finishPageMask(page) {
        clearTimeout(page.timer);
        page.animation?.cancel();
        page.counter?.cancel();
        page.animation = null;
        page.counter = null;
        page.reply.removeAttribute(pageMark);
        page.reply.style.removeProperty('--dsh-stream-page-mask');
        page.reply.style.removeProperty('--dsh-stream-page-span');
        page.finished = true;
        updateStatus();
      }

      function clearPage(page, resume = true) {
        const { column, reply, scroller, state } = page;
        pages.delete(column);
        page.observer?.disconnect();
        page.travel?.cancel();
        scroller.removeEventListener('scroll', page.onScroll);
        if (!page.finished) finishPageMask(page);
        state.page = null;
        state.experimental.status = 'idle';
        if (resume && observing && replies.get(reply) === state && reply.isConnected) {
          syncBaseline(reply, state);
          if (reply.matches(streamingReply)) {
            if (!attachSlide(reply, state)) scheduleExperimentalCheck();
          }
          else removeReply(reply);
        }
      }

      // A busy frame freezes document.timeline.currentTime while the
      // compositor keeps advancing. Sample the old segment and start its
      // replacement at the same performance timestamp to avoid rewinding.
      function segmentProgress(animation, now) {
        if (animation?.startTime == null) return 0;
        const elapsed = now - animation.startTime;
        return Math.max(0, Math.min(1, elapsed / animation.effect.getTiming().duration));
      }

      function pageFront(page, now) {
        const progress = segmentProgress(page.animation, now);
        return page.from + (page.to - page.from) * progress;
      }

      // Use the existing body and Markdown wrappers. The padding and
      // negative margin put the gradient above the text without extending
      // the scroll range. Move it down and cancel that motion on the text.
      function pageLayers(reply, first) {
        const body = reply.firstElementChild;
        const text = first.parentElement;
        if (reply.childElementCount !== 1 || body?.tagName !== 'DIV' ||
            body.childElementCount !== 1 || text?.parentElement !== body ||
            text.tagName !== 'DIV' || text.getClientRects().length !== 1) return null;
        const css = getComputedStyle(body);
        if (css.paddingTop !== '0px' || css.marginTop !== '0px' || css.transform !== 'none' ||
            getComputedStyle(text).transform !== 'none') return null;
        return { body, text };
      }

      function shiftLayer(element, from, to, timing) {
        const at = y => ({ transform: 'translate3d(0,' + y + 'px,0)' });
        return element.animate([at(from), at(to)], timing);
      }

      function movePageMask(page, from, to, duration, now) {
        const { layers, span, reply, animation, counter } = page;
        const timing = { duration, easing: 'linear', fill: 'both' };
        if (layers) {
          page.animation = shiftLayer(layers.body, from, to, timing);
          page.counter = shiftLayer(layers.text, -from, -to, timing);
          page.counter.startTime = now;
        } else {
          // Multi-block replies may include reasoning, images or controls.
          // Leave their positioning alone and use the original mask path.
          const at = y => ({ maskPosition: '0px ' + (y - span) + 'px' });
          page.animation = reply.animate([at(from), at(to)], timing);
        }
        page.animation.startTime = now;
        animation?.cancel();
        counter?.cancel();
        page.from = from;
        page.to = to;
      }

      function checkPageLayers(page) {
        const { layers, reply } = page;
        if (!layers || page.finished || (reply.firstElementChild === layers.body &&
            layers.body.firstElementChild === layers.text && layers.body.childElementCount === 1 &&
            reply.childElementCount === 1)) return;
        const now = performance.now();
        const from = pageFront(page, now);
        const left = page.animation.startTime + page.animation.effect.getTiming().duration - now;
        page.layers = null;
        reply.setAttribute(pageMark, 'flat');
        movePageMask(page, from, page.to, Math.max(1, left), now);
      }

      // A single height observation covers any number of same-line mutations.
      const revealPage = followGuard(function (page, height, final = false) {
        if (page.finished || page.filling) return;
        const { line, reply } = page;
        const now = performance.now();
        const current = pageFront(page, now);
        const filled = height >= page.visible;
        // Once the gradient is headed past the viewport, text below the
        // fold must not restart the animation or postpone its cleanup.
        page.filling = filled;
        page.height = height;
        const target = Math.min(height, page.visible) + (final || filled ? 3 : 0.55) * line;
        const to = Math.max(current, target);
        const duration = Math.max(1, (to - current) / line / maxRowsPerSecond * 1000,
          final && !filled ? expReleaseMs : 170);
        movePageMask(page, current, to, duration, now);
        clearTimeout(page.timer);
        if (filled || (final && !reply.matches(streamingReply))) {
          page.timer = followLater(() => {
            finishPageMask(page);
            if (!reply.matches(streamingReply)) removeReply(reply);
          }, duration + 40);
        } else if (!final) {
          // Make a paused stream readable without waiting for a new row.
          const release = () => {
            const wait = page.input + holdMs - performance.now();
            if (wait > 0) page.timer = followLater(release, wait);
            else revealPage(page, height, true);
          };
          page.timer = followLater(release, duration + holdMs);
        }
      });

      function detachPage(page) {
        if (page.detached) return;
        page.detached = true;
        page.observer.disconnect();
        if (page.top === undefined && !page.finished) finishPageMask(page);
      }

      // The reply's existing ResizeObserver keeps reporting new rows even
      // while the viewport is parked. No per-token DOM measurements.
      function samplePageRate(page, height, resized) {
        const now = performance.now();
        const elapsed = now - page.sampleAt;
        const rows = (height - page.sampleHeight) / page.line;
        if (resized || rows < 0 || elapsed > 1000 || rows > 5) {
          page.rowsPerSecond = 0;
        } else if (rows > 0 && elapsed > 0) {
          const rate = Math.min(maxRowsPerSecond, rows * 1000 / elapsed);
          page.rowsPerSecond = page.rowsPerSecond ? 0.6 * page.rowsPerSecond + 0.4 * rate : rate;
        }
        page.sampleAt = now;
        page.sampleHeight = height;
      }

      // A translated column needs a clipping ancestor *inside* the scroll
      // port. Without it a transform could enlarge the native scroll range.
      function canSmoothColumn(column, scroller) {
        if (getComputedStyle(column).transform !== 'none') return false;
        for (let node = column.parentElement; node && node !== scroller; node = node.parentElement) {
          const overflow = getComputedStyle(node).overflowY;
          if (overflow === 'clip' || overflow === 'hidden') return true;
        }
        return false;
      }

      // The rc.4 follow root clips the column INSIDE the outer scrollport.
      // This makes a compensating transform safe: the scroll range always
      // reflects the actual reply. Older, uncontained hosts keep the fallback.
      const slides = new Map();

      function clearBand(s) {
        clearTimeout(s.timer);
        for (const a of s.effects) a.cancel();
        s.effects = [];
        s.reply.removeAttribute('data-dsh-stream-slide');
        s.reply.style.removeProperty('--dsh-slide-band');
      }

      function interruptSlide(s) {
        clearBand(s);
        s.travel?.cancel();
        s.travel = null;
        s.paused = true;
      }

      function closeSlide(state) {
        const s = state.slide;
        if (!s) return;
        interruptSlide(s);
        s.observer?.disconnect();
        slides.delete(s.column);
        state.slide = null;
      }

      // The column drifts toward its natural position while two opposite
      // translations slide a three-line alpha gradient past the ORIGINAL text.
      // All motion runs on existing layers. No moving max-height or per-frame JS.
      function moveBand(s, from, to, duration, now) {
        const previous = s.effects;
        const timing = { duration, fill: 'both', easing: 'linear' };
        s.effects = [shiftLayer(s.body, from, to, timing),
          ...s.children.map(child => shiftLayer(child, -from, -to, timing))];
        for (const a of s.effects) a.startTime = now;
        for (const a of previous) a.cancel();
        s.from = from;
        s.to = to;
      }

      function bandOffset(s, now) {
        return s.from + (s.to - s.from) * segmentProgress(s.effects[0], now);
      }

      function releaseBand(s) {
        if (!s.effects.length) return;
        const left = s.input + 280 - performance.now();
        if (left > 0) {
          s.timer = followLater(() => releaseBand(s), left);
          return;
        }
        const now = performance.now();
        moveBand(s, bandOffset(s, now), 3 * s.line, 260, now);
        s.timer = followLater(() => clearBand(s), 290);
      }

      function revealGrowth(s, growth) {
        const body = s.reply.firstElementChild;
        if (!body || s.reply.childElementCount !== 1 || !body.childElementCount ||
            body.childElementCount > 3 || body.tagName !== 'DIV' || growth < 0) {
          clearBand(s);
          return;
        }
        if (!s.effects.length) {
          const children = [...body.children];
          const style = getComputedStyle(body);
          if (style.display !== 'flex' || style.paddingTop !== '0px' || style.marginTop !== '0px' ||
              style.transform !== 'none' || children.some(child =>
                child.tagName !== 'DIV' || getComputedStyle(child).transform !== 'none')) return;
          s.body = body;
          s.children = children;
          s.reply.style.setProperty('--dsh-slide-band', (3 * s.line) + 'px');
          s.reply.setAttribute('data-dsh-stream-slide', '');
        }
        const now = performance.now();
        // Never rewind over an already released line. Large bursts are
        // intentionally bounded so that the tail cannot stay hidden.
        const previous = s.effects.length ? bandOffset(s, now) : 3 * s.line;
        const from = Math.max(-1.5 * s.line, previous - growth);
        const to = Math.max(from, 0.85 * s.line);
        moveBand(s, from, to, 165, now);
        clearTimeout(s.timer);
        s.timer = followLater(() => releaseBand(s), 300);
      }

      function resumeSlide(s) {
        if (document.hidden || !s.host.hasAttribute(tailAttr) ||
            !window.getSelection()?.isCollapsed) return;
        s.lastScroll = s.scroller.scrollTop;
        s.paused = false;
      }

      const attachSlide = followGuard(function (reply, state) {
        if (!follow) return false;
        if (state.slide) return true;
        if (state.pageCandidate || state.page || state.experimental.controller || state.incompatible ||
            !reply.matches(streamingReply) || !reply.closest(dom.scroller)) return false;
        const column = reply.closest(dom.flow);
        const scroller = reply.closest(dom.scroller);
        const host = reply.closest(dom.follow);
        if (!host || !column || slides.has(column)) return false;
        if (host === scroller || !scroller.contains(host) || !host.contains(column) ||
            reply.closest(dom.embedded) ||
            reply.parentElement.closest(dom.stream) ||
            !canSmoothColumn(column, scroller)) {
          state.incompatible = true;
          return false;
        }
        if (state.animations.size || state.vertical) syncBaseline(reply, state);
        state.pageCandidate = false;
        const line = parseFloat(getComputedStyle(reply).lineHeight) || 24;
        const s = { reply, column, scroller, host, line, smooth: true, effects: [],
          input: performance.now(), height: null, width: null, paused: true };
        state.slide = s;
        slides.set(column, s);
        resumeSlide(s);
        // A first chunk longer than the viewport needs no reserved space.
        // Only compensate for the part beyond the first line in that case.
        const move = arrivalMove(column);
        if (move && !startSpaces.has(column) && !motion.pageSnapshot()) s.lastScroll += move.distance;
        const landing = state.experimental.landing;
        state.experimental.landing = null;
        if (!s.paused && landing && performance.now() - landing.at < 500) {
          // Arrive on the last one or two rows without writing scrollTop.
          const jump = s.lastScroll - landing.from;
          if (jump > line) {
            s.lastScroll -= Math.min(jump - 1, line * Math.min(2, Math.max(1, landing.rate * 0.3)));
            smoothColumn(s);
          }
        }
        // Register after DSH's observer, so its scroll has already been
        // applied when sampling the true change in scrollTop before paint.
        s.observer = observeSize(entries => {
          if (!reply.isConnected || !reply.matches(streamingReply) || state.slide !== s) return;
          let growth = 0, resized = false;
          for (const entry of entries) {
            if (entry.target !== reply) continue;
            const { width, height } = entry.contentRect;
            resized = s.width !== null && Math.abs(s.width - width) > 0.5;
            if (s.height !== null) growth = height - s.height;
            s.height = height;
            s.width = width;
          }
          if (s.paused || !host.hasAttribute(tailAttr)) return;
          if (resized || document.hidden) {
            interruptSlide(s);
            updateStatus();
            return;
          }
          const top = scroller.scrollTop;
          if (Math.abs(top - s.lastScroll) > scroller.clientHeight * 0.85 && !arrivalMove(column)) {
            s.lastScroll = top;
            s.travel?.cancel();
            s.travel = null;
          } else smoothColumn(s);
          if (Math.abs(growth) >= 0.5) revealGrowth(s, growth);
        }, followGuard);
        s.observer.observe(column);
        s.observer.observe(reply);
        report('follow', 'ok');
        updateStatus();
        return true;
      });

      function onSlideInput(s, changed) {
        if (s.paused && s.host.hasAttribute(tailAttr) && performance.now() >= (s.resumeAfter || 0) &&
            !document.hidden && window.getSelection()?.isCollapsed &&
            s.scroller.scrollHeight - s.scroller.clientHeight - s.scroller.scrollTop <= 2) resumeSlide(s);
        if (s.paused) return;
        s.input = performance.now();
        if (changed && s.effects.length && (s.reply.firstElementChild !== s.body ||
            s.body.childElementCount !== s.children.length ||
            s.children.some((child, i) => s.body.children[i] !== child))) clearBand(s);
      }

      // Recover the layout anchor independently of the compositor's progress.
      function layoutTravel(page) {
        if (!page.travel) return 0;
        const progress = page.travel.effect.getComputedTiming().progress;
        return progress === null ? 0 : page.distance * (1 - progress);
      }

      function smoothColumn(page) {
        const top = page.scroller.scrollTop;
        const growth = top - page.lastScroll;
        page.lastScroll = top;
        if (!page.smooth || Math.abs(growth) < 0.5 || page.finished) return;
        // Include shrinkage (e.g. a status row closing). The cubic below
        // represents quadratic ease-out, leaving (1 - t)^2 of the move.
        const now = performance.now();
        const previous = page.travel;
        const remaining = previous ? page.distance * (1 - segmentProgress(previous, now)) ** 2 : 0;
        // If a burst fills the screen during arrival, let the first line
        // land before easing into tail following. Keep DSH at the real tail.
        const arrival = page.effects && arrivalMove(page.column);
        const normal = page.effects ? Math.min(page.line * 6, page.scroller.clientHeight * 0.4) : Infinity;
        const limit = arrival ? Infinity : Math.max(normal, remaining);
        const distance = Math.max(-limit, Math.min(limit, growth + remaining));
        const duration = Math.min(arrival || remaining > normal ? 450 : 1100,
          Math.max(180, 1000 * Math.abs(distance) / page.line / maxRowsPerSecond));
        page.distance = distance;
        page.travel = shiftLayer(page.column, distance, 0, {
          duration, easing: 'cubic-bezier(.333333,.666667,.666667,1)', fill: 'backwards',
        });
        page.travel.startTime = arrival ? Math.max(now, arrival.until) : now;
        previous?.cancel();
      }

      function firstReadableBlock(reply) {
        // ATX segments and KaTeX displays need not contain a top-level p.
        // Keep the first-page anchor even when they are the very first chunk.
        return reply.querySelector(prose + ', :scope > div:first-child > div > :is([' +
          segmentAttr + '], [' + fastParaAttr + '], .katex-display, ' + dom.codeBlock + ', pre, table, .md-table-wide)' +
          ', :scope > div:first-child > div > [class^="_markdown_"] > .katex-display');
      }

      function limitPage(page) {
        const { scroller, reply, host } = page;
        if (page.interrupted || page.detached || !reply.isConnected ||
            !host.hasAttribute(tailAttr)) return;
        // DSH's column observer normally runs first. Correct overshoot
        // before paint, including a batch that crosses several lines. For
        // the first 25px DSH can still consider this position near bottom,
        // so keep the limit until it signals that follow has stopped.
        if (!reply.contains(page.first)) page.first = firstReadableBlock(reply);
        if (!page.first) return;
        const edge = Math.max(0, scroller.getBoundingClientRect().top) + inset;
        const offset = layoutTravel(page) + startOffset(page.column);
        const passed = edge - (page.first.getBoundingClientRect().top - offset);
        if (passed > 0.5 && scroller.scrollTop > 0) {
          scroller.scrollTo({ top: Math.max(0, scroller.scrollTop - passed), behavior: 'instant' });
          page.top = scroller.scrollTop;
        }
        smoothColumn(page);
      }

      function interruptPage(page) {
        page.interrupted = true;
        page.observer.disconnect();
        page.travel?.cancel();
        if (!page.finished) finishPageMask(page);
      }

      function cancelPageStart(state) {
        state.pageCandidate = false;
        clearTimeout(state.pageRetry);
        state.pageRetry = undefined;
      }

      // A new conversation can stream before its scrolling root, composer
      // or follow flag is ready. Retry briefly even when the stream pauses.
      function waitForPage(reply, state) {
        if (state.pageRetry !== undefined) return true;
        const count = state.pageAttempts ?? 0;
        if (count >= 6) {
          report('page', 'fallback');
          cancelPageStart(state);
          return false;
        }
        state.pageAttempts = count + 1;
        state.pageRetry = followLater(() => {
          state.pageRetry = undefined;
          if (!state.pageCandidate || replies.get(reply) !== state || !reply.isConnected ||
              !reply.matches(streamingReply)) return;
          if (!beginPage(reply, state, performance.now()) && !state.pageCandidate) {
            if (!attachSlide(reply, state)) scheduleExperimentalCheck();
          }
          updateStatus();
        }, Math.min(512, 32 * 2 ** count));
        return true;
      }

      const beginPage = followGuard(function (reply, state, now) {
        const column = reply.closest(dom.flow);
        const host = reply.closest(dom.follow);
        const step = reply.closest(assistantStep);
        const first = firstReadableBlock(reply);
        if (!first?.textContent.trim()) {
          // Wait for actual response content, not an empty host or reasoning header.
          const md = reply.firstElementChild?.lastElementChild;
          if (isMarkdown(md) && md.textContent.trim()) {
            cancelPageStart(state);
          }
          return false;
        }
        if (!step || reply.closest(dom.embedded) ||
            document.hidden || !window.getSelection()?.isCollapsed) {
          cancelPageStart(state);
          return false;
        }
        if (!column || !host || !reply.closest(dom.scroller)) return waitForPage(reply, state);
        const turn = step.dataset.chatTurn === undefined ? step :
          JSON.stringify([column.closest(dom.session)?.dataset.conversationSession, step.dataset.chatTurn]);
        if (usedTurns.get(column) === turn || pages.has(column)) {
          cancelPageStart(state);
          return false;
        }
        const geometry = followingGeometry(reply);
        if (!geometry || geometry.bottom - geometry.top < 120) return waitForPage(reply, state);
        const { top, bottom, scroller, pendingScroll } = geometry;
        const jump = motion.topSnapshot();
        // Some hosts animate the gap above a newly populated step. A fast
        // second turn can also arrive while the preceding question is moving.
        // Settle only those gaps before measuring the first line.
        if (jump && column.hasAttribute('data-chat-motion')) {
          for (const row of [step, step.previousElementSibling]) {
            if (row === step || row?.matches(dom.user)) {
              optional(() => row.getAnimations().find(a => a.transitionProperty === 'margin-top')?.finish());
            }
          }
        }
        const rect = reply.getBoundingClientRect();
        const block = first.getBoundingClientRect();
        if (!block.width || !block.height || rect.width < 40 ||
            pendingScroll > rect.height + 120) return waitForPage(reply, state);
        cancelPageStart(state);
        // A large first batch may already have scrolled beyond the first
        // line. Only correct this when the host is following the live tail.
        if (block.top < top - 2 && !geometry.following) return false;
        const line = parseFloat(getComputedStyle(first).lineHeight) || 24;
        const visible = bottom - top - inset;
        const span = Math.ceil(visible + 4 * line);
        usedTurns.set(column, turn);
        if (jump) startAtTop(reply, step, column, host, scroller, Math.min(visible, block.top - top - inset));
        // Without page lock the new floor is already the native follow
        // position. DSH keeps following as soon as content overtakes it.
        if (!motion.pageSnapshot()) return false;
        const page = { reply, column, host, state, scroller, first,
          lastScroll: scroller.scrollTop, smooth: !jump && canSmoothColumn(column, scroller),
          sampleAt: now, sampleHeight: rect.height, rowsPerSecond: 0,
          line, visible, span, from: 0, to: 0, input: now };
        pages.set(column, page);
        state.page = page;
        state.experimental.status = 'page';
        syncBaseline(reply, state);
        page.observer = observeSize(() => limitPage(page), followGuard);
        page.observer.observe(column);
        if (block.top < top + inset) limitPage(page);
        page.onScroll = followGuard(() => {
          if (!page.detached) return;
          const top = scroller.scrollTop;
          if (scroller.scrollHeight - scroller.clientHeight - top > 25) page.readTop = top;
          if (Math.abs(top - page.top) > 2) interruptPage(page);
        });
        scroller.addEventListener('scroll', page.onScroll, { passive: true });
        const stop = rows => (span - rows * line) + 'px';
        const mask = 'linear-gradient(180deg, #000 ' + stop(3) +
          ', rgb(0 0 0 / 85%) ' + stop(2.5) + ', rgb(0 0 0 / 50%) ' + stop(1.5) +
          ', rgb(0 0 0 / 10%) ' + stop(0.5) + ', transparent ' + stop(0) + ')';
        reply.style.setProperty('--dsh-stream-page-mask', mask);
        page.layers = pageLayers(reply, first);
        reply.style.setProperty('--dsh-stream-page-span', span + 'px');
        reply.setAttribute(pageMark, page.layers ? 'pair' : 'flat');
        revealPage(page, rect.height);
        if (!follow) return false;
        report('page follow', 'ok');
        return true;
      });

      function collectPlainProse(reply) {
        if (!reply.isConnected) return { ok: false, empty: true, blocks: [] };
        if (reply.closest(dom.reasoning)) return { ok: false, blocks: [] };
        // A collapsed rc.4 thinking disclosure is a sibling of the response.
        // Limit the exclusion scan to the Markdown root in that one known
        // layout. Never mirror controls, an open disclosure or arbitrary siblings.
        let scope = reply;
        const body = reply.firstElementChild;
        const last = body?.lastElementChild;
        if (reply.childElementCount === 1 && body?.childElementCount > 1 &&
            last?.matches('div') && last.querySelector(':scope > p') &&
            [...body.children].slice(0, -1).every(node => node.childElementCount === 1 &&
              node.firstElementChild.matches(dom.think)) &&
            ![...body.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())) {
          scope = last;
        }
        const blocks = scope === reply ? [...reply.querySelectorAll(prose)] : [...scope.children];
        if (!blocks.length) return { ok: false, empty: !scope.querySelector('.katex, pre, table'), blocks: [] };
        for (const block of blocks) {
          if (block.tagName !== 'P') return { ok: false, blocks: [] };
          for (const child of block.childNodes) {
            if (child.nodeType !== Node.TEXT_NODE) return { ok: false, blocks: [] };
          }
          if (getComputedStyle(block).direction === 'rtl') return { ok: false, blocks: [] };
        }
        if (scope.querySelector(
          'img, svg, video, canvas, math, .katex, pre, table, ul, ol, blockquote,' +
          ' h1, h2, h3, h4, h5, h6, button, input, textarea, select, code, a,' +
          ' strong, em, b, i, u, s, del, ins, sup, sub, mark, hr, br')) {
          return { ok: false, blocks: [] };
        }
        const parents = new Set(blocks.map(block => block.parentElement));
        for (const parent of parents) {
          if (!parent) return { ok: false, blocks: [] };
          for (const child of parent.children) {
            if (child.tagName !== 'P') return { ok: false, blocks: [] };
          }
        }
        const proseSet = new Set(blocks);
        for (const element of [scope, ...scope.querySelectorAll('*')]) {
          if (proseSet.has(element)) continue;
          if (element.tagName === 'SCRIPT' || element.tagName === 'STYLE') {
            return { ok: false, blocks: [] };
          }
          for (const child of element.childNodes) {
            if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) {
              return { ok: false, blocks: [] };
            }
          }
        }
        return { ok: true, blocks, scope };
      }

      function disposeExperimental(reply, state, reason) {
        const experimental = state?.experimental;
        const controller = experimental?.controller;
        if (!controller) return;
        experimental.controller = null;
        experimental.status = 'fallback';
        experimental.reason = reason;
        controller.active = false;
        if (controller.timer !== undefined) clearTimeout(controller.timer);
        controller.timer = undefined;
        if (controller.releaseTimer !== undefined) clearTimeout(controller.releaseTimer);
        controller.releaseTimer = undefined;
        if (controller.disposed) return;
        controller.disposed = true;
        try { controller.anim?.cancel(); } catch {}
        try { controller.releaseAnim?.cancel(); } catch {}
        try { controller.maskAnim?.cancel(); } catch {}
        controller.arrival?.cancel();
        for (const entry of controller.entries) entry.el.removeAttribute(originMark);
        if (reply) {
          for (const element of reply.querySelectorAll(`[${originMark}]`)) {
            element.removeAttribute(originMark);
          }
          reply.removeAttribute(activeMark);
        }
        controller.root.remove();
        if (reply?.isConnected) syncBaseline(reply, state);
        // Permit remounts that preserve the same prose to recover, but never
        // re-enter on a rewrite, a user gesture or an unstable alignment loop.
        if (reason === '正文块顺序变化' && reply?.matches(streamingReply) &&
            performance.now() >= (experimental.retryAt || 0)) {
          experimental.retryAt = performance.now() + 500;
          experimental.status = 'idle';
          scheduleExperimentalCheck();
        }
        updateStatus();
        return reason;
      }

      function copyMirrorStyle(node, block, rect, replyRect, clipLeft) {
        const computed = getComputedStyle(block);
        const properties = [
          'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch',
          'fontVariant', 'fontVariantLigatures', 'fontVariantNumeric', 'fontKerning',
          'fontFeatureSettings', 'fontVariationSettings', 'fontOpticalSizing',
          'lineHeight', 'letterSpacing', 'wordSpacing', 'textAlign', 'textAlignLast',
          'textIndent', 'textTransform', 'textRendering', 'whiteSpace', 'overflowWrap',
          'wordBreak', 'direction', 'unicodeBidi', 'tabSize',
          'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
        ];
        for (const property of properties) node.style[property] = computed[property];
        node.style.position = 'absolute';
        node.style.boxSizing = 'border-box';
        node.style.margin = '0';
        node.style.border = '0';
        node.style.background = 'transparent';
        node.style.left = (rect.left - clipLeft) + 'px';
        node.style.top = (rect.top - replyRect.top) + 'px';
        node.style.width = rect.width + 'px';
        node.style.color = computed.color;
        node.style.webkitTextFillColor = computed.webkitTextFillColor;
        node.style.pointerEvents = 'none';
        node.style.userSelect = 'none';
        node.style.webkitUserSelect = 'none';
      }

      function resumeFromPage(controller, landing, now) {
        if (!landing || now - landing.at > 150) return;
        const { lineHeight, maskHost, strip, scroller, baseT } = controller;
        const jump = scroller.scrollTop - landing.from;
        const rate = landing.rate || 5;
        if (landing.rate) controller.rate = landing.rate * lineHeight;
        // Finish the last part of a jump on the display layer only. The
        // strip and gradient travel together while incoming rows can start
        // their normal animation immediately. Never expose a gap above.
        const rows = Math.min(2, Math.max(1, rate * 0.3));
        const distance = Math.min(rows * lineHeight, -baseT, jump - 1);
        if (distance < lineHeight * 0.5) return;
        maskHost.style.top = -distance + 'px';
        strip.style.top = distance + 'px';
        const duration = Math.min(420, Math.max(160, 1000 * distance / (rate * lineHeight)));
        controller.arrival = shiftLayer(maskHost, distance, 0, {
          duration, easing: 'cubic-bezier(.25,.42,.5,1)', fill: 'backwards',
        });
        controller.arrival.startTime = performance.now();
      }

      function tryTakeover(reply, state, now) {
        if (!follow || motion.mode !== 'experimental' || reducedMotion.matches ||
            state.experimental.status !== 'idle' || state.experimental.controller ||
            !reply.isConnected || !reply.matches(streamingReply)) {
          return false;
        }
        if (state.pageCandidate) return false;
        if (attachSlide(reply, state)) return true;
        const geometry = followingGeometry(reply);
        if (!geometry?.following) return false;
        const selection = window.getSelection?.();
        if (selection && !selection.isCollapsed && selection.rangeCount &&
            (reply.contains(selection.anchorNode) || reply.contains(selection.focusNode))) {
          return false;
        }
        const replyRect = reply.getBoundingClientRect();
        if (replyRect.width < 40 || geometry.bottom - geometry.top < 24) return false;
        // Cheap gate before walking the reply: its upper boundary has to be
        // above the visible transcript, not merely near the bottom.
        if (replyRect.top > geometry.top - 2) return false;
        // The child retains its natural size under the standard overflow
        // clip. Keep the cap until the replacement is aligned and ready.
        const collected = collectPlainProse(reply);
        if (!collected.ok) {
          if (!collected.empty) {
            state.experimental.status = 'fallback';
            state.experimental.reason = reply.querySelector('.katex') ? '公式' : '复杂排版';
            updateStatus();
          }
          return false;
        }
        // Do not cover the thinking control while it is still visible.
        if (collected.scope !== reply && collected.scope.getBoundingClientRect().top > geometry.top + 1) return false;
        const blocks = collected.blocks.filter(block =>
          block.textContent.trim().length > 0 && block.getClientRects().length > 0);
        if (!blocks.length) return false;
        const lastBlock = blocks[blocks.length - 1];
        const computed = getComputedStyle(lastBlock);
        const lineHeight = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.35;
        if (!Number.isFinite(lineHeight) || lineHeight < 6 ||
            geometry.bottom - geometry.top < lineHeight * 2.6) return false;
        // DSH can leave a running-status row and padding between the reply
        // and composer. Keep both outside the mask and the moving layer.
        // This rAF can run after the cap grows but before the host's
        // ResizeObserver scrolls down. Anchor the mask at the settled edge.
        const clipBottom = Math.min(geometry.bottom, replyRect.bottom - Math.max(0, geometry.pendingScroll));
        if (geometry.bottom - clipBottom > Math.max(96, lineHeight * 4)) return false;
        const rects = blocks.map(block => block.getBoundingClientRect());
        if (rects.at(-1).bottom < clipBottom - Math.max(28, lineHeight * 1.2)) return false;
        let clipLeft = Infinity;
        let clipRight = -Infinity;
        for (const rect of rects) {
          clipLeft = Math.min(clipLeft, rect.left);
          clipRight = Math.max(clipRight, rect.right);
        }
        if (!Number.isFinite(clipLeft) || clipRight - clipLeft < 40) return false;
        const clipTop = geometry.top;
        const clipHeight = clipBottom - clipTop;
        if (clipHeight < lineHeight * 2) return false;
        const startT = replyRect.top - clipTop;
        const generation = ++experimentGeneration;

        const root = document.createElement('div');
        root.setAttribute(overlayMark, '');
        root.setAttribute('aria-hidden', 'true');
        root.style.left = clipLeft + 'px';
        root.style.top = clipTop + 'px';
        root.style.width = (clipRight - clipLeft) + 'px';
        root.style.height = clipHeight + 'px';
        const maskHost = document.createElement('div');
        maskHost.setAttribute('data-dsh-stream-fade-mask', '');
        maskHost.style.cssText = 'position:absolute;inset:0;overflow:clip;pointer-events:none';
        maskHost.style.setProperty('--dsh-stream-fade-3l', (lineHeight * 3).toFixed(3) + 'px');
        maskHost.style.setProperty('--dsh-stream-fade-25l', (lineHeight * 2.5).toFixed(3) + 'px');
        maskHost.style.setProperty('--dsh-stream-fade-15l', (lineHeight * 1.5).toFixed(3) + 'px');
        maskHost.style.setProperty('--dsh-stream-fade-05l', (lineHeight * 0.5).toFixed(3) + 'px');
        maskHost.style.setProperty('--dsh-stream-fade-slide', '0px');
        const gradient = 'linear-gradient(180deg, #000 0px,' +
          ' #000 calc(100% - var(--dsh-stream-fade-3l) + var(--dsh-stream-fade-slide)),' +
          ' rgb(0 0 0 / 85%) calc(100% - var(--dsh-stream-fade-25l) + var(--dsh-stream-fade-slide)),' +
          ' rgb(0 0 0 / 50%) calc(100% - var(--dsh-stream-fade-15l) + var(--dsh-stream-fade-slide)),' +
          ' rgb(0 0 0 / 10%) calc(100% - var(--dsh-stream-fade-05l) + var(--dsh-stream-fade-slide)),' +
          ' transparent calc(100% + var(--dsh-stream-fade-slide)))';
        maskHost.style.setProperty('mask-image', gradient);
        maskHost.style.setProperty('-webkit-mask-image', gradient);
        maskHost.style.setProperty('mask-repeat', 'no-repeat');
        maskHost.style.setProperty('-webkit-mask-repeat', 'no-repeat');
        maskHost.style.setProperty('mask-size', '100% 100%');
        maskHost.style.setProperty('-webkit-mask-size', '100% 100%');
        const strip = document.createElement('div');
        strip.setAttribute('data-dsh-stream-fade-strip', '');
        strip.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:0;will-change:transform';
        strip.style.transform = `translateY(${startT}px)`;
        root.append(maskHost);
        maskHost.append(strip);
        document.body.append(root);

        const controller = {
          active: true, disposed: false, releasing: false, generation,
          reply, state, scroller: geometry.scroller, root, maskHost, strip,
          lineHeight, clipLeft, clipRight, clipTop, clipHeight,
          entries: [], byElement: new Map(),
          availableBottom: 0, baseT: startT, seg: null, anim: null,
          releaseAnim: null, maskAnim: null, timer: undefined, releaseTimer: undefined,
          rate: 0, rateAt: now, settled: false, settledAt: 0,
          fullSync: false, lastSync: now,
        };
        // Populate off-document so checking alignment needs one layout,
        // even for a reply containing dozens of paragraphs.
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < blocks.length; i++) {
          const block = blocks[i];
          const rect = rects[i];
          const node = document.createElement('p');
          copyMirrorStyle(node, block, rect, replyRect, clipLeft);
          node.textContent = block.textContent;
          fragment.append(node);
          const entry = {
            el: block, node, text: block.textContent,
            localTop: rect.top - replyRect.top,
            height: rect.height, width: rect.width,
            left: rect.left - clipLeft,
          };
          controller.entries.push(entry);
          controller.byElement.set(block, entry);
        }
        strip.append(fragment);
        const aligned = controller.entries.every(({ node }, i) => {
          const mirror = node.getBoundingClientRect(), rect = rects[i];
          return Math.abs(mirror.top - rect.top) <= 1.25 &&
            Math.abs(mirror.height - rect.height) <= 1.25 &&
            Math.abs(mirror.left - rect.left) <= 1.25;
        });
        if (!aligned) {
          root.remove();
          state.experimental.status = 'fallback';
          state.experimental.reason = '文字层未对齐';
          updateStatus();
          return false;
        }
        const lastEntry = controller.entries[controller.entries.length - 1];
        controller.availableBottom = lastEntry.localTop + lastEntry.height;
        const initialFrontier = clipHeight - startT;
        controller.rate = controller.availableBottom - initialFrontier > lineHeight * 0.5
          ? maxRowsPerSecond * lineHeight : 0;
        controller.rateAt = now;
        resumeFromPage(controller, state.experimental.landing, now);
        state.experimental.landing = null;
        for (const entry of controller.entries) entry.el.setAttribute(originMark, '');
        reply.setAttribute(activeMark, '');
        for (const paragraph of [...state.animations.keys()]) finish(state, paragraph);
        state.animations.clear();
        state.vertical = null;
        state.pending = false;
        setRevealHeight(reply, null);
        state.experimental.controller = controller;
        report('follow', 'ok');
        state.experimental.reason = '';
        updateStatus();
        pumpExperimental(controller, now);
        return true;
      }

      function syncExperimental(reply, state, now) {
        const controller = state.experimental?.controller;
        if (!controller?.active || controller.disposed) return false;
        if (controller.releasing) return true;
        if (!reply.isConnected || motion.mode !== 'experimental' ||
            !reply.closest(dom.follow)) {
          disposeExperimental(reply, state, '离开贴底');
          return false;
        }
        const streaming = reply.matches(streamingReply);
        if (!streaming) {
          if (!controller.settled) {
            controller.settled = true;
            controller.settledAt = now;
          }
        } else {
          controller.settled = false;
          controller.settledAt = 0;
        }
        const lastExisting = controller.entries.at(-1);
        const tailOnly = streaming && !controller.fullSync && lastExisting.el.isConnected &&
          !lastExisting.el.childElementCount;
        controller.fullSync = false;
        controller.lastSync = now;
        let desired;
        if (!tailOnly) {
          const collected = collectPlainProse(reply);
          if (!collected.ok) {
            disposeExperimental(reply, state, '结构不再符合');
            return false;
          }
          desired = collected.blocks.filter(block =>
            block.textContent.trim().length > 0 && block.getClientRects().length > 0);
          if (controller.entries.some((entry, i) => entry.el !== desired[i])) {
            disposeExperimental(reply, state, '正文块顺序变化');
            return false;
          }
        }
        const replyRect = reply.getBoundingClientRect();
        for (const entry of tailOnly ? [lastExisting] : controller.entries) {
          const text = entry.el.textContent;
          if (text === entry.text) continue;
          if (entry !== lastExisting || !text.startsWith(entry.text)) {
            disposeExperimental(reply, state, '正文被改写');
            return false;
          }
          const rect = entry.el.getBoundingClientRect();
          if (streaming) {
            if (Math.abs((rect.top - replyRect.top) - entry.localTop) > 1.5 ||
                Math.abs(rect.width - entry.width) > 1.5 ||
                Math.abs(rect.left - controller.clipLeft - entry.left) > 1.5) {
              disposeExperimental(reply, state, '锚点移动');
              return false;
            }
          }
          entry.text = text;
          entry.height = rect.height;
          const mirrorText = entry.node.firstChild;
          if (mirrorText) mirrorText.appendData(text.slice(mirrorText.length));
          else entry.node.textContent = text;
          if (streaming) {
            const mirrorRect = entry.node.getBoundingClientRect();
            if (Math.abs(mirrorRect.height - rect.height) > 1.5) {
              disposeExperimental(reply, state, '换行不再一致');
              return false;
            }
          }
        }
        if (!streaming) {
          // Removing data-streaming can change host layout selectors. The
          // text is still the same document, so re-measure the final layout
          // and update mirror styles instead of treating it as a rewrite.
          const rects = controller.entries.map(entry => entry.el.getBoundingClientRect());
          for (const [i, entry] of controller.entries.entries()) {
            const rect = rects[i];
            copyMirrorStyle(entry.node, entry.el, rect, replyRect, controller.clipLeft);
            entry.localTop = rect.top - replyRect.top;
            entry.height = rect.height;
            entry.width = rect.width;
            entry.left = rect.left - controller.clipLeft;
          }
          for (const [i, entry] of controller.entries.entries()) {
            const rect = rects[i];
            const mirrorRect = entry.node.getBoundingClientRect();
            if (Math.abs(mirrorRect.height - rect.height) > 1.5 ||
                Math.abs(mirrorRect.left - rect.left) > 1.5) {
              disposeExperimental(reply, state, '收尾样式无法对齐');
              return false;
            }
          }
        }
        const startIndex = controller.entries.length;
        for (let i = startIndex; desired && i < desired.length; i++) {
          const block = desired[i];
          const rect = block.getBoundingClientRect();
          if (!rect.width || !rect.height ||
              rect.left - controller.clipLeft < -1.5 ||
              rect.right > controller.clipRight + 1.5) {
            disposeExperimental(reply, state, '新正文超出范围');
            return false;
          }
          const previous = controller.entries[controller.entries.length - 1];
          const localTop = rect.top - replyRect.top;
          if (previous && localTop < previous.localTop + previous.height - 1.5) {
            disposeExperimental(reply, state, '新正文位置重叠');
            return false;
          }
          const node = document.createElement('p');
          copyMirrorStyle(node, block, rect, replyRect, controller.clipLeft);
          node.textContent = block.textContent;
          controller.strip.append(node);
          const mirrorRect = node.getBoundingClientRect();
          if (Math.abs(mirrorRect.height - rect.height) > 1.5 ||
              Math.abs(mirrorRect.left - rect.left) > 1.5) {
            disposeExperimental(reply, state, '新正文换行不一致');
            return false;
          }
          const entry = {
            el: block, node, text: block.textContent,
            localTop, height: rect.height, width: rect.width,
            left: rect.left - controller.clipLeft,
          };
          controller.entries.push(entry);
          controller.byElement.set(block, entry);
          block.setAttribute(originMark, '');
        }
        const lastEntry = controller.entries[controller.entries.length - 1];
        const previousBottom = controller.availableBottom;
        controller.availableBottom = lastEntry.localTop + lastEntry.height;
        const growth = controller.availableBottom - previousBottom;
        if (growth > 0.5) {
          const elapsed = Math.max(1, now - controller.rateAt);
          const instant = Math.min(maxRowsPerSecond * controller.lineHeight, growth / elapsed * 1000);
          const decayed = controller.rate * Math.exp(-Math.max(0, now - controller.rateAt) / 700);
          controller.rate = controller.rate > 0 ? decayed * 0.5 + instant * 0.5 : instant;
          controller.rateAt = now;
        }
        pumpExperimental(controller, now);
        return true;
      }

      function scheduleExperimentalSync(reply, state, structural) {
        const controller = state.experimental.controller;
        if (!controller) return;
        controller.fullSync ||= structural;
        experimentalSyncQueue.add(reply);
        if (experimentalSyncFrame !== undefined) return;
        experimentalSyncFrame = followFrame(() => {
          experimentalSyncFrame = undefined;
          const now = performance.now();
          const queued = [...experimentalSyncQueue];
          experimentalSyncQueue.clear();
          for (const target of queued) {
            const current = replies.get(target);
            const live = current?.experimental?.controller;
            if (!live) continue;
            if (!live.fullSync && now - live.lastSync < measureMs - 0.25) {
              scheduleExperimentalSync(target, current, false);
              continue;
            }
            syncExperimental(target, current, now);
          }
        });
      }

      function scheduleExperimentalCheck() {
        if (!follow || motion.mode !== 'experimental' || reducedMotion.matches ||
            experimentalCheckFrame !== undefined) return;
        experimentalCheckFrame = followFrame(() => {
          experimentalCheckFrame = undefined;
          if (motion.mode !== 'experimental' || reducedMotion.matches) return;
          const now = performance.now();
          for (const [reply, state] of replies) {
            if (state.experimental?.status === 'idle' && !state.experimental.controller &&
                reply.matches(streamingReply)) {
              tryTakeover(reply, state, now);
            }
          }
        });
      }

      function expPosition(controller) {
        const segment = controller.seg;
        if (!segment || !controller.anim) return controller.baseT;
        const time = controller.anim.currentTime;
        if (typeof time !== 'number') return controller.baseT;
        const progress = Math.max(0, Math.min(1, time / segment.duration));
        return segment.from + (segment.to - segment.from) * progress;
      }

      function schedulePump(controller, delay) {
        if (!controller.active || controller.disposed) return;
        if (controller.timer !== undefined) clearTimeout(controller.timer);
        controller.timer = followLater(() => {
          controller.timer = undefined;
          if (controller.active && !controller.disposed) {
            pumpExperimental(controller, performance.now());
          }
        }, Math.max(0, delay));
      }

      function pumpExperimental(controller, now) {
        if (!controller || !controller.active || controller.disposed || controller.releasing) return;
        const { reply, state } = controller;
        if (!reply.isConnected || motion.mode !== 'experimental' ||
            !reply.closest(dom.follow)) {
          disposeExperimental(reply, state, '离开贴底');
          return;
        }
        const streaming = reply.matches(streamingReply);
        if (!streaming) {
          if (!controller.settled) {
            controller.settled = true;
            controller.settledAt = now;
          }
        } else if (controller.settled) {
          controller.settled = false;
          controller.settledAt = 0;
        }
        const current = expPosition(controller);
        const minimum = controller.clipHeight - controller.availableBottom;
        const buffer = Math.max(0, current - minimum);
        const animationRunning = Boolean(controller.anim) && controller.anim.playState === 'running';
        const currentTime = controller.seg && typeof controller.anim?.currentTime === 'number'
          ? Math.min(controller.seg.duration, Math.max(0, controller.anim.currentTime)) : 0;
        const remainingMs = controller.seg ? Math.max(0, controller.seg.duration - currentTime) : 0;
        if (controller.settled && buffer <= 0.5 && !animationRunning) {
          const wait = controller.settledAt + expHoldMs - now;
          if (wait > 0) schedulePump(controller, wait);
          else startRelease(controller, now);
          return;
        }
        if (buffer <= 0.01) {
          if (animationRunning) schedulePump(controller, remainingMs);
          return;
        }
        const maxSpeed = maxRowsPerSecond * controller.lineHeight;
        const decayedRate = controller.rate *
          Math.exp(-Math.max(0, now - controller.rateAt) / 700);
        let speed = controller.settled ? maxSpeed : Math.min(maxSpeed, decayedRate * 1.05);
        if (!controller.settled && buffer > maxSpeed * 0.5) speed = maxSpeed;
        else if (!controller.settled && speed <= 0) speed = Math.min(maxSpeed, buffer / 0.8);
        const speedPx = speed;
        if (speedPx <= 0.01) {
          if (animationRunning) schedulePump(controller, remainingMs);
          return;
        }
        if (animationRunning) {
          const lead = Math.min(expRenewMs, controller.seg.duration * 0.4);
          if (remainingMs > lead) {
            schedulePump(controller, remainingMs - lead);
            return;
          }
        }
        const maxStep = Math.min(speedPx * expSegmentMs / 1000, buffer);
        if (!(maxStep > 0.05)) return;
        const duration = Math.max(1, maxStep / speedPx * 1000);
        const to = current - maxStep;
        const previous = controller.anim;
        const animation = controller.strip.animate([
          { transform: `translateY(${current}px)` },
          { transform: `translateY(${to}px)` },
        ], { duration, easing: 'linear', fill: 'forwards' });
        controller.anim = animation;
        controller.seg = { from: current, to, duration };
        controller.baseT = to;
        if (previous && previous !== animation) {
          try { previous.cancel(); } catch {}
        }
        const lead = Math.min(expRenewMs, duration * 0.4);
        schedulePump(controller, Math.max(0, duration - lead));
      }

      function startRelease(controller, now) {
        if (controller.releasing || controller.disposed) return;
        const { reply, state } = controller;
        if (!reply.isConnected) {
          disposeExperimental(reply, state, '回复已断开');
          return;
        }
        const replyRect = reply.getBoundingClientRect();
        const current = expPosition(controller);
        const targetT = replyRect.top - controller.clipTop;
        const streaming = reply.matches(streamingReply);
        let valid = true;
        for (const entry of controller.entries) {
          if (!entry.el.isConnected || entry.el.textContent !== entry.text) {
            valid = false;
            break;
          }
          // Once data-streaming is removed, host styles such as margins and
          // line-height may legitimately change. The text is still the same
          // document, so only anchor positions while the reply is streaming.
          if (!streaming) continue;
          const rect = entry.el.getBoundingClientRect();
          if (Math.abs((rect.top - replyRect.top) - entry.localTop) > 1.5 ||
              Math.abs(rect.height - entry.height) > 1.5 ||
              Math.abs(rect.left - controller.clipLeft - entry.left) > 1.5) {
            valid = false;
            break;
          }
        }
        if (!valid || (streaming && Math.abs(targetT - current) > controller.lineHeight * 4)) {
          disposeExperimental(reply, state, '收尾无法对齐');
          return;
        }
        controller.releasing = true;
        const previous = controller.anim;
        const animation = controller.strip.animate([
          { transform: `translateY(${current}px)` },
          { transform: `translateY(${targetT}px)` },
        ], { duration: expReleaseMs, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' });
        if (previous) {
          try { previous.cancel(); } catch {}
        }
        controller.anim = animation;
        controller.releaseAnim = animation;
        controller.seg = null;
        controller.baseT = targetT;
        const maskAnimation = controller.maskHost.animate([
          { '--dsh-stream-fade-slide': '0px' },
          { '--dsh-stream-fade-slide': `${controller.lineHeight * 3}px` },
        ], { duration: expReleaseMs, easing: 'linear', fill: 'forwards' });
        controller.maskAnim = maskAnimation;
        const complete = () => {
          if (!controller.active || controller.disposed || !controller.releasing) return;
          if (controller.releaseTimer !== undefined) clearTimeout(controller.releaseTimer);
          controller.releaseTimer = undefined;
          const still = controller.reply;
          const s = controller.state;
          disposeExperimental(still, s, '收尾完成');
          if (still.isConnected && !still.matches(streamingReply) &&
              !s.animations.size && !s.experimental?.controller) {
            removeReply(still);
          }
        };
        // finished can stay pending when the document is throttled or an
        // animation is cancelled without settling; the deadline guarantees
        // that the original reply is restored.
        controller.releaseTimer = followLater(complete, expReleaseMs + 80);
        Promise.allSettled([animation.finished, maskAnimation.finished]).then(followGuard(complete));
      }

      function interruptExperiments(reason, filter) {
        const wheel = reason === '滚轮操作';
        for (const move of startMoves.values()) {
          // Sample an in-flight arrival before cancelling it. Repeated
          // wheel events must not stop or restart the return animation.
          if (wheel && (move.distance < 0 || startSpaces.has(move.column))) continue;
          if (!filter || filter(move.reply, move)) stopStartMove(move);
        }
        if (wheel || reason === '键盘导航' || reason === '触摸滚动') {
          for (const space of startSpaces.values()) {
            if (filter && !filter(space.reply, space)) continue;
            if (wheel) collapseStartSpace(space);
            else releaseStartSpace(space);
          }
        }
        for (const [reply, state] of replies) {
          if (state.pageCandidate && reason !== '窗口缩放' && (!filter || filter(reply, state))) cancelPageStart(state);
        }
        for (const s of slides.values()) {
          if (filter && !filter(s.reply, s)) continue;
          interruptSlide(s);
          s.resumeAfter = performance.now() + 450;
        }
        if (slides.size) updateStatus();
        for (const page of pages.values()) {
          if (filter && !filter(page.reply, page)) continue;
          if (reason === '窗口缩放') {
            if (startSpaces.has(page.column)) continue;
            clearPage(page);
            continue;
          }
          interruptPage(page);
        }
        for (const [reply, state] of [...replies]) {
          const controller = state.experimental?.controller;
          if (!controller) continue;
          if (filter && !filter(reply, controller)) continue;
          disposeExperimental(reply, state, reason);
          if (motion.pageSnapshot()) state.experimental.status = 'await-scroll';
        }
      }

      function experimentalPointer(event) {
        markBusy();
        const target = event.target;
        if (!(target instanceof Element) ||
            target.closest(`${dom.seat}, input, textarea, select, [contenteditable], [${overlayMark}]`)) {
          return;
        }
        const scroller = target.closest(dom.scroller);
        if (!scroller) return;
        interruptExperiments('用户操作', reply => scroller.contains(reply));
      }

      function experimentalWheel(event) {
        markBusy();
        const target = event.target;
        if (!(target instanceof Element) ||
            target.closest(`${dom.seat}, input, textarea, select, [contenteditable]`)) {
          return;
        }
        // Downward wheel belongs to the host's existing page-down paging.
        // Only an upward intent (or horizontal swipe) gives the display back
        // to the user's reading position.
        const scroller = target.closest(dom.scroller);
        if (!scroller) return;
        if (event.deltaY >= 0) {
          for (const page of pages.values()) {
            if (page.scroller === scroller && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2) {
              interruptPage(page);
            }
          }
          return;
        }
        interruptExperiments('滚轮操作', reply => scroller.contains(reply));
      }

      function experimentalTouch(event) {
        markBusy();
        const target = event.target;
        if (!(target instanceof Element) ||
            target.closest(`${dom.seat}, input, textarea, select, [contenteditable]`)) {
          return;
        }
        const scroller = target.closest(dom.scroller);
        if (!scroller) return;
        interruptExperiments('触摸滚动', reply => scroller.contains(reply));
      }

      function experimentalKey(event) {
        const target = event.target;
        if (target instanceof Element &&
            target.closest(`${dom.seat}, input, textarea, select, [contenteditable]`)) {
          return;
        }
        if (!['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        markBusy();
        interruptExperiments('键盘导航');
      }

      function experimentalSelection() {
        const selection = window.getSelection?.();
        if (!selection || selection.isCollapsed || !selection.rangeCount) return;
        const node = selection.anchorNode;
        const element = node instanceof Element ? node : node?.parentElement;
        const scroller = element?.closest(dom.scroller);
        if (!scroller) return;
        interruptExperiments('选择文本', reply => scroller.contains(reply));
      }

      function experimentalVisibility() {
        if (document.hidden) interruptExperiments('窗口隐藏');
      }

      function experimentalResize() {
        interruptExperiments('窗口缩放');
      }

      let guardsBound = false;
      const inputs = {
        pointer: followGuard(experimentalPointer), wheel: followGuard(experimentalWheel), touch: followGuard(experimentalTouch),
        key: followGuard(experimentalKey), selection: followGuard(experimentalSelection),
        visibility: followGuard(experimentalVisibility), resize: followGuard(experimentalResize),
      };
      function bindExperimentalGuards() {
        if (!follow || guardsBound) return;
        guardsBound = true;
        document.addEventListener('pointerdown', inputs.pointer, true);
        document.addEventListener('wheel', inputs.wheel, { capture: true, passive: true });
        document.addEventListener('touchstart', inputs.touch, { capture: true, passive: true });
        document.addEventListener('keydown', inputs.key, true);
        document.addEventListener('selectionchange', inputs.selection);
        document.addEventListener('visibilitychange', inputs.visibility);
        window.addEventListener('resize', inputs.resize);
      }

      function unbindExperimentalGuards() {
        if (!guardsBound) return;
        guardsBound = false;
        document.removeEventListener('pointerdown', inputs.pointer, true);
        document.removeEventListener('wheel', inputs.wheel, true);
        document.removeEventListener('touchstart', inputs.touch, true);
        document.removeEventListener('keydown', inputs.key, true);
        document.removeEventListener('selectionchange', inputs.selection);
        document.removeEventListener('visibilitychange', inputs.visibility);
        window.removeEventListener('resize', inputs.resize);
      }

      function watchColumn(column) {
        if (!column.isConnected || paging.has(column)) return;
        if (refreshLayout) optional(refreshLayout);
        const scroller = column.closest(dom.scroller);
        if (fade && scroller && hasMethods(scroller, 'scrollTo')) paging.set(column, bindPaging(scroller, guard));
      }

      // Only background history discovery yields to input and long tasks.
      // Never throttle streaming commits, size updates or follow/settle events.
      let historyCheckFrame, historyDelay, historyIdle, lastBusy = -Infinity;
      function markBusy() { lastBusy = performance.now(); }
      const longTasks = window.PerformanceObserver?.supportedEntryTypes?.includes('longtask')
        ? optional(() => new PerformanceObserver(markBusy)) : null;
      const rowMeasuredAttr = 'data-dsh-stream-fade-row-measured';
      const rowHeightProperty = '--dsh-stream-fade-row-height';
      // Use observed border boxes, including for histories with only a few
      // very long answers. No scrollHeight reads or whole-transcript text copies.
      const historyRows = new Map();
      // Keep the native tree for mixed replies that cannot use the section
      // renderer. Skip only measured static blocks, never their controls.
      const blockRows = new Map(), pendingBlocks = new Set();
      let blockTimer, blockWidthTimer;
      const widthRows = new Set();
      const blockAttr = 'data-dsh-screen-block';
      const activeDescendant = `${dom.live},[data-dsh-stream-first-page]`;
      const allowBlocks = () => !failed.has('blocks') && observing && performanceMode.snapshot() && motion.mode !== 'native' &&
        supports('content-visibility', 'auto');
      const blockSizes = observeSize(entries => {
        for (const { target, contentRect } of entries) {
          if (!target.isConnected || !(contentRect.width > 0 && contentRect.height > 0)) continue;
          // The browser remembers the last real size via "auto". Seed the
          // fallback only once, then let it manage subsequent width changes.
          blockSizes.unobserve(target);
          if (target.hasAttribute(blockAttr)) continue;
          target.style.setProperty('--dsh-block-height', contentRect.height + 'px');
          target.setAttribute(blockAttr, '');
          report('blocks', 'ok');
        }
      }, blockGuard);
      function forgetBlocks(row) {
        widthRows.delete(row);
        pendingBlocks.delete(row);
        const blocks = blockRows.get(row);
        if (!blocks) return;
        for (const block of blocks) {
          blockSizes.unobserve(block);
          if (!block.hasAttribute(blockAttr)) continue;
          block.removeAttribute(blockAttr);
          block.style.removeProperty('--dsh-block-height');
        }
        blockRows.delete(row);
      }
      function scanBlocks(row) {
        const record = historyRows.get(row);
        if (!row.isConnected || !record || record.height < 1200 ||
            row.closest(`[hidden],${dom.hiddenProcess},${dom.embedded},.dpb-cv`) ||
            row.querySelector(activeDescendant + `,[data-dsh-history-sections],[data-dsh-history-spacer],${dom.chatMotion}`)) return;
        const blocks = [];
        for (const md of row.querySelectorAll(dom.markdown)) {
          if (md.childElementCount < 24 || md.closest(dom.row) !== row ||
              !isMarkdown(md) ||
              md.closest('.dpb-cv,[contenteditable="true"]')) continue;
          for (let el = md.firstElementChild.nextElementSibling; el?.nextElementSibling; el = el.nextElementSibling) {
            if (!el.matches('p,.katex-display') || el.matches('[tabindex],[contenteditable],[role="button"],[hidden]') ||
                el.querySelector('a,button,textarea,select,input,video,img,iframe,canvas,[contenteditable],[tabindex],[role="button"],.katex-error')) continue;
            blocks.push(el);
          }
        }
        if (!blocks.length) return;
        blockRows.set(row, blocks);
        for (const el of blocks) blockSizes.observe(el);
      }
      function drainBlocks() {
        blockTimer = undefined;
        if (!allowBlocks()) return;
        const start = performance.now();
        if (start - lastBusy > 80) {
          for (const row of pendingBlocks) {
            pendingBlocks.delete(row);
            scanBlocks(row);
            if (performance.now() - start > 4) break;
          }
        }
        if (pendingBlocks.size) blockTimer = setTimeout(blockGuard(drainBlocks), 100);
      }
      function queueBlocks(row) {
        if (!performanceMode.snapshot() || !allowBlocks() || !row.matches(assistantStep) ||
            !(historyRows.get(row)?.height >= 1200) || blockRows.has(row)) return;
        pendingBlocks.add(row);
        if (blockTimer === undefined) blockTimer = setTimeout(blockGuard(drainBlocks), 450);
      }
      function refreshBlocks() {
        clearTimeout(blockWidthTimer);
        widthRows.clear();
        clearTimeout(blockTimer);
        blockTimer = undefined;
        blockSizes.disconnect();
        pendingBlocks.clear();
        for (const row of blockRows.keys()) forgetBlocks(row);
        if (allowBlocks()) for (const row of historyRows.keys()) queueBlocks(row);
      }
      // Offscreen paragraphs remember the previous width's line breaks.
      // Restore them together after resizing, before measuring new fallbacks.
      function settleBlockWidths() {
        blockWidthTimer = undefined;
        const anchors = new Map();
        for (const row of widthRows) {
          const root = row.closest(dom.scroller);
          if (!root || anchors.has(root) || row.closest(dom.follow)) continue;
          const rect = root.getBoundingClientRect();
          const el = document.elementFromPoint(rect.left + rect.width / 2, rect.top + Math.min(48, rect.height / 2));
          const anchor = el?.closest(`[data-dsh-screen-block], ${dom.row}`);
          if (anchor && root.contains(anchor)) anchors.set(root, [anchor, anchor.getBoundingClientRect().top]);
        }
        for (const row of widthRows) {
          forgetBlocks(row);
          queueBlocks(row);
        }
        for (const [root, [anchor, top]] of anchors) {
          if (!anchor.isConnected) continue;
          const delta = anchor.getBoundingClientRect().top - top;
          if (Math.abs(delta) > 0.5) root.scrollTo({top: root.scrollTop + delta, behavior: 'instant'});
        }
      }
      // Keep DSH's actual pre, sticky toolbar and code nodes. Only opt in once
      // ResizeObserver has reported a real content box for a settled answer.
      const codeBlocks = new Map();
      const codeSelector = dom.code;
      let codeScan;
      function codeEnabled() {
        return !failed.has('code') && observing && motion.mode !== 'native' && codeMode.snapshot() &&
          supports('content-visibility', 'auto');
      }
      function clearCodeMark(pre) {
        pre.removeAttribute('data-dsh-long-code');
        pre.style.removeProperty('--dsh-code-height');
      }
      const codeResize = observeSize(entries => {
        for (const { target: pre, contentRect: { width, height } } of entries) {
          const state = codeBlocks.get(pre);
          if (!state || !pre.isConnected || !width) continue;
          const changed = state.width !== undefined && Math.abs(width - state.width) > 0.5;
          state.width = width;
          if (changed && pre.hasAttribute('data-dsh-long-code')) {
            // The remembered height may belong to a different line width.
            // Coalesce sidebar animation steps before forcing a fresh layout.
            clearTimeout(state.timer);
            state.timer = setTimeout(codeGuard(() => remeasureCode(pre)), 120);
            continue;
          }
          if (state.timer !== undefined) continue;
          if (height < 1200) { clearCodeMark(pre); continue; }
          pre.style.setProperty('--dsh-code-height', height + 'px');
          pre.setAttribute('data-dsh-long-code', '');
          report('code', 'ok');
        }
      }, codeGuard);
      function remeasureCode(pre) {
        const state = codeBlocks.get(pre);
        if (!state) return;
        clearTimeout(state.timer);
        state.timer = state.width = undefined;
        codeResize.unobserve(pre);
        const root = state.root;
        const manual = pre.isConnected && !pre.closest(dom.follow) &&
          pre.hasAttribute('data-dsh-long-code') && root.clientHeight > 0;
        const bottom = manual ? pre.getBoundingClientRect().bottom : null;
        const above = manual && bottom <= root.getBoundingClientRect().top;
        clearCodeMark(pre);
        if (above) {
          const delta = pre.getBoundingClientRect().bottom - bottom;
          if (Math.abs(delta) > 0.5) root.scrollTo({top: root.scrollTop + delta, behavior: 'instant'});
        }
        if (pre.isConnected) codeResize.observe(pre);
      }
      function forgetCode(pre, state) {
        clearTimeout(state.timer);
        state.changes.disconnect();
        codeResize.unobserve(pre);
        clearCodeMark(pre);
        codeBlocks.delete(pre);
      }
      function clearCodes() {
        clearTimeout(codeScan);
        codeScan = undefined;
        for (const [pre,state] of codeBlocks) forgetCode(pre, state);
      }
      function refreshCodes() {
        if (!codeEnabled()) { if (codeBlocks.size || codeScan !== undefined) clearCodes(); return; }
        if (codeScan !== undefined) return;
        codeScan = setTimeout(codeGuard(() => {
          codeScan = undefined;
          const keep = new Set();
          for (const pre of document.querySelectorAll(codeSelector)) {
            const row = pre.closest(assistantStep);
            const root = row?.closest(dom.scroller);
            const session = row?.closest(dom.content)?.dataset.conversationSession;
            if (!root || !session || !pre.firstElementChild?.matches('code') ||
                !historySeats.has(seatKey(session,row.dataset.chatNodeKey)) ||
                pre.closest(`.dpb-cv,${dom.live},[hidden],${dom.embedded}`)) continue;
            keep.add(pre);
            if (codeBlocks.has(pre)) continue;
            const changes = observeChanges(() => remeasureCode(pre), codeGuard);
            codeBlocks.set(pre, { root, changes });
            changes.observe(pre.closest(dom.codeBlock), { attributes:true, attributeFilter:[attr.wrap] });
            changes.observe(pre, { childList:true, characterData:true, subtree:true });
            codeResize.observe(pre);
          }
          for (const [pre,state] of codeBlocks) if (!keep.has(pre)) forgetCode(pre,state);
        }), 120);
      }
      function codeFonts() {
        for (const pre of codeBlocks.keys()) remeasureCode(pre);
      }
      // Observe the actual scrollport, not the window. One observer per
      // transcript, with two viewports of prefetch on either side. DSH owns
      // tail following. Preserve a manual reader's anchor on delayed reflow.
      const windows = new Map();
      const pendingPark = new Set();
      let parkTimer, syncTimer, findMode = false, selecting = false;
      const flushWindow = optional(() => moduleOf('react-dom')?.flushSync);
      function enabledWindow() {
        return !failed.has('history') && observing && adaptive.active() && historyMode.snapshot() &&
          typeof flushWindow === 'function' && typeof IntersectionObserver === 'function';
      }
      function release(item) {
        pendingPark.delete(item);
        item.seat.display(0);
      }
      function restoreHistory(range) {
        for (const win of windows.values()) {
          for (const item of win.items.values()) {
            item.seat.view?.restore(range);
            if (!range || (item.seat.parked && range.intersectsNode(item.row))) release(item);
          }
        }
      }
      function clearWindows() {
        clearTimeout(syncTimer);
        clearTimeout(parkTimer);
        syncTimer = parkTimer = undefined;
        pendingPark.clear();
        for (const win of windows.values()) {
          for (const item of win.items.values()) {
            resetSections(item);
            release(item);
          }
          optional(() => win.observer?.disconnect());
          optional(() => win.resize?.disconnect());
        }
        windows.clear();
      }
      function canPark(item) {
        const { row, seat, win } = item;
        const record = historyRows.get(row);
        if (!seat.live || item.recent || !item.far || !record?.group.long || !row.isConnected ||
            !(record.innerHeight > 0) || !win.root.clientHeight ||
            row.getAttribute(rowMeasuredAttr) !== '' ||
            row.closest(`[hidden], ${dom.closing}, ${dom.hiddenProcess}, .dpb-cv`) ||
            row.contains(document.activeElement)) return false;
        const outlet = row.firstElementChild;
        if (!outlet?.matches(dom.outlet) ||
            outlet.childElementCount !== 1 || row.childElementCount !== 1) return false;
        return !row.querySelector(`${dom.live}, [data-dsh-stream-first-page], ${dom.chatMotion}, ` +
          '[contenteditable="true"], input, textarea, select, button, [role="button"], ' +
          `audio, video, img, iframe, canvas, details, ${dom.inlineProcess}, [aria-expanded="true"]`);
      }
      // Only settled, non-interactive Markdown can be represented by a
      // static view. Keep native block boundaries, margins, MathML and copy
      // semantics. The source message and host renderer stay untouched.
      function resetSections(item) {
        clearTimeout(item.sectionTimer);
        if (item.seat.view) item.seat.sections(undefined);
      }
      function scheduleSections(item) {
        clearTimeout(item.sectionTimer);
        const { row, seat, win } = item;
        if (item.far || seat.view || item.unsupported) return;
        item.sectionTimer = setTimeout(historyGuard(() => {
          if (!seat.live || seat.parked || seat.view || win.items.get(row) !== item ||
              windows.get(win.root) !== win || !enabledWindow() || item.far ||
              !row.isConnected || document.hidden || selecting || findMode ||
              !window.getSelection()?.isCollapsed) return;
          const record = historyRows.get(row);
          if (!(record?.innerHeight >= 4000) || row.getAttribute(rowMeasuredAttr) !== '' ||
              row.closest(`[hidden], ${dom.chatMotion}, ${dom.hiddenProcess}, .dpb-cv`) ||
              row.contains(document.activeElement) || !win.root.clientHeight || row.closest(dom.embedded)) return;
          if (performance.now() - lastBusy < 130 || document.fonts?.status === 'loading') {
            scheduleSections(item);
            return;
          }
          const slot = row.firstElementChild;
          const reply = slot?.firstElementChild;
          const body = reply?.firstElementChild;
          const md = body?.firstElementChild;
          if (row.childElementCount !== 1 || !slot?.matches(dom.outlet) ||
              slot.childElementCount !== 1 || reply?.childElementCount !== 1 || body?.childElementCount !== 1 ||
              !isMarkdown(md) ||
              md.childElementCount < 32 || reply.style.length || reply.matches(`${dom.live}, [data-dsh-stream-first-page]`) ||
              reply.querySelector(`.dpb-cv, ${dom.chatMotion}, ${dom.live}, ${dom.inlineProcess}`)) return;
          // Refuse links, controls, attachments, syntax widgets, custom
          // elements and any other structure with independent state.
          if ([...md.children].some(el => !el.matches('p,h1,h2,h3,h4,h5,h6,ul,ol,[' + fastParaAttr + ']') && !displayNode(el)) ||
              md.querySelector('[tabindex],[contenteditable],[role="button"],[id],.katex-error,' +
                ':not(p,h1,h2,h3,h4,h5,h6,ul,ol,li,strong,em,del,code,br,div,span,math,semantics,annotation,' +
                'mrow,mi,mn,mo,mtext,mfrac,msub,msup,msubsup,mstyle,mspace,msqrt,mroot,mover,munder,' +
                'munderover,mtable,mtr,mtd,mpadded,mphantom,menclose,svg,path)')) {
            item.unsupported = true;
            return;
          }
          const view = sectionView(item, reply, body);
          flushWindow(() => seat.sections(view));
        }), 360);
      }
      function sectionView(item, reply, body) {
        const { root } = item.win;
        const copy = body.cloneNode(true);
        const md = copy.firstElementChild;
        const children = [...md.children];
        const groups = [];
        // Keep the edge blocks in place for :first/last-child styles.
        for (let i = 1; i < children.length - 1;) {
          // Never let reflowing prose pull adjacent display math back into
          // layout. Inline math remains part of its paragraph.
          const first = children[i];
          const formula = !!displayNode(first);
          let end = i + 1;
          while (end < Math.min(i + 8, children.length - 1) &&
                 !!displayNode(children[end]) === formula) end++;
          const last = children[end - 1];
          const gap = document.createElement('div');
          gap.setAttribute('data-dsh-section-gap', String(i));
          gap.setAttribute('aria-hidden', 'true');
          groups.push({ first, last, gap, formulas: formula ? children.slice(i, end) : null });
          i = end;
        }
        const onCopy = event => copyFastKatexAsTex(event, md);
        let observer, resize, timer, reflowTimer, width, metrics, reader, unsubscribeResize, mounted = false, margin;
        // A KaTeX display is normally a full-width scrolling box. Its
        // scrollWidth alone cannot tell us how far it can safely shrink.
        // Measure only at parking time, while all the inline bases exist.
        function safeMathWidth(formulas) {
          let minimum = 0;
          for (const wrapper of formulas) {
            const block = displayNode(wrapper);
            const tex = block?.firstElementChild;
            const html = tex?.lastElementChild;
            if (!tex?.matches('.katex') || !html?.matches('.katex-html') ||
                !html.childElementCount || block.scrollWidth > block.clientWidth ||
                getComputedStyle(html).whiteSpace !== 'nowrap' ||
                getComputedStyle(block).overflowX !== 'auto') return Infinity;
            let advance = 0;
            for (const base of html.children) {
              if (!base.matches('.katex-base, .base')) return Infinity;
              advance += base.getBoundingClientRect().width;
            }
            if (!(advance > 0)) return Infinity;
            minimum = Math.max(minimum, advance + Math.max(0, md.clientWidth - html.clientWidth));
          }
          // Leave room for subpixel rounding, bearings and scrollbar gutters.
          return Math.ceil(minimum) + 16;
        }
        function layoutMetrics() {
          const style = getComputedStyle(md);
          const sample = displayNode(children.find(el => el.parentNode === md && displayNode(el)));
          const tex = sample?.firstElementChild && getComputedStyle(sample.firstElementChild);
          return [window.devicePixelRatio, style.fontSize, style.lineHeight,
            style.fontFamily, style.fontWeight, style.letterSpacing, style.zoom,
            tex?.fontSize, tex?.lineHeight, tex?.fontFamily, tex?.whiteSpace, tex?.letterSpacing].join('|');
        }
        function show(group) {
          if (!group.fragment) return;
          observer.unobserve(group.gap);
          group.gap.replaceWith(group.fragment);
          group.fragment = null;
        }
        function restore(range) {
          reader = undefined;
          if (!range) { clearTimeout(reflowTimer); reflowTimer = undefined; }
          for (const group of groups) {
            if (group.fragment && (!range || range.intersectsNode(group.gap))) show(group);
          }
        }
        function schedule() {
          clearTimeout(timer);
          if (mounted) timer = setTimeout(historyGuard(compact), 200);
        }
        function onScroll() {
          reader = undefined;
          schedule();
        }
        function captureReader(bounds) {
          if (item.far || item.row.closest(dom.follow)) return;
          const origin = md.getBoundingClientRect().top;
          if (origin > bounds.top + 1) return;
          let partial;
          for (const block of children) {
            if (block.parentNode !== md) continue;
            const box = block.getBoundingClientRect();
            if (box.top >= bounds.bottom) break;
            if (box.bottom <= bounds.top) continue;
            const mark = { block, top: box.top, origin, scroll: root.scrollTop };
            if (box.top >= bounds.top) return mark;
            partial = mark;
          }
          return partial;
        }
        function compact() {
          if (!mounted || !md.isConnected || document.hidden || findMode || selecting ||
              !window.getSelection()?.isCollapsed || !root.clientHeight || !md.clientWidth) return;
          if (reflowTimer !== undefined || performance.now() - lastBusy < 100) { schedule(); return; }
          const bounds = root.getBoundingClientRect();
          reader = resizeMode.snapshot() ? captureReader(bounds) : undefined;
          const before = md.getBoundingClientRect().height;
          const batch = [];
          for (const group of groups) {
            if (group.fragment) continue;
            const { first, last } = group;
            const top = first.getBoundingClientRect().top;
            const bottom = last.getBoundingClientRect().bottom;
            if (!(bottom > top) || (bottom >= bounds.top - margin && top <= bounds.bottom + margin)) continue;
            if (group.formulas && resizeMode.snapshot()) group.minimum = safeMathWidth(group.formulas);
            batch.push({ group, height: bottom - top,
              start: getComputedStyle(first).marginTop, end: getComputedStyle(last).marginBottom });
          }
          if (!batch.length) return;
          for (const { group, height, start, end } of batch) {
            const { first, last, gap } = group;
            const range = document.createRange();
            range.setStartBefore(first);
            range.setEndAfter(last);
            gap.style.cssText = 'height:' + height + 'px;margin:' + start + ' 0 ' + end + ';pointer-events:none';
            const next = last.nextSibling;
            group.fragment = range.extractContents();
            md.insertBefore(gap, next);
            observer.observe(gap);
          }
          // A theme with sibling-specific spacing must never move the floor.
          if (Math.abs(md.getBoundingClientRect().height - before) > 0.5) {
            restore();
            item.unsupported = true;
            item.seat.sections(undefined);
          }
        }
        function invalidate() {
          if (!mounted) return;
          restore();
          schedule();
        }
        function reflowText() {
          reflowTimer = undefined;
          if (!mounted || !md.isConnected) return;
          // An intervening scroll, moving message or change in follow state
          // must supersede the previous reading position.
          let anchor;
          if (!item.far && !item.row.closest(dom.follow) && !document.hidden) {
            anchor = reader?.block.parentNode === md && reader.scroll === root.scrollTop &&
              Math.abs(md.getBoundingClientRect().top - reader.origin) <= 1
              ? reader : captureReader(root.getBoundingClientRect());
          }
          reader = undefined;
          for (const group of groups) if (!group.formulas) show(group);
          if (anchor) {
            const delta = anchor.block.getBoundingClientRect().top - anchor.top;
            if (Math.abs(delta) > 0.5) root.scrollTo({ top: root.scrollTop + delta, behavior: 'instant' });
          }
          schedule();
        }
        function resized(entries) {
          if (!mounted) return;
          watch();
          const entry = entries.find(e => e.target === md);
          if (!entry || !(entry.contentRect.width > 0)) return;
          const previous = width;
          width = entry.contentRect.width;
          const next = layoutMetrics();
          const changed = next !== metrics;
          metrics = next;
          if (changed) { invalidate(); return; }
          if (width === previous) return;
          if (!resizeMode.snapshot()) { invalidate(); return; }
          let deferred = false;
          for (const group of groups) {
            if (!group.fragment) continue;
            if (!group.formulas) deferred = true;
            else if (!(width >= group.minimum)) show(group);
          }
          // ResizeObserver reports every step of the sidebar transition.
          // Remeasure distant prose once after it stops. The intersection
          // observer can still reveal any group immediately during a jump.
          if (deferred) {
            clearTimeout(reflowTimer);
            reflowTimer = setTimeout(historyGuard(reflowText), 100);
          }
          schedule();
        }
        function watch() {
          const next = Math.max(600, 2 * root.clientHeight);
          if (next === margin && observer) return;
          margin = next;
          observer?.disconnect();
          observer = new IntersectionObserver(historyGuard((entries, source) => {
            if (!mounted || source !== observer) return;
            let revealed = false;
            for (const entry of entries) if (entry.isIntersecting) {
              const group = groups.find(g => g.gap === entry.target);
              if (group?.fragment) { show(group); revealed = true; }
            }
            if (revealed) schedule();
          }), { root, rootMargin: margin + 'px 0px' });
          for (const group of groups) if (group.fragment) observer.observe(group.gap);
          schedule();
        }
        function mount(shell) {
          mounted = !!shell;
          if (!shell) {
            unsubscribeResize?.();
            clearTimeout(timer);
            clearTimeout(reflowTimer);
            reflowTimer = undefined;
            observer?.disconnect();
            observer = undefined;
            resize?.disconnect();
            root.removeEventListener('scroll', onScroll);
            document.fonts?.removeEventListener('loadingdone', invalidate);
            md.removeEventListener('copy', onCopy);
            copy.remove();
            return;
          }
          shell.append(copy);
          // Clear pending reflow and stale width measurements on a live switch.
          unsubscribeResize = resizeMode.subscribe(invalidate);
          md.addEventListener('copy', onCopy);
          root.addEventListener('scroll', onScroll, { passive: true });
          document.fonts?.addEventListener('loadingdone', invalidate);
          watch();
          resize = observeSize(resized, historyGuard);
          resize.observe(md);
          resize.observe(root);
        }
        return { className: reply.className, mount, restore, schedule };
      }
      function schedulePark(wait = 90) {
        if (!pendingPark.size || parkTimer !== undefined || findMode || selecting) return;
        parkTimer = setTimeout(historyGuard(parkBatch), wait);
      }
      function parkBatch() {
        parkTimer = undefined;
        if (!enabledWindow() || findMode || selecting || document.hidden ||
            !window.getSelection()?.isCollapsed) return;
        if (performance.now() - lastBusy < 95) { schedulePark(100); return; }
        const batch = [];
        const start = performance.now();
        for (const item of pendingPark) {
          pendingPark.delete(item);
          if (canPark(item)) batch.push(item);
          if (batch.length >= 8 || performance.now() - start > 3) break;
        }
        for (const item of batch) item.seat.display(historyRows.get(item.row).innerHeight);
        schedulePark(24);
      }
      function watchWindow(win) {
        const margin = Math.max(600, win.root.clientHeight * 2);
        if (win.margin === margin) return;
        win.margin = margin;
        win.observer?.disconnect();
        win.observer = new IntersectionObserver(historyGuard((entries, source) => {
          if (source !== win.observer || windows.get(win.root) !== win) return;
          const entering = [];
          for (const entry of entries) {
            const item = win.items.get(entry.target);
            if (!item || !item.seat.live) continue;
            item.far = !entry.isIntersecting;
            if (item.far) {
              clearTimeout(item.sectionTimer);
              if (!item.recent) pendingPark.add(item);
            }
            else {
              pendingPark.delete(item);
              if (item.seat.parked) entering.push(item);
              scheduleSections(item);
            }
          }
          // Restore in the same task as a jump, even under streaming load.
          if (entering.length) flushWindow(() => entering.forEach(release));
          schedulePark();
        }), { root: win.root, rootMargin: margin + 'px 0px' });
        for (const item of win.items.values()) win.observer.observe(item.row);
      }
      function syncWindows() {
        syncTimer = undefined;
        if (!enabledWindow() || !historySeats.size) { clearWindows(); return; }
        // A duplicate key (two views of one session) cannot be bound safely.
        const matches = new Map();
        const protectedSeats = new Set();
        const groups = new Set();
        for (const record of historyRows.values()) if (record.group.long) groups.add(record.group);
        for (const group of groups) {
          // DOM order matters: "load earlier" inserts new records at the
          // beginning, while the ResizeObserver registry appends them.
          const recent = [];
          for (const row of group.rows) {
            if (!row.matches(assistantStep) || !row.hasAttribute(attr.key)) continue;
            const key = seatKey(group.content.dataset.conversationSession, row.dataset.chatNodeKey);
            const peers = historySeats.get(key);
            if (peers?.size !== 1) continue;
            const seat = peers.values().next().value;
            matches.set(seat, matches.has(seat) ? null : row);
            recent.push(seat);
            if (recent.length > 3) recent.shift();
          }
          // Keep the bottom ready even after jumping many screens away.
          for (const seat of recent) protectedSeats.add(seat);
        }
        for (const win of windows.values()) {
          for (const [row,item] of win.items) {
            if (matches.get(item.seat) === row && win.root.contains(row)) {
              const recent = protectedSeats.has(item.seat);
              if (recent !== item.recent) {
                item.recent = recent;
                if (recent) release(item);
                else if (item.far) { pendingPark.add(item); schedulePark(); }
              }
              continue;
            }
            resetSections(item);
            win.observer.unobserve(row);
            win.items.delete(row);
            release(item);
          }
          if (!win.items.size) {
            win.observer?.disconnect();
            win.resize?.disconnect();
            windows.delete(win.root);
          }
        }
        for (const [seat,row] of matches) {
          if (!row || row.closest(dom.embedded)) continue;
          const root = row.closest(dom.scroller);
          if (!root || !row.closest(dom.flow) || !row.firstElementChild?.matches(dom.outlet)) {
            report('history', 'fallback');
            continue;
          }
          let win = windows.get(root);
          if (!win) {
            win = { root, items: new Map() };
            windows.set(root, win);
            watchWindow(win);
            win.resize = observeSize(() => {
              if (windows.get(root) === win) watchWindow(win);
            }, historyGuard);
            win.resize.observe(root);
          }
          if (win.items.has(row)) continue;
          win.items.set(row, { row, seat, win, far: false, recent: protectedSeats.has(seat) });
          win.observer.observe(row);
          report('history', 'ok');
        }
      }
      const scheduleCodes = codeGuard(refreshCodes);
      function queueWindow() {
        scheduleCodes();
        if (!enabledWindow()) { clearWindows(); return; }
        if (syncTimer === undefined) syncTimer = setTimeout(historyGuard(syncWindows), 20);
      }
      function resumeWindow() {
        if (findMode || selecting || document.hidden || !window.getSelection()?.isCollapsed) return;
        for (const win of windows.values()) {
          for (const item of win.items.values()) {
            if (item.far && !item.recent && !item.seat.parked) pendingPark.add(item);
            else if (item.seat.view) item.seat.view.schedule();
            else if (!item.far) scheduleSections(item);
          }
        }
        schedulePark(250);
      }
      function historyKeys(event) {
        if (!windows.size) return;
        if (event.key === 'Escape') { findMode = false; resumeWindow(); return; }
        if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing) return;
        const key = event.key.toLowerCase();
        if (key !== 'a' && key !== 'f') return;
        if (key === 'a' && event.target?.closest?.('input,textarea,[contenteditable="true"]')) return;
        // Browser find and select-all need the real document before default action.
        if (key === 'f') findMode = true;
        flushWindow(restoreHistory);
        if (key === 'a') resumeWindow();
      }
      function historySelection() {
        const selection = window.getSelection();
        const node = selection?.anchorNode;
        const inside = !!node && !selection.isCollapsed &&
          [...windows.keys()].some(root => root.contains(node));
        if (!inside) {
          if (selecting) { selecting = false; resumeWindow(); }
          else if (pendingPark.size && selection?.isCollapsed) schedulePark(250);
          return;
        }
        selecting = true;
        // Ordinary drag selection should not remount the whole transcript.
        if (selection.rangeCount && (selection.anchorNode !== selection.focusNode || node.nodeType === Node.ELEMENT_NODE)) {
          const range = selection.getRangeAt(0);
          const start = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
          if (start?.closest('[data-dsh-history-sections]') ||
              !start?.closest(dom.row)?.contains(selection.focusNode)) {
            flushWindow(() => restoreHistory(range));
          }
        }
      }
      function historyPointer(event) {
        if (findMode) { findMode = false; resumeWindow(); }
      }

      // The host reads the floor synchronously when data-streaming disappears,
      // before a MutationObserver can refresh the cached first-line height.
      // Keep the row in normal layout through that read and the final resize.
      const finalRows = new Set();
      let finalFrame;
      function finishHistoryRow(row) {
        if (!row || row.getAttribute(rowMeasuredAttr) !== 'live') return;
        finalRows.add(row);
        if (finalFrame !== undefined) return;
        finalFrame = nextFrame(() => {
          finalFrame = nextFrame(() => {
            finalFrame = undefined;
            for (const item of finalRows) {
              const record = historyRows.get(item);
              if (item.isConnected && record) rememberHeight(item, record.height, true);
            }
            finalRows.clear();
          });
        });
      }
      // Auto intrinsic sizing remembers the real box. Only the CSS fallback
      // needs a write when a sidebar transition has reached its final width.
      const pendingHeights = new Set();
      let heightTimer;
      function flushHeights() {
        clearTimeout(heightTimer);
        heightTimer = undefined;
        for (const row of pendingHeights) {
          const record = historyRows.get(row);
          if (record?.group.long && row.isConnected) rememberHeight(row, record.height);
        }
        pendingHeights.clear();
      }
      function rememberHeight(row, height, finishing = false) {
        if (!(height > 0)) return;
        const previous = row.getAttribute(rowMeasuredAttr);
        if (previous === 'live' && !finishing) return;
        const marker = (previous === null || finishing) && row.querySelector(activeDescendant) ? 'live' : '';
        const value = Math.round(height * 100) / 100 + 'px';
        if (row.style.getPropertyValue(rowHeightProperty) !== value) row.style.setProperty(rowHeightProperty, value);
        if (previous !== marker) row.setAttribute(rowMeasuredAttr, marker);
      }
      function setHistoryMode(group) {
        const long = group.rows.length > 60 || group.height >= 8000;
        if (long === group.long) return;
        group.long = long;
        if (long) {
          for (const row of group.rows) rememberHeight(row, historyRows.get(row).height);
        }
        group.content.toggleAttribute('data-dsh-stream-fade-long-history', long);
        queueWindow();
      }
      const historyResize = observeSize(entries => {
        const changed = new Set();
        let queued = false, blocksResized = false;
        for (const { target, borderBoxSize, contentRect } of entries) {
          const record = historyRows.get(target);
          if (!record || !target.isConnected) continue;
          const height = borderBoxSize?.[0]?.blockSize ?? contentRect.height;
          const resized = record.width > 0 && contentRect.width > 0 && Math.abs(record.width - contentRect.width) > 0.5;
          record.width = contentRect.width;
          record.innerHeight = contentRect.height;
          if (resized && blockRows.has(target)) {
            widthRows.add(target);
            blocksResized = true;
          }
          if (height === record.height) continue;
          const group = record.group;
          group.height += height - record.height;
          const crossed = height >= 1200 && record.height < 1200;
          record.height = height;
          if (crossed) queueBlocks(target);
          changed.add(group);
          if (group.long && resized && resizeMode.snapshot() && target.getAttribute(rowMeasuredAttr) === '') {
            pendingHeights.add(target);
            queued = true;
          } else if (group.long) rememberHeight(target, height);
        }
        if (blocksResized) {
          clearTimeout(blockWidthTimer);
          blockWidthTimer = setTimeout(blockGuard(settleBlockWidths), 120);
        }
        if (queued) {
          clearTimeout(heightTimer);
          heightTimer = later(flushHeights, 100);
        }
        for (const group of changed) setHistoryMode(group);
      });
      function checkLongHistory() {
        historyCheckFrame = undefined;
        const active = new Set();
        for (const content of document.querySelectorAll(conversation)) {
          const rows = [...content.querySelectorAll(dom.row)].filter(row =>
            row.closest(dom.content) === content);
          const group = { content, rows, height: 0, long: content.hasAttribute('data-dsh-stream-fade-long-history') };
          for (const row of rows) {
            active.add(row);
            const record = historyRows.get(row) ?? { height: 0 };
            record.group = group;
            group.height += record.height;
            if (!historyRows.has(row)) {
              historyRows.set(row, record);
              historyResize.observe(row, { box: 'border-box' });
            } else if (group.long && !row.hasAttribute(rowMeasuredAttr)) rememberHeight(row, record.height);
          }
          setHistoryMode(group);
        }
        for (const [row] of historyRows) {
          if (active.has(row)) continue;
          pendingHeights.delete(row);
          forgetBlocks(row);
          historyResize.unobserve(row);
          historyRows.delete(row);
          row.removeAttribute(rowMeasuredAttr);
          row.style.removeProperty(rowHeightProperty);
        }
        queueWindow();
      }

      function scheduleLongHistory() {
        if (historyCheckFrame !== undefined || historyDelay !== undefined || historyIdle !== undefined) return;
        const deadline = performance.now() + 350;
        function check() {
          historyCheckFrame = historyIdle = historyDelay = undefined;
          const now = performance.now();
          const wait = Math.min(deadline - now, lastBusy + 90 - now);
          if (wait > 0) {
            historyDelay = later(queue, Math.ceil(wait));
            return;
          }
          checkLongHistory();
        }
        function queue() {
          historyDelay = undefined;
          if (window.requestIdleCallback && window.cancelIdleCallback) {
            historyIdle = requestIdleCallback(guard(check), { timeout: Math.max(1, Math.min(60, deadline - performance.now())) });
          } else historyCheckFrame = nextFrame(check);
        }
        queue();
      }

      function removeReply(reply) {
        const state = replies.get(reply);
        if (!state) return;
        cancelPageStart(state);
        if (state.page) clearPage(state.page, false);
        closeSlide(state);
        disposeExperimental(reply, state, '移除回复');
        resize.unobserve(reply);
        setRevealHeight(reply, null);
        for (const paragraph of [...state.animations.keys()]) finish(state, paragraph);
        replies.delete(reply);
        updateStatus();
      }

      function trackReply(reply, baseline = false) {
        if (follow) {
          const scroller = reply.closest(dom.scroller);
          const column = reply.closest(dom.flow);
          if (!column || !scroller) report('follow page', 'fallback');
          else if (reply.closest(dom.follow)) report('follow', 'ok');
          else if (motion.mode === 'experimental' && !compatibility.snapshot().follow) report('follow', 'fallback');
        }
        if (!compatibility.snapshot().fade && reply.querySelector(prose)) report('fade', 'ok');
        const state = {
          pageCandidate: follow && !baseline && motion.mode === 'experimental' &&
            (motion.pageSnapshot() || motion.topSnapshot()),
          text: seenText, animations: new Map(), width: null, vertical: null, pending: false, measured: 0,
          experimental: { status: 'idle', controller: null },
        };
        if (baseline) syncBaseline(reply, state);
        replies.set(reply, state);
        resize.observe(reply);
        return state;
      }

      function draw() {
        const now = performance.now();
        let finished = false;
        let active = false;
        for (const [reply, state] of replies) {
          const streaming = reply.matches(streamingReply);
          if (state.page || state.slide || state.experimental?.controller) continue;
          if (state.pending && (!streaming || now - state.measured >= measureMs - 0.25)) {
            updateReply(reply, state, now);
          }
          const flow = state.vertical;
          const edge = flow && verticalEdges(state, now, streaming);
          const growing = flow?.atEnd && edge.height < flow.bottom;
          setRevealHeight(reply, growing ? edge.height : null);
          for (const [paragraph, animation] of state.animations) {
            // Let the last batch finish after settlement if Markdown kept the
            // same paragraph. A rewritten final answer must be visible at once.
            const replaced = !streaming && (
              !reply.contains(paragraph) || paragraph.textContent !== state.text.get(paragraph)
            );
            if (replaced || edge.done || animation.y + animation.height <= edge.clear) {
              finish(state, paragraph);
              continue;
            }
            paintVertical(paragraph, animation, edge, now);
            active = true;
          }
          if (!state.animations.size) {
            setRevealHeight(reply, null);
            finished ||= Boolean(state.vertical);
            state.vertical = null;
            if (!streaming) removeReply(reply);
          }
        }
        if (finished) updateStatus();
        if (active && frame === undefined) {
          frame = nextFrame(() => {
            frame = undefined;
            draw();
          });
        }
      }

      const resize = observeSize(entries => {
        let changed = false;
        for (const { target, contentRect } of entries) {
          const state = replies.get(target);
          if (!state) continue;
          const resized = state.width !== null && Math.abs(state.width - contentRect.width) > 0.5;
          state.width = contentRect.width;
          if (state.slide) continue;
          if (state.page) {
            const page = state.page;
            samplePageRate(page, contentRect.height, resized);
            if (!page.finished && target.matches(streamingReply)) {
              if (resized) finishPageMask(page);
              else if (!page.filling && page.height !== contentRect.height) {
                revealPage(page, contentRect.height);
              }
            }
            continue;
          }
          if (state.experimental?.controller) {
            if (resized) disposeExperimental(target, state, '宽度变化');
            continue;
          }
          // A continuous text node may never produce another structural
          // mutation. Recheck after the host has followed the growing cap.
          if (motion.mode === 'experimental' && state.experimental.status === 'idle' &&
              (resized || !target.hasAttribute(sizing) ||
               contentRect.height >= (state.experimental.nextCheckHeight ?? 0))) {
            state.experimental.nextCheckHeight = contentRect.height + 16;
            scheduleExperimentalCheck();
          }
          if (!resized || !state.animations.size) continue;
          changed = true;
          for (const [paragraph, animation] of state.animations) {
            const layout = measure(paragraph, animation.start);
            if (layout) state.animations.set(paragraph, layout);
            else finish(state, paragraph);
          }
          if (state.vertical && state.animations.size) {
            positionRows(target, state, performance.now(), true);
          }
        }
        if (changed) draw();
      });

      // Menu transitions and sidebar controls never host chat rows.
      // Ignore both portal insertion/removal and updates below their roots.
      const nonChatUI = dom.nonChatUI;
      const observer = observeChanges(records => {
        const dirty = new Set();
        const settling = new Set();
        const structural = new Set();
        const changedElements = new Set();
        let historyStructure = false;
        for (const move of startMoves.values()) {
          if (!sameStartSession(move)) stopStartMove(move);
        }
        for (const space of startSpaces.values()) {
          if (!validStartSpace(space)) releaseStartSpace(space);
        }
        for (const page of pages.values()) {
          if (!page.reply.isConnected || !page.column.contains(page.reply)) clearPage(page);
        }
        for (const [column, dispose] of paging) {
          if (column.isConnected) continue;
          dispose();
          paging.delete(column);
        }
        for (const record of records) {
          const element = record.target instanceof Element ? record.target : record.target.parentElement;
          if (element?.closest('[data-dsh-history-sections],' + nonChatUI)) continue;
          // Only revisit the row whose live subtree changed. Row heights
          // and unrelated UI updates never require a descendant search.
          if (record.type === 'childList' || record.attributeName === pageMark ||
              record.attributeName === attr.stream) {
            const row = element?.closest(dom.row);
            if (row && historyRows.has(row) && (record.type === 'attributes' || !element.closest(activeDescendant))) {
              const live = row.getAttribute(rowMeasuredAttr) === 'live';
              const starting = record.type === 'attributes' ? element.hasAttribute(record.attributeName) :
                !live && [...record.addedNodes].some(n => n.nodeType === 1 &&
                  (n.matches(activeDescendant) || n.querySelector(activeDescendant)));
              if (starting && !live && row.hasAttribute(rowMeasuredAttr)) row.setAttribute(rowMeasuredAttr, 'live');
              else if (live && (record.type === 'attributes' || record.removedNodes.length)) finishHistoryRow(row);
              if (performanceMode.snapshot() && (!live || record.type === 'attributes' || record.removedNodes.length)) {
                forgetBlocks(row);
                if (!starting) queueBlocks(row);
              }
            }
          }
          if (record.attributeName === pageMark) continue;
          // The portal cannot insert/remove chat rows. Avoid traversing
          // hundreds of KaTeX descendants merely to rediscover that fact.
          if (record.type === 'childList' && !historyStructure && !fastViews.has(element) &&
              !element?.closest('[' + fastRootAttr + ']')) {
            for (const node of record.addedNodes) {
              if (node.nodeType !== Node.ELEMENT_NODE || node.matches(nonChatUI)) continue;
              if (node.matches(`${dom.row}, ${dom.content}`) ||
                  node.querySelector(dom.row)) { historyStructure = true; break; }
            }
            if (!historyStructure) {
              for (const node of record.removedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE || node.matches(nonChatUI)) continue;
                if (node.matches(`${dom.row}, ${dom.content}`) ||
                    node.querySelector(dom.row)) { historyStructure = true; break; }
              }
            }
          }
          if (record.attributeName === attr.follow && element &&
              !element.hasAttribute(attr.follow)) {
            for (const page of pages.values()) {
              if (page.host === element) detachPage(page);
            }
            for (const [reply, state] of [...replies]) {
              if (state.slide?.host === element) {
                interruptSlide(state.slide);
                updateStatus();
              }
              if (state.experimental?.controller && element.contains(reply)) {
                disposeExperimental(reply, state, '离开贴底');
                if (motion.pageSnapshot()) state.experimental.status = 'idle';
              }
            }
            continue;
          }
          if (record.attributeName === attr.follow && element &&
              element.hasAttribute(attr.follow) &&
              motion.mode !== 'native') {
            for (const page of pages.values()) {
              if (page.host !== element || !page.detached) continue;
              if (page.top !== undefined && page.reply.matches(streamingReply)) {
                const at = performance.now();
                page.state.experimental.landing = {
                  at, from: page.readTop ?? page.top,
                  rate: at - page.sampleAt < 1000 ? page.rowsPerSecond : 0,
                };
              }
              clearPage(page);
            }
            for (const reply of element.querySelectorAll(streamingReply)) {
              const state = replies.get(reply);
              if (state?.pageCandidate) {
                dirty.add(reply);
                continue;
              }
              if (state?.slide) {
                resumeSlide(state.slide);
                report('follow', 'ok');
                updateStatus();
                continue;
              }
              if (state && !state.experimental.controller && !state.page) {
                if (attachSlide(reply, state)) continue;
                state.experimental.status = 'idle';
              }
              if (state?.experimental?.status === 'idle' && !state.experimental.controller) {
                scheduleExperimentalCheck();
              }
            }
            continue;
          }
          // React can append the last batch and clear data-streaming in a
          // single commit. Capture that batch before detaching the reply.
          if (record.attributeName === attr.stream && record.oldValue === 'true' &&
              element.closest(assistantStep) && !element.matches(streamingReply)) {
            settling.add(element);
            dirty.add(element);
            continue;
          }
          const reply = element?.closest(streamingReply);
          if (reply) {
            dirty.add(reply);
            const state = replies.get(reply);
            if (record.type === 'childList' && [...record.addedNodes, ...record.removedNodes]
                  .some(node => node.nodeType === Node.ELEMENT_NODE)) changedElements.add(reply);
            if (state?.slide) continue;
            const controller = state?.experimental.controller;
            const covered = controller ? controller.entries.at(-1).el === element :
              element.closest(`[${managed}]`);
            if (!covered || record.type === 'attributes' || changedElements.has(reply)) structural.add(reply);
            continue;
          }
          for (const node of record.addedNodes) {
            if (!(node instanceof Element) || node.matches(nonChatUI)) continue;
            if ((pages.size || startSpaces.size || startMoves.size) && !node.closest('[data-dsh-stream-fade-overlay]')) {
              const user = startSpaces.size || startMoves.size ? dom.user + ',' + dom.echo : dom.user;
              const input = node.matches(user) ? node : node.querySelector(user);
              if (input) {
                const column = input.closest(dom.flow);
                const move = startMoves.get(column);
                if (move && (move.step.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING)) {
                  stopStartMove(move);
                }
                const space = startSpaces.get(column);
                if (space && (space.step.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING)) {
                  releaseStartSpace(space);
                }
                const page = pages.get(column);
                if (page && (page.reply.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING)) {
                  clearPage(page);
                }
              }
            }
            if (node.matches(dom.flow)) watchColumn(node);
            if (node.matches(streamingReply)) dirty.add(node);
            for (const descendant of node.querySelectorAll(`${dom.flow}, ${streamingReply}`)) {
              if (descendant.hasAttribute(attr.flow)) watchColumn(descendant);
              else dirty.add(descendant);
            }
          }
        }
        for (const [reply, state] of replies) {
          if (!reply.isConnected || ((!state.page || state.page.finished) && !state.experimental?.controller && !state.animations.size &&
              !reply.matches(streamingReply) && !settling.has(reply))) {
            removeReply(reply);
          }
        }
        if (!dirty.size) {
          if (historyStructure) scheduleLongHistory();
          return;
        }

        // Reuse the current mask while text streams into an already covered
        // block. Its scheduled frame will measure all pending changes once.
        // Install masks immediately for new blocks and flush the final commit.
        const now = performance.now();
        let immediate = false;
        for (const reply of dirty) {
          if (reply.isConnected && (reply.matches(streamingReply) || settling.has(reply))) {
            if (!fade || motion.mode === 'native') continue;
            const state = replies.get(reply) ?? trackReply(reply);
            if (state.pageCandidate && settling.has(reply)) cancelPageStart(state);
            if (state.pageCandidate && beginPage(reply, state, now)) continue;
            if (state.page) {
              const page = state.page;
              page.input = now;
              if (structural.has(reply) || settling.has(reply)) checkPageLayers(page);
              if (settling.has(reply)) {
                if (page.finished) removeReply(reply);
                else revealPage(page, reply.getBoundingClientRect().height, true);
              }
              continue;
            }
            if (state.slide || (!settling.has(reply) && attachSlide(reply, state))) {
              if (settling.has(reply)) removeReply(reply);
              else onSlideInput(state.slide, changedElements.has(reply));
              continue;
            }
            // Retry after a real structure change (for example a collapsed
            // control or a Markdown replacement), never on every text mutation.
            if (changedElements.has(reply) && state.experimental.status === 'fallback' && !settling.has(reply) &&
                now >= (state.experimental.retryAt || 0)) {
              state.experimental.retryAt = now + 500;
              state.experimental.status = 'idle';
            }
            if (state.experimental?.controller) {
              scheduleExperimentalSync(reply, state, structural.has(reply) || settling.has(reply));
              continue;
            }
            if (state.vertical && state.animations.size && frame !== undefined &&
                !settling.has(reply) && !structural.has(reply)) {
              state.pending = true;
              continue;
            }
            updateReply(reply, state, now);
            immediate = true;
            if (motion.mode === 'experimental' && state.experimental.status === 'idle') {
              scheduleExperimentalCheck();
            }
          }
        }
        if (historyStructure) scheduleLongHistory();
        if (immediate) draw();
        updateStatus();
      });

      function stop() {
        observer.disconnect();
        observing = false;
        clearCodes();
        clearWindows();
        findMode = selecting = false;
        if (historyCheckFrame !== undefined) cancelAnimationFrame(historyCheckFrame);
        if (historyDelay !== undefined) clearTimeout(historyDelay);
        if (historyIdle !== undefined) cancelIdleCallback(historyIdle);
        historyCheckFrame = historyDelay = historyIdle = undefined;
        longTasks?.disconnect();
        if (finalFrame !== undefined) cancelAnimationFrame(finalFrame);
        finalFrame = undefined;
        finalRows.clear();
        historyResize.disconnect();
        clearTimeout(heightTimer);
        heightTimer = undefined;
        pendingHeights.clear();
        refreshBlocks();
        historyRows.clear();
        for (const marked of document.querySelectorAll('[data-dsh-stream-fade-long-history]')) {
          marked.removeAttribute('data-dsh-stream-fade-long-history');
        }
        for (const row of document.querySelectorAll(`[${rowMeasuredAttr}]`)) {
          row.removeAttribute(rowMeasuredAttr);
          row.style.removeProperty(rowHeightProperty);
        }
        for (const dispose of paging.values()) dispose();
        paging.clear();
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = undefined;
        if (experimentalSyncFrame !== undefined) cancelAnimationFrame(experimentalSyncFrame);
        experimentalSyncFrame = undefined;
        if (experimentalCheckFrame !== undefined) cancelAnimationFrame(experimentalCheckFrame);
        experimentalCheckFrame = undefined;
        experimentalSyncQueue.clear();
        for (const move of startMoves.values()) stopStartMove(move);
        for (const space of startSpaces.values()) releaseStartSpace(space);
        for (const page of pages.values()) clearPage(page);
        for (const reply of replies.keys()) removeReply(reply);
        resize.disconnect();
        for (const overlay of document.querySelectorAll(`[${overlayMark}]`)) overlay.remove();
        for (const marked of document.querySelectorAll(`[${originMark}], [${activeMark}]`)) {
          marked.removeAttribute(originMark);
          marked.removeAttribute(activeMark);
        }
        unbindExperimentalGuards();
      }

      function applyMotionPreference() {
        stop();
        if (reducedMotion.matches) {
          return;
        }
        for (const column of document.querySelectorAll(dom.flow)) watchColumn(column);
        if (fade && motion.mode !== 'native') {
          for (const reply of document.querySelectorAll(streamingReply)) trackReply(reply, true);
        }
        observer.observe(document.documentElement, {
          childList: true, subtree: true, characterData: true, attributes: true,
          attributeFilter: [attr.stream, attr.follow, pageMark, attr.phase, attr.session], attributeOldValue: true,
        });
        observing = true;
        optional(() => longTasks?.observe({ entryTypes: ['longtask'] }));
        scheduleLongHistory();
        if (follow && motion.mode !== 'native') bindExperimentalGuards();
        if (follow && motion.mode === 'experimental') {
          scheduleExperimentalCheck();
        }
      }

      function listen(target, name, fn, capture = false) {
        if (!target?.addEventListener) return;
        defer(() => target.removeEventListener(name, fn, capture));
        target.addEventListener(name, fn, capture);
      }
      defer(stop);
      defer(() => { refreshWindow = undefined; });
      const applyPreference = guard(applyMotionPreference);
      listen(query, 'change', applyPreference);
      refreshWindow = historyGuard(queueWindow);
      defer(historyMode.subscribe(refreshWindow));
      defer(codeMode.subscribe(scheduleCodes));
      defer(performanceMode.subscribe(blockGuard(refreshBlocks)));
      defer(resizeMode.subscribe(guard(flushHeights)));
      defer(adaptive.subscribe(refreshWindow));
      defer(displayStatus.subscribe(guard(updateStatus)));
      defer(motion.subscribe(applyPreference));
      for (const pref of [performanceMode, codeMode, historyMode, resizeMode, startDuration]) {
        listen(window, 'storage', guard(pref.sync));
      }
      listen(document.fonts, 'loadingdone', codeGuard(codeFonts));
      listen(window, 'keydown', historyGuard(historyKeys), true);
      listen(document, 'selectionchange', historyGuard(historySelection));
      listen(document, 'pointerdown', historyGuard(historyPointer), true);
      listen(document, 'visibilitychange', historyGuard(resumeWindow));
      applyPreference();
    }

    return {
      name: 'dsh-stream-fade',
      inject: ['slots'],
      apply(ctx) {
        install(ctx, 'motion preferences', '', motion.mount);
        install(ctx, 'status preference', '', () => {
          window.addEventListener('storage', displayStatus.sync);
          return () => window.removeEventListener('storage', displayStatus.sync);
        });
        install(ctx, 'adaptive preference', '', adaptive.mount);
        install(ctx, 'assistant updates', 'fast math history code', scope => installAdaptive(ctx, scope));
        install(ctx, 'user message entrance', 'send', installSendMotion);
        install(ctx, 'streaming prose', 'fade follow page history code blocks', mount);
        install(ctx, 'conversation layout', 'width preview', scope => installLayout(ctx, scope));
      },
    };
  },
});
