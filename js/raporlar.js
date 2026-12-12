const KovanReports = (() => {
  const number = new Intl.NumberFormat('tr-TR');
  const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
  const date = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' });
  const labels = {
    giris: 'Giriş', cikis: 'Çıkış', sayim: 'Sayım / düzeltme', satinalma: 'Satın alma',
    tahsis: 'Proje tahsisi', iade: 'İade', sarf: 'Sarf', yeni: 'Yeni malzeme', silme: 'Malzeme silindi',
    geri_yukleme: 'Yedekten geri yükleme'
  };

  function escape(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, mark => entities[mark]);
  }

  function quantity(value, unit = '') {
    return Number.isFinite(value) ? [number.format(value), unit].filter(Boolean).join(' ') : '—';
  }

  function table(headers, rows) {
    if (!rows.length) return '<p>Bu raporda kayıt yok.</p>';
    return `<div class="report-table-wrap"><table class="report-table">
      <thead><tr>${headers.map(header => `<th scope="col">${escape(header)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => `<tr>${row.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  }

  function movementTable(entries) {
    return table(['Tarih ve saat', 'Malzeme', 'İşlem', 'Miktar', 'Toplam stok', 'Ayrılmış', 'Proje / Not', 'İşlemi yapan'],
      entries.map(entry => {
        const recordedAt = new Date(entry.at);
        return [
          Number.isFinite(recordedAt.getTime()) ? date.format(recordedAt) : '—',
          [entry.name, entry.model].filter(Boolean).join(' · '),
          labels[entry.type] ?? 'Stok işlemi',
          quantity(entry.qty, entry.unit),
          `${quantity(entry.before?.total)} → ${quantity(entry.after?.total)}`,
          `${quantity(entry.before?.allocated)} → ${quantity(entry.after?.allocated)}`,
          [entry.project, entry.note].filter(Boolean).join(' · '),
          entry.operator || '—'
        ];
      }));
  }

  function projectReport(data, id) {
    const project = data.projects.find(item => item.id === id);
    if (!project) return null;
    const events = KovanData.projectEvents(project, data.competitions);
    const team = data.students.filter(item => project.assignedStudents?.includes(item.id));
    const tasks = data.tasks.filter(item => item.projectId === project.id);
    const statuses = { todo: 'Beklemede', doing: 'Devam ediyor', testing: 'Test', done: 'Tamamlandı' };
    const parts = project.assignedComponents ?? [];
    return {
      title: project.title,
      body: `
        ${project.description ? `<p>${escape(project.description)}</p>` : ''}
        ${events.length ? `<p>Yarışma ve sergiler ${escape(events.map(item => item.title).join(', '))}</p>` : ''}
        ${project.category ? `<p>Proje kategorisi ${escape(project.category)}</p>` : ''}
        ${project.captain ? `<p>Ekip sorumlusu ${escape(project.captain)}</p>` : ''}
        ${Number.isFinite(project.progress) ? `<p>İlerleme %${quantity(project.progress)}</p>` : ''}
        <h3>Ekip</h3>${table(['Ad soyad', 'Görev'], team.map(member => [member.fullName, member.role ?? '—']))}
        <h3>Malzeme listesi</h3>${table(['Malzeme', 'Miktar', 'Envanter bağlantısı'], parts.map(part => [
          part.name, quantity(part.qty, 'adet'),
          KovanData.componentInventories(data.inventory, part).map(item => [item.name, item.model].filter(Boolean).join(' · ')).join(' + ') || '—'
        ]))}
        <h3>Görevler</h3>${table(['Görev', 'Sorumlu', 'Durum', 'Teslim tarihi'],
          tasks.map(task => [task.title, task.assignedTo || '—', statuses[task.status] ?? '—', task.dueDate || '—']))}`
    };
  }

  function render(data, kind, projectId) {
    switch (kind) {
      case 'project':
        return projectReport(data, projectId);
      case 'inventory':
        return {
          title: 'Malzeme Dolabı Envanteri',
          body: table(['Malzeme', 'Model', 'Konum', 'Toplam', 'Ayrılmış', 'Kalan'],
            data.inventory.map(item => [
              item.name, item.model, item.location, quantity(item.totalStock, item.unit),
              quantity(item.usedStock ?? 0, item.unit), quantity(KovanData.remaining(item), item.unit)
            ]))
        };
      case 'purchases':
        return {
          title: 'Satın Alma Listesi',
          body: table(['Malzeme', 'Miktar', 'Birim fiyat', 'Toplam', 'Durum'],
            data.purchaseList.map(item => [
              item.name, quantity(item.qty), Number.isFinite(item.unitPrice) ? money.format(item.unitPrice) : '—',
              Number.isFinite(item.unitPrice) ? money.format(item.unitPrice * item.qty) : '—',
              item.bought ? 'Satın alındı' : 'Bekliyor'
            ]))
        };
      case 'bag':
        return {
          title: 'Yarışma Çantası',
          body: table(['Kategori', 'Malzeme / evrak', 'Durum'],
            data.travelBagChecklist.map(item => [item.category, item.item, item.checked ? 'Hazır' : 'Bekliyor'])) +
            '<p>Kontrol eden ____________________</p><p>Danışman onayı ____________________</p>'
        };
      case 'movements':
        return { title: 'Stok Hareketleri', body: movementTable(data.stockMovements.slice().reverse()) };
      default:
        return null;
    }
  }

  function print(report, workshop) {
    const preview = window.open('', '_blank', 'width=900,height=850');
    if (!preview) return false;
    const printDocument = preview.document;
    printDocument.documentElement.lang = 'tr';
    printDocument.title = report.title;
    const style = printDocument.createElement('style');
    style.textContent = [
      '@page { size:A4; margin:14mm; }',
      'body { margin:0; color:#172033; font:11pt system-ui,sans-serif; }',
      'h1,h2,h3 { break-after:avoid; }',
      'table { width:100%; border-collapse:collapse; }',
      'thead { display:table-header-group; } tr { break-inside:avoid; }',
      'th,td { text-align:left; padding:4pt; border:1px solid #aab2bd; overflow-wrap:anywhere; }'
    ].join('\n');
    printDocument.head.append(style);
    const title = printDocument.createElement('h1');
    title.textContent = report.title;
    const details = printDocument.createElement('p');
    details.textContent = [workshop, date.format(new Date())].filter(Boolean).join(' · ');
    const content = printDocument.createElement('main');
    content.innerHTML = report.body;
    printDocument.body.replaceChildren(title, details, content);
    preview.focus();
    preview.print();
    return true;
  }

  return { render, print, movementTable };
})();
