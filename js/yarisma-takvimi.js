const KovanCalendar = (() => {
  const dateFormat = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
  });
  const shortDateFormat = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'UTC', day: 'numeric', month: 'short'
  });
  const turkeyClock = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const { programs, checkedOn } = KovanCompetitionCalendars;
  let programId = '';
  let level = '';
  let categoryId = '';

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function sourceLink(title, url) {
    const link = element('a', 'calendar-source', title);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function dateNode(date) {
    const time = element('time', '', dateFormat.format(new Date(date + 'T00:00:00Z')));
    time.dateTime = date;
    return time;
  }

  function turkeyMinute(now = new Date()) {
    const parts = Object.fromEntries(turkeyClock.formatToParts(now).map(part => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function upcomingDates(competitions, now = new Date()) {
    const currentMinute = turkeyMinute(now);
    const today = currentMinute.slice(0, 10);
    const dates = new Map();
    function add(date, program, title) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || date < today) return;
      const parsed = new Date(date + 'T00:00:00Z');
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return;
      const entries = dates.get(date) ?? [];
      if (!entries.some(entry => entry.program === program && entry.title === title)) {
        entries.push({ program, title });
        dates.set(date, entries);
      }
    }

    for (const comp of competitions) {
      if (!comp.title) continue;
      add(comp.date, '', comp.title);
      add(comp.reportDeadline, comp.title, 'Rapor son teslimi');
    }
    for (const program of programs) {
      for (const event of program.events) {
        if (`${event.end ?? event.start}T${event.endTime ?? '23:59'}` < currentMinute) continue;
        const isDeadline = event.end && (event.start < today || ['Başvuru', 'Teslim'].includes(event.kind));
        const title = isDeadline ? `${event.title} · son gün` : event.title;
        add(isDeadline ? event.end : event.start, program.label, title);
      }
    }

    return [...dates.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(0, 3).map(([date, entries]) => {
      const day = new Date(date + 'T00:00:00Z');
      const daysUntil = Math.round((day - new Date(today + 'T00:00:00Z')) / 86400000);
      return { date, label: dateFormat.format(day), shortLabel: shortDateFormat.format(day), daysUntil, entries };
    });
  }

  function eventList(entries) {
    const list = element('ol', 'calendar-timeline');
    for (const { program, event } of entries) {
      const marker = element('li', 'calendar-point');
      const date = element('div', 'calendar-date');
      date.append(dateNode(event.start));
      if (event.end && event.end !== event.start) {
        date.append(' – ', dateNode(event.end));
      }
      const hours = [event.startTime, event.endTime].filter(Boolean).join(' – ');
      if (hours) {
        const caption = event.end && !event.startTime ? 'Son gün ' : event.endTime && !event.startTime ? 'Son saat ' : '';
        date.append(element('span', 'calendar-hours', caption + hours + ' TSİ'));
      }

      const card = element('article', 'calendar-card');
      const info = element('div', 'calendar-event-meta');
      info.append(element('span', 'calendar-program', program.label), element('span', 'calendar-kind', event.kind));
      const scope = program.scopeLabels?.[event.scope];
      if (scope) info.append(element('span', 'calendar-scope', scope));
      card.append(info, element('h3', '', event.title));
      if (event.location) card.append(element('p', 'calendar-location', event.location));
      if (event.note) card.append(element('p', 'calendar-note', event.note));
      card.append(sourceLink('Resmî kaynak', event.source ?? program.sources[0][1]));
      marker.append(date, card);
      list.append(marker);
    }
    return list;
  }

  function showEvents(output, selectedProgram, category, availableCategories) {
    output.replaceChildren();
    const activePrograms = selectedProgram ? [selectedProgram] : programs;
    const noticeList = element('div', 'calendar-notices');

    for (const program of activePrograms) {
      for (const notice of program.notices ?? []) {
        const card = element('aside', 'calendar-notice');
        card.append(element('h2', '', notice.title), element('p', '', notice.note), sourceLink('Resmî duyuru', notice.source));
        noticeList.append(card);
      }
    }
    if (noticeList.childElementCount) output.append(noticeList);

    const scopes = category ? category.scopes : level ? availableCategories.flatMap(item => item.scopes) : null;
    const events = activePrograms.flatMap(program => program.events
      .filter(event => !scopes || scopes.includes(event.scope))
      .map(event => ({ program, event })))
      .sort((a, b) => a.event.start.localeCompare(b.event.start) ||
        (a.event.startTime ?? '').localeCompare(b.event.startTime ?? ''));
    const now = turkeyMinute();
    const upcoming = [];
    const past = [];
    for (const entry of events) {
      const { event } = entry;
      const lastMinute = `${event.end ?? event.start}T${event.endTime ?? '23:59'}`;
      (lastMinute < now ? past : upcoming).push(entry);
    }

    const upcomingPanel = element('section', 'calendar-section');
    upcomingPanel.append(element('h2', '', 'Yaklaşan ve devam eden tarihler'));
    upcomingPanel.append(upcoming.length
      ? eventList(upcoming)
      : element('p', 'calendar-empty', 'Bu seçimde yaklaşan veya devam eden yayımlanmış tarih yok.'));
    output.append(upcomingPanel);

    if (past.length) {
      const archive = element('details', 'calendar-section calendar-archive');
      archive.open = upcoming.length === 0;
      archive.append(element('summary', '', `Geçmiş tarihler (${past.length})`), eventList(past));
      output.append(archive);
    }

    const sources = element('div', 'calendar-references');
    if (category) {
      sources.append(sourceLink(`${category.title} şartnamesi`, selectedProgram.categoryUrl + category.id));
    }
    if (selectedProgram?.note) sources.append(element('p', '', selectedProgram.note));
    for (const program of activePrograms) {
      const links = element('div', 'calendar-reference-group');
      links.append(element('strong', '', program.label));
      for (const [title, url] of program.sources) links.append(sourceLink(title, url));
      sources.append(links);
    }
    output.append(sources);
  }

  function render(container) {
    const heading = element('header', 'calendar-heading atolye-sahne');
    heading.dataset.sahne = 'takvim';
    const title = element('h1', '', 'Yarışma Takvimleri');
    const verified = element('p', 'calendar-verified', 'Son kaynak kontrolü ');
    verified.append(dateNode(checkedOn));
    heading.append(title, verified);

    const filters = element('div', 'calendar-filters');
    const programLabel = element('label', 'calendar-filter', 'Takvim');
    const programSelect = element('select', 'form-control');
    programSelect.add(new Option('Tüm takvimler', ''));
    for (const program of programs) programSelect.add(new Option(program.label, program.id));
    programSelect.value = programId;
    programLabel.append(programSelect);
    filters.append(programLabel);

    const levelLabel = element('label', 'calendar-filter', 'TEKNO-SEL seviyesi');
    const levelSelect = element('select', 'form-control');
    levelSelect.add(new Option('Tüm seviyeler', ''));
    for (const name of ['Ortaokul', 'Lise', 'İlkokul', 'Üniversite', 'Herkese açık']) {
      levelSelect.add(new Option(name, name));
    }
    levelSelect.value = level;
    levelLabel.append(levelSelect);
    filters.append(levelLabel);

    const categoryLabel = element('label', 'calendar-filter', 'TEKNO-SEL kategorisi');
    const categorySelect = element('select', 'form-control');
    categoryLabel.append(categorySelect);
    filters.append(categoryLabel);

    const output = element('div', 'calendar-output');
    function getCategories() {
      const categories = programs.find(program => program.id === programId)?.categories ?? [];
      return level ? categories.filter(category => category.levels.includes(level)) : categories;
    }

    function updateOutput() {
      const selectedProgram = programs.find(program => program.id === programId);
      const categories = getCategories();
      const category = categories.find(item => item.id === categoryId);
      showEvents(output, selectedProgram, category, categories);
    }

    function updateCategories() {
      const categories = getCategories();
      levelLabel.hidden = !programs.find(program => program.id === programId)?.categories;
      categoryLabel.hidden = categories.length === 0;
      categorySelect.replaceChildren(new Option('Tüm kategoriler', ''));
      for (const group of new Set(categories.map(category => category.group))) {
        const options = element('optgroup');
        options.label = group;
        for (const category of categories.filter(item => item.group === group)) {
          options.append(new Option(category.title, category.id));
        }
        categorySelect.append(options);
      }
      categorySelect.value = categoryId;
    }

    programSelect.addEventListener('change', () => {
      programId = programSelect.value;
      level = '';
      levelSelect.value = '';
      categoryId = '';
      updateCategories();
      updateOutput();
    });
    levelSelect.addEventListener('change', () => {
      level = levelSelect.value;
      categoryId = '';
      updateCategories();
      updateOutput();
    });
    categorySelect.addEventListener('change', () => {
      categoryId = categorySelect.value;
      updateOutput();
    });

    updateCategories();
    updateOutput();
    container.replaceChildren(heading, filters, output);
  }

  return { render, upcomingDates };
})();
