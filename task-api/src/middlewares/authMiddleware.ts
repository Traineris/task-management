import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import { CustomError } from '../utils/customError';
import { env } from '../config/env.config';
import * as authRepository from '../repositories/authRepository';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    tokenVersion?: number;
  };
}

export const authenticateToken = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return next(new CustomError('Akses ditolak, token tidak ditemukan', StatusCodes.UNAUTHORIZED));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as {
      id: string;
      email?: string;
      role?: string;
      tokenVersion?: number;
      type?: string;
    };

    if (decoded.type === 'refresh') {
      return next(new CustomError('Token tidak valid untuk akses API', StatusCodes.UNAUTHORIZED));
    }

    const user = await authRepository.findUserTokenVersionAndRole(decoded.id);
    if (!user || (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return next(new CustomError('Sesi telah berakhir (logout), silakan login kembali', StatusCodes.UNAUTHORIZED));
    }

    req.user = {
      id: decoded.id,
      email: decoded.email || '',
      role: user.role || decoded.role || 'USER',
      tokenVersion: decoded.tokenVersion,
    };
    next();
  } catch (error) {
    return next(new CustomError('Token tidak valid atau telah kadaluarsa', StatusCodes.UNAUTHORIZED));
  }
};
