import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { validateSignupInput } from '../utils/validators.js';

const seedAdmin = async () => {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required to run the admin seed script.');
  }

  if (!env.adminEmail || !env.adminPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
  }

  const { name, email, password } = validateSignupInput({
    name: env.adminName,
    email: env.adminEmail,
    password: env.adminPassword,
  });

  await connectDatabase();

  try {
    const existingUser = await User.findOne({ email }).select('role email');

    if (existingUser) {
      if (existingUser.role === 'admin') {
        console.log(`[seed] Admin user already exists for ${email}. No changes made.`);
        return;
      }

      throw new Error(
        `A non-admin user already exists for ${email}. Refusing to elevate role automatically.`
      );
    }

    const admin = await User.create({
      name,
      email,
      password,
      role: 'admin',
    });

    console.log(`[seed] Admin user created successfully: ${admin.email} (id: ${admin._id})`);
  } finally {
    await disconnectDatabase();
  }
};

seedAdmin().catch((error) => {
  console.error('[seed] Failed to seed admin user:', error.message);
  process.exit(1);
});
