(() => {
  const config = window.KovanFirebaseConfig;
  if (!config) return;

  const SDK_URL = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const studentNoticeVersion = 'ogrenci-v1';
  const studentRegistrationEnabled = window.KovanStudentRegistrationEnabled === true;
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

  function isStudentGmail(email) {
    return /^[^\s@/]+@gmail\.com$/i.test(email ?? '');
  }

  async function registrationIsOpen() {
    if (!studentRegistrationEnabled) return false;
    const { store, root } = await connect();
    const snapshot = await store.getDocFromServer(store.doc(root, 'ogrenciAyarlar', 'kayit'));
    return snapshot.data()?.enabled === true;
  }

  async function setRegistrationOpen(enabled) {
    const { store, root } = await connect();
    if (!studentRegistrationEnabled) throw new Error('kovan/student-registration-closed');
    await store.setDoc(store.doc(root, 'ogrenciAyarlar', 'kayit'), { enabled });
  }

  async function watch(onAccess, onRevision, onError, onSignInError, onStudentAssignments) {
    const { auth, authSdk, store, root } = await connect();
    await authSdk.getRedirectResult(auth).catch(onSignInError);
    let stopRole;
    let stopRegistration;
    let stopRevision;
    let stopAssignments;
    authSdk.onAuthStateChanged(auth, user => {
      stopRole?.();
      stopRegistration?.();
      stopRevision?.();
      stopAssignments?.();
      stopRole = undefined;
      stopRegistration = undefined;
      stopRevision = undefined;
      stopAssignments = undefined;
      const verified = Boolean(user?.email && user.emailVerified);
      onAccess(user, null, verified);
      if (!verified) return;
      const accessError = () => onAccess(user, null, false, null, true);
      stopRole = store.onSnapshot(store.doc(root, 'uyeler', user.email.toLowerCase()), { includeMetadataChanges: true }, snap => {
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        stopRegistration?.();
        stopRevision?.();
        stopAssignments?.();
        stopRegistration = undefined;
        stopRevision = undefined;
        stopAssignments = undefined;
        const role = snap.data()?.role;
        if (roles.includes(role)) {
          onAccess(user, role, false);
          stopRevision = store.onSnapshot(root, { includeMetadataChanges: true }, info => {
            if (!info.metadata.fromCache && !info.metadata.hasPendingWrites) onRevision();
          }, accessError);
          if (role === 'student') {
            const studentAssignments = store.collection(root, 'ogrenciAlanlari', user.email.toLowerCase(), assignmentsCollection);
            stopAssignments = store.onSnapshot(studentAssignments, { includeMetadataChanges: true }, assignments => {
              if (!assignments.metadata.fromCache && !assignments.metadata.hasPendingWrites) {
                onStudentAssignments(assignments.docs.map(doc => doc.id));
              }
            }, accessError);
          }
        } else if (isStudentGmail(user.email)) {
          onAccess(user, null, true);
          stopRegistration = store.onSnapshot(store.doc(root, 'ogrenciKayitlari', user.uid), { includeMetadataChanges: true }, registration => {
            if (!registration.metadata.fromCache && !registration.metadata.hasPendingWrites) {
              onAccess(user, null, false, registration.data() ?? null);
            }
          }, accessError);
        } else {
          onAccess(user, null, false);
        }
      }, accessError);
    }, onError);
  }

  async function registerStudent(application) {
    if (!studentRegistrationEnabled) throw new Error('kovan/student-registration-closed');
    const fullName = application.fullName.trim();
    const classSection = application.classSection.trim();
    if (fullName.length < 2 || fullName.length > 100 || classSection.length < 2 || classSection.length > 16) {
      throw new Error('kovan/student-form');
    }
    const { auth, store, db, root } = await connect();
    const user = auth.currentUser;
    if (!user?.emailVerified || !isStudentGmail(user.email)) throw new Error('kovan/student-gmail');
    const email = user.email.toLowerCase();
    const member = store.doc(root, 'uyeler', email);
    const ref = store.doc(root, 'ogrenciKayitlari', user.uid);
    return store.runTransaction(db, async transaction => {
      const [registration, membership] = await Promise.all([transaction.get(ref), transaction.get(member)]);
      if (auth.currentUser?.uid !== user.uid) throw new Error('kovan/no-user');
      if (membership.exists()) return null;
      const previous = registration.data();
      if (previous?.noticeVersion) return previous;
      const form = { email, fullName, classSection, noticeVersion: studentNoticeVersion };
      transaction.set(ref, { ...form, createdAt: store.serverTimestamp() });
      return form;
    });
  }

  async function listStudentRegistrations() {
    const { store, root } = await connect();
    const snapshot = await store.getDocsFromServer(store.collection(root, 'ogrenciKayitlari'));
    return snapshot.docs.map(doc => ({ ...doc.data(), uid: doc.id }));
  }

  async function reviewStudentRegistration(uid, approved, projectId) {
    const { store, db, root } = await connect();
    const ref = store.doc(root, 'ogrenciKayitlari', uid);
    const key = projectId ? await rowId('projects', { id: projectId }) : '';
    return store.runTransaction(db, async transaction => {
      const registration = await transaction.get(ref);
      if (!registration.exists()) return false;
      if (approved) {
        const application = registration.data();
        if (!application.noticeVersion) throw new Error('kovan/student-form');
        const member = store.doc(root, 'uyeler', application.email);
        const membership = await transaction.get(member);
        const currentRole = membership.data()?.role;
        const assignment = key ? projectAssignment(store, root, application.email, key) : null;
        const linked = assignment ? await transaction.get(assignment) : null;
        if (!currentRole || currentRole === 'viewer') transaction.set(member, { role: 'student' });
        if (assignment && !linked.exists()) {
          if (currentRole && !['viewer', 'student'].includes(currentRole)) throw new Error('kovan/student-role');
          transaction.set(assignment, { createdAt: store.serverTimestamp() });
        }
      }
      transaction.delete(ref);
      return true;
    });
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

  async function listMembers() {
    const { store, root } = await connect();
    const snapshot = await store.getDocsFromServer(store.collection(root, 'uyeler'));
    return snapshot.docs.map(doc => ({ email: doc.id, role: doc.data().role }));
  }

  async function setMember(email, role) {
    const { store, root } = await connect();
    if (!/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(email) || !['student', 'viewer', 'admin', null].includes(role)
      || (role === 'student' && !isStudentGmail(email))) {
      throw new Error('kovan/member');
    }
    const ref = store.doc(root, 'uyeler', email.toLowerCase());
    if (role) await store.setDoc(ref, { role });
    else await store.deleteDoc(ref);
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
        read(store.query(store.collection(root, 'uyeler'), store.where('role', '==', 'student')), doc => doc.id),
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
    signIn, signOut, watch, load, save, listMembers, setMember,
    studentRegistrationEnabled, registrationIsOpen, setRegistrationOpen,
    isStudentGmail, registerStudent, listStudentRegistrations, reviewStudentRegistration,
    loadStudentWorkspace, assignStudentProject, createStudentTask, createMaterialRequest, updateStudentWork, rowId
  };
})();
