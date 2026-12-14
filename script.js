const STORAGE_KEY = 'familyCommandCenterDeviceV1';
    const THEME_KEY = 'familyCommandTheme';

    function applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      document.getElementById('themeToggle').textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
      localStorage.setItem(THEME_KEY, theme);
    }

    function toggleTheme() {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    }

    const savedTheme = localStorage.getItem(THEME_KEY) ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(savedTheme);

    function switchTab(tabName) {
      document.querySelectorAll('.menu-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });
      document.querySelectorAll('.tab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.id === `panel-${tabName}`);
      });
    }

    function updateClock() {
      const now = new Date();
      const hour = now.getHours();
      const greet = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
      document.getElementById('greeting').textContent = `${greet}, Family`;
      document.getElementById('liveClock').textContent = now.toLocaleTimeString([], {
        hour: '2-digit', minute: '2-digit'
      });
      document.getElementById('todayDate').textContent = now.toLocaleDateString(undefined, {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
      });
    }
    updateClock();
    setInterval(updateClock, 15000);

    // Custom On-Screen Keyboard Logic (always on)
    let kbdShift = false;
    let kbdSymbols = false;
    let activeInput = null;
    let clearArmed = false;

    const alphaRows = [
      ['q','w','e','r','t','y','u','i','o','p'],
      ['a','s','d','f','g','h','j','k','l'],
      ['SHIFT','z','x','c','v','b','n','m','BKSP']
    ];
    const symRows = [
      ['1','2','3','4','5','6','7','8','9','0'],
      ['@','#','$','%','&','-','+','/','?'],
      ['!',':',';',"'",'"','(',')','BKSP']
    ];

    const kbdDock = document.getElementById('kbdDock');

    function keyButton(label, attrs, cls = '') {
      return `<button type="button" class="key ${cls}" ${attrs}>${label}</button>`;
    }

    function charKey(ch, label = ch, cls = '') {
      const safe = ch.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      return keyButton(label, `data-key="${safe}"`, cls);
    }

    function renderKeyboardKeys() {
      const rows = kbdSymbols ? symRows : alphaRows;
      const rowClasses = ['row-top', 'row-mid', 'row-bot'];
      const html = rows.map((row, i) => `<div class="kbd-row ${rowClasses[i]}">${row.map(k => {
        if (k === 'SHIFT') return keyButton('⇧', 'data-action="shift" aria-label="Shift"', kbdShift ? 'wide accent' : 'wide');
        if (k === 'BKSP') return keyButton('⌫', 'data-action="backspace" aria-label="Backspace"', 'wide');
        return charKey(!kbdSymbols && kbdShift ? k.toUpperCase() : k);
      }).join('')}</div>`).join('');

      const isNotes = activeInput && activeInput.tagName === 'TEXTAREA';
      document.getElementById('kbdKeys').innerHTML = html + `<div class="kbd-row">
        ${keyButton(kbdSymbols ? 'ABC' : '?123', 'data-action="symbols"', 'wide')}
        ${charKey(',')}
        ${charKey(' ', 'space', 'space')}
        ${charKey('.')}
        ${keyButton(isNotes ? 'New line' : 'Enter', 'data-action="enter"', 'wide accent')}
      </div>`;
    }

    function updatePreview() {
      if (!activeInput) return;
      const el = document.getElementById('kbdPreview');
      const text = activeInput.value.split('\n').pop();
      el.textContent = text || activeInput.placeholder || 'Type here';
      el.classList.toggle('empty', !text);
    }

    function resetClear() {
      clearArmed = false;
      document.getElementById('kbdClear').textContent = 'Clear';
    }

    function openKeyboard(el) {
      if (activeInput) activeInput.classList.remove('focused-field');
      activeInput = el;
      el.classList.add('focused-field');
      kbdShift = el.value === '';
      kbdSymbols = false;
      resetClear();
      renderKeyboardKeys();
      updatePreview();
      kbdDock.classList.add('open');
    }

    function closeKeyboard() {
      const el = activeInput;
      activeInput = null;
      kbdDock.classList.remove('open');
      if (el) {
        el.classList.remove('focused-field');
        el.blur();
      }
    }

    // Replace the selection (or insert at the cursor)
    function editText(text, start, end) {
      activeInput.setRangeText(text, start, end, 'end');
      activeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function kbdInsert(ch) {
      if (!activeInput) return;
      editText(ch, activeInput.selectionStart, activeInput.selectionEnd);
      if (kbdShift && !kbdSymbols) {
        kbdShift = false;
        renderKeyboardKeys();
      }
    }

    function kbdBackspace() {
      if (!activeInput) return;
      let start = activeInput.selectionStart;
      const end = activeInput.selectionEnd;
      if (start === end) start = Math.max(0, start - 1);
      editText('', start, end);
    }

    function kbdClear() {
      if (!activeInput) return;
      // Family notes can be long, so ask for a second tap
      if (activeInput.tagName === 'TEXTAREA' && activeInput.value && !clearArmed) {
        clearArmed = true;
        document.getElementById('kbdClear').textContent = 'Tap again';
        return;
      }
      resetClear();
      editText('', 0, activeInput.value.length);
    }

    function kbdEnter() {
      if (!activeInput) return;
      if (activeInput.tagName === 'TEXTAREA') {
        kbdInsert('\n');
        return;
      }
      if (activeInput.id === 'eventTitle') addEvent();
      if (activeInput.id === 'choreInput') addChore();
      if (activeInput.id === 'groceryInput') addGrocery();
      closeKeyboard();
    }

    // Keep the cursor in the field while tapping the keyboard
    kbdDock.addEventListener('pointerdown', e => e.preventDefault());

    kbdDock.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const { key, action } = btn.dataset;
      if (action !== 'clear') resetClear();
      if (key !== undefined) kbdInsert(key);
      else if (action === 'shift') { kbdShift = !kbdShift; renderKeyboardKeys(); }
      else if (action === 'symbols') { kbdSymbols = !kbdSymbols; renderKeyboardKeys(); }
      else if (action === 'backspace') kbdBackspace();
      else if (action === 'clear') kbdClear();
      else if (action === 'enter') kbdEnter();
      else if (action === 'done') closeKeyboard();
    });

    document.addEventListener('focusin', e => {
      if (e.target.matches('[data-touch-input="true"]')) openKeyboard(e.target);
    });

    // Close when tapping anywhere else
    document.addEventListener('pointerdown', e => {
      if (activeInput && !e.target.closest('#kbdDock, [data-touch-input="true"]')) closeKeyboard();
    });

    document.addEventListener('input', e => {
      if (e.target === activeInput) updatePreview();
    });

    // Physical keyboards
    document.addEventListener('keydown', e => {
      if (!activeInput) return;
      if (e.key === 'Escape' || e.key === 'Tab') closeKeyboard();
      else if (e.key === 'Enter' && !e.isComposing && activeInput.tagName !== 'TEXTAREA') {
        e.preventDefault();
        kbdEnter();
      }
    });

    // inputmode="none" stops the device's own keyboard from popping up
    function bindTouchInputs() {
      document.querySelectorAll('[data-touch-input="true"]').forEach(el => {
        el.setAttribute('inputmode', 'none');
      });
    }

    // Custom Time Picker Logic
    let selectedTime24 = '17:00';
    let tpHour24 = 17;
    let tpMin = 0;
    let use24h = false;

    function formatTimeDisplay(hhmm) {
      const [hStr, mStr] = hhmm.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      if (use24h) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const period = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12}:${String(m).padStart(2, '0')} ${period}`;
    }

    function renderTimePicker() {
      const ampmCol = document.getElementById('ampmCol');
      document.getElementById('fmtToggle').textContent = use24h ? '12h' : '24h';
      ampmCol.style.display = use24h ? 'none' : 'flex';

      if (use24h) {
        document.getElementById('tpHour').textContent = String(tpHour24).padStart(2, '0');
      } else {
        const period = tpHour24 >= 12 ? 'PM' : 'AM';
        const h12 = tpHour24 % 12 === 0 ? 12 : tpHour24 % 12;
        document.getElementById('tpHour').textContent = String(h12).padStart(2, '0');
        document.getElementById('tpAmPm').textContent = period;
      }
      document.getElementById('tpMin').textContent = String(tpMin).padStart(2, '0');
    }

    function openTimePicker() {
      const [h, m] = selectedTime24.split(':').map(Number);
      tpHour24 = isNaN(h) ? 17 : h;
      tpMin = isNaN(m) ? 0 : m;
      document.getElementById('eventTimeBtn').classList.add('focused-field');
      renderTimePicker();
      document.getElementById('timeModal').classList.add('open');
    }

    function closeTimePicker() {
      document.getElementById('eventTimeBtn').classList.remove('focused-field');
      document.getElementById('timeModal').classList.remove('open');
    }

    function toggleClockFormat() {
      use24h = !use24h;
      renderTimePicker();
    }

    function stepHour(delta) {
      tpHour24 = (tpHour24 + delta + 24) % 24;
      renderTimePicker();
    }

    function stepMinute(delta) {
      tpMin = (tpMin + delta + 60) % 60;
      renderTimePicker();
    }

    function toggleAmPm() {
      tpHour24 = (tpHour24 + 12) % 24;
      renderTimePicker();
    }

    function setTimePreset(h, m) {
      tpHour24 = h;
      tpMin = m;
      renderTimePicker();
    }

    function applyTimePicker() {
      selectedTime24 = `${String(tpHour24).padStart(2, '0')}:${String(tpMin).padStart(2, '0')}`;
      document.getElementById('eventTimeBtn').textContent = formatTimeDisplay(selectedTime24);
      closeTimePicker();
    }

    // Date & Holiday Helpers
    function toDateKey(date) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function nthWeekdayOfMonth(year, month, weekday, nth) {
      const first = new Date(year, month, 1);
      const offset = (weekday - first.getDay() + 7) % 7;
      return new Date(year, month, 1 + offset + (nth - 1) * 7);
    }

    function lastWeekdayOfMonth(year, month, weekday) {
      const last = new Date(year, month + 1, 0);
      const offset = (last.getDay() - weekday + 7) % 7;
      return new Date(year, month + 1, -offset);
    }

    function getEasterSunday(year) {
      const a = year % 19;
      const b = Math.floor(year / 100);
      const c = year % 100;
      const d = Math.floor(b / 4);
      const e = b % 4;
      const f = Math.floor((b + 8) / 25);
      const g = Math.floor((b - f + 1) / 3);
      const h = (19 * a + b - d - g + 15) % 30;
      const i = Math.floor(c / 4);
      const k = c % 4;
      const l = (32 + 2 * e + 2 * i - h - k) % 7;
      const m = Math.floor((a + 11 * h + 22 * l) / 451);
      const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
      const day = ((h + l - 7 * m + 114) % 31) + 1;
      return new Date(year, month, day);
    }

    function getUsHolidaysForYear(year) {
      const map = {};
      const add = (date, name, type = 'holiday') => {
        const key = toDateKey(date);
        if (!map[key]) map[key] = [];
        map[key].push({ name, type });
      };

      const federalFixed = [
        [0, 1, "New Year's Day"],
        [5, 19, 'Juneteenth'],
        [6, 4, 'Independence Day'],
        [10, 11, 'Veterans Day'],
        [11, 24, 'Christmas Eve'],
        [11, 25, 'Christmas Day'],
        [11, 31, "New Year's Eve"],
      ];

      for (const [month, day, name] of federalFixed) {
        const d = new Date(year, month, day);
        add(d, name, 'holiday');
        if (d.getDay() === 0) add(new Date(year, month, day + 1), `${name} (Observed)`, 'holiday');
        if (d.getDay() === 6) add(new Date(year, month, day - 1), `${name} (Observed)`, 'holiday');
      }

      add(nthWeekdayOfMonth(year, 0, 1, 3), 'MLK Jr. Day', 'holiday');
      add(nthWeekdayOfMonth(year, 1, 1, 3), "Presidents' Day", 'holiday');
      add(lastWeekdayOfMonth(year, 4, 1), 'Memorial Day', 'holiday');
      add(nthWeekdayOfMonth(year, 8, 1, 1), 'Labor Day', 'holiday');
      add(nthWeekdayOfMonth(year, 9, 1, 2), "Columbus / Indigenous Peoples' Day", 'holiday');
      add(nthWeekdayOfMonth(year, 10, 4, 4), 'Thanksgiving Day', 'holiday');

      add(new Date(year, 1, 2), 'Groundhog Day', 'holiday');
      add(new Date(year, 1, 14), "Valentine's Day", 'holiday');
      add(new Date(year, 2, 17), "St. Patrick's Day", 'holiday');
      add(getEasterSunday(year), 'Easter Sunday', 'holiday');
      add(nthWeekdayOfMonth(year, 4, 0, 2), "Mother's Day", 'holiday');
      add(new Date(year, 5, 14), 'Flag Day', 'holiday');
      add(nthWeekdayOfMonth(year, 5, 0, 3), "Father's Day", 'holiday');
      add(new Date(year, 8, 11), 'Patriot Day', 'holiday');
      add(new Date(year, 8, 17), 'Constitution Day', 'holiday');
      add(new Date(year, 9, 31), 'Halloween', 'holiday');

      const firstNovMonday = nthWeekdayOfMonth(year, 10, 1, 1);
      add(new Date(year, 10, firstNovMonday.getDate() + 1), 'Election Day', 'holiday');
      add(new Date(year, 11, 7), 'Pearl Harbor Remembrance Day', 'holiday');

      return map;
    }

    const holidayCache = {};
    function getHolidaysForYear(year) {
      if (!holidayCache[year]) holidayCache[year] = getUsHolidaysForYear(year);
      return holidayCache[year];
    }

    const today = new Date();
    const todayKey = toDateKey(today);
    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let selectedDateKey = todayKey;

    const blankState = {
      events: {},
      chores: [],
      groceries: [],
      meals: { Mon: '', Tue: '', Wed: '', Thu: '', Fri: '', Sat: '', Sun: '' },
      notes: ''
    };

    let state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || structuredClone(blankState);

    function save() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateBadges();
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    function updateBadges() {
      const [y] = selectedDateKey.split('-').map(Number);
      const holCount = (getHolidaysForYear(y)[selectedDateKey] || []).length;
      const evCount = (state.events[selectedDateKey] || []).length;
      document.getElementById('badgeEvents').textContent = holCount + evCount;
      document.getElementById('badgeChores').textContent = state.chores.filter(c => !c.done).length;
      document.getElementById('badgeGroceries').textContent = state.groceries.filter(g => !g.done).length;
    }

    function renderCalendar() {
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      document.getElementById('calMonthLabel').textContent = `${monthNames[viewMonth]} ${viewYear}`;

      const firstDay = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
      const yearHolidays = getHolidaysForYear(viewYear);

      const totalCells = firstDay + daysInMonth <= 35 ? 35 : 42;
      const trailingDays = totalCells - (firstDay + daysInMonth);

      const grid = document.getElementById('calDays');
      grid.innerHTML = '';

      for (let i = firstDay - 1; i >= 0; i--) {
        const cell = document.createElement('div');
        cell.className = 'cal-day other-month';
        cell.innerHTML = `<div class="cal-day-top"><span class="cal-day-num">${prevMonthDays - i}</span></div>`;
        grid.appendChild(cell);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const key = toDateKey(new Date(viewYear, viewMonth, d));
        const holidays = yearHolidays[key] || [];
        const dayEvents = state.events[key] || [];

        const cell = document.createElement('div');
        cell.className = 'cal-day';
        if (key === todayKey) cell.classList.add('today');
        if (key === selectedDateKey) cell.classList.add('selected');

        const dots = [
          ...holidays.map(h => `<span class="cal-dot cat-${h.type}"></span>`),
          ...dayEvents.map(ev => `<span class="cal-dot cat-${ev.color || 'blue'}"></span>`)
        ].join('');

        const labels = [
          ...holidays.map(h => `<div class="cal-mini-label ${h.type}-label">${escapeHtml(h.name)}</div>`),
          ...dayEvents.map(ev => `<div class="cal-mini-label">${escapeHtml(ev.title)}</div>`)
        ].slice(0, 2).join('');

        cell.innerHTML = `
          <div class="cal-day-top">
            <span class="cal-day-num">${d}</span>
            <div class="cal-dots">${dots}</div>
          </div>
          <div class="cal-labels">${labels}</div>
        `;
        cell.onclick = () => {
          selectedDateKey = key;
          renderCalendar();
          renderDayEvents();
          switchTab('events');
        };
        grid.appendChild(cell);
      }

      for (let i = 1; i <= trailingDays; i++) {
        const cell = document.createElement('div');
        cell.className = 'cal-day other-month';
        cell.innerHTML = `<div class="cal-day-top"><span class="cal-day-num">${i}</span></div>`;
        grid.appendChild(cell);
      }
    }

    function changeMonth(delta) {
      viewMonth += delta;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      renderCalendar();
    }

    function goToday() {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      selectedDateKey = toDateKey(now);
      renderCalendar();
      renderDayEvents();
    }

    function renderDayEvents() {
      const [y, m, d] = selectedDateKey.split('-').map(Number);
      const niceDate = new Date(y, m - 1, d).toLocaleDateString(undefined, {
        weekday: 'long', month: 'short', day: 'numeric'
      });
      document.getElementById('selectedDateLabel').textContent = niceDate;

      const list = document.getElementById('dayEventsList');
      const holidays = getHolidaysForYear(y)[selectedDateKey] || [];
      const items = (state.events[selectedDateKey] || []).sort((a, b) => a.time.localeCompare(b.time));
      list.innerHTML = '';

      holidays.forEach(h => {
        const li = document.createElement('li');
        li.className = `${h.type}-item`;
        li.innerHTML = `
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="cal-dot cat-${h.type}"></span>
            <strong>${h.type === 'eve' ? 'Holiday Eve' : 'US Holiday'}</strong>
            <span>${escapeHtml(h.name)}</span>
          </div>
        `;
        list.appendChild(li);
      });

      if (holidays.length === 0 && items.length === 0) {
        list.innerHTML = `<li style="color:var(--muted); justify-content:center;">No events for this date.</li>`;
        updateBadges();
        return;
      }

      items.forEach((ev, idx) => {
        const li = document.createElement('li');
        li.innerHTML = `
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="cal-dot cat-${ev.color || 'blue'}"></span>
            <strong>${escapeHtml(formatTimeDisplay(ev.time))}</strong>
            <span>${escapeHtml(ev.title)}</span>
          </div>
          <button class="remove-btn" onclick="deleteEvent(${idx})" title="Delete event">✕</button>
        `;
        list.appendChild(li);
      });

      updateBadges();
    }

    function addEvent() {
      const titleInput = document.getElementById('eventTitle');
      const colorInput = document.getElementById('eventColor');
      const title = titleInput.value.trim();
      if (!title) return;

      if (!state.events[selectedDateKey]) state.events[selectedDateKey] = [];
      state.events[selectedDateKey].push({
        title,
        time: selectedTime24,
        color: colorInput.value
      });

      titleInput.value = '';
      save();
      renderCalendar();
      renderDayEvents();
    }

    function deleteEvent(idx) {
      state.events[selectedDateKey].splice(idx, 1);
      if (state.events[selectedDateKey].length === 0) delete state.events[selectedDateKey];
      save();
      renderCalendar();
      renderDayEvents();
    }

    function renderChores() {
      const ul = document.getElementById('choresList');
      ul.innerHTML = '';
      let doneCount = 0;

      state.chores.forEach((item, idx) => {
        if (item.done) doneCount++;
        const li = document.createElement('li');
        li.innerHTML = `
          <label>
            <input type="checkbox" ${item.done ? 'checked' : ''} onchange="toggleChore(${idx})" />
            <span class="${item.done ? 'done' : ''}">${escapeHtml(item.text)}</span>
          </label>
          <span class="tag">${escapeHtml(item.who || 'Everyone')}</span>
          <button class="remove-btn" onclick="deleteChore(${idx})">✕</button>
        `;
        ul.appendChild(li);
      });

      document.getElementById('choreStats').textContent = `${doneCount} / ${state.chores.length} done`;
      updateBadges();
    }

    function addChore() {
      const input = document.getElementById('choreInput');
      const who = document.getElementById('choreAssignee').value;
      const text = input.value.trim();
      if (!text) return;
      state.chores.push({ text, who, done: false });
      input.value = '';
      save();
      renderChores();
    }

    function toggleChore(idx) { state.chores[idx].done = !state.chores[idx].done; save(); renderChores(); }
    function deleteChore(idx) { state.chores.splice(idx, 1); save(); renderChores(); }

    function renderGroceries() {
      const ul = document.getElementById('groceriesList');
      ul.innerHTML = '';
      state.groceries.forEach((item, idx) => {
        const li = document.createElement('li');
        li.innerHTML = `
          <label>
            <input type="checkbox" ${item.done ? 'checked' : ''} onchange="toggleGrocery(${idx})" />
            <span class="${item.done ? 'done' : ''}">${escapeHtml(item.text)}</span>
          </label>
          <span class="tag">${escapeHtml(item.cat || 'General')}</span>
          <button class="remove-btn" onclick="deleteGrocery(${idx})">✕</button>
        `;
        ul.appendChild(li);
      });
      updateBadges();
    }

    function addGrocery() {
      const input = document.getElementById('groceryInput');
      const cat = document.getElementById('groceryCat').value;
      const text = input.value.trim();
      if (!text) return;
      state.groceries.push({ text, cat, done: false });
      input.value = '';
      save();
      renderGroceries();
    }

    function toggleGrocery(idx) { state.groceries[idx].done = !state.groceries[idx].done; save(); renderGroceries(); }
    function deleteGrocery(idx) { state.groceries.splice(idx, 1); save(); renderGroceries(); }
    function clearCheckedGroceries() { state.groceries = state.groceries.filter(g => !g.done); save(); renderGroceries(); }

    function renderMeals() {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const grid = document.getElementById('mealGrid');
      grid.innerHTML = '';
      days.forEach(day => {
        const row = document.createElement('div');
        row.className = 'meal-row';
        row.innerHTML = `
          <span class="meal-day">${day}</span>
          <input type="text" data-touch-input="true" value="${escapeHtml(state.meals[day] || '')}"
            oninput="updateMeal('${day}', this.value)" />
        `;
        grid.appendChild(row);
      });
      bindTouchInputs();
    }

    function updateMeal(day, val) { state.meals[day] = val; save(); }

    const notesEl = document.getElementById('familyNotes');
    notesEl.value = state.notes || '';
    notesEl.addEventListener('input', () => { state.notes = notesEl.value; save(); });

    // Initial Render
    document.getElementById('eventTimeBtn').textContent = formatTimeDisplay(selectedTime24);
    renderCalendar();
    renderDayEvents();
    renderChores();
    renderGroceries();
    renderMeals();
    bindTouchInputs();
