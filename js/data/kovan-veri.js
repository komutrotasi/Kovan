const KovanData = (() => {
  const key = 'kovan';
  const workbook = typeof KovanWorkbook === 'undefined' ? null : KovanWorkbook;
  const workbookUsage = typeof KovanWorkbookUsage === 'undefined' ? {} : KovanWorkbookUsage;
  // Önceki sürümlerin değişmemiş örnek satırlarını tanımak için parmak izleri.
  const demoFingerprints = {
    competitions: ["4517c91061951240","5c4e7b8f6958836e","c72c0d5ce6bc7ba4","946e6030504393ee","2b7932899693bf49","1260932abf10aec5"],
    projects: ["6ac7e9dd709e391e","68e86986f158183d","ef318b45b504f7ff","7cb1981aa3f7ec4e","9de9455dabd4945e","4f1ca510307e354e","1f5929dca96d1041","86b0721aff74acff"],
    tasks: ["ed5f02f4f1648415","45feda756391debc","e5eb65cb7c1e6a91","4bbf02e2552c7458"],
    inventory: ["5bae53777705fb0c","420ceb0b8e64fab3","c29ddf9ccb209406","f8e341ca1f03c98b"],
    students: ["6d5ac76c40ac6562","b3ee29085c7a4eb","458840cd2b0cf9bf","cd7c027088449d40","81f042961bde2d80","77f21d95a6a1244d","1b5c18e92bb5b9c9","611bffb7cd5b16d9"],
    troubleshootList: ["97bc6981fd8347cb","5b0418693329f394","bada03ef27a7627f","d91bf67db5415098","87a3c44cbb28ea8f","65a59a9b0fb72ffc","229ea2dbe983abbc"],
    purchaseList: ["a7797a4c336c53d8","44bace8efaf8f399","4e930067e2e1ba92","f50ff2e20a266f9b","9891e4c2a4064e60","df9f59735717a8c5","7cf51771a88ced0f","5ecb8473f2bb7523","b6226db90709750a","49e04962e2acb9ba"],
    testRuns: ["5fab6ef4e765c52d","e96c3934210469e4","e3670a24cd4805df","f4e25b5780b44d8d"],
    travelBagChecklist: ["50a3c4839b184ca9","bc18a78c7b5b05ca","8516becb254abdee","60c5a30d41894f89","5cb47d96113326f9","8cff3795bb40d52a","c8c46a753c558679","2a510e6ba5fab95b","e2fc12a7f6592b55","4237ccfc9dccb732","8e76461b5a04f3da","ca056a08aedde39a","d4ac8475c0af3e12","59bf4aea6b434966","3487a41985358cd7","fa85462f6054d0ea","a5894587c54ff872","7243e2c4e308e72e","2400c7771cf7487b"],
  };
  const exhibition = 'program:yil-sonu-sergisi';
  const exhibitionProjects = new Set(['kovan-xlsx-proje-1', 'kovan-xlsx-proje-2']);
  const projectPrograms = [
    { id: exhibition, title: 'Yıl Sonu Sergisi' },
    { id: 'program:teknosel-ortaokul', title: 'TEKNO-SEL · Ortaokul' },
    { id: 'program:teknosel-lise', title: 'TEKNO-SEL · Lise' },
    { id: 'program:meb-robot', title: 'MEB Robot' },
    { id: 'program:teknofest', title: 'TEKNOFEST' },
    { id: 'program:robokaratay-ortaokul', title: 'RoboKaratay · Ortaokul' },
    { id: 'program:robokaratay-lise', title: 'RoboKaratay · Lise' },
    { id: 'program:tubitak-4006', title: 'TÜBİTAK 4006' }
  ];

  function empty() {
    return {
      projects: [], tasks: [], competitions: [], inventory: [], students: [],
      purchaseList: [], troubleshootList: [], testRuns: [], travelBagChecklist: [],
      materialKits: [], stockMovements: []
    };
  }

  function normalize(data) {
    const result = { ...empty(), ...data };
    for (const list of Object.keys(empty())) {
      if (!Array.isArray(result[list])) result[list] = [];
    }
    result.projects = result.projects.map(project => exhibitionProjects.has(project?.id) && !Array.isArray(project.eventIds)
      ? { ...project, eventIds: projectEventIds(project) } : project);
    return result;
  }

  function projectEventOptions(competitions) {
    const tracked = competitions.map(item => ({
      id: `takip:${item.id}`, title: item.title, competitionId: item.id
    }));
    return [...projectPrograms, ...tracked];
  }

  function projectEventIds(project) {
    return Array.isArray(project.eventIds) ? project.eventIds : [
      ...(exhibitionProjects.has(project.id) ? [exhibition] : []),
      ...(project.competitionId ? [`takip:${project.competitionId}`] : [])
    ];
  }

  function projectEvents(project, competitions) {
    const selected = projectEventIds(project);
    return projectEventOptions(competitions).filter(item => selected.includes(item.id));
  }

  function addWorkbook(data) {
    const result = normalize(data);
    if (!workbook) return result;
    for (const list of ['inventory', 'projects']) {
      const ids = new Set(result[list].map(item => item.id));
      const missing = workbook[list].filter(item => !ids.has(item.id));
      result[list] = [...result[list], ...JSON.parse(JSON.stringify(missing))];
    }

    const kitNames = new Set(result.materialKits.map(kit => kit.name));
    const missingKits = workbook.materialKits.filter(kit => !kitNames.has(kit.name));
    result.materialKits = [...result.materialKits, ...JSON.parse(JSON.stringify(missingKits))];
    applyWorkbookUsage(result);
    return result;
  }

  function fingerprint(value) {
    const canonical = JSON.stringify(value, (_, part) => {
      if (!part || typeof part !== 'object' || Array.isArray(part)) return part;
      return Object.fromEntries(Object.keys(part).sort().map(name => [name, part[name]]));
    });
    let hash = 0xcbf29ce484222325n;
    for (const char of canonical) {
      hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0))) * 0x100000001b3n);
    }
    return hash.toString(16);
  }

  function removeDemo(data) {
    const clean = normalize(data);
    for (const [list, fingerprints] of Object.entries(demoFingerprints)) {
      const examples = new Set(fingerprints);
      clean[list] = clean[list].filter(row => !examples.has(fingerprint(row)));
    }
    applyWorkbookUsage(clean);
    return clean;
  }

  function readRecord(raw) {
    try {
      const data = JSON.parse(raw);
      return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
    } catch {
      return null;
    }
  }

  function load(storage) {
    const current = storage.getItem(key);
    if (current !== null) {
      const stored = readRecord(current);
      const data = normalize(stored);
      const exhibitionsAssigned = Array.isArray(stored?.projects)
        && data.projects.some((project, index) => project !== stored.projects[index]);
      if (applyWorkbookUsage(data) || exhibitionsAssigned) storage.setItem(key, JSON.stringify(data));
      return data;
    }

    let previous = null;
    for (let version = 9; version >= 1 && !previous; version--) {
      previous = readRecord(storage.getItem(`atolye_pro_store_v${version}`));
    }

    const data = addWorkbook(removeDemo(previous));
    storage.setItem(key, JSON.stringify(data));
    return data;
  }

  function remaining(item) {
    return Number.isFinite(item.totalStock) ? item.totalStock - (item.usedStock ?? 0) : null;
  }

  function stockBalance(item) {
    return { total: item?.totalStock ?? null, allocated: item?.usedStock ?? 0 };
  }

  function recordStock(data, item, type, qty, before, { project, note, removed } = {}) {
    if (!data) return;
    const after = stockBalance(removed ? null : item);
    (data.stockMovements ??= []).push({
      at: new Date().toISOString(),
      inventoryId: item.id,
      name: item.name,
      model: item.model ?? '',
      unit: item.unit ?? '',
      type,
      qty,
      before,
      after,
      projectId: project?.id ?? '',
      project: project?.title ?? '',
      note: note ?? ''
    });
  }

  function changeStock(data, item, type, qty, note) {
    if (!Number.isSafeInteger(qty) || qty < 0 || (type !== 'sayim' && qty === 0)) return false;
    const before = stockBalance(item);
    if (type !== 'sayim' && (before.total === null || !['giris', 'cikis', 'satinalma'].includes(type))) return false;
    const total = type === 'sayim' ? qty : before.total + (type === 'cikis' ? -qty : qty);
    if (!Number.isSafeInteger(total) || total < before.allocated) return false;
    if (total === before.total) return true;
    item.totalStock = total;
    recordStock(data, item, type, type === 'sayim' ? Math.abs(total - (before.total ?? 0)) : qty, before, { note });
    return true;
  }

  function componentInventories(inventory, component) {
    const ids = component.inventoryIds ?? (component.inventoryId ? [component.inventoryId] : []);
    if (ids.length) return inventory.filter(item => ids.includes(item.id));
    if (component.source || component.inventoryId === null) return [];
    const name = component.name.trim().toLocaleLowerCase('tr-TR');
    const matches = inventory.filter(item => !item.source && item.name.trim().toLocaleLowerCase('tr-TR') === name);
    return matches.length === 1 ? matches : [];
  }

  function inventoryProjectUsage(projects, inventory, inventoryId) {
    return projects.map(project => ({
      project,
      qty: (project.assignedComponents ?? []).reduce((total, part) =>
        componentInventories(inventory, part).some(item => item.id === inventoryId) ? total + part.qty : total, 0)
    })).filter(usage => usage.qty > 0);
  }

  function linkRecordedComponent(inventory, part, ids, data, project) {
    if (!part || componentInventories(inventory, part).length || !Number.isSafeInteger(part.qty) || part.qty < 1) return false;
    const items = ids.map(id => inventory.find(item => item.id === id));
    if (!items.length || items.some(item => !item || (remaining(item) ?? Infinity) < part.qty)) return false;

    delete part.inventoryId;
    delete part.inventoryIds;
    if (ids.length === 1) part.inventoryId = ids[0];
    else part.inventoryIds = ids;
    for (const item of items) {
      const before = stockBalance(item);
      item.usedStock = before.allocated + part.qty;
      recordStock(data, item, 'tahsis', part.qty, before, { project });
    }
    return true;
  }

  function applyWorkbookUsage(data) {
    if (!workbook) return false;
    let changed = false;
    for (const project of data.projects) {
      const source = workbook.projects.find(item => item.id === project.id);
      if (!source) continue;
      for (const part of project.assignedComponents ?? []) {
        if (part.source?.sheet !== 'Kullanımda') continue;
        const original = source.assignedComponents.find(item => item.source.row === part.source.row && item.name === part.name);
        const ids = original && workbookUsage[original.source.row];
        if (ids && linkRecordedComponent(data.inventory, part, [...ids])) changed = true;
      }
    }
    return changed;
  }

  function addComponent(inventory, project, inventoryId, name, qty, data) {
    const selected = inventory.find(item => item.id === inventoryId);
    if (!name || !Number.isSafeInteger(qty) || qty < 1) return false;
    if (inventoryId && (!selected || remaining(selected) === null || remaining(selected) < qty)) return false;

    const parts = project.assignedComponents ??= [];
    const partName = selected?.name ?? name;
    const existing = parts.find(part => !part.source && (
      selected ? part.inventoryId === selected.id
        : !part.inventoryId && part.name.toLowerCase().trim() === partName.toLowerCase().trim()
    ));
    if (existing) existing.qty += qty;
    else parts.push({ name: partName, qty, inventoryId: selected?.id ?? null });

    if (selected) {
      const before = stockBalance(selected);
      selected.usedStock = before.allocated + qty;
      recordStock(data, selected, 'tahsis', qty, before, { project });
    }
    return true;
  }

  function removeComponent(inventory, project, index, data, qty = project.assignedComponents?.[index]?.qty, note) {
    const part = project.assignedComponents?.[index];
    if (!part || !Number.isSafeInteger(qty) || qty < 1 || qty > part.qty) return false;
    for (const item of componentInventories(inventory, part)) {
      const before = stockBalance(item);
      item.usedStock = Math.max(0, before.allocated - qty);
      const returned = before.allocated - item.usedStock;
      if (returned) recordStock(data, item, 'iade', returned, before, { project, note });
    }
    if (qty === part.qty) project.assignedComponents.splice(index, 1);
    else part.qty -= qty;
    return true;
  }

  function consumeComponent(data, project, index, qty, note) {
    const part = project.assignedComponents?.[index];
    if (!part || !Number.isSafeInteger(qty) || qty < 1 || qty > part.qty) return false;
    const items = componentInventories(data.inventory, part);
    if (!items.length || items.some(item => !Number.isFinite(item.totalStock) || item.totalStock < qty || (item.usedStock ?? 0) < qty)) return false;
    for (const item of items) {
      const before = stockBalance(item);
      item.totalStock -= qty;
      item.usedStock -= qty;
      recordStock(data, item, 'sarf', qty, before, { project, note });
    }
    if (qty === part.qty) project.assignedComponents.splice(index, 1);
    else part.qty -= qty;
    return true;
  }

  return {
    key, hasWorkbook: Boolean(workbook), empty, normalize, addWorkbook, removeDemo, load, remaining, componentInventories,
    projectEvents, projectEventOptions,
    inventoryProjectUsage, linkRecordedComponent, addComponent, removeComponent, consumeComponent,
    stockBalance, recordStock, changeStock
  };
})();
