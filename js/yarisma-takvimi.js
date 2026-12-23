const KovanCalendar = (() => {
  const dateFormat = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
  });
  const turkeyClock = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const seed = KovanCompetitionCalendars;
  let programs = seed.programs;
  let checkedOn = seed.checkedOn;
  let currentFeed = '';
  let programId = '';
  let level = '';
  let categoryId = '';

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function sourceLink(title, url, documentLink = false) {
    const link = element('a', documentLink ? 'calendar-source calendar-document' : 'calendar-source', title);
    if (typeof url === 'string' && url.startsWith('https://')) link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (documentLink) {
      const arrow = element('span', '', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      link.append(arrow);
    }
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

  function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  async function loadUpdates() {
    try {
      const response = await fetch(location.protocol === 'file:' ? 'https://kovan.komutrotasi.com/yarisma-takvimi.json' : 'yarisma-takvimi.json', {
        cache: 'no-store', signal: AbortSignal.timeout(8000)
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return false;
      const body = await response.text();
      if (body === currentFeed) return false;
      const feed = JSON.parse(body);
      if (feed.version !== 1 || !feed.programs || typeof feed.programs !== 'object') return false;
      const merged = seed.programs.map(program => {
        const update = feed.programs[program.id];
        if (!isDate(update?.publishedOn) || !Array.isArray(update.events)
            || !Array.isArray(update.sources) || !Array.isArray(update.conditions)) return program;
        const events = update.events.filter(event => isDate(event?.start)
          && (!event.end || (isDate(event.end) && event.end >= event.start))
          && typeof event.title === 'string');
        if (events.length !== update.events.length) return program;
        const scopes = new Map(program.categories?.map(category => [category.id, category.scopes]));
        const categories = update.categories?.map(category => ({
          ...category, scopes: scopes.get(category.id) ?? category.scopes
        })) ?? program.categories;
        return { ...program, ...update, events, categories, notices: update.notices ?? [] };
      });
      checkedOn = [seed.checkedOn, ...merged.map(program => program.publishedOn).filter(Boolean)].sort().at(-1);
      programs = merged;
      currentFeed = body;
      return true;
    } catch {
      return false;
    }
  }

  function upcomingDates(competitions, now = new Date()) {
    const currentMinute = turkeyMinute(now);
    const today = currentMinute.slice(0, 10);
    const dates = new Map();
    function add(date, program, title, detail = '') {
      if (!isDate(date) || date < today) return;
      const entries = dates.get(date) ?? [];
      if (!entries.some(entry => entry.program === program && entry.title === title)) {
        entries.push({ program, title, detail });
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
        const time = isDeadline || !event.startTime ? event.endTime : event.startTime;
        const name = event.competition ? `${program.label} · ${event.competition}` : program.label;
        add(isDeadline ? event.end : event.start, name, title, [time, event.location].filter(Boolean).join(' · '));
      }
    }

    return [...dates.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(0, 3).map(([date, entries]) => {
      const day = new Date(date + 'T00:00:00Z');
      const daysUntil = Math.round((day - new Date(today + 'T00:00:00Z')) / 86400000);
      return { date, label: dateFormat.format(day), daysUntil, entries };
    });
  }

  function forProject(eventIds, now = new Date()) {
    const currentMinute = turkeyMinute(now);
    const today = currentMinute.slice(0, 10);
    const official = [
      ['teknosel', ['program:teknosel-ortaokul', 'program:teknosel-lise']],
      ['meb-robot', ['program:meb-robot']],
      ['teknofest', ['program:teknofest']],
      ['robokaratay', ['program:robokaratay-ortaokul', 'program:robokaratay-lise']],
      ['tubitak-4006', ['program:tubitak-4006']]
    ];
    const ids = new Set(official
      .filter(([, targets]) => targets.some(id => eventIds.includes(id)))
      .map(([id]) => id));
    return programs.filter(program => ids.has(program.id)).map(program => ({
      label: program.label,
      conditions: program.conditions ?? [],
      changes: (Array.isArray(program.changes) ? program.changes : [])
        .filter(change => isDate(change.date) && change.date >= today).slice(0, 5),
      entries: program.events.filter(event => `${event.end ?? event.start}T${event.endTime ?? '23:59'}` >= currentMinute)
        .map(event => ({
          date: event.end && (event.start < today || ['Başvuru', 'Teslim'].includes(event.kind)) ? event.end : event.start,
          title: event.title, competition: event.competition
        }))
        .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)
    }));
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
      if (event.competition) card.append(element('p', 'calendar-location', event.competition));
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
    const documents = element('section', 'calendar-references calendar-documents');
    documents.append(element('h2', '', 'Resmî şartnameler ve kılavuzlar'));
    if (category) {
      const url = category.url ?? selectedProgram.categoryUrl + category.id;
      documents.append(sourceLink(`${category.title} şartnamesi`, url, true));
    }
    for (const program of activePrograms) {
      const links = element('div', 'calendar-reference-group');
      links.append(element('strong', '', program.label));
      const programDocuments = program.conditions ?? [];
      for (const [title, url] of selectedProgram ? programDocuments : programDocuments.slice(0, 2)) {
        links.append(sourceLink(title, url, true));
      }
      documents.append(links);
    }
    output.append(documents);

    const noticeList = element('div', 'calendar-notices');

    for (const program of activePrograms) {
      for (const notice of program.notices ?? []) {
        const card = element('aside', 'calendar-notice');
        if (isDate(notice.date)) card.append(dateNode(notice.date));
        card.append(element('h2', '', notice.title));
        if (notice.note) card.append(element('p', '', notice.note));
        card.append(sourceLink('Resmî duyuruyu aç', notice.source));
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
    const verified = element('p', 'calendar-verified', 'Takvim verisinin yayın tarihi ');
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

  return { render, upcomingDates, loadUpdates, forProject };
})();
