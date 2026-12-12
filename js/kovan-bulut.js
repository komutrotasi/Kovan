(() => {
  const config = window.KovanFirebaseConfig;
  if (!config) return;

  const SDK_URL = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const studentNoticeVersion = 'ogrenci-v1';
  const studentRegistrationEnabled = window.KovanStudentRegistrationEnabled === true;
  const teamLists = ['projects', 'inventory', 'competitions'];
  const roles = ['viewer', 'admin', 'owner'];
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

  async function watch(onAccess, onRevision, onError, onSignInError) {
    const { auth, authSdk, store, root } = await connect();
    await authSdk.getRedirectResult(auth).catch(onSignInError);
    let stopRole;
    let stopRegistration;
    let stopRevision;
    authSdk.onAuthStateChanged(auth, user => {
      stopRole?.();
      stopRegistration?.();
      stopRevision?.();
      stopRole = undefined;
      stopRegistration = undefined;
      stopRevision = undefined;
      const verified = Boolean(user?.email && user.emailVerified);
      onAccess(user, null, verified);
      if (!verified) return;
      const accessError = () => onAccess(user, null, false, null, true);
      stopRole = store.onSnapshot(store.doc(root, 'uyeler', user.email.toLowerCase()), { includeMetadataChanges: true }, snap => {
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        stopRegistration?.();
        stopRevision?.();
        stopRegistration = undefined;
        stopRevision = undefined;
        const role = snap.data()?.role;
        if (roles.includes(role)) {
          onAccess(user, role, false);
          stopRevision = store.onSnapshot(root, { includeMetadataChanges: true }, info => {
            if (!info.metadata.fromCache && !info.metadata.hasPendingWrites) onRevision();
          }, accessError);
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

  async function reviewStudentRegistration(uid, approved) {
    const { store, db, root } = await connect();
    const ref = store.doc(root, 'ogrenciKayitlari', uid);
    return store.runTransaction(db, async transaction => {
      const registration = await transaction.get(ref);
      if (!registration.exists()) return false;
      if (approved) {
        const application = registration.data();
        if (!application.noticeVersion) throw new Error('kovan/student-form');
        const member = store.doc(root, 'uyeler', application.email);
        const membership = await transaction.get(member);
        if (!roles.includes(membership.data()?.role)) transaction.set(member, { role: 'viewer' });
      }
      transaction.delete(ref);
      return true;
    });
  }

  function collectionsFor(role) {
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
    if (!/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(email) || !['viewer', 'admin', null].includes(role)) {
      throw new Error('kovan/member');
    }
    const ref = store.doc(root, 'uyeler', email.toLowerCase());
    if (role) await store.setDoc(ref, { role });
    else await store.deleteDoc(ref);
  }

  window.KovanCloud = {
    signIn, signOut, watch, load, save, listMembers, setMember,
    studentRegistrationEnabled, isStudentGmail, registerStudent, listStudentRegistrations, reviewStudentRegistration
  };
})();
