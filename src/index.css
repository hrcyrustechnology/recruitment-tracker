*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --bg: #f8f8f6;
  --surface: #ffffff;
  --surface2: #f2f1ee;
  --border: rgba(0,0,0,0.1);
  --border2: rgba(0,0,0,0.2);
  --text: #1a1a1a;
  --text2: #666660;
  --text3: #999993;
  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #1a1a18;
    --surface: #242422;
    --surface2: #2e2e2c;
    --border: rgba(255,255,255,0.1);
    --border2: rgba(255,255,255,0.2);
    --text: #f0f0ee;
    --text2: #999993;
    --text3: #666660;
    --shadow: 0 1px 3px rgba(0,0,0,0.3);
  }
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: var(--bg);
  color: var(--text);
  font-size: 15px;
  line-height: 1.5;
  min-height: 100vh;
}

input, textarea, select, button {
  font-family: inherit;
  font-size: 14px;
  color: var(--text);
}

input[type=text], input[type=email], textarea, select {
  width: 100%;
  background: var(--surface);
  border: 0.5px solid var(--border2);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  outline: none;
  transition: border-color 0.15s;
}
input[type=text]:focus, input[type=email]:focus, textarea:focus, select:focus {
  border-color: #4a7cdc;
  box-shadow: 0 0 0 3px rgba(74,124,220,0.12);
}
textarea { resize: vertical; min-height: 90px; line-height: 1.6; }
select { cursor: pointer; }

button { cursor: pointer; }

::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 3px; }
