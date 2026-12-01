// @ts-nocheck
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import fs from 'node:fs';

let testEnv: RulesTestEnvironment;

async function setup() {
  testEnv = await initializeTestEnvironment({
    projectId: 'gen-lang-client-0724373122',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });
}

export async function runDirtyDozenSecurityTests() {
  await setup();

  try {
    const aliceUid = 'user_alice_01';
    const bobUid = 'user_bob_02';
    const adminEmail = 'hianoliveiraft@gmail.com';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'profiles', aliceUid), {
        id: aliceUid,
        uid: aliceUid,
        email: 'alice@hospital.br',
        full_name: 'Alice Fisio',
        role: 'user',
        is_approved: true,
        status: 'Disponível',
        created_at: new Date(),
      });
      await setDoc(doc(db, 'profiles', bobUid), {
        id: bobUid,
        uid: bobUid,
        email: 'bob@hospital.br',
        full_name: 'Bob Fisio',
        role: 'user',
        is_approved: true,
        status: 'Disponível',
        created_at: new Date(),
      });
      await setDoc(doc(db, 'icu_care_units', 'posto-a'), {
        id: 'posto-a',
        name: 'Posto A',
        bed_count: 10,
        census_reference_shift: 'Manhã',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });
      await setDoc(doc(db, 'private_messages', 'pm_bob_admin'), {
        id: 'pm_bob_admin',
        sender_id: bobUid,
        recipient_id: 'admin_uid',
        message: 'Confidencial',
        is_read: false,
        created_at: new Date(),
      });
      await setDoc(doc(db, 'user_tasks', 'task_for_alice'), {
        id: 'task_for_alice',
        sender_id: bobUid,
        sender_name: 'Bob Fisio',
        sender_role: 'user',
        recipient_id: aliceUid,
        message: 'Avaliar leito 02',
        is_read: false,
        created_at: new Date(),
      });
      await setDoc(doc(db, 'icu_indicator_shifts', 'shift_approved_01'), {
        id: 'shift_approved_01',
        professional_id: aliceUid,
        professional_name: 'Alice Fisio',
        unit_id: 'posto-a',
        unit_name: 'Posto A',
        shift_date: '2026-12-01',
        shift_type: 'Manhã',
        status: 'APROVADO',
        created_at: new Date(),
        updated_at: new Date(),
      });
    });

    const newUserDb = testEnv.authenticatedContext('new_user_99', {
      email: 'new@hospital.br',
      email_verified: true,
    }).firestore();

    const spoofAdminDb = testEnv.authenticatedContext('attacker_99', {
      email: adminEmail,
      email_verified: false,
    }).firestore();

    const aliceDb = testEnv.authenticatedContext(aliceUid, {
      email: 'alice@hospital.br',
      email_verified: true,
    }).firestore();

    // 1. Self-Promotion on Registration
    await assertFails(setDoc(doc(newUserDb, 'profiles', 'new_user_99'), {
      id: 'new_user_99',
      uid: 'new_user_99',
      email: 'new@hospital.br',
      full_name: 'Atacante',
      role: 'admin',
      is_approved: true,
      created_at: serverTimestamp(),
    }));

    // 2. Privilege Escalation via Profile Update
    await assertFails(updateDoc(doc(aliceDb, 'profiles', aliceUid), {
      role: 'admin',
    }));

    // 3. Unverified Email Spoofing
    await assertFails(getDoc(doc(spoofAdminDb, 'profiles', aliceUid)));

    // 4. PII Blanket Read / Scraping
    await assertFails(getDoc(doc(aliceDb, 'profiles', bobUid)));
    await assertFails(getDocs(collection(aliceDb, 'profiles')));

    // 5. Shadow Field Injection on Admission
    await assertFails(setDoc(doc(aliceDb, 'admissions', 'adm_shadow_01'), {
      id: 'adm_shadow_01',
      patient_name: 'Paciente Teste',
      posto: 'A',
      leito: '01',
      is_active: true,
      created_by: aliceUid,
      created_at: '2026-12-01T10:00:00.000Z',
      server_created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
      isVerified: true,
    }));

    // 6. Orphaned Evolution Write
    await assertFails(setDoc(doc(aliceDb, 'evolutions', 'evo_orphan_01'), {
      id: 'evo_orphan_01',
      admission_id: 'nonexistent_adm',
      created_by: aliceUid,
      created_at: '2026-12-01T10:00:00.000Z',
      server_created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    }));

    // 7. Private Message Eavesdropping
    await assertFails(getDoc(doc(aliceDb, 'private_messages', 'pm_bob_admin')));
    await assertFails(getDocs(collection(aliceDb, 'private_messages')));

    // 8. Chat Author Spoofing
    await assertFails(setDoc(doc(aliceDb, 'chat_messages', 'chat_spoof_01'), {
      id: 'chat_spoof_01',
      sender_id: bobUid,
      sender_name: 'Bob Fisio',
      message: 'Spoofed message',
      created_at: serverTimestamp(),
    }));

    // 9. Non-Admin Announcement Creation
    await assertFails(setDoc(doc(aliceDb, 'announcements', '101'), {
      id: '101',
      title: 'Fake Notice',
      message: 'Unauthorized',
      priority: 'alta',
      active: true,
      created_at: serverTimestamp(),
    }));

    // 10. Task Tampering by Recipient
    await assertFails(updateDoc(doc(aliceDb, 'user_tasks', 'task_for_alice'), {
      message: 'Tampered message',
      is_read: true,
    }));

    // 11. Approved Indicator Shift Overwrite
    await assertFails(updateDoc(doc(aliceDb, 'icu_indicator_shifts', 'shift_approved_01'), {
      patients_hospitalized: 99,
      updated_at: serverTimestamp(),
    }));

    // 12. Resource / ID Poisoning
    await assertFails(setDoc(doc(aliceDb, 'admissions', 'bad$id.with/chars'), {
      id: 'bad$id.with/chars',
      patient_name: 'Paciente Teste',
      posto: 'A',
      leito: '01',
      is_active: true,
      created_by: aliceUid,
      created_at: '2026-12-01T10:00:00.000Z',
      server_created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    }));

    // Positive sanity check: Alice reading her own allowed tasks
    await assertSucceeds(getDocs(query(collection(aliceDb, 'user_tasks'), where('recipient_id', '==', aliceUid))));
  } finally {
    await testEnv.cleanup();
  }
}
