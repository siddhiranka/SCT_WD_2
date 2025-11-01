(function () {
    const displayEl = document.getElementById('display');
    const historyEl = document.getElementById('history');
    const screenEl = document.getElementById('screen');
    const calcEl = document.getElementById('calc');

    let buffer = ''; // current input expression

    // ---- Utilities ---- //
    const isOperator = (ch) => '+-*/%^'.includes(ch);
    const precedence = (op) => ({ '^': 4, '*': 3, '/': 3, '%': 3, '+': 2, '-': 2 }[op] || 0);
    const rightAssoc = (op) => op === '^';

    function formatNumber(n) {
        if (!isFinite(n)) return '∞';
        const str = Number(n.toFixed(12)).toString();
        return str.length > 16 ? Number(n.toPrecision(12)).toString() : str;
    }

    function show(value) { displayEl.textContent = value; }
    function setHistory(expr, result) { historyEl.textContent = expr ? `${expr} =` : ''; if (result !== undefined) show(result); }

    function errorFlash(msg = 'Error') {
        show(msg); screenEl.classList.remove('shake'); // restart animation
        void screenEl.offsetWidth; screenEl.classList.add('shake');
    }

    // ---- Tokenizer ---- //
    function tokenize(expr) {
        const tokens = []; let i = 0;
        while (i < expr.length) {
            const ch = expr[i];
            if (ch === ' ') { i++; continue; }
            if (/[0-9.]/.test(ch)) {
                let num = ch; i++;
                while (i < expr.length && /[0-9.]/.test(expr[i])) { num += expr[i++]; }
                if ((num.match(/\./g) || []).length > 1) throw new Error('Invalid number');
                tokens.push({ type: 'num', value: parseFloat(num) });
                continue;
            }
            if (isOperator(ch)) { tokens.push({ type: 'op', value: ch }); i++; continue; }
            if (ch === '(' || ch === ')') { tokens.push({ type: 'par', value: ch }); i++; continue; }
            throw new Error('Bad token');
        }
        return tokens;
    }

    // ---- Shunting-yard to RPN ---- //
    function toRPN(tokens) {
        const out = []; const ops = [];
        for (let i = 0; i < tokens.length; i++) {
            const t = tokens[i];
            if (t.type === 'num') out.push(t);
            else if (t.type === 'op') {
                while (ops.length) {
                    const top = ops[ops.length - 1];
                    if (top.type === 'op' && (precedence(top.value) > precedence(t.value) || (precedence(top.value) === precedence(t.value) && !rightAssoc(t.value)))) {
                        out.push(ops.pop());
                    } else break;
                }
                ops.push(t);
            } else if (t.type === 'par' && t.value === '(') { ops.push(t); }
            else if (t.type === 'par' && t.value === ')') {
                let found = false;
                while (ops.length) {
                    const x = ops.pop();
                    if (x.type === 'par' && x.value === '(') { found = true; break; }
                    out.push(x);
                }
                if (!found) throw new Error('Mismatched parentheses');
            }
        }
        while (ops.length) {
            const x = ops.pop();
            if (x.type === 'par') throw new Error('Mismatched parentheses');
            out.push(x);
        }
        return out;
    }

    // ---- Evaluate RPN ---- //
    function evalRPN(rpn) {
        const st = [];
        for (const t of rpn) {
            if (t.type === 'num') st.push(t.value);
            else if (t.type === 'op') {
                if (st.length < 2) throw new Error('Malformed');
                const b = st.pop(); const a = st.pop();
                let v;
                switch (t.value) {
                    case '+': v = a + b; break;
                    case '-': v = a - b; break;
                    case '*': v = a * b; break;
                    case '/': if (b === 0) throw new Error('Divide by 0'); v = a / b; break;
                    case '%': if (b === 0) throw new Error('Divide by 0'); v = a % b; break;
                    case '^': v = Math.pow(a, b); break;
                    default: throw new Error('Unknown op');
                }
                st.push(v);
            }
        }
        if (st.length !== 1) throw new Error('Malformed');
        return st[0];
    }

    // ---- Public Actions ---- //
    function append(ch) {
        // prevent duplicate operators or starting with operator (except unary minus handled by parentheses by user)
        const last = buffer.trim().slice(-1);
        if (isOperator(ch)) {
            if (buffer === '' && ch !== '-') return; // allow leading minus for negative numbers (simple case)
            if (isOperator(last)) buffer = buffer.slice(0, -1); // replace double operator
        }
        if (ch === '.' && /(?:^|[^\d])\d*$/.test(buffer.split(/[^0-9.]/).pop()) === false) {
            // naive guard, still allow only one dot per number via tokenizer later
        }
        buffer += ch;
        show(buffer);
    }

    function clearAll() { buffer = ''; setHistory('', undefined); show('0'); }
    function del() { if (buffer.length) { buffer = buffer.slice(0, -1); show(buffer || '0'); } }

    function compute() {
        try {
            const tokens = tokenize(buffer);
            const rpn = toRPN(tokens);
            const result = evalRPN(rpn);
            const formatted = formatNumber(result);
            setHistory(buffer, formatted);
            buffer = formatted; // allow chaining calculations
            return formatted;
        } catch (e) {
            errorFlash('Error');
            console.error(e.message);
            return null;
        }
    }

    // ---- Event Handling (Buttons) ---- //
    calcEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button.key');
        if (!btn) return;
        const key = btn.dataset.key;
        if (key === '=') return compute();
        if (key === 'C') return clearAll();
        if (key === 'DEL') return del();
        append(key);
    });

    // ---- Keyboard support ---- //
    window.addEventListener('keydown', (e) => {
        const k = e.key;
        if (/[0-9]/.test(k) || ['+', '-', '*', '/', '%', '^', '(', ')', '.'].includes(k)) { append(k); return; }
        if (k === 'Enter' || k === '=') { e.preventDefault(); compute(); return; }
        if (k === 'Backspace') { del(); return; }
        if (k === 'Escape') { clearAll(); return; }
    });

})();