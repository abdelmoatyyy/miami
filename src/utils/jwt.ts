import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import { UserRole } from "../modules/users/model.js";

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  type: "access" | "refresh";
}

export const generateAccessToken = (
  payload: Omit<JwtPayload, "type">
): string => {
  return jwt.sign({ ...payload, type: "access" }, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessTtl,
  });
};

export const generateRefreshToken = (
  payload: Omit<JwtPayload, "type">
): string => {
  return jwt.sign({ ...payload, type: "refresh" }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshTtl,
  });
};

export const verifyAccessToken = (token: string): JwtPayload => {
  try {
    const decoded = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;
    if (decoded.type !== "access") {
      throw new Error("Invalid token type");
    }
    return decoded;
  } catch (error) {
    throw new Error("Invalid or expired access token");
  }
};

export const verifyRefreshToken = (token: string): JwtPayload => {
  try {
    const decoded = jwt.verify(token, config.jwt.refreshSecret) as JwtPayload;
    if (decoded.type !== "refresh") {
      throw new Error("Invalid token type");
    }
    return decoded;
  } catch (error) {
    throw new Error("Invalid or expired refresh token");
  }
};

export const generateTokenPair = (payload: Omit<JwtPayload, "type">) => {
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload),
  };
};
