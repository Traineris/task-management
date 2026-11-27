import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { StatusCodes } from 'http-status-codes';
import * as authRepository from '../repositories/authRepository';
import { RegisterInput, LoginInput, VerifyOtpInput, ResendOtpInput, GoogleAuthInput, ForgotPasswordInput, ResetPasswordInput, UpdateProfileInput, ChangePasswordInput } from '../validations/authValidation';
import { CustomError } from '../utils/customError';
import { env } from '../config/env.config';
import { sendOtpEmail } from './emailService';

const googleClient = new OAuth2Client();

const generateTokens = (userId: string, email: string, role: string = 'USER', tokenVersion: number = 0) => {
  const token = jwt.sign({ id: userId, email, role, tokenVersion }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });
  const refreshToken = jwt.sign({ id: userId, tokenVersion, type: 'refresh' }, env.JWT_SECRET, { expiresIn: '7d' });
  return { token, refreshToken };
};

const generateToken = (userId: string, email: string, role: string = 'USER', tokenVersion: number = 0): string => {
  return jwt.sign({ id: userId, email, role, tokenVersion }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });
};

export const refreshAccessToken = async (refreshTokenInput: string) => {
  try {
    const decoded = jwt.verify(refreshTokenInput, env.JWT_SECRET) as {
      id: string;
      tokenVersion?: number;
      type?: string;
    };

    if (decoded.type !== 'refresh') {
      throw new CustomError('Tipe token tidak valid', StatusCodes.UNAUTHORIZED);
    }

    const user = await authRepository.findUserById(decoded.id);
    if (!user) {
      throw new CustomError('User tidak ditemukan', StatusCodes.UNAUTHORIZED);
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new CustomError('Sesi telah dibatalkan, silakan login kembali', StatusCodes.UNAUTHORIZED);
    }

    return generateTokens(
      user._id.toString(),
      user.email,
      user.role || 'USER',
      user.tokenVersion || 0
    );
  } catch (err: any) {
    if (err instanceof CustomError) throw err;
    throw new CustomError('Refresh token tidak valid atau telah kadaluarsa', StatusCodes.UNAUTHORIZED);
  }
};


export const hashOtp = (code: string): string => {
  return crypto.createHash('sha256').update(code).digest('hex');
};

const generateOtp = (): { code: string; expiresAt: Date } => {
  const code = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  return { code, expiresAt };
};

export const register = async (input: RegisterInput) => {
  const email = input.email.toLowerCase().trim();
  const existingUser = await authRepository.findUserByEmail(email);

  if (existingUser) {
    throw new CustomError('Email sudah terdaftar', StatusCodes.CONFLICT);
  }

  const hashedPassword = await bcrypt.hash(input.password, 10);
  const { code, expiresAt } = generateOtp();
  const hashedOtp = hashOtp(code);

  const newUser = await authRepository.createUser({
    ...input,
    email,
    password: hashedPassword,
    otpCode: hashedOtp,
    otpExpiresAt: expiresAt,
  });

  // Pengiriman Email Asli
  await sendOtpEmail(email, code);

  return {
    id: newUser._id,
    name: newUser.name,
    email: newUser.email,
    isVerified: newUser.isVerified,
    debugOtpCode: (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') ? code : undefined,
  };
};

export const login = async (input: LoginInput) => {
  const email = input.email.toLowerCase().trim();
  const user = await authRepository.findUserByEmail(email);

  if (!user || !user.password) {
    throw new CustomError('Email atau password salah', StatusCodes.UNAUTHORIZED);
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.password);
  if (!isPasswordValid) {
    throw new CustomError('Email atau password salah', StatusCodes.UNAUTHORIZED);
  }

  if (!user.isVerified) {
    throw new CustomError('Akun Anda belum diverifikasi. Silakan verifikasi kode OTP terlebih dahulu.', StatusCodes.FORBIDDEN);
  }

  const { token, refreshToken } = generateTokens(user._id.toString(), user.email, user.role || 'USER', user.tokenVersion || 0);

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      jobTitle: user.jobTitle,
      role: user.role,
    },
    token,
    refreshToken,
  };
};

export const verifyOtp = async (input: VerifyOtpInput) => {
  const email = input.email.toLowerCase().trim();
  const user = await authRepository.findUserByEmail(email);

  if (!user) {
    throw new CustomError('User tidak ditemukan', StatusCodes.NOT_FOUND);
  }

  if (user.isVerified) {
    throw new CustomError('Akun sudah terverifikasi', StatusCodes.BAD_REQUEST);
  }

  const hashedInput = hashOtp(input.code);
  if (!user.otpCode || user.otpCode !== hashedInput) {
    throw new CustomError('Kode OTP tidak valid', StatusCodes.BAD_REQUEST);
  }

  if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
    throw new CustomError('Kode OTP sudah kadaluarsa', StatusCodes.BAD_REQUEST);
  }

  const updatedUser = await authRepository.setVerified(user._id.toString());
  const { token, refreshToken } = generateTokens(user._id.toString(), user.email, updatedUser?.role || 'USER', user.tokenVersion || 0);

  return {
    user: updatedUser,
    token,
    refreshToken,
  };
};

export const sendOtp = async (input: ResendOtpInput) => {
  const email = input.email.toLowerCase().trim();
  const user = await authRepository.findUserByEmail(email);

  if (!user) {
    throw new CustomError('User tidak ditemukan', StatusCodes.NOT_FOUND);
  }

  if (user.isVerified) {
    throw new CustomError('Akun sudah terverifikasi', StatusCodes.BAD_REQUEST);
  }

  const { code, expiresAt } = generateOtp();
  const hashedOtp = hashOtp(code);
  await authRepository.updateOtp(user._id.toString(), hashedOtp, expiresAt);

  // Pengiriman Email Asli
  await sendOtpEmail(email, code);

  return {
    message: 'Kode OTP baru berhasil dikirim',
    debugOtpCode: (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') ? code : undefined,
  };
};

export const googleAuth = async (input: GoogleAuthInput) => {
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: input.idToken,
    });
    payload = ticket.getPayload();
  } catch (err) {
    throw new CustomError('Google ID Token tidak valid', StatusCodes.UNAUTHORIZED);
  }

  if (!payload || !payload.email || !payload.name) {
    throw new CustomError('Gagal mendapatkan profil dari Google', StatusCodes.BAD_REQUEST);
  }

  if (payload.email_verified === false) {
    throw new CustomError('Email akun Google belum terverifikasi', StatusCodes.UNAUTHORIZED);
  }

  const user = await authRepository.upsertGoogleUser({
    name: payload.name,
    email: payload.email,
    avatar: payload.picture,
  });

  const { token, refreshToken } = generateTokens(user._id.toString(), user.email, user.role || 'USER', user.tokenVersion || 0);

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      jobTitle: user.jobTitle,
      role: user.role,
    },
    token,
    refreshToken,
  };
};

export const forgotPassword = async (input: ForgotPasswordInput) => {
  const email = input.email.toLowerCase().trim();
  const user = await authRepository.findUserByEmail(email);

  if (!user) {
    throw new CustomError('User tidak ditemukan', StatusCodes.NOT_FOUND);
  }

  const { code, expiresAt } = generateOtp();
  const hashedOtp = hashOtp(code);
  await authRepository.updateOtp(user._id.toString(), hashedOtp, expiresAt);
  await sendOtpEmail(email, code);

  return {
    message: 'Kode OTP reset password berhasil dikirim',
    debugOtpCode: (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') ? code : undefined,
  };
};

export const resetPassword = async (input: ResetPasswordInput) => {
  const email = input.email.toLowerCase().trim();
  const user = await authRepository.findUserByEmail(email);

  if (!user) {
    throw new CustomError('User tidak ditemukan', StatusCodes.NOT_FOUND);
  }

  const hashedInput = hashOtp(input.code);
  if (!user.otpCode || user.otpCode !== hashedInput) {
    throw new CustomError('Kode OTP tidak valid', StatusCodes.BAD_REQUEST);
  }

  if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
    throw new CustomError('Kode OTP sudah kadaluarsa', StatusCodes.BAD_REQUEST);
  }

  const hashedPassword = await bcrypt.hash(input.newPassword, 10);
  await authRepository.updatePassword(user._id.toString(), hashedPassword);

  return {
    message: 'Password berhasil diperbarui. Silakan login kembali.',
  };
};

export const getProfile = async (userId: string) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new CustomError('User tidak ditemukan', StatusCodes.NOT_FOUND);
  }
  return user;
};

export const updateProfile = async (userId: string, input: UpdateProfileInput) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new CustomError('User tidak ditemukan', StatusCodes.NOT_FOUND);
  }

  const updatedUser = await authRepository.updateUserProfile(userId, input);
  return updatedUser;
};

export const changePassword = async (userId: string, input: ChangePasswordInput) => {
  const user = await authRepository.findUserByEmail((await authRepository.findUserById(userId))?.email || '');
  if (!user || !user.password) {
    throw new CustomError('User tidak ditemukan atau menggunakan Google Auth', StatusCodes.BAD_REQUEST);
  }

  const isOldPasswordValid = await bcrypt.compare(input.oldPassword, user.password);
  if (!isOldPasswordValid) {
    throw new CustomError('Password lama tidak sesuai', StatusCodes.BAD_REQUEST);
  }

  const hashedNewPassword = await bcrypt.hash(input.newPassword, 10);
  await authRepository.updatePassword(userId, hashedNewPassword);

  return {
    message: 'Password berhasil diubah',
  };
};

export const logout = async (userId: string) => {
  await authRepository.incrementTokenVersion(userId);
  return { message: 'Logout berhasil. Sesi token telah dibatalkan.' };
};

export const getAllUsers = async () => {
  return authRepository.findAllUsers();
};

export const updateUserRole = async (targetUserId: string, role: 'USER' | 'ADMIN') => {
  const user = await authRepository.findUserById(targetUserId);
  if (!user) {
    throw new CustomError('Target user tidak ditemukan', StatusCodes.NOT_FOUND);
  }

  const updatedUser = await authRepository.updateUserRole(targetUserId, role);
  return updatedUser;
};



