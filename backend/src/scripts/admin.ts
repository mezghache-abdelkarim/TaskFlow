import 'reflect-metadata';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';
import { PeopleService } from '../services/PeopleService';
import { lifecycleLock } from '../services/ordering';
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || !email.includes('@')) throw new Error('Provide ADMIN_EMAIL for an existing active account');
  await AppDataSource.initialize();
  try {
    await AppDataSource.transaction(async m => {
      await lifecycleLock(m);
      const user = await m.getRepository(User).findOneBy({ email });
      if (!user) throw new Error('Active account not found');
      await m.getRepository(User).update(user.id, { accountRole: 'global_admin' });
      await PeopleService.audit(m,user.id,user.id,'account.admin_bootstrapped');
      console.log('Global administrator role granted to the requested existing account.');
    });
  } finally { await AppDataSource.destroy(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
