(() => {
  const config = window.KovanFirebaseConfig;
  if (!config) return;

  const SDK_URL = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const schoolAccessReady = window.KovanSchoolAccessReady === true;
  const schoolTeamLimit = 10;
  const teamLists = ['projects', 'inventory', 'competitions'];
  const studentLists = ['inventory', 'competitions', 'materialKits'];
  const roles = ['student', 'viewer', 'admin', 'owner'];
  const assignmentsCollection = 'kovanOgrenciAtamalari';
  const tasksCollection = 'kovanOgrenciGorevleri';
  const requestsCollection = 'kovanMalzemeTalepleri';
  const encoder = new TextEncoder();

  let connection;
  function connect() {
    if (!connection) {
      connection = Promise.all([
        import(SDK_URL + 'firebase-app.js'),
        import(SDK_URL + 'firebase-auth.js'),
        import(SDK_URL + 'firebase-firestore.js')
      ]).then(async ([appSdk, authSdk, store]) => {
        const app = appSdk.initializeApp(config, 'kovan');
        const auth = authSdk.initializeAuth(app, {
          persistence: authSdk.browserSessionPersistence,
          popupRedirectResolver: authSdk.browserPopupRedirectResolver
        });
        auth.languageCode = 'tr';
        const db = store.initializeFirestore(app, { localCache: store.memoryLocalCache() });
        await auth.authStateReady();
        return { auth, authSdk, store, db, root: store.doc(db, 'kovan', 'atolye') };
      });
    }
    return connection;
  }

  async function signIn() {
    const { auth, authSdk } = await connect();
    const provider = new authSdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await authSdk.signInWithRedirect(auth, provider);
  }

  async function signOut() {
    const { auth, authSdk } = await connect();
    await authSdk.signOut(auth);
  }

  async function watch(onAccess, onRevision, onError, onSignInError, onStudentAssignments) {
    const { auth, authSdk, store, root } = await connect();
    await authSdk.getRedirectResult(auth).catch(onSignInError);
    let stopAccount = () => {};
    authSdk.onAuthStateChanged(auth, user => {
      stopAccount();
      stopAccount = () => {};
      const verified = Boolean(user?.email && user.emailVerified);
      onAccess(user, null, verified);
      if (!verified) return;

      const email = user.email.toLowerCase();
      let account;
      let policy;
      let activeRole;
      let stopRevision;
      let stopAssignments;
      const accessError = () => {
        stopRevision?.();
        stopAssignments?.();
        activeRole = undefined;
        onAccess(user, null, false, true);
      };
      const listen = (ref, next) => store.onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) next(snapshot);
      }, accessError);
      function updateRole() {
        if (account === undefined || policy === undefined) return;
        const candidate = account?.role;
        const role = candidate === 'owner' || (policy && account?.school && roles.includes(candidate)) ? candidate : null;
        if (role === activeRole) return;
        activeRole = role;
        stopRevision?.();
        stopAssignments?.();
        onAccess(user, role, false);
        if (!role) return;
        stopRevision = listen(root, onRevision);
        if (role === 'student') {
          const assignments = store.collection(root, 'ogrenciAlanlari', email, assignmentsCollection);
          stopAssignments = listen(assignments, snapshot => onStudentAssignments(snapshot.docs.map(doc => doc.id)));
        }
      }
      const stopRole = listen(store.doc(root, 'uyeler', email), snapshot => {
        account = snapshot.data() ?? null;
        updateRole();
      });
      const stopPolicy = schoolAccessReady ? listen(store.doc(root, 'ogrenciAyarlar', 'okul'), snapshot => {
        policy = snapshot.data()?.enabled === true;
        updateRole();
      }) : () => {};
      if (!schoolAccessReady) policy = false;
      stopAccount = () => {
        stopRole();
        stopPolicy();
        stopRevision?.();
        stopAssignments?.();
      };
    }, onError);
  }

  function collectionsFor(role) {
    if (role === 'student') return studentLists;
    return role === 'viewer' ? teamLists : Object.keys(KovanData.empty());
  }

  async function load(role) {
    const { store, root } = await connect();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const current = (await store.getDocFromServer(root)).data();
      const snapshot = { data: KovanData.empty(), revision: current?.revision ?? 0, initialized: current?.initialized === true };
      if (!snapshot.initialized) return snapshot;

      const results = await Promise.all(collectionsFor(role).map(async kind => {
        const rows = await store.getDocsFromServer(store.collection(root, 'veri', kind, 'kayitlar'));
        const records = rows.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return [kind, records.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))];
      }));
      const latest = (await store.getDocFromServer(root)).data();
      if (latest?.revision !== snapshot.revision) continue;

      for (const [kind, records] of results) {
        snapshot.data[kind] = records.map(record => {
          const row = JSON.parse(record.payload);
          if (kind === 'stockMovements' && record.recordedAt) {
            row.at = record.recordedAt.toDate().toISOString();
            row.operator = record.actor;
          }
          return row;
        });
      }
      return snapshot;
    }
    throw new Error('kovan/conflict');
  }

  async function rowId(kind, row, position) {
    if (kind === 'stockMovements') return String(position);
    const source = typeof row.id === 'string' && row.id ? `id/${row.id}` : `row/${position}`;
    const hash = await crypto.subtle.digest('SHA-256', encoder.encode(source));
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function mapRows(kind, rows) {
    const entries = await Promise.all(rows.map(async (row, position) => [
      await rowId(kind, row, position), { payload: JSON.stringify(row), position }
    ]));
    const result = new Map(entries);
    if (result.size !== rows.length) throw new Error('kovan/duplicate-id');
    return result;
  }

  async function save(snapshot, data) {
    const { auth, store, db, root } = await connect();
    const user = auth.currentUser;
    if (!user?.email) throw new Error('kovan/no-user');

    const changes = [];
    for (const kind of Object.keys(KovanData.empty())) {
      const previousRows = snapshot.data[kind];
      const nextRows = data[kind];
      if (kind === 'stockMovements') {
        if (nextRows.length < previousRows.length ||
            previousRows.some((row, index) => JSON.stringify(row) !== JSON.stringify(nextRows[index]))) {
          throw new Error('kovan/history');
        }
        for (let position = previousRows.length; position < nextRows.length; position += 1) {
          const { operator, ...row } = nextRows[position];
          changes.push({ kind, id: String(position), next: { payload: JSON.stringify(row), position } });
        }
        continue;
      }
      if (JSON.stringify(previousRows) === JSON.stringify(nextRows)) continue;
      const [previous, next] = await Promise.all([mapRows(kind, previousRows), mapRows(kind, nextRows)]);
      for (const [id, row] of next) {
        const existing = previous.get(id);
        if (existing?.payload !== row.payload || existing.position !== row.position) changes.push({ kind, id, next: row });
      }
      for (const id of previous.keys()) {
        if (!next.has(id)) changes.push({ kind, id });
      }
    }

    const sizes = changes.map(change => encoder.encode(change.next?.payload ?? '').length);
    if (changes.length >= 500 || sizes.some(size => size > 900000) || sizes.reduce((total, size) => total + size, 0) > 8000000) {
      throw new Error('kovan/size');
    }
    if (!changes.length && snapshot.initialized) return snapshot.revision;

    return store.runTransaction(db, async transaction => {
      const latest = await transaction.get(root);
      if ((latest.data()?.revision ?? 0) !== snapshot.revision) throw new Error('kovan/conflict');
      if (auth.currentUser?.uid !== user.uid) throw new Error('kovan/no-user');
      for (const { kind, id, next } of changes) {
        const ref = store.doc(root, 'veri', kind, 'kayitlar', id);
        if (!next) transaction.delete(ref);
        else if (kind !== 'stockMovements') transaction.set(ref, next);
        else if (!snapshot.initialized) transaction.set(ref, next);
        else transaction.set(ref, { ...next, recordedAt: store.serverTimestamp(), actor: user.email.toLowerCase() });
      }
      const revision = snapshot.revision + 1;
      transaction.set(root, { revision, initialized: true });
      return revision;
    });
  }

  function schoolEmail(email) {
    const value = String(email ?? '').trim().toLowerCase();
    if (!/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(value) || value.length > 254) throw new Error('kovan/member');
    return value;
  }

  async function schoolTeamStatus() {
    const { store, root } = await connect();
    const [policy, roster, accounts] = await Promise.all([
      store.getDocFromServer(store.doc(root, 'ogrenciAyarlar', 'okul')),
      store.getDocFromServer(store.doc(root, 'ogrenciAyarlar', 'ekip')),
      store.getDocsFromServer(store.collection(root, 'uyeler'))
    ]);
    const emails = roster.data()?.emails ?? [];
    return {
      open: schoolAccessReady && policy.data()?.enabled === true,
      count: emails.length,
      members: accounts.docs.map(doc => ({
        email: doc.id, role: doc.data().role, school: doc.data().school === true && emails.includes(doc.id)
      }))
    };
  }

  async function setMember(value, role, erase = false) {
    const email = schoolEmail(value);
    const { store, db, root } = await connect();
    if (!['student', 'viewer', 'admin', null].includes(role)) throw new Error('kovan/member');
    if (role && !schoolAccessReady) throw new Error('kovan/school-closed');
    const ref = store.doc(root, 'uyeler', email);
    const roster = store.doc(root, 'ogrenciAyarlar', 'ekip');
    const policy = store.doc(root, 'ogrenciAyarlar', 'okul');
    const erasure = store.doc(root, 'okulSilmeBekleyen', email);
    const reference = erase ? crypto.randomUUID() : '';

    return store.runTransaction(db, async transaction => {
      const [current, team, approval, pending] = await Promise.all([
        transaction.get(ref), transaction.get(roster), transaction.get(policy), transaction.get(erasure)
      ]);
      if (current.data()?.role === 'owner') throw new Error('kovan/member');
      const emails = new Set(team.data()?.emails ?? []);
      if (role) {
        if (pending.exists()) throw new Error('kovan/erasure-active');
        if (approval.data()?.enabled !== true) throw new Error('kovan/school-closed');
        emails.add(email);
        if (emails.size > schoolTeamLimit) throw new Error('kovan/team-limit');
        transaction.set(roster, { emails: [...emails].sort() });
        transaction.set(ref, { role, school: true });
      } else {
        if (emails.delete(email)) transaction.set(roster, { emails: [...emails] });
        if (current.exists()) transaction.delete(ref);
        if (erase && !pending.exists()) transaction.set(erasure, { reference, startedAt: store.serverTimestamp() });
      }
      return erase ? pending.data()?.reference ?? reference : null;
    });
  }

  async function personalSchoolRecords(value) {
    const email = schoolEmail(value);
    const { store, db, root } = await connect();
    const [membership, applications, assignments, tasks, requests] = await Promise.all([
      store.getDocFromServer(store.doc(root, 'uyeler', email)),
      store.getDocsFromServer(store.query(store.collection(root, 'ogrenciKayitlari'), store.where('email', '==', email))),
      store.getDocsFromServer(store.collection(root, 'ogrenciAlanlari', email, assignmentsCollection)),
      ...[tasksCollection, requestsCollection].map(kind => store.getDocsFromServer(store.collectionGroup(db, kind)))
    ]);
    const owned = docs => docs.filter(doc => readWork(doc).email === email);
    return { email, membership, applications: applications.docs, assignments: assignments.docs,
      tasks: owned(tasks.docs), requests: owned(requests.docs) };
  }

  async function exportPersonalSchoolRecords(email) {
    const { membership, ...records } = await personalSchoolRecords(email);
    const serialize = (docs, work = false) => docs.map(doc => ({
      id: doc.id, ...doc.data(),
      ...(work ? { projectKey: doc.ref.parent.parent.id } : {})
    }));
    return {
      email: records.email, membership: membership.data() ?? null,
      applications: serialize(records.applications), assignments: serialize(records.assignments),
      tasks: serialize(records.tasks, true), requests: serialize(records.requests, true)
    };
  }

  async function erasePersonalSchoolRecords(value) {
    const email = schoolEmail(value);
    const reference = await setMember(email, null, true);
    const records = await personalSchoolRecords(email);
    const { store, db, root } = await connect();
    const pending = store.doc(root, 'okulSilmeBekleyen', email);
    const docs = [...records.tasks, ...records.requests, ...records.applications, ...records.assignments];
    for (let start = 0; start < docs.length; start += 400) {
      const group = docs.slice(start, start + 400);
      await store.runTransaction(db, async transaction => {
        if ((await transaction.get(pending)).data()?.reference !== reference) return;
        group.forEach(record => transaction.delete(record.ref));
      });
    }
    return store.runTransaction(db, async transaction => {
      const current = (await transaction.get(pending)).data();
      if (current?.reference !== reference) return null;
      transaction.set(store.doc(root, 'okulSilmeIslemleri', current.reference), {
        startedAt: current.startedAt, completedAt: store.serverTimestamp()
      });
      transaction.delete(pending);
      return current.reference;
    });
  }

  function projectAssignment(store, root, email, projectKey) {
    return store.doc(root, 'ogrenciAlanlari', email, assignmentsCollection, projectKey);
  }

  function readAssignment(ref) {
    return { email: ref.parent.parent.id, projectKey: ref.id };
  }

  function readWork(doc) {
    return { ...doc.data(), id: doc.id, ...readAssignment(doc.ref.parent.parent) };
  }

  async function loadStudentWorkspace(admin) {
    const { auth, store, db, root } = await connect();
    const email = auth.currentUser?.email?.toLowerCase();
    if (!email) throw new Error('kovan/no-user');
    const read = async (ref, convert) => (await store.getDocsFromServer(ref)).docs.map(convert);
    if (admin) {
      const [students, assignments, tasks, requests] = await Promise.all([
        read(store.query(store.collection(root, 'uyeler'), store.where('role', '==', 'student'), store.where('school', '==', true)), doc => doc.id),
        read(store.collectionGroup(db, assignmentsCollection), doc => readAssignment(doc.ref)),
        read(store.collectionGroup(db, tasksCollection), readWork),
        read(store.collectionGroup(db, requestsCollection), readWork)
      ]);
      return { students: students.sort(), assignments, tasks, requests, projects: [] };
    }
    const assignments = await read(store.collection(root, 'ogrenciAlanlari', email, assignmentsCollection), doc => readAssignment(doc.ref));
    const rows = await Promise.all(assignments.map(async ({ projectKey }) => {
      const project = await store.getDocFromServer(store.doc(root, 'veri', 'projects', 'kayitlar', projectKey));
      if (!project.exists()) return null;
      const assignment = projectAssignment(store, root, email, projectKey);
      const [tasks, requests] = await Promise.all([
        read(store.collection(assignment, tasksCollection), readWork),
        read(store.collection(assignment, requestsCollection), readWork)
      ]);
      return { project: { ...JSON.parse(project.data().payload), projectKey }, tasks, requests };
    }));
    const active = rows.filter(Boolean);
    return {
      assignments, students: [], projects: active.map(row => row.project),
      tasks: active.flatMap(row => row.tasks), requests: active.flatMap(row => row.requests)
    };
  }

  async function assignStudentProject(email, projectKey, active) {
    const { store, db, root } = await connect();
    const ref = projectAssignment(store, root, email, projectKey);
    if (!active) {
      await store.deleteDoc(ref);
      return;
    }
    await store.runTransaction(db, async transaction => {
      if (!(await transaction.get(ref)).exists()) transaction.set(ref, { createdAt: store.serverTimestamp() });
    });
  }

  async function createStudentTask(email, projectKey, fields) {
    const { store, root } = await connect();
    await store.addDoc(store.collection(projectAssignment(store, root, email, projectKey), tasksCollection), {
      ...fields, status: 'assigned', note: '', feedback: '', updatedAt: store.serverTimestamp()
    });
  }

  async function createMaterialRequest(projectKey, fields) {
    const { auth, store, root } = await connect();
    const email = auth.currentUser?.email?.toLowerCase();
    if (!email) throw new Error('kovan/no-user');
    await store.addDoc(store.collection(projectAssignment(store, root, email, projectKey), requestsCollection), {
      ...fields, status: 'pending', feedback: '', updatedAt: store.serverTimestamp()
    });
  }

  async function updateStudentWork(kind, record, changes) {
    const { auth, store, db, root } = await connect();
    const user = auth.currentUser;
    const collection = kind === 'task' ? tasksCollection : requestsCollection;
    const ref = store.doc(projectAssignment(store, root, record.email, record.projectKey), collection, record.id);
    await store.runTransaction(db, async transaction => {
      const current = (await transaction.get(ref)).data();
      if (auth.currentUser?.uid !== user?.uid) throw new Error('kovan/no-user');
      if (!current || current.status !== record.status || !current.updatedAt?.isEqual(record.updatedAt)) {
        throw new Error('kovan/conflict');
      }
      transaction.update(ref, { ...changes, updatedAt: store.serverTimestamp() });
    });
  }

  window.KovanCloud = {
    signIn, signOut, watch, load, save, schoolTeamStatus, setMember, schoolAccessReady,
    exportPersonalSchoolRecords, erasePersonalSchoolRecords,
    loadStudentWorkspace, assignStudentProject, createStudentTask, createMaterialRequest, updateStudentWork, rowId
  };
})();
