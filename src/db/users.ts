import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { profiles } from './schema.ts';

const INITIAL_ADMIN_EMAIL = 'hianoliveiraft@gmail.com';

export interface RegistrationDetails {
  full_name: string;
  professional_register: string;
  phone: string;
  specialty: string;
  avatarUrl?: string;
}

export async function getExistingOrBootstrapAdminUser(
  uid: string,
  email: string,
  fullName?: string,
  avatarUrl?: string
) {
  try {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const displayName = (fullName || normalizedEmail.split('@')[0] || 'Profissional').trim();

    const existingByUid = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, uid))
      .limit(1);

    if (existingByUid.length > 0) {
      const current = existingByUid[0];
      const shouldUpgradeAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL && current.role !== 'admin';
      const nextRole = shouldUpgradeAdmin ? 'admin' : current.role;
      const nextApproved = shouldUpgradeAdmin ? true : current.is_approved;

      const updated = await db
        .update(profiles)
        .set({
          email: normalizedEmail || current.email,
          avatar_url: current.avatar_url || avatarUrl || null,
          role: nextRole,
          is_approved: nextApproved,
          last_seen_at: new Date(),
        })
        .where(eq(profiles.uid, uid))
        .returning();

      return updated[0];
    }

    const isInitialAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL;
    if (!isInitialAdmin) {
      // Unregistered users cannot auto-create accounts via login alone;
      // they must submit the registration request tab for admin approval.
      return null;
    }

    const result = await db
      .insert(profiles)
      .values({
        id: uid,
        uid,
        email: normalizedEmail,
        full_name: displayName,
        role: 'admin',
        is_approved: true,
        avatar_url: avatarUrl || null,
        status: 'Disponível',
        status_updated_at: new Date(),
        last_seen_at: new Date(),
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: {
          email: normalizedEmail,
          role: 'admin',
          is_approved: true,
          last_seen_at: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in getExistingOrBootstrapAdminUser:', error);
    throw new Error('Falha ao verificar usuário no banco de dados.', { cause: error });
  }
}

export async function registerAccessRequest(
  uid: string,
  email: string,
  details: RegistrationDetails
) {
  try {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const cleanName = details.full_name.trim();
    const cleanRegister = details.professional_register.trim();
    const cleanPhone = details.phone.trim();
    const cleanSpecialty = details.specialty.trim();

    const existingByUid = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, uid))
      .limit(1);

    if (existingByUid.length > 0) {
      const current = existingByUid[0];
      const isInitialAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL;
      const alreadyApproved =
        current.is_approved === true || (current.role || '').toLowerCase() === 'admin' || isInitialAdmin;

      if (alreadyApproved) {
        const updated = await db
          .update(profiles)
          .set({
            email: normalizedEmail || current.email,
            role: isInitialAdmin ? 'admin' : current.role,
            is_approved: true,
            last_seen_at: new Date(),
          })
          .where(eq(profiles.uid, uid))
          .returning();
        return { profile: updated[0], alreadyApproved: true };
      }

      const updated = await db
        .update(profiles)
        .set({
          email: normalizedEmail || current.email,
          full_name: cleanName,
          professional_register: cleanRegister,
          phone: cleanPhone,
          specialty: cleanSpecialty,
          avatar_url: current.avatar_url || details.avatarUrl || null,
          last_seen_at: new Date(),
        })
        .where(eq(profiles.uid, uid))
        .returning();

      return { profile: updated[0], alreadyApproved: false };
    }

    const isInitialAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL;

    const inserted = await db
      .insert(profiles)
      .values({
        id: uid,
        uid,
        email: normalizedEmail,
        full_name: cleanName,
        professional_register: cleanRegister,
        phone: cleanPhone,
        specialty: cleanSpecialty,
        role: isInitialAdmin ? 'admin' : 'user',
        is_approved: isInitialAdmin,
        avatar_url: details.avatarUrl || null,
        status: 'Disponível',
        status_updated_at: new Date(),
        last_seen_at: new Date(),
      })
      .returning();

    return { profile: inserted[0], alreadyApproved: isInitialAdmin };
  } catch (error) {
    console.error('Database query failed in registerAccessRequest:', error);
    throw new Error('Falha ao registrar solicitação de cadastro no banco de dados.', { cause: error });
  }
}
