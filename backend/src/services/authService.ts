import jwt, { SignOptions } from "jsonwebtoken";
import User, { IUser } from "../models/User";
import { redis } from "../config/redis";

interface RegisterData {
  username: string;
  email: string;
  password: string;
}
interface LoginData {
  email: string;
  password: string;
}
interface AuthResult {
  token: string;
  user: {
    id: string;
    username: string;
    email: string;
    avatar?: string;
    status: string;
  };
}

class AuthService {
  // Generate JWT Token
  private generateToken(userId: string, username: string): string {
    return jwt.sign({ userId, username }, process.env.JWT_SECRET!, {
      expiresIn: (process.env.JWT_EXPIRES_IN ||
        "7d") as jwt.SignOptions["expiresIn"],
    });
  }

  // Format user response (remove sensitive data)
  private formatUserResponse(user: IUser) {
    return {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      status: user.status,
    };
  }

  // Register new user
  async register(data: RegisterData): Promise<AuthResult> {
    const { username, email, password } = data;

    // Validate input
    if (!username || !email || !password) {
      throw new Error("Please provide username, email, and password");
    }

    // Check minimum password length
    if (password.length < 6) {
      throw new Error("Password must be at least 6 characters");
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    });

    if (existingUser) {
      if (existingUser.email === email.toLowerCase()) {
        throw new Error("Email already exists");
      }
      throw new Error("Username already exists");
    }

    // Create user
    const user = await User.create({
      username,
      email: email.toLowerCase(),
      password,
    });

    // Generate Token
    const token = this.generateToken(user._id.toString(), user.username);

    // Store token in Redis (optional - for token blacklisting)
    await redis.setex(
      `auth:token:${user._id}`,
      7 * 24 * 60 * 60, // 7 days in seconds
      token,
    );

    return {
      token,
      user: this.formatUserResponse(user),
    };
  }

  // Login user
  async login(data: LoginData): Promise<AuthResult> {
    const { email, password } = data;

    // Validate input
    if (!email || !password) {
      throw new Error("Please provide email and password");
    }

    // Find user(include password for comparison)
    const user = await User.findOne({
      email: email.toLowerCase(),
    }).select("+password");

    if (!user) {
      throw new Error("Invalid credentials");
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      throw new Error("Invalid credentials");
    }

    // Update user status to online
    user.status = "online";
    user.lastSeen = new Date();
    await user.save();

    // Generate token
    const token = this.generateToken(user._id.toString(), user.username);

    // Store token in Redis
    await redis.setex(`auth:token:${user._id}`, 7 * 24 * 60 * 60, token);

    // Store user session in Redis
    await redis.setex(
      `user:session:${user._id}`,
      7 * 24 * 60 * 60,
      JSON.stringify({
        userId: user._id,
        username: user.username,
        status: "online",
        lastActivity: new Date(),
      }),
    );

    return {
      token,
      user: this.formatUserResponse(user),
    };
  }

  // Get user by ID
  async getUserById(userId: string) {
    // Try to get from Redis cache first
    const cachedUser = await redis.get(`user:${userId}`);

    if (cachedUser) {
      return JSON.parse(cachedUser);
    }

    // If not in cache, get from database
    const user = await User.findById(userId);

    if (!user) {
      throw new Error("User not found");
    }

    const userResponse = this.formatUserResponse(user);

    // Cache user data for 1 hour
    await redis.setex(`user:${userId}`, 60 * 60, JSON.stringify(userResponse));

    return userResponse;
  }

  // Get user with full details(including settings)
  async getUserProfile(userId: string) {
    const user = await User.findById(userId);

    if (!user) {
      throw new Error("User not found");
    }

    return {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      status: user.status,
      lastSeen: user.lastSeen,
      settings: user.settings,
      createdAt: user.createdAt,
    };
  }

  // Logout user
  async logout(userId: string): Promise<void> {
    // update user status in database
    await User.findByIdAndUpdate(userId, {
      status: "offline",
      lastSeen: new Date(),
      socketId: null,
    });

    // Remove token from Redis
    await redis.del(`auth:token:${userId}`);

    // Remove user session from Redis
    await redis.del(`user:session:${userId}`);

    // Remove user cache
    await redis.del(`user:${userId}`);
  }

  // Verify  token validity (for middleware)
  async verifyToken(token: string): Promise<string> {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
        userId: string;
      };

      // Check if token exists in Redis (not blacklisted)
      const tokenExists = await redis.exists(`auth:token:${decoded.userId}`);

      if (!tokenExists) {
        throw new Error("Token has been revoked");
      }

      return decoded.userId;
    } catch (error: any) {
      if (error.name === "JsonWebTokenError") {
        throw new Error("Invalid token");
      }
      if (error.name === "Token ExpiredError") {
        throw new Error("Token expired");
      }
      throw error;
    }
  }

  // Update user profile
  async updateProfile(
    userId: string,
    updates: { username?: string; avatar?: string },
  ) {
    const user = await User.findById(userId);

    if (!user) {
      throw new Error("User not found");
    }

    // Check if username is being changed and if it's available
    if (updates.username && updates.username !== user.username) {
      const existingUser = await User.findOne({
        username: updates.username,
      });

      if (existingUser) {
        throw new Error("Username already taken");
      }

      user.username = updates.username;
    }

    // Update avatar if provided
    if (updates.avatar !== undefined) {
      user.avatar = updates.avatar;
    }

    await user.save();

    // Invalidate cache
    await redis.del(`user:${userId}`);

    return this.formatUserResponse(user);
  }

  // Change password
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await User.findById(userId).select("+password");

    if (!user) {
      throw new Error("User not found");
    }

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);

    if (!isPasswordValid) {
      throw new Error("Current password is incorrect");
    }

    // validate new password
    if (newPassword.length < 6) {
      throw new Error("New Password must be at least 6 characters");
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Invalidate all tokens (force re-login)
    await redis.del(`auth:token:${userId}`);
    await redis.del(`user:session:${userId}`);
  }
}

export default new AuthService();
