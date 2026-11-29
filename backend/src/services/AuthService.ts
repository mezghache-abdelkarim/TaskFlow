import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';
import { env } from '../config/env';

const userRepo = () => AppDataSource.getRepository(User);

function randomHexColor(): string {
  const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'];
  return colors[Math.floor(Math.random() * colors.length)];
}

export class AuthService {
  static async register(name: string, email: string, password: string) {
    const existing = await userRepo().findOne({ where: { email } });
    if (existing) {
      const err: any = new Error('Email already registered');
      err.status = 409;
      throw err;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = userRepo().create({
      name,
      email,
      password: hashedPassword,
      avatarColor: randomHexColor(),
    });
    await userRepo().save(user);

    const token = this.generateToken(user);
    const { password: _, ...userData } = user;
    return { user: userData, token };
  }

  static async login(email: string, password: string) {
    const user = await userRepo().findOne({
      where: { email },
      select: ['id', 'name', 'email', 'avatarColor', 'password', 'createdAt', 'updatedAt'],
    });
    if (!user) {
      const err: any = new Error('Invalid credentials');
      err.status = 401;
      throw err;
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      const err: any = new Error('Invalid credentials');
      err.status = 401;
      throw err;
    }

    const token = this.generateToken(user);
    const { password: _, ...userData } = user;
    return { user: userData, token };
  }

  static generateToken(user: User): string {
    return jwt.sign({ id: user.id, email: user.email }, env.JWT_SECRET, {
      expiresIn: '7d',
    });
  }
}
