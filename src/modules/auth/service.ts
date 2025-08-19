import bcrypt from "bcryptjs";
import { User, IUser } from "../users/model.js";
import { generateTokenPair, verifyRefreshToken } from "../../utils/jwt.js";
import logger from "../../config/logger.js";

export interface RegisterData {
  name: string;
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: Date;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export class AuthService {
  private static readonly SALT_ROUNDS = 12;

  static async register(data: RegisterData): Promise<AuthResult> {
    const { name, email, password } = data;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new Error("User with this email already exists");
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, this.SALT_ROUNDS);

    // Create user
    const user = new User({
      name,
      email,
      passwordHash,
    });

    await user.save();

    logger.info(`New user registered: ${email}`);

    // Generate tokens
    const tokens = generateTokenPair({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
      tokens,
    };
  }

  static async login(data: LoginData): Promise<AuthResult> {
    const { email, password } = data;

    // Find user with password
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      throw new Error("Invalid email or password");
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      throw new Error("Invalid email or password");
    }

    logger.info(`User logged in: ${email}`);

    // Generate tokens
    const tokens = generateTokenPair({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
      tokens,
    };
  }

  static async refreshToken(
    refreshToken: string
  ): Promise<{ accessToken: string }> {
    try {
      // Verify refresh token
      const decoded = verifyRefreshToken(refreshToken);

      // Verify user still exists
      const user = await User.findById(decoded.userId);
      if (!user) {
        throw new Error("User not found");
      }

      // Generate new access token
      const tokens = generateTokenPair({
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      });

      return { accessToken: tokens.accessToken };
    } catch (error) {
      throw new Error("Invalid refresh token");
    }
  }

  static async getUserProfile(userId: string): Promise<IUser | null> {
    return User.findById(userId);
  }
}
