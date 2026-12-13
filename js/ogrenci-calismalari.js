class KovanStudentWorkspace {
  static taskStates = {
    assigned: 'Atandı', working: 'Devam ediyor', review: 'İnceleme bekliyor',
    changes: 'Düzeltme istendi', done: 'Tamamlandı'
  };

  static requestStates = {
    pending: 'Onay bekliyor', approved: 'Onaylandı', denied: 'Reddedildi',
    issued: 'Teslim edildi', returned: 'İade alındı'
  };

  constructor(app) {
    this.app = app;
    this.container = document.getElementById('tab-student-workspace');
    this.version = 0;
    this.reset();
    this.container.addEventListener('submit', event => void this.submit(event));
    this.container.addEventListener('change', event => this.changeSelection(event));
    this.container.addEventListener('click', event => {
      if (event.target.closest('[data-workspace-refresh]')) void this.refresh();
      const material = event.target.closest('[data-material-project]');
      if (material && this.app.isAdmin) this.app.openCabinet('allocations', material.dataset.materialProject);
    });
  }

  reset() {
    this.version += 1;
    this.records = null;
    this.error = false;
    this.projectKey = '';
    this.studentEmail = '';
    this.busy = false;
    this.loading = false;
    this.reloadAssignments = false;
    this.projects = [];
    this.catalog = [];
    this.assignmentKeys = null;
    this.container.replaceChildren();
  }

  get allowed() {
    return this.app.isAdmin || this.app.cloudRole === 'student';
  }

  updateStudentAssignments(keys) {
    this.assignmentKeys = new Set(keys);
    this.projects = this.projects.filter(project => this.assignmentKeys.has(project.projectKey));
    if (this.app.activeTab === 'student-workspace') {
      this.render();
      if (this.loading) this.reloadAssignments = true;
      else void this.refresh();
    }
  }

  async refresh() {
    if (!this.allowed || this.loading || !this.app.cloudLoaded) return;
    const version = this.version;
    this.loading = true;
    this.error = false;
    if (!this.records) this.render();
    try {
      const records = await this.app.cloud.loadStudentWorkspace(this.app.isAdmin);
      await this.setRecords(records, version);
    } catch (error) {
      if (version === this.version) {
        this.error = true;
        if (error.code === 'permission-denied') {
          this.records = null;
          this.projects = [];
        }
      }
    } finally {
      if (version === this.version) {
        this.loading = false;
        if (this.app.activeTab === 'student-workspace') this.render();
        if (this.reloadAssignments) {
          this.reloadAssignments = false;
          if (this.app.activeTab === 'student-workspace') void this.refresh();
        }
      }
    }
  }

  async setRecords(records, version) {
    const cloud = this.app.cloud;
    const projects = this.app.isAdmin
      ? await Promise.all(this.app.data.projects.map(async (project, index) => ({
        ...project, projectKey: await cloud.rowId('projects', project, index)
      })))
      : records.projects.filter(project => !this.assignmentKeys || this.assignmentKeys.has(project.projectKey));
    const catalog = await Promise.all(['inventory', 'materialKits'].flatMap(kind => this.app.data[kind]
      .map(async (item, index) => ({ ...item, key: await cloud.rowId(kind, item, index), kind }))));
    if (version !== this.version) return;
    this.records = records;
    this.projects = projects;
    this.catalog = catalog;
  }

  esc(value) {
    return this.app.escapeHtml(value);
  }

  option(value, label, selected = '') {
    return `<option value="${this.esc(value)}" ${value === selected ? 'selected' : ''}>${this.esc(label)}</option>`;
  }

  button(label, value, type = 'primary') {
    return `<button type="submit" class="btn btn-${type}" name="action" value="${value}">${label}</button>`;
  }

  time(date) {
    const day = new Date(date + 'T00:00:00Z');
    return /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') && Number.isFinite(day.getTime())
      ? `<time datetime="${date}">${new Intl.DateTimeFormat('tr-TR', {
        dateStyle: 'long', timeZone: 'UTC'
      }).format(day)}</time>`
      : '';
  }

  dateRange(start, end, time) {
    return `${start && start !== end ? this.time(start) + ' – ' : ''}${this.time(end)} ${this.esc(time)}`.trim();
  }

  changeSelection(event) {
    if (event.target.matches('[data-workspace-project]')) {
      this.projectKey = event.target.value;
      this.render();
    } else if (event.target.matches('[data-workspace-student]')) {
      this.studentEmail = event.target.value;
      this.render();
    }
  }

  render() {
    if (!this.allowed || this.busy) return;
    const heading = this.app.isAdmin ? 'Öğrenci Çalışmaları' : 'Çalışma Alanım';
    this.container.innerHTML = `
      <header class="atolye-sahne student-workspace-heading" data-sahne="gorevler">
        <h1>${heading}</h1>
        <button type="button" class="btn btn-secondary" data-workspace-refresh ${this.loading ? 'disabled' : ''}>Yenile</button>
      </header>
      ${this.error ? '<p class="card" role="alert">Çalışma kayıtları yüklenemedi. Yenile ile yeniden dene.</p>' : ''}
      ${this.records ? (this.app.isAdmin ? this.renderTeacher() : this.renderStudent())
        : ((this.loading || !this.app.cloudLoaded) ? '<p role="status">Çalışma alanı yükleniyor…</p>' : '')}`;
  }

  renderTeacher() {
    const { students, assignments, tasks, requests } = this.records;
    if (!students.includes(this.studentEmail)) this.studentEmail = '';
    if (!this.projects.some(project => project.projectKey === this.projectKey)) this.projectKey = '';
    const assigned = assignments.some(row => row.email === this.studentEmail && row.projectKey === this.projectKey);
    const project = this.projects.find(row => row.projectKey === this.projectKey);
    const projectName = key => this.projects.find(project => project.projectKey === key)?.title ?? 'Silinmiş proje';
    const reviews = tasks.filter(row => !this.projectKey || row.projectKey === this.projectKey)
      .sort((a, b) => Number(b.status === 'review') - Number(a.status === 'review'));
    const materials = requests.filter(row => !this.projectKey || row.projectKey === this.projectKey)
      .sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
    return `
      <section class="card student-workspace-section">
        <h2>Proje ve görev atama</h2>
        <div class="student-workspace-fields">
          <label>Öğrenci hesabı<select class="form-control" data-workspace-student>
            ${this.option('', 'Öğrenci seç', this.studentEmail)}
            ${students.map(email => this.option(email, email, this.studentEmail)).join('')}
          </select></label>
          <label>Proje<select class="form-control" data-workspace-project>
            ${this.option('', 'Tüm projeler', this.projectKey)}
            ${this.projects.map(project => this.option(project.projectKey, project.title, this.projectKey)).join('')}
          </select></label>
        </div>
        ${!students.length ? '<p>Öğrenci eklemek için Sistem Ayarları → Google hesabı → Ekip erişimi bölümünü kullan.</p>' : ''}
        ${this.studentEmail && this.projectKey ? `
          <form data-workspace-form="assign">
            ${assigned ? '<p>Öğrencinin bu projeye erişimi var.</p>' : ''}
            ${this.button(assigned ? 'Proje erişimini kaldır' : 'Projeyi öğrenciye ata', assigned ? 'remove' : 'assign', assigned ? 'secondary' : 'primary')}
          </form>
          ${assigned ? `
            <form class="student-workspace-form" data-workspace-form="new-task">
              <div class="student-workspace-fields">
                <label>Görev adı<input class="form-control" name="title" required maxlength="140"></label>
                <label>Tür<select class="form-control" name="category">
                  <option value="general">Proje görevi</option><option value="report">Yarışma raporu</option>
                </select></label>
                <label>Teslim tarihi<input class="form-control" name="deadline" type="date"></label>
              </div>
              <label>Görev açıklaması<textarea class="form-control" name="description" rows="2" maxlength="1000"></textarea></label>
              ${this.button('Görevi ata', 'create')}
            </form>` : ''}` : ''}
      </section>
      ${project ? `<div data-project-preparation>${this.preparation(project)}</div>` : ''}
      <section class="card student-workspace-section">
        <h2>Öğrenci görevleri <span class="student-workspace-count">${reviews.filter(row => row.status === 'review').length} inceleme</span></h2>
        ${reviews.map(row => this.renderTask(row, true, projectName(row.projectKey))).join('') || '<p>Atanmış görev yok.</p>'}
      </section>
      <section class="card student-workspace-section">
        <h2>Malzeme ve kit talepleri</h2>
        ${materials.map(row => this.renderRequest(row, true, projectName(row.projectKey))).join('') || '<p>Malzeme veya kit talebi yok.</p>'}
      </section>`;
  }

  renderStudent() {
    if (!this.projects.some(row => row.projectKey === this.projectKey)) this.projectKey = this.projects[0]?.projectKey ?? '';
    const project = this.projects.find(row => row.projectKey === this.projectKey);
    const tasks = this.records.tasks.filter(row => row.projectKey === this.projectKey);
    const requests = this.records.requests.filter(row => row.projectKey === this.projectKey);
    const projectKeys = new Set(this.projects.map(row => row.projectKey));
    const deadlines = this.records.tasks.filter(row => projectKeys.has(row.projectKey) && row.deadline && row.status !== 'done')
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
    return `
      <section class="card student-workspace-section">
        <h2>Projelerim</h2>
        ${project ? `<label>Proje<select class="form-control" data-workspace-project>
          ${this.projects.map(row => this.option(row.projectKey, row.title, this.projectKey)).join('')}
        </select></label>
        <h3>${this.esc(project.title)}</h3>
        <p>${this.esc(project.description)}</p>
        ${Number.isFinite(project.progress) ? `<p>Proje ilerlemesi %${project.progress}</p>` : ''}
        ${project.codeSnippet ? `<details><summary>Proje kodu</summary><pre>${this.esc(project.codeSnippet)}</pre></details>` : ''}
        ${project.assignedComponents?.length ? `<details><summary>Proje malzemeleri</summary><ul>
          ${project.assignedComponents.map(part => `<li>${this.esc(part.name)} · ${this.esc(part.qty)} adet</li>`).join('')}
        </ul></details>` : ''}` : '<p>Öğretmenin bir proje atadığında burada göreceksin.</p>'}
      </section>
      <section class="card student-workspace-section">
        <h2>Yaklaşan Teslimler</h2>
        ${deadlines.length ? `<ul class="student-workspace-list">${deadlines.map(task => `<li>${this.time(task.deadline)}
          <strong>${this.esc(task.title)}</strong><span>${this.esc(this.projects.find(row => row.projectKey === task.projectKey)?.title)}</span>
        </li>`).join('')}</ul>` : '<p>Tarihli açık görev yok.</p>'}
      </section>
      ${project ? `
        <div data-project-preparation>${this.preparation(project)}</div>
        <section class="card student-workspace-section">
          <h2>Görevlerim</h2>
          ${tasks.map(row => this.renderTask(row, false)).join('') || '<p>Bu proje için görev atanmadı.</p>'}
        </section>
        <section class="card student-workspace-section">
          <h2>Malzeme ve kit taleplerim</h2>
          ${this.catalog.length ? this.requestForm() : '<p>Talep edilebilecek malzeme ve kitler yüklendiğinde burada görünecek.</p>'}
          ${requests.map(row => this.renderRequest(row, false)).join('') || '<p>Bu projede henüz talebin yok.</p>'}
        </section>` : ''}`;
  }

  renderTask(row, teacher, projectTitle = '') {
    const states = KovanStudentWorkspace.taskStates;
    const studentCanEdit = !teacher && ['assigned', 'working', 'changes'].includes(row.status);
    const teacherCanReview = teacher && row.status === 'review';
    return `
      <article class="student-workspace-entry">
        <div class="student-workspace-entry-title"><strong>${this.esc(row.title)}</strong><span data-state="${row.status}">${states[row.status]}</span></div>
        ${teacher ? `<p>${this.esc(projectTitle)} · ${this.esc(row.email)}</p>` : ''}
        ${row.deadline ? `<p>Teslim ${this.time(row.deadline)}</p>` : ''}
        ${row.description ? `<p>${this.esc(row.description)}</p>` : ''}
        ${row.note && !studentCanEdit ? `<p><strong>İlerleme notu</strong> ${this.esc(row.note)}</p>` : ''}
        ${row.feedback ? `<p><strong>Öğretmen geri bildirimi</strong> ${this.esc(row.feedback)}</p>` : ''}
        ${studentCanEdit || teacherCanReview ? `
          <form class="student-workspace-form" data-workspace-form="task" data-record="${this.esc(row.id)}" data-project="${this.esc(row.projectKey)}" data-student="${this.esc(row.email)}">
            <label>${teacher ? 'Geri bildirim' : 'İlerleme notu'}
              <textarea class="form-control" name="note" rows="2" maxlength="1000" placeholder="Yalnızca robotik çalışmasıyla ilgili bilgi yaz.">${studentCanEdit ? this.esc(row.note) : ''}</textarea>
            </label>
            <div class="inline-actions">
              ${teacher ? this.button('Tamamlandı olarak onayla', 'done') + this.button('Düzeltme iste', 'changes', 'secondary')
                : this.button('İncelemeye gönder', 'review') + this.button('İlerlemeyi kaydet', 'working', 'secondary')}
            </div>
          </form>` : ''}
      </article>`;
  }

  requestForm() {
    return `<form class="student-workspace-form" data-workspace-form="new-request">
      <div class="student-workspace-fields">
        <label>Malzeme veya kit<select class="form-control" name="item" required>
          <option value="">Seç</option>
          ${[['inventory', 'Malzemeler'], ['materialKits', 'Hazır kitler']].map(([kind, label]) =>
            `<optgroup label="${label}">${this.catalog.filter(item => item.kind === kind)
              .map(item => this.option(`${kind}/${item.key}`, item.name)).join('')}</optgroup>`).join('')}
        </select></label>
        <label>Adet<input class="form-control" name="qty" type="number" min="1" max="999" value="1" required></label>
      </div>
      <label>Talep notu<textarea class="form-control" name="note" rows="2" maxlength="500" placeholder="Malzemenin çalışmada nasıl kullanılacağını yaz."></textarea></label>
      ${this.button('Talebi gönder', 'create')}
    </form>`;
  }

  renderRequest(row, teacher, projectTitle = '') {
    const states = KovanStudentWorkspace.requestStates;
    const availableActions = {
      pending: [['Onayla', 'approved'], ['Reddet', 'denied']],
      approved: [['Teslimi kaydet', 'issued'], ['İptal et', 'denied']],
      issued: [['İadeyi kaydet', 'returned']]
    };
    const actions = teacher ? availableActions[row.status] ?? [] : [];
    const currentItem = this.catalog.find(item => item.key === row.itemKey && item.kind === row.kind);
    const itemChanged = !currentItem || currentItem.name !== row.itemLabel;
    const project = this.projects.find(item => item.projectKey === row.projectKey);
    return `
      <article class="student-workspace-entry">
        <div class="student-workspace-entry-title"><strong>${this.esc(row.itemLabel)} · ${row.qty} adet</strong>
          <span data-state="${row.status}">${states[row.status]}</span></div>
        <p>${row.kind === 'materialKits' ? 'Hazır kit' : 'Malzeme'}${teacher ? ` · ${this.esc(projectTitle)} · ${this.esc(row.email)}` : ''}</p>
        ${row.note ? `<p>${this.esc(row.note)}</p>` : ''}
        ${row.feedback ? `<p><strong>Öğretmen notu</strong> ${this.esc(row.feedback)}</p>` : ''}
        ${teacher && actions.length ? `
          <p>${itemChanged ? 'Katalog kaydı değişti. Teslimden önce kaydı doğrula. ' : ''}Stok tahsisi ve iade işlemleri Malzeme Dolabı’ndan yapılır.</p>
          ${project ? `<button type="button" class="btn btn-sm btn-secondary"
            data-material-project="${this.esc(project.id)}">Proje malzemelerini aç</button>` : ''}
          <form class="student-workspace-form" data-workspace-form="request" data-record="${this.esc(row.id)}" data-project="${this.esc(row.projectKey)}" data-student="${this.esc(row.email)}">
            <label>İşlem notu<textarea class="form-control" name="note" rows="2" maxlength="500">${this.esc(row.feedback)}</textarea></label>
            <div class="inline-actions">${actions.map(([label, status], index) =>
              this.button(label, status, index ? 'secondary' : 'primary')).join('')}</div>
          </form>` : ''}
      </article>`;
  }

  renderPreparation() {
    const project = this.projects.find(row => row.projectKey === this.projectKey);
    const panel = this.container.querySelector('[data-project-preparation]');
    if (project && panel) panel.innerHTML = this.preparation(project);
  }

  preparation(project) {
    const competitions = this.app.data.competitions;
    const tracked = KovanData.projectEvents(project, competitions).map(event => ({
      ...event, entry: competitions.find(row => row.id === event.competitionId)
    }));
    const official = KovanCalendar.forProject(tracked.map(event => event.id));
    const projectKey = project.projectKey ?? this.projects.find(row => row.id === project.id)?.projectKey;
    const reports = projectKey ? this.records?.tasks.filter(row => row.projectKey === projectKey && row.category === 'report') ?? [] : [];
    if (!tracked.length && !official.length) return '';
    return `
      <section class="card student-workspace-section">
        <h2>Yarışma Hazırlığı</h2>
        ${reports.length ? `<h3>Rapor görevleri</h3>
          <ul class="student-workspace-list">${reports.map(row => `
            <li>${this.time(row.deadline)}<strong>${this.esc(row.title)}</strong>
              ${this.app.isAdmin ? `<span>${this.esc(row.email)}</span>` : ''}
              <span>${KovanStudentWorkspace.taskStates[row.status]}</span></li>`).join('')}</ul>` : ''}
        ${tracked.map(({ title, entry }) => `
          <article class="student-workspace-entry">
            <h3>${this.esc(title)}</h3>
            ${entry?.date ? `<p>Yarışma ${this.time(entry.date)}</p>` : ''}
            ${entry?.reportDeadline ? `<p>Rapor son teslimi ${this.time(entry.reportDeadline)}</p>` : ''}
            ${entry?.checklist?.length ? `<ul class="student-workspace-list">${entry.checklist.map(item => `
              <li><strong>${this.esc(item.text)}</strong><span>${item.done ? 'Tamamlandı' : 'Bekliyor'}</span>${this.time(item.date)}</li>`).join('')}</ul>` : ''}
          </article>`).join('')}
        ${official.map(program => `
          <article class="student-workspace-entry">
            <h3><strong>${this.esc(program.label)}</strong></h3>
            ${program.changes.map(change => `<p class="student-calendar-change">
              <strong>${change.previous ? 'Tarih güncellendi' : 'Yeni takvim kaydı'}</strong> ${this.esc(change.title)}
              · ${change.previous ? `<s>${this.dateRange(change.previousStart, change.previous, change.previousTime)}</s> → ` : ''}
              ${this.dateRange(change.start, change.date, change.time)}
            </p>`).join('')}
            <ul class="student-workspace-list">${program.entries.map(item => `
              <li>${this.time(item.date)}<strong>${this.esc(item.title)}</strong>${item.competition ? `<span>${this.esc(item.competition)}</span>` : ''}</li>`).join('')}</ul>
            <div class="inline-actions">${program.conditions.slice(0, 5).map(([label, url]) =>
              /^https:\/\//.test(url) ? `<a class="calendar-source calendar-document" href="${this.esc(url)}" target="_blank" rel="noopener noreferrer">${this.esc(label)} ↗</a>` : '').join('')}</div>
          </article>`).join('')}
      </section>`;
  }

  async submit(event) {
    const form = event.target;
    const type = form.dataset.workspaceForm;
    if (!type) return;
    event.preventDefault();
    if (this.busy || !this.allowed || !event.submitter) return;
    const version = this.version;
    const fields = new FormData(form);
    const action = event.submitter.value;
    const controls = [...form.querySelectorAll('button')];
    this.busy = true;
    controls.forEach(button => { button.disabled = true; });
    try {
      await this.applyAction(type, action, fields, form.dataset);
      if (version !== this.version) return;
      this.app.showToast('İşlem kaydedildi.', 'success');
      this.busy = false;
      await this.refresh();
    } catch (error) {
      if (version !== this.version) return;
      const messages = {
        'kovan/required-note': 'Bu işlem için kısa bir not yaz.',
        'kovan/form': 'Formdaki alanları kontrol et.',
        'kovan/conflict': 'Kayıt değişti. Yenile düğmesiyle güncel durumu aç.'
      };
      this.app.showToast(messages[error.message] ?? 'İşlem kaydedilemedi. Erişimi ve bağlantıyı kontrol et.', 'warning');
    } finally {
      if (version === this.version) {
        this.busy = false;
        controls.forEach(button => { button.disabled = false; });
      }
    }
  }

  async applyAction(type, action, fields, target) {
    const cloud = this.app.cloud;
    const note = (fields.get('note') ?? '').trim();
    if (type === 'assign') return cloud.assignStudentProject(this.studentEmail, this.projectKey, action === 'assign');
    if (type === 'new-task') {
      const title = fields.get('title').trim();
      if (!title) throw new Error('kovan/form');
      return cloud.createStudentTask(this.studentEmail, this.projectKey, {
        title, description: fields.get('description').trim(), deadline: fields.get('deadline'),
        category: fields.get('category')
      });
    }
    if (type === 'new-request') {
      const [kind, itemKey] = fields.get('item').split('/');
      const item = this.catalog.find(entry => entry.kind === kind && entry.key === itemKey);
      const qty = Number(fields.get('qty'));
      if (!item || !Number.isInteger(qty) || qty < 1 || qty > 999) throw new Error('kovan/form');
      return cloud.createMaterialRequest(this.projectKey, { kind, itemKey, itemLabel: item.name, qty, note });
    }
    const records = type === 'task' ? this.records.tasks : this.records.requests;
    const record = records.find(row => row.id === target.record && row.projectKey === target.project && row.email === target.student);
    if (!record) throw new Error('kovan/conflict');
    if (['review', 'changes'].includes(action) && !note) throw new Error('kovan/required-note');
    return cloud.updateStudentWork(type, record, {
      status: action, [this.app.isAdmin ? 'feedback' : 'note']: note
    });
  }
}
