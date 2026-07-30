const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const { Pool } = require("pg");
const PDFDocument = require("pdfkit");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(cors());

const NODE_ENV = process.env.NODE_ENV || "development";
const IS_PRODUCTION = NODE_ENV === "production";
const JWT_SECRET = process.env.JWT_SECRET;
const PASSWORD_SALT_ROUNDS = Number(process.env.PASSWORD_SALT_ROUNDS || 10);

// Live Connection String to Neon DB
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

const runtimeConnectionString = connectionString;
if (!runtimeConnectionString) {
  throw new Error("DATABASE_URL is required.");
}

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is required.");
}

// const normalizedConnectionString = runtimeConnectionString.includes("sslmode=require")
//   ? runtimeConnectionString.replace("sslmode=require", "sslmode=verify-full")
//   : runtimeConnectionString;

const pool = new Pool({
  connectionString: runtimeConnectionString,
  ssl: { rejectUnauthorized: false }
});

pool.query(
  "SELECT current_database(), current_schema()"
)
.then((result) => {
  console.log("DATABASE INFO:", result.rows);
})
.catch(console.error);


pool.connect()
  .then(async (client) => {
    try {
      console.log("✅ Database Connected Successfully!");
      await client.query(`SET TIME ZONE 'Asia/Kolkata'`);
      await initializeCoreTables();
    } finally {
      client.release();
    }
  })
  .catch((err) => {
    console.error("❌ Database Connection Failed.", {
      message: err.message,
      code: err.code,
    });
  });

// ==========================================
// MIDDLEWARES
// ==========================================
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Access denied. Sign in to continue." });

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) return res.status(403).json({ error: "Session expired." });
    
    req.user = decodedUser;
    next();
  });
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden. Access restricted to Administrators only." });
  }
  next();
};

// ==========================================
// RBAC HELPERS & PERMISSION MIDDLEWARE
// ==========================================
const getUserPermissionCodes = async (userId) => {

  console.log("Checking User ID:", userId);

  const result = await pool.query(
    `
    SELECT
      ur.user_id,
      ur.role_id,
      p.permission_id,
      p.code
    FROM user_roles ur
    JOIN role_permissions rp
      ON rp.role_id = ur.role_id
    JOIN permissions p
      ON p.permission_id = rp.permission_id
    WHERE ur.user_id = $1
    ORDER BY p.permission_id
    `,
    [userId]
  );

  console.table(result.rows);

  return result.rows.map((row) => row.code);
};

const requirePermission = (permissionCode) => {
  return async (req, res, next) => {
    try {
      console.log("JWT User:", req.user);

      const perms = await getUserPermissionCodes(req.user.id);

      console.log("Permission Required:", permissionCode);
      console.log("User Permissions:", perms);

      console.log(
        "Allowed:",
        perms.includes(permissionCode) || perms.includes("roles.manage")
      );

      if (perms.includes(permissionCode) || perms.includes("roles.manage")) {
        return next();
      }

      return res.status(403).json({ error: "Insufficient permission." });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to validate permission." });
    }
  };
};

const createNotification = async ({
  userId,
  title,
  message,
  type = "system",
  entityType = null,
  entityId = null,
  route = null,
}) => {
  await pool.query(
    `
    INSERT INTO notifications
      (user_id, title, message, is_read, notification_type, entity_type, entity_id, route)
    VALUES
      ($1, $2, $3, false, $4, $5, $6, $7)
    `,
    [userId, title, message, type, entityType, entityId, route]
  );
};

const ALLOWED_SETTINGS_SECTIONS = ["store", "payment", "shipping", "notification", "security"];

const ADMIN_SETTINGS_DEFAULTS = {
  store: {
    storeName: "MK Jewellers",
    ownerName: "",
    email: "",
    phone: "",
    gstNumber: "",
    address: "",
    currency: "INR",
    timezone: "Asia/Kolkata",
  },
  payment: {
    razorpay: true,
    stripe: false,
    cod: true,
    upi: true,
    tax: 3,
    currency: "INR",
  },
  shipping: {
    freeShipping: true,
    freeShippingAmount: 5000,
    standardCharge: 99,
    expressCharge: 199,
    estimatedDelivery: "3-5 Business Days",
    internationalShipping: false,
  },
  notification: {
    emailOrders: true,
    emailCustomers: true,
    emailLowStock: true,
    emailPromotions: false,
    smsOrders: true,
    smsCustomers: false,
    pushOrders: true,
    pushLowStock: true,
  },
  security: {
    twoFactor: false,
    autoLogout: true,
    sessionTimeout: "30",
    loginAlerts: true,
  },
};

const CUSTOMER_ACCOUNT_SETTINGS_DEFAULTS = {
  orderUpdatesEmail: true,
  promotionalEmail: false,
  loginAlerts: true,
  newsletter: false,
};

const RESET_OTP_TTL_MS = 10 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const PASSWORD_RESET_REQUESTS_PER_WINDOW = 5;
const PASSWORD_RESET_WINDOW_MS = 15 * 60 * 1000;
const PASSWORD_RESET_ATTEMPT_LIMIT = 5;
const PASSWORD_RESET_RESEND_LIMIT = 3;
const PASSWORD_RESET_RESEND_COOLDOWN_MS = 60 * 1000;
const inMemoryRateLimiter = new Map();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
const PINCODE_REGEX = /^\d{6}$/;

const normalizeEmail = (email = "") => email.trim().toLowerCase();
const sanitizeText = (value = "", maxLength = 255) => String(value || "").trim().slice(0, maxLength);

const parseNonNegativeNumber = (value, field) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${field} must be a non-negative number.`);
  }
  return parsed;
};

const validatePasswordStrength = (password) => {
  if (typeof password !== "string") return "Password is required.";
  if (password.length < 8 || password.length > 128) return "Password must be between 8 and 128 characters.";
  if (!/[A-Z]/.test(password)) return "Password must include at least one uppercase letter.";
  if (!/[a-z]/.test(password)) return "Password must include at least one lowercase letter.";
  if (!/\d/.test(password)) return "Password must include at least one number.";
  if (!/[!@#$%^&*()_\-+=[\]{}|\\:;"'<>,.?/~`]/.test(password)) {
    return "Password must include at least one special character.";
  }
  return null;
};

const logInternalError = (scope, err, meta = {}) => {
  console.error(`[${scope}]`, {
    message: err.message,
    code: err.code,
    detail: err.detail,
    hint: err.hint,
    ...meta,
  });
};

const checkRateLimit = (key, limit, windowMs) => {
  const now = Date.now();
  const timestamps = (inMemoryRateLimiter.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= limit) {
    return Math.ceil((windowMs - (now - timestamps[0])) / 1000);
  }
  timestamps.push(now);
  inMemoryRateLimiter.set(key, timestamps);
  return null;
};

const hashToken = (value) => crypto.createHash("sha256").update(value).digest("hex");

const getSmtpTransport = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM;
  if (!host || !user || !pass || !from) return null;
  return {
    from,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    }),
  };
};

const sendPasswordResetOtpEmail = async (email, otp) => {
  const smtp = getSmtpTransport();
  if (!smtp) {
    if (IS_PRODUCTION) throw new Error("Email service is not configured.");
    return;
  }

  await smtp.transporter.sendMail({
    from: smtp.from,
    to: email,
    subject: "MK Jewellers Password Reset OTP",
    text: `Your password reset OTP is ${otp}. It expires in 10 minutes.`,
    html: `<p>Your password reset OTP is <strong>${otp}</strong>.</p><p>This OTP expires in 10 minutes.</p>`,
  });
};

const initializeCoreTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.app_settings (
      setting_key VARCHAR(80) PRIMARY KEY,
      setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
      updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.user_account_settings (
      user_id INTEGER PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
      order_updates_email BOOLEAN NOT NULL DEFAULT true,
      promotional_email BOOLEAN NOT NULL DEFAULT false,
      login_alerts BOOLEAN NOT NULL DEFAULT true,
      newsletter BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.password_reset_requests (
      reset_id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      email VARCHAR(150) NOT NULL,
      role VARCHAR(30) NOT NULL,
      otp_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      resend_count INTEGER NOT NULL DEFAULT 1,
      expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
      verified_at TIMESTAMP WITHOUT TIME ZONE,
      reset_token_hash TEXT,
      reset_token_expires_at TIMESTAMP WITHOUT TIME ZONE,
      is_used BOOLEAN NOT NULL DEFAULT false,
      last_sent_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now(),
      created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_password_reset_requests_lookup
      ON public.password_reset_requests (email, role, is_used, expires_at DESC);
  `);
};

const sanitizeStoreSettings = (payload = {}) => ({
  storeName: sanitizeText(payload.storeName, 120),
  ownerName: sanitizeText(payload.ownerName, 120),
  email: normalizeEmail(payload.email || ""),
  phone: sanitizeText(payload.phone, 20),
  gstNumber: sanitizeText(payload.gstNumber, 30).toUpperCase(),
  address: sanitizeText(payload.address, 300),
  currency: sanitizeText(payload.currency || "INR", 10).toUpperCase(),
  timezone: sanitizeText(payload.timezone || "Asia/Kolkata", 60),
});

const sanitizePaymentSettings = (payload = {}) => ({
  razorpay: Boolean(payload.razorpay),
  stripe: Boolean(payload.stripe),
  cod: Boolean(payload.cod),
  upi: Boolean(payload.upi),
  tax: parseNonNegativeNumber(payload.tax, "Tax"),
  currency: sanitizeText(payload.currency || "INR", 10).toUpperCase(),
});

const sanitizeShippingSettings = (payload = {}) => ({
  freeShipping: Boolean(payload.freeShipping),
  freeShippingAmount: parseNonNegativeNumber(payload.freeShippingAmount, "Free shipping amount"),
  standardCharge: parseNonNegativeNumber(payload.standardCharge, "Standard shipping charge"),
  expressCharge: parseNonNegativeNumber(payload.expressCharge, "Express shipping charge"),
  estimatedDelivery: sanitizeText(payload.estimatedDelivery, 80),
  internationalShipping: Boolean(payload.internationalShipping),
});

const sanitizeNotificationSettings = (payload = {}) => ({
  emailOrders: Boolean(payload.emailOrders),
  emailCustomers: Boolean(payload.emailCustomers),
  emailLowStock: Boolean(payload.emailLowStock),
  emailPromotions: Boolean(payload.emailPromotions),
  smsOrders: Boolean(payload.smsOrders),
  smsCustomers: Boolean(payload.smsCustomers),
  pushOrders: Boolean(payload.pushOrders),
  pushLowStock: Boolean(payload.pushLowStock),
});

const sanitizeSecuritySettings = (payload = {}) => {
  const allowedTimeouts = new Set(["15", "30", "60", "120"]);
  const sessionTimeout = String(payload.sessionTimeout || "30");
  if (!allowedTimeouts.has(sessionTimeout)) throw new Error("Session timeout is invalid.");
  return {
    twoFactor: Boolean(payload.twoFactor),
    autoLogout: Boolean(payload.autoLogout),
    sessionTimeout,
    loginAlerts: Boolean(payload.loginAlerts),
  };
};

const getSanitizedSettingsForSection = (section, payload = {}) => {
  switch (section) {
    case "store":
      return sanitizeStoreSettings(payload);
    case "payment":
      return sanitizePaymentSettings(payload);
    case "shipping":
      return sanitizeShippingSettings(payload);
    case "notification":
      return sanitizeNotificationSettings(payload);
    case "security":
      return sanitizeSecuritySettings(payload);
    default:
      throw new Error("Invalid settings section.");
  }
};

const validateAndSanitizeAddressPayload = (payload = {}) => {
  const address = {
    full_name: sanitizeText(payload.full_name, 100),
    phone: sanitizeText(payload.phone, 15),
    address_line1: sanitizeText(payload.address_line1, 200),
    address_line2: sanitizeText(payload.address_line2, 200),
    city: sanitizeText(payload.city, 100),
    state: sanitizeText(payload.state, 100),
    pincode: sanitizeText(payload.pincode, 10),
    country: sanitizeText(payload.country || "India", 100),
  };

  if (!address.full_name || !address.phone || !address.address_line1 || !address.city || !address.state || !address.pincode || !address.country) {
    throw new Error("All required fields must be filled.");
  }

  if (!INDIAN_PHONE_REGEX.test(address.phone)) {
    throw new Error("Phone number must be a valid 10-digit Indian mobile number.");
  }

  if (!PINCODE_REGEX.test(address.pincode)) {
    throw new Error("Pincode must be a valid 6-digit number.");
  }

  return address;
};

// ==========================================
// AUTHENTICATION & PROFILE APIs
// ==========================================
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { email, password, full_name } = req.body;
    const sanitizedEmail = normalizeEmail(email || "");
    if (!sanitizedEmail || !EMAIL_REGEX.test(sanitizedEmail)) {
      return res.status(400).json({ error: "Valid email is required." });
    }

    const passwordValidationError = validatePasswordStrength(password);
    if (passwordValidationError) {
      return res.status(400).json({ error: passwordValidationError });
    }

    const check = await pool.query("SELECT id FROM users WHERE email = $1", [sanitizedEmail]);
    if (check.rows.length > 0) return res.status(400).json({ error: "Email already registered." });

    const hashedPassword = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, 'customer') RETURNING id, email, full_name, role",
      [sanitizedEmail, hashedPassword, sanitizeText(full_name || sanitizedEmail.split("@")[0], 100)]
    );

    res.status(201).json({ message: "Registration successful!", user: result.rows[0] });
  } catch (err) {
    logInternalError("AUTH_SIGNUP", err);
    res.status(500).json({ error: "Signup failed." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const sanitizedEmail = normalizeEmail(email || "");
    if (!sanitizedEmail || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const result = await pool.query("SELECT * FROM users WHERE email = $1", [sanitizedEmail]);
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(400).json({ error: "Invalid credentials." });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "24h" });
    res.json({ token, user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role } });
  } catch (err) {
    logInternalError("AUTH_LOGIN", err);
    res.status(500).json({ error: "Login failed." });
  }
});

app.post("/api/auth/logout", (req, res) => {
  res.json({ message: "Logged out completely. Clear your client local storage token." });
});

app.get("/api/auth/profile", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        u.id,
        u.email,
        u.full_name,
        u.role,
        u.profile_image,

        a.address_id,
        a.phone,
        a.address_line1,
        a.address_line2,
        a.city,
        a.state,
        a.pincode,
        a.country

      FROM users u

      LEFT JOIN addresses a
      ON u.id = a.user_id

      WHERE u.id = $1

      ORDER BY a.address_id DESC

      LIMIT 1
      `,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Profile not found." });
    }

    const profile = result.rows[0];
    profile.phone = profile.phone || "";

    const [rolesResult, unreadResult, permissions] = await Promise.all([
      pool.query(
        `
        SELECT r.role_id, r.code, r.name
        FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = $1
        `,
        [req.user.id]
      ),
      pool.query(
        `
        SELECT COUNT(*)::int AS unread_count
        FROM notifications
        WHERE user_id = $1
          AND is_read = false
        `,
        [req.user.id]
      ),
      getUserPermissionCodes(req.user.id),
    ]);

    res.json({
      ...profile,
      roles: rolesResult.rows,
      permissions,
      unread_notifications: unreadResult.rows[0]?.unread_count || 0,
    });
  } catch (err) {
    logInternalError("AUTH_GET_PROFILE", err, { userId: req.user.id });
    res.status(500).json({
      error: "Failed to load profile.",
    });
  }
});

app.put("/api/auth/profile", authenticateToken, async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const fullName = sanitizeText(req.body.full_name, 100);
    const phone = sanitizeText(req.body.phone, 15);
    const addressLine1 = sanitizeText(req.body.address_line1, 200);
    const addressLine2 = sanitizeText(req.body.address_line2, 200);
    const city = sanitizeText(req.body.city, 100);
    const state = sanitizeText(req.body.state, 100);
    const pincode = sanitizeText(req.body.pincode, 10);
    const country = sanitizeText(req.body.country || "India", 100);

    if (!fullName) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Full name is required." });
    }

    if (phone && !INDIAN_PHONE_REGEX.test(phone)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Phone number must be a valid 10-digit Indian mobile number." });
    }

    if (pincode && !PINCODE_REGEX.test(pincode)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Pincode must be a valid 6-digit number." });
    }

    await client.query(
      `
      UPDATE users
      SET
        full_name=$1,
        phone=$2,
        updated_at=now()
      WHERE id=$3
      `,
      [
        fullName,
        phone || null,
        req.user.id,
      ]
    );

    const address = await client.query(
      `
      SELECT address_id
      FROM addresses
      WHERE user_id=$1
      ORDER BY address_id DESC
      LIMIT 1
      `,
      [req.user.id]
    );

    if (address.rows.length > 0) {
      await client.query(
        `
        UPDATE addresses
        SET

        phone=$1,
        address_line1=$2,
        address_line2=$3,
        city=$4,
        state=$5,
        pincode=$6,
        country=$7,
        full_name=$8

        WHERE address_id=$9
        `,
        [
          phone,
          addressLine1,
          addressLine2,
          city,
          state,
          pincode,
          country,
          fullName,
          address.rows[0].address_id,
        ]
      );
    } else {
      await client.query(
        `
        INSERT INTO addresses
        (
          user_id,
          full_name,
          phone,
          address_line1,
          address_line2,
          city,
          state,
          pincode,
          country,
          is_default
        )

        VALUES
        (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,true
        )
        `,
        [
          req.user.id,
          fullName,
          phone,
          addressLine1,
          addressLine2,
          city,
          state,
          pincode,
          country,
        ]
      );
    }

    await client.query("COMMIT");

    res.json({
      message: "Profile updated successfully.",
    });
  } catch (err) {
    await client.query("ROLLBACK");
    logInternalError("AUTH_UPDATE_PROFILE", err, { userId: req.user.id });

    res.status(500).json({
      error: "Failed to update profile.",
    });
  } finally {
    client.release();
  }
});

app.get("/api/auth/account-settings", authenticateToken, async (req, res) => {
  try {
    const settings = await pool.query(
      `
      SELECT
        order_updates_email,
        promotional_email,
        login_alerts,
        newsletter
      FROM user_account_settings
      WHERE user_id = $1
      `,
      [req.user.id]
    );

    if (settings.rows.length === 0) {
      return res.json(CUSTOMER_ACCOUNT_SETTINGS_DEFAULTS);
    }

    res.json({
      orderUpdatesEmail: settings.rows[0].order_updates_email,
      promotionalEmail: settings.rows[0].promotional_email,
      loginAlerts: settings.rows[0].login_alerts,
      newsletter: settings.rows[0].newsletter,
    });
  } catch (err) {
    logInternalError("AUTH_GET_ACCOUNT_SETTINGS", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to load account settings." });
  }
});

app.put("/api/auth/account-settings", authenticateToken, async (req, res) => {
  try {
    const settings = {
      orderUpdatesEmail: Boolean(req.body.orderUpdatesEmail),
      promotionalEmail: Boolean(req.body.promotionalEmail),
      loginAlerts: Boolean(req.body.loginAlerts),
      newsletter: Boolean(req.body.newsletter),
    };

    await pool.query(
      `
      INSERT INTO user_account_settings (
        user_id,
        order_updates_email,
        promotional_email,
        login_alerts,
        newsletter,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, now())
      ON CONFLICT (user_id)
      DO UPDATE SET
        order_updates_email = EXCLUDED.order_updates_email,
        promotional_email = EXCLUDED.promotional_email,
        login_alerts = EXCLUDED.login_alerts,
        newsletter = EXCLUDED.newsletter,
        updated_at = now()
      `,
      [
        req.user.id,
        settings.orderUpdatesEmail,
        settings.promotionalEmail,
        settings.loginAlerts,
        settings.newsletter,
      ]
    );

    res.json({ message: "Account settings updated successfully." });
  } catch (err) {
    logInternalError("AUTH_UPDATE_ACCOUNT_SETTINGS", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to update account settings." });
  }
});

app.put("/api/auth/change-password", authenticateToken, async (req, res) => {
  try {
    const retryAfter = checkRateLimit(`change-password:${req.user.id}`, 8, 15 * 60 * 1000);
    if (retryAfter) {
      return res.status(429).json({ error: `Too many attempts. Try again in ${retryAfter} seconds.` });
    }

    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: "Current, new, and confirm password are required." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: "New password and confirm password must match." });
    }

    const passwordValidationError = validatePasswordStrength(newPassword);
    if (passwordValidationError) {
      return res.status(400).json({ error: passwordValidationError });
    }

    const userResult = await pool.query("SELECT id, password_hash FROM users WHERE id = $1", [req.user.id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    const user = userResult.rows[0];
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({ error: "Current password is incorrect." });
    }

    const isSameAsCurrent = await bcrypt.compare(newPassword, user.password_hash);
    if (isSameAsCurrent) {
      return res.status(400).json({ error: "New password must be different from current password." });
    }

    const newHash = await bcrypt.hash(newPassword, PASSWORD_SALT_ROUNDS);
    await pool.query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [newHash, req.user.id]);

    res.json({ message: "Password changed successfully." });
  } catch (err) {
    logInternalError("AUTH_CHANGE_PASSWORD", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to change password." });
  }
});

app.post("/api/auth/forgot-password", async (req, res) => {
  const genericResponse = { message: "If the email is registered, a verification code has been sent." };

  try {
    const email = normalizeEmail(req.body.email || "");
    const role = sanitizeText(req.body.role || "customer", 20).toLowerCase();

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }

    if (!["customer", "admin"].includes(role)) {
      return res.status(400).json({ error: "Invalid account type." });
    }

    const ipRetry = checkRateLimit(`forgot-ip:${req.ip}`, PASSWORD_RESET_REQUESTS_PER_WINDOW * 2, PASSWORD_RESET_WINDOW_MS);
    if (ipRetry) {
      return res.status(429).json({ error: `Too many requests. Try again in ${ipRetry} seconds.` });
    }

    const emailRetry = checkRateLimit(`forgot-email:${email}`, PASSWORD_RESET_REQUESTS_PER_WINDOW, PASSWORD_RESET_WINDOW_MS);
    if (emailRetry) {
      return res.status(429).json({ error: `Too many reset attempts. Try again in ${emailRetry} seconds.` });
    }

    const userResult = await pool.query(
      "SELECT id, email, role FROM users WHERE email = $1 AND LOWER(role) = $2 LIMIT 1",
      [email, role]
    );

    if (userResult.rows.length === 0) {
      return res.json(genericResponse);
    }

    const user = userResult.rows[0];
    const existingRequestResult = await pool.query(
      `
      SELECT reset_id, resend_count, last_sent_at, expires_at
      FROM password_reset_requests
      WHERE email = $1
        AND role = $2
        AND is_used = false
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [email, role]
    );

    const now = Date.now();
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, PASSWORD_SALT_ROUNDS);
    const expiresAt = new Date(now + RESET_OTP_TTL_MS);

    if (existingRequestResult.rows.length > 0) {
      const request = existingRequestResult.rows[0];
      const lastSentAt = new Date(request.last_sent_at).getTime();
      const isExpired = new Date(request.expires_at).getTime() < now;

      if (!isExpired && now - lastSentAt < PASSWORD_RESET_RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((PASSWORD_RESET_RESEND_COOLDOWN_MS - (now - lastSentAt)) / 1000);
        return res.status(429).json({ error: `Please wait ${waitSeconds} seconds before requesting another OTP.` });
      }

      if (!isExpired && request.resend_count >= PASSWORD_RESET_RESEND_LIMIT) {
        return res.status(429).json({ error: "Maximum OTP resend limit reached. Please try again later." });
      }

      await pool.query(
        `
        UPDATE password_reset_requests
        SET
          otp_hash = $1,
          attempts = 0,
          resend_count = CASE
            WHEN expires_at < now() THEN 1
            ELSE resend_count + 1
          END,
          expires_at = $2,
          verified_at = NULL,
          reset_token_hash = NULL,
          reset_token_expires_at = NULL,
          is_used = false,
          last_sent_at = now()
        WHERE reset_id = $3
        `,
        [otpHash, expiresAt, request.reset_id]
      );
    } else {
      await pool.query(
        `
        INSERT INTO password_reset_requests (
          user_id,
          email,
          role,
          otp_hash,
          expires_at
        )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [user.id, email, role, otpHash, expiresAt]
      );
    }

    await sendPasswordResetOtpEmail(email, otp);

    if (!IS_PRODUCTION) {
      return res.json({ ...genericResponse, debugOtp: otp });
    }

    return res.json(genericResponse);
  } catch (err) {
    logInternalError("AUTH_FORGOT_PASSWORD", err, { ip: req.ip });
    res.status(500).json({ error: "Unable to process forgot password request." });
  }
});

app.post("/api/auth/verify-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email || "");
    const otp = sanitizeText(req.body.otp, 6);
    const role = sanitizeText(req.body.role || "customer", 20).toLowerCase();

    if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: "Please provide a valid email address." });
    if (!/^\d{6}$/.test(otp)) return res.status(400).json({ error: "OTP must be a 6-digit number." });
    if (!["customer", "admin"].includes(role)) return res.status(400).json({ error: "Invalid account type." });

    const retry = checkRateLimit(`verify-otp:${email}:${req.ip}`, 12, PASSWORD_RESET_WINDOW_MS);
    if (retry) {
      return res.status(429).json({ error: `Too many attempts. Try again in ${retry} seconds.` });
    }

    const requestResult = await pool.query(
      `
      SELECT
        reset_id,
        otp_hash,
        attempts,
        expires_at
      FROM password_reset_requests
      WHERE email = $1
        AND role = $2
        AND is_used = false
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [email, role]
    );

    if (requestResult.rows.length === 0) {
      return res.status(400).json({ error: "OTP is invalid or expired." });
    }

    const resetRequest = requestResult.rows[0];
    if (new Date(resetRequest.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: "OTP is invalid or expired." });
    }

    if (resetRequest.attempts >= PASSWORD_RESET_ATTEMPT_LIMIT) {
      return res.status(429).json({ error: "Maximum OTP attempts exceeded. Request a new OTP." });
    }

    const isMatch = await bcrypt.compare(otp, resetRequest.otp_hash);
    if (!isMatch) {
      await pool.query("UPDATE password_reset_requests SET attempts = attempts + 1 WHERE reset_id = $1", [resetRequest.reset_id]);
      return res.status(400).json({ error: "OTP is invalid or expired." });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenHash = hashToken(resetToken);
    const resetTokenExpiry = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await pool.query(
      `
      UPDATE password_reset_requests
      SET
        verified_at = now(),
        reset_token_hash = $1,
        reset_token_expires_at = $2,
        attempts = 0
      WHERE reset_id = $3
      `,
      [resetTokenHash, resetTokenExpiry, resetRequest.reset_id]
    );

    res.json({
      message: "OTP verified successfully.",
      resetToken,
      expiresInSeconds: Math.floor(RESET_TOKEN_TTL_MS / 1000),
    });
  } catch (err) {
    logInternalError("AUTH_VERIFY_OTP", err, { ip: req.ip });
    res.status(500).json({ error: "Failed to verify OTP." });
  }
});

app.post("/api/auth/reset-password", async (req, res) => {
  const client = await pool.connect();
  try {
    const email = normalizeEmail(req.body.email || "");
    const resetToken = sanitizeText(req.body.resetToken, 200);
    const role = sanitizeText(req.body.role || "customer", 20).toLowerCase();
    const newPassword = req.body.newPassword;
    const confirmPassword = req.body.confirmPassword;

    if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: "Please provide a valid email address." });
    if (!resetToken) return res.status(400).json({ error: "Reset token is required." });
    if (!["customer", "admin"].includes(role)) return res.status(400).json({ error: "Invalid account type." });
    if (!newPassword || !confirmPassword) {
      return res.status(400).json({ error: "New password and confirm password are required." });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: "Passwords do not match." });
    }

    const passwordValidationError = validatePasswordStrength(newPassword);
    if (passwordValidationError) {
      return res.status(400).json({ error: passwordValidationError });
    }

    const tokenHash = hashToken(resetToken);

    await client.query("BEGIN");

    const resetResult = await client.query(
      `
      SELECT reset_id, user_id
      FROM password_reset_requests
      WHERE email = $1
        AND role = $2
        AND reset_token_hash = $3
        AND reset_token_expires_at > now()
        AND verified_at IS NOT NULL
        AND is_used = false
      ORDER BY created_at DESC
      LIMIT 1
      FOR UPDATE
      `,
      [email, role, tokenHash]
    );

    if (resetResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Reset token is invalid or expired." });
    }

    const resetRequest = resetResult.rows[0];
    const userResult = await client.query("SELECT password_hash FROM users WHERE id = $1 FOR UPDATE", [resetRequest.user_id]);
    if (userResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "User not found." });
    }

    const isSamePassword = await bcrypt.compare(newPassword, userResult.rows[0].password_hash);
    if (isSamePassword) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "New password must be different from previous password." });
    }

    const hash = await bcrypt.hash(newPassword, PASSWORD_SALT_ROUNDS);
    await client.query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [hash, resetRequest.user_id]);
    await client.query(
      `
      UPDATE password_reset_requests
      SET is_used = true
      WHERE user_id = $1
        AND role = $2
        AND is_used = false
      `,
      [resetRequest.user_id, role]
    );

    await client.query("COMMIT");

    res.json({ message: "Password reset successfully." });
  } catch (err) {
    await client.query("ROLLBACK");
    logInternalError("AUTH_RESET_PASSWORD", err, { ip: req.ip });
    res.status(500).json({ error: "Failed to reset password." });
  } finally {
    client.release();
  }
});


// ==========================================
// SAVED ADDRESS APIs
// ==========================================

// GET ALL SAVED ADDRESSES
app.get("/api/addresses", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        address_id,
        full_name,
        phone,
        address_line1,
        address_line2,
        city,
        state,
        pincode,
        country,
        is_default
      FROM addresses
      WHERE user_id = $1
      ORDER BY is_default DESC, address_id DESC
      `,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    logInternalError("ADDRESSES_GET_ALL", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to load addresses." });
  }
});

// ADD NEW ADDRESS
app.post("/api/addresses", authenticateToken, async (req, res) => {
  try {
    const address = validateAndSanitizeAddressPayload(req.body);

    const result = await pool.query(
      `
      INSERT INTO addresses
      (
        user_id,
        full_name,
        phone,
        address_line1,
        address_line2,
        city,
        state,
        pincode,
        country,
        is_default
      )
      VALUES
      (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,false
      )
      RETURNING *
      `,
      [
        req.user.id,
        address.full_name,
        address.phone,
        address.address_line1,
        address.address_line2 || "",
        address.city,
        address.state,
        address.pincode,
        address.country,
      ]
    );

    res.status(201).json({
      message: "Address added successfully.",
      address: result.rows[0],
    });
  } catch (err) {
    if (err.message && err.message.includes("must")) {
      return res.status(400).json({ error: err.message });
    }
    logInternalError("ADDRESSES_ADD", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to add address." });
  }
});

// UPDATE ADDRESS
app.put("/api/addresses/:id", authenticateToken, async (req, res) => {
  try {
    const address = validateAndSanitizeAddressPayload(req.body);

    // Check if address belongs to logged-in user
    const check = await pool.query(
      `
      SELECT address_id
      FROM addresses
      WHERE address_id = $1
      AND user_id = $2
      `,
      [req.params.id, req.user.id]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ error: "Address not found." });
    }

    const result = await pool.query(
      `
      UPDATE addresses
      SET
        full_name = $1,
        phone = $2,
        address_line1 = $3,
        address_line2 = $4,
        city = $5,
        state = $6,
        pincode = $7,
        country = $8
      WHERE address_id = $9
      RETURNING *
      `,
      [
        address.full_name,
        address.phone,
        address.address_line1,
        address.address_line2 || "",
        address.city,
        address.state,
        address.pincode,
        address.country,
        req.params.id,
      ]
    );

    res.json({
      message: "Address updated successfully.",
      address: result.rows[0],
    });
  } catch (err) {
    if (err.message && err.message.includes("must")) {
      return res.status(400).json({ error: err.message });
    }
    logInternalError("ADDRESSES_UPDATE", err, { userId: req.user.id, addressId: req.params.id });
    res.status(500).json({ error: "Failed to update address." });
  }
});

// DELETE ADDRESS
app.delete("/api/addresses/:id", authenticateToken, async (req, res) => {
  try {
    // Check if address belongs to logged-in user
    const check = await pool.query(
      `
      SELECT address_id
      FROM addresses
      WHERE address_id = $1
      AND user_id = $2
      `,
      [req.params.id, req.user.id]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({
        error: "Address not found.",
      });
    }

    await pool.query(
      `
      DELETE FROM addresses
      WHERE address_id = $1
      `,
      [req.params.id]
    );

    res.json({
      message: "Address deleted successfully.",
    });
  } catch (err) {
    logInternalError("ADDRESSES_DELETE", err, { userId: req.user.id, addressId: req.params.id });

    if (err.code === "23503") {
      return res.status(400).json({
        error: "This address is linked to an order and cannot be deleted.",
      });
    }

    res.status(500).json({
      error: "Failed to delete address.",
    });
  }
});

// SET DEFAULT ADDRESS
app.patch("/api/addresses/:id/default", authenticateToken, async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Check if address belongs to logged-in user
    const check = await client.query(
      `
      SELECT address_id
      FROM addresses
      WHERE address_id = $1
      AND user_id = $2
      `,
      [req.params.id, req.user.id]
    );

    if (check.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        error: "Address not found.",
      });
    }

    // Remove previous default
    await client.query(
      `
      UPDATE addresses
      SET is_default = false
      WHERE user_id = $1
      `,
      [req.user.id]
    );

    // Set selected address as default
    await client.query(
      `
      UPDATE addresses
      SET is_default = true
      WHERE address_id = $1
      `,
      [req.params.id]
    );

    await client.query("COMMIT");

    res.json({
      message: "Default address updated successfully.",
    });
  } catch (err) {
    await client.query("ROLLBACK");
    logInternalError("ADDRESSES_SET_DEFAULT", err, { userId: req.user.id, addressId: req.params.id });

    res.status(500).json({
      error: "Failed to update default address.",
    });
  } finally {
    client.release();
  }
});

// ==========================================
// PRODUCTS CATALOG & FILTERS APIs
// ==========================================

const CUSTOMER_PRODUCT_SELECT = `
  pc.product_id,
  pc.product_id AS id,
  pc.title AS product_name,
  pc.title,
  pc.description,
  COALESCE(NULLIF(pc.discounted_price, 0), pc.price) AS price,
  CASE
    WHEN pc.discounted_price IS NOT NULL
      AND pc.discounted_price > 0
      AND pc.discounted_price < pc.price
    THEN pc.price
    ELSE NULL
  END AS discount_price,
  CASE
    WHEN pc.discounted_price IS NOT NULL
      AND pc.discounted_price > 0
      AND pc.discounted_price < pc.price
    THEN pc.price
    ELSE NULL
  END AS discounted_price,
  pc.discount_percent,
  pc.quantity AS stock,
  pc.quantity,
  pc.brand,
  pc.color,
  pc.is_active,
  pc.category_id,
  COALESCE(c.name, pc.category_name) AS category_name,
  COALESCE(c.name, pc.category_name) AS category,
  COALESCE(NULLIF(TRIM(pc.image_url), ''), NULLIF(TRIM(pc.gallery_image), '')) AS primary_image,
  COALESCE(NULLIF(TRIM(pc.image_url), ''), NULLIF(TRIM(pc.gallery_image), '')) AS image_url,
  pc.gallery_image,
  pc.created_at
`;

// GET All Products (With updated schema details and sorting)
app.get("/api/products", async (req, res) => {
  try {
    const { search, category, minPrice, maxPrice } = req.query;

    let query = `
      SELECT
        ${CUSTOMER_PRODUCT_SELECT}
      FROM product_catalogue pc
      LEFT JOIN categories c
        ON c.category_id = pc.category_id
      WHERE pc.is_active = true
    `;

    let params = [];

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (pc.title ILIKE $${params.length} OR pc.description ILIKE $${params.length})`;
    }

    if (category) {
      params.push(category);
      query += ` AND (COALESCE(c.name, pc.category_name) = $${params.length} OR CAST(pc.category_id AS TEXT) = $${params.length})`;
    }

    if (minPrice) {
      params.push(minPrice);
      query += ` AND COALESCE(NULLIF(pc.discounted_price, 0), pc.price) >= $${params.length}`;
    }

    if (maxPrice) {
      params.push(maxPrice);
      query += ` AND COALESCE(NULLIF(pc.discounted_price, 0), pc.price) <= $${params.length}`;
    }

    query += ` ORDER BY pc.created_at DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Failed to fetch products"
    });
  }
});

// GET Single Product
app.get("/api/products/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        ${CUSTOMER_PRODUCT_SELECT}
      FROM product_catalogue pc
      LEFT JOIN categories c
        ON c.category_id = pc.category_id
      WHERE pc.product_id = $1
        AND pc.is_active = true
      `,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Product not found"
      });
    }

    res.json(result.rows[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Failed"
    });
  }
});

// Categories API
app.get("/api/categories", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        category_id,
        name,
        description,
        image_url
      FROM categories
      ORDER BY name
    `);

    res.json(result.rows);

  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to fetch categories",
    });
  }
});

// ================================
// ADMIN CATEGORIES
// ================================

app.get("/api/admin/categories", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        category_id,
        name,
        description,
        image_url,
        created_at
      FROM categories
      ORDER BY created_at DESC
    `);

    res.json(result.rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Failed to fetch categories"
    });
  }
});

// ======================================
// ADD CATEGORY
// ======================================
app.post("/api/admin/categories", async (req, res) => {
  try {
    const { name, description, image_url } = req.body;

    if (!name) {
      return res.status(400).json({
        error: "Category name is required",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO categories
      (name, description, image_url)
      VALUES ($1, $2, $3)
      RETURNING *
      `,
      [
        name,
        description || "",
        image_url || "",
      ]
    );

    res.status(201).json(result.rows[0]);

  } catch (err) {
    console.error(err);

    if (err.code === "23505") {
      return res.status(400).json({
        error: "Category already exists",
      });
    }

    res.status(500).json({
      error: "Failed to create category",
    });
  }
});

// ======================================
// DELETE CATEGORY
// ======================================
app.delete("/api/admin/categories/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
      DELETE FROM categories
      WHERE category_id = $1
      RETURNING *
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Category not found",
      });
    }

    res.json({
      message: "Category deleted successfully",
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to delete category",
    });
  }
}); 

// ======================================
// UPDATE CATEGORY
// ======================================
app.put("/api/admin/categories/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, image_url } = req.body;

    if (!name) {
      return res.status(400).json({
        error: "Category name is required",
      });
    }

    const result = await pool.query(
      `
      UPDATE categories
      SET
        name = $1,
        description = $2,
        image_url = $3
      WHERE category_id = $4
      RETURNING *
      `,
      [
        name,
        description || "",
        image_url || "",
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Category not found",
      });
    }

    res.json(result.rows[0]);

  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to update category",
    });
  }
});

// ======================================
// ADMIN ORDERS
// ======================================
app.get("/api/admin/orders", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        o.order_id,
        o.user_id,
        o.total_amount,
        o.discount_amount,
        o.final_amount,
        o.status,
        o.payment_status,
        o.created_at,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        c.code AS coupon_code,

        COALESCE(
          (
            SELECT p.title
            FROM order_items oi
            JOIN product_catalogue p
            ON oi.product_id = p.product_id
            WHERE oi.order_id = o.order_id
            LIMIT 1
          ),
          'No Product'
        ) AS product,

        COALESCE(
          (
            SELECT p.image_url
            FROM order_items oi
            JOIN product_catalogue p
            ON oi.product_id = p.product_id
            WHERE oi.order_id = o.order_id
            LIMIT 1
          ),
          ''
        ) AS image

      FROM orders o
      LEFT JOIN coupons c
        ON c.coupon_id = o.coupon_id

      ORDER BY o.created_at DESC
    `);

    res.json(result.rows);

  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to fetch orders",
    });
  }
});

// ======================================
// UPDATE ORDER STATUS
// ======================================

app.put("/api/admin/orders/:id/status", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        error: "Order status is required",
      });
    }

    const result = await pool.query(
      `
      UPDATE orders
      SET
        status = $1,
        updated_at = CURRENT_TIMESTAMP
      WHERE order_id = $2
      RETURNING *
      `,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    res.json({
      message: "Order status updated successfully",
      order: result.rows[0],
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to update order status",
    });
  }
});

// ======================================
// GET SINGLE ORDER
// ======================================

app.get("/api/admin/orders/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Order Details
    const orderResult = await pool.query(
      `
      SELECT
        o.*,
        c.code AS coupon_code
      FROM orders o
      LEFT JOIN coupons c
        ON c.coupon_id = o.coupon_id
      WHERE o.order_id = $1
      `,
      [id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    // Order Items
    const itemsResult = await pool.query(
      `
      SELECT
        oi.order_item_id,
        oi.product_id,
        oi.quantity,

        oi.price_at_purchase AS price,

        p.title AS product_name,
        p.image_url

      FROM order_items oi

      JOIN product_catalogue p
        ON p.product_id = oi.product_id

      WHERE oi.order_id = $1
      `,
      [id]
    );

    res.json({
      order: orderResult.rows[0],
      items: itemsResult.rows,
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to fetch order details",
    });
  }

});


// ==========================================
// WISHLIST APIs
// ==========================================
async function getOrCreateWishlistId(db, userId) {
  let wishlist = await db.query(
    `
    SELECT id
    FROM wishlist
    WHERE user_id = $1
    `,
    [userId]
  );

  if (wishlist.rows.length === 0) {
    wishlist = await db.query(
      `
      INSERT INTO wishlist (user_id)
      VALUES ($1)
      RETURNING id
      `,
      [userId]
    );
  }

  return wishlist.rows[0].id;
}

async function getWishlistItems(db, userId) {
  const wishlistId = await getOrCreateWishlistId(db, userId);

  const result = await db.query(
    `
    SELECT
      wi.id AS wishlist_item_id,
      wi.product_id,
      ${CUSTOMER_PRODUCT_SELECT}
    FROM wishlist_items wi
    JOIN product_catalogue pc
      ON pc.product_id = wi.product_id
    LEFT JOIN categories c
      ON c.category_id = pc.category_id
    WHERE wi.wishlist_id = $1
    ORDER BY wi.created_at DESC
    `,
    [wishlistId]
  );

  return result.rows;
}

app.get("/api/wishlist", authenticateToken, async (req, res) => {
  try {
    const items = await getWishlistItems(pool, req.user.id);
    res.json(items);
  } catch (err) {
    console.error("Load Wishlist Error:", err);
    res.status(500).json({
      error: "Failed to load wishlist.",
    });
  }
});

app.post("/api/wishlist", authenticateToken, async (req, res) => {
  try {
    const { product_id } = req.body;

    if (!product_id) {
      return res.status(400).json({
        error: "Product ID is required.",
      });
    }

    const wishlistId = await getOrCreateWishlistId(pool, req.user.id);

    const product = await pool.query(
      `
      SELECT product_id
      FROM product_catalogue
      WHERE product_id = $1
        AND is_active = true
      `,
      [product_id]
    );

    if (product.rows.length === 0) {
      return res.status(404).json({
        error: "Product not found.",
      });
    }

    const existing = await pool.query(
      `
      SELECT id
      FROM wishlist_items
      WHERE wishlist_id = $1
        AND product_id = $2
      `,
      [wishlistId, product_id]
    );

    if (existing.rows.length === 0) {
      await pool.query(
        `
        INSERT INTO wishlist_items (wishlist_id, product_id)
        VALUES ($1, $2)
        `,
        [wishlistId, product_id]
      );
    }

    const items = await getWishlistItems(pool, req.user.id);

    res.status(existing.rows.length === 0 ? 201 : 200).json({
      message: existing.rows.length === 0 ? "Added to wishlist." : "Product already exists in wishlist.",
      items,
    });
  } catch (err) {
    console.error("Add Wishlist Item Error:", err);
    res.status(500).json({
      error: "Failed to update wishlist.",
    });
  }
});

app.delete("/api/wishlist/:id", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      DELETE FROM wishlist_items wi
      USING wishlist w
      WHERE wi.wishlist_id = w.id
        AND wi.product_id = $1
        AND w.user_id = $2
      RETURNING wi.id
      `,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Wishlist item not found.",
      });
    }

    const items = await getWishlistItems(pool, req.user.id);

    res.json({
      message: "Removed from wishlist.",
      items,
    });
  } catch (err) {
    console.error("Delete Wishlist Item Error:", err);
    res.status(500).json({
      error: "Failed to remove wishlist item.",
    });
  }
});

// ==========================================
// SHOPPING CART SYSTEM APIs
// ==========================================

function parseCartQuantity(value) {
  const parsedQuantity = Number(value);

  if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
    const error = new Error("Quantity must be a positive integer.");
    error.statusCode = 400;
    throw error;
  }

  return parsedQuantity;
}

async function getOrCreateCartId(db, userId) {
  let cart = await db.query(
    `
    SELECT id
    FROM cart
    WHERE user_id = $1
    `,
    [userId]
  );

  if (cart.rows.length === 0) {
    cart = await db.query(
      `
      INSERT INTO cart(user_id)
      VALUES ($1)
      RETURNING id
      `,
      [userId]
    );
  }

  return cart.rows[0].id;
}

async function getCartItemsByCartId(db, cartId, options = {}) {
  const lockClause = options.forUpdate ? "FOR UPDATE OF ci" : "";

  const result = await db.query(
    `
    SELECT
      ci.id,
      ci.product_id,
      ci.quantity,
      ci.price_at_time,
      (ci.quantity * ci.price_at_time) AS subtotal,
      pc.title,
      pc.title AS name,
      COALESCE(c.name, pc.category_name) AS category,
      COALESCE(NULLIF(TRIM(pc.image_url), ''), NULLIF(TRIM(pc.gallery_image), '')) AS image_url,
      CASE
        WHEN pc.discounted_price IS NOT NULL
          AND pc.discounted_price > 0
          AND pc.discounted_price < pc.price
        THEN pc.price
        ELSE NULL
      END AS discounted_price
    FROM cart_items ci
    JOIN product_catalogue pc
      ON pc.product_id = ci.product_id
    LEFT JOIN categories c
      ON c.category_id = pc.category_id
    WHERE ci.cart_id = $1
    ORDER BY ci.id DESC
    ${lockClause}
    `,
    [cartId]
  );

  return result.rows.map((item) => ({
    ...item,
    quantity: Number(item.quantity || 0),
    price_at_time: Number(item.price_at_time || 0),
    subtotal: Number(item.subtotal || 0),
    discounted_price: Number(item.discounted_price || 0),
  }));
}

function calculateCartSummary(items) {
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price_at_time || 0) * Number(item.quantity || 0),
    0
  );

  const totalItems = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  return {
    subtotal: parseFloat(subtotal.toFixed(2)),
    total_items: totalItems,
  };
}

async function getRefreshedCartPayload(db, userId) {
  const cartId = await getOrCreateCartId(db, userId);
  const items = await getCartItemsByCartId(db, cartId);

  return {
    cart_id: cartId,
    items,
    summary: calculateCartSummary(items),
  };
}

// GET CART
app.get("/api/cart", authenticateToken, async (req, res) => {
  try {
    const cartPayload = await getRefreshedCartPayload(pool, req.user.id);
    res.json(cartPayload.items);
  } catch (err) {
    console.error("Load Cart Error:", err);
    res.status(500).json({
      error: "Failed to load cart.",
    });
  }
});

// ADD TO CART
app.post("/api/cart", authenticateToken, async (req, res) => {
  try {
    const { product_id } = req.body;
    const quantity = parseCartQuantity(req.body.quantity ?? 1);

    if (!product_id) {
      return res.status(400).json({
        error: "Product ID is required.",
      });
    }

    const cartId = await getOrCreateCartId(pool, req.user.id);

    const product = await pool.query(
      `
      SELECT
        COALESCE(NULLIF(discounted_price, 0), price) AS current_price
      FROM product_catalogue
      WHERE product_id = $1
      `,
      [product_id]
    );

    if (product.rows.length === 0) {
      return res.status(404).json({
        error: "Product not found.",
      });
    }

    const price = parseFloat(product.rows[0].current_price);

    const existing = await pool.query(
      `
      SELECT id, quantity
      FROM cart_items
      WHERE cart_id = $1
        AND product_id = $2
      `,
      [cartId, product_id]
    );

    if (existing.rows.length > 0) {
      const nextQuantity = Number(existing.rows[0].quantity) + quantity;

      await pool.query(
        `
        UPDATE cart_items
        SET
          quantity = $1,
          subtotal = $2
        WHERE id = $3
        `,
        [nextQuantity, nextQuantity * price, existing.rows[0].id]
      );
    } else {
      await pool.query(
        `
        INSERT INTO cart_items
        (
          cart_id,
          product_id,
          quantity,
          price_at_time,
          subtotal
        )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [cartId, product_id, quantity, price, quantity * price]
      );
    }

    const cartPayload = await getRefreshedCartPayload(pool, req.user.id);

    res.json({
      message: "Added to cart.",
      items: cartPayload.items,
      summary: cartPayload.summary,
    });
  } catch (err) {
    console.error("Add To Cart Error:", err);

    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to add item.",
    });
  }
});

// UPDATE CART ITEM
app.put("/api/cart/:id", authenticateToken, async (req, res) => {
  try {
    const quantity = parseCartQuantity(req.body.quantity);

    const item = await pool.query(
      `
      SELECT
        ci.id,
        ci.price_at_time,
        c.user_id
      FROM cart_items ci
      JOIN cart c
        ON c.id = ci.cart_id
      WHERE ci.id = $1
        AND c.user_id = $2
      `,
      [req.params.id, req.user.id]
    );

    if (item.rows.length === 0) {
      return res.status(404).json({
        error: "Item not found.",
      });
    }

    const subtotal = quantity * parseFloat(item.rows[0].price_at_time);

    await pool.query(
      `
      UPDATE cart_items
      SET
        quantity = $1,
        subtotal = $2
      WHERE id = $3
      `,
      [quantity, subtotal, req.params.id]
    );

    const cartPayload = await getRefreshedCartPayload(pool, req.user.id);

    res.json({
      message: "Cart updated.",
      items: cartPayload.items,
      summary: cartPayload.summary,
    });
  } catch (err) {
    console.error("Update Cart Error:", err);

    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Update failed.",
    });
  }
});

// DELETE CART ITEM
app.delete("/api/cart/:id", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      DELETE FROM cart_items ci
      USING cart c
      WHERE ci.cart_id = c.id
        AND ci.id = $1
        AND c.user_id = $2
      RETURNING ci.id
      `,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Item not found.",
      });
    }

    const cartPayload = await getRefreshedCartPayload(pool, req.user.id);

    res.json({
      message: "Removed.",
      items: cartPayload.items,
      summary: cartPayload.summary,
    });
  } catch (err) {
    console.error("Delete Cart Item Error:", err);

    res.status(500).json({
      error: "Delete failed.",
    });
  }
});

// ==========================================
// CHECKOUT & ORDERS ENGINE APIs
// ==========================================

// 1. PLACE A NEW ORDER
app.post("/api/orders", authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Check customer account status before placing order
    const userStatusResult = await client.query(
      `
      SELECT status
      FROM users
      WHERE id = $1
      `,
      [req.user.id]
    );

    if (userStatusResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        error: "User not found.",
      });
    }

    const customerStatus = userStatusResult.rows[0].status?.toLowerCase();

    if (customerStatus === "blocked") {
      await client.query("ROLLBACK");
      return res.status(403).json({
        error:
          "Your account has been blocked. You cannot place orders. Please contact support.",
      });
    }

    // 2. Fetch billing address from DB
    const { address_id, coupon_code } = req.body;

    const address = await client.query(
      `
      SELECT *
      FROM addresses
      WHERE address_id = $1
      AND user_id = $2
      `,
      [address_id, req.user.id]
    );

    if (address.rows.length === 0) {
      await client.query("ROLLBACK"); 
      return res.status(404).json({
        error: "Address not found.",
      });
    }

    const addressData = address.rows[0];
    const addressId = addressData.address_id;

    // 3. Find or auto-create user's cart
    const cartId = await getOrCreateCartId(client, req.user.id);
    // 4. Fetch cart items using the latest database state
    const cartItems = await getCartItemsByCartId(client, cartId, {
      forUpdate: true,
    });

    if (cartItems.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "Cart is empty",
      });
    }

    const invalidQuantityItem = cartItems.find((item) => Number(item.quantity) <= 0);
    if (invalidQuantityItem) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "Cart contains an invalid item quantity.",
      });
    }

    // 5. Calculate order totals from the latest cart rows
    const subtotal = parseFloat(
      cartItems
        .reduce(
          (sum, item) =>
            sum + Number(item.price_at_time || 0) * Number(item.quantity || 0),
          0
        )
        .toFixed(2)
    );

    let appliedCoupon = null;
    let discountAmount = 0;
    const normalizedCouponCode = normalizeCouponCode(coupon_code);

    if (normalizedCouponCode) {
      appliedCoupon = await getCouponByCode(client, normalizedCouponCode);

      if (!appliedCoupon) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "Coupon not found.",
        });
      }

      if (!appliedCoupon.is_active) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "This coupon is inactive.",
        });
      }

      if (isCouponExpired(appliedCoupon.expiry_date)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "This coupon has expired.",
        });
      }

      if (subtotal < Number(appliedCoupon.min_order_amount || 0)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `Minimum order amount of ₹${appliedCoupon.min_order_amount} required.`,
        });
      }
      
      // Check overall usage limit
      if (
        appliedCoupon.usage_limit !== null &&
        Number(appliedCoupon.used_count) >= Number(appliedCoupon.usage_limit)
      ) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: "Coupon usage limit exceeded.",
        });
      }

      // Check per-user usage
      const usageResult = await client.query(
        `
        SELECT COUNT(*)::int AS total
        FROM coupon_usage
        WHERE coupon_id = $1
          AND user_id = $2
        `,
        [
          appliedCoupon.coupon_id,
          req.user.id,
        ]
      );

      if (
        appliedCoupon.per_user_limit !== null &&
        usageResult.rows[0].total >= Number(appliedCoupon.per_user_limit)
      ) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: `You can use this coupon only ${appliedCoupon.per_user_limit} time(s).`,
        });
      }
      discountAmount = calculateCouponDiscount(appliedCoupon, subtotal);
    }

    const finalAmount = parseFloat(Math.max(0, subtotal - discountAmount).toFixed(2));

    // 6. Insert new order record
    const orderResult = await client.query(
      `
      INSERT INTO orders
      (
        user_id,
        address_id,
        customer_name,
        customer_email,
        customer_phone,
        shipping_address_line1,
        shipping_address_line2,
        shipping_city,
        shipping_state,
        shipping_pincode,
        shipping_country,
        total_amount,
        coupon_id,
        discount_amount,
        final_amount,
        status,
        payment_status
      )
      VALUES
      (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending', 'pending'
      )
      RETURNING order_id
      `,
      [
        req.user.id,
        addressId,
        addressData.full_name,
        req.user.email,
        addressData.phone,
        addressData.address_line1,
        addressData.address_line2,
        addressData.city,
        addressData.state,
        addressData.pincode,
        addressData.country,
        subtotal,
        appliedCoupon?.coupon_id || null,
        discountAmount,
        finalAmount,
      ]
    );

    const orderId = orderResult.rows[0].order_id;
    // 7. Insert individual items into order_items
    for (const item of cartItems) {
      await client.query(
        `
        INSERT INTO order_items
        (
          order_id,
          product_id,
          quantity,
          price_at_purchase
        )
        VALUES
        (
          $1, $2, $3, $4
        )
        `,
        [
          orderId,
          item.product_id,
          item.quantity,
          item.price_at_time,
        ]
      );
    }
    
    if (appliedCoupon) {

      // Increase coupon usage count
      await client.query(
        `
        UPDATE coupons
        SET
          used_count = used_count + 1,
          updated_at = NOW()
        WHERE coupon_id = $1
        `,
        [appliedCoupon.coupon_id]
      );

      // Save coupon usage history
      await client.query(
        `
        INSERT INTO coupon_usage
        (
          coupon_id,
          user_id,
          order_id
        )
        VALUES
        (
          $1,
          $2,
          $3
        )
        `,
        [
          appliedCoupon.coupon_id,
          req.user.id,
          orderId,
        ]
      );
    }
    // 8. Clear cart items
    await client.query(
      `
      DELETE FROM cart_items
      WHERE cart_id = $1
      `,
      [cartId]
    );

    // 9. Log activity into activity_logs table
    await client.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES
      (
        $1, $2, $3, $4, $5, $6
      )
      `,
      [
        "order",
        "New Order Received",
        `Order #${orderId} placed successfully.`,
        orderId,
        "order",
        req.user.id,
      ]
    );

    // 10. Commit transaction
    await client.query("COMMIT");

    res.status(201).json({
      message: "Order placed!",
      orderId,
      subtotal,
      discount_amount: discountAmount,
      final_amount: finalAmount,
      coupon_code: appliedCoupon?.code || null,
    });
  } catch (err) {
    await client.query("ROLLBACK");

    console.error("========== CHECKOUT ERROR ==========");
    console.error("MESSAGE:", err.message);
    res.status(500).json({
      error: err.message,
    });
  } finally {
    client.release();
  }
});

// 2. GET ALL ORDERS FOR A USER
app.get("/api/orders", authenticateToken, async (req, res) => {
  try {
    const o = await pool.query(
      `
      SELECT
        o.*,
        c.code AS coupon_code
      FROM orders o
      LEFT JOIN coupons c
        ON c.coupon_id = o.coupon_id
      WHERE o.user_id = $1
      ORDER BY o.created_at DESC
      `,
      [req.user.id]
    );
    res.json(o.rows);
  } catch (err) {
    console.error("Fetch Orders Error:", err);
    res.status(500).json({ error: "Failed to fetch orders." });
  }
});

// 3. GET ORDER DETAILS BY ID
app.get("/api/orders/:id", authenticateToken, async (req, res) => {
  try {
    const order = await pool.query(
      `
      SELECT
        o.*,
        c.code AS coupon_code
      FROM orders o
      LEFT JOIN coupons c
        ON c.coupon_id = o.coupon_id
      WHERE o.order_id = $1
        AND o.user_id = $2
      `,
      [req.params.id, req.user.id]
    );

    if (order.rows.length === 0) {
      return res.status(404).json({ error: "Order not found." });
    }

    const items = await pool.query(
      `
      SELECT
        oi.*,
        p.title,
        p.image_url
      FROM order_items oi
      JOIN product_catalogue p
        ON oi.product_id = p.product_id
      WHERE oi.order_id = $1
      `,
      [req.params.id]
    );

    return res.json({
      order: order.rows[0],
      items: items.rows,
    });

  } catch (err) {
    console.error("Fetch Order Details Error:", err);
    return res.status(500).json({
      error: "Failed to fetch order details.",
    });
  }
});

// 4. CANCEL ORDER
app.patch("/api/orders/:id/cancel", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const order = await pool.query(
      `
      SELECT *
      FROM orders
      WHERE order_id = $1
      AND user_id = $2
      `,
      [id, req.user.id]
    );

    if (order.rows.length === 0) {
      return res.status(404).json({
        error: "Order not found.",
      });
    }

    const currentStatus = order.rows[0].status?.toLowerCase();

    if (
      currentStatus === "delivered" ||
      currentStatus === "cancelled"
    ) {
      return res.status(400).json({
        error: "This order cannot be cancelled.",
      });
    }

    await pool.query(
      `
      UPDATE orders
      SET status = 'cancelled'
      WHERE order_id = $1
      `,
      [id]
    );

    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES
      (
        $1, $2, $3, $4, $5, $6
      )
      `,
      [
        "order",
        "Order Cancelled",
        `Order #${id} cancelled by customer.`,
        id,
        "order",
        req.user.id,
      ]
    );

    return res.json({
      message: "Order cancelled successfully!",
    });
  } catch (err) {
    console.error("Cancel Order Error:", err);

    return res.status(500).json({
      error: "Failed to cancel order.",
    });
  }
});

// ==========================================
// REVIEWS & MODERATION APIs
// ==========================================
app.get("/api/reviews", async (req, res) => {
  try {
    const { product_id, includePending } = req.query;

    const values = [];
    const conditions = [];

    if (product_id) {
      values.push(product_id);
      conditions.push(`r.product_id = $${values.length}`);
    }

    if (includePending !== "true") {
      conditions.push(`LOWER(COALESCE(r.status, 'approved')) = 'approved'`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const reviewsResult = await pool.query(
      `
      SELECT
        r.id,
        r.product_id,
        r.user_id,
        r.rating,
        r.review,
        r.created_at,
        r.updated_at,
        COALESCE(r.status, 'approved') AS status,
        COALESCE(r.verified_purchase, false) AS verified_purchase,
        u.full_name AS customer_name,
        COALESCE(
          (
            SELECT json_agg(json_build_object('image_id', ri.image_id, 'image_url', ri.image_url) ORDER BY ri.image_id)
            FROM review_images ri
            WHERE ri.review_id = r.id
          ),
          '[]'::json
        ) AS images,
        (
          SELECT json_build_object(
            'reply_id', rr.reply_id,
            'reply', rr.reply,
            'admin_id', rr.admin_id,
            'created_at', rr.created_at
          )
          FROM review_replies rr
          WHERE rr.review_id = r.id
        ) AS reply
      FROM reviews r
      JOIN users u
        ON u.id = r.user_id
      ${whereClause}
      ORDER BY r.created_at DESC
      `,
      values
    );

    const summaryResult = await pool.query(
      `
      SELECT
        COALESCE(ROUND(AVG(rating)::numeric, 2), 0) AS average_rating,
        COUNT(*)::int AS total_reviews
      FROM reviews
      WHERE ($1::int IS NULL OR product_id = $1::int)
        AND LOWER(COALESCE(status, 'approved')) = 'approved'
      `,
      [product_id ? Number(product_id) : null]
    );

    res.json({
      summary: summaryResult.rows[0],
      reviews: reviewsResult.rows,
    });
  } catch (err) {
    console.error("Fetch reviews error:", err);
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
});

app.post("/api/reviews", authenticateToken, async (req, res) => {
  let client;
  try {
    const { product_id, rating, review } = req.body;
    const normalizedRating = Number(rating);

    if (!product_id || !normalizedRating || normalizedRating < 1 || normalizedRating > 5) {
      return res.status(400).json({ error: "product_id and valid rating are required." });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const purchaseCheck = await client.query(
      `
      SELECT 1
      FROM orders o
      JOIN order_items oi
        ON oi.order_id = o.order_id
      WHERE o.user_id = $1
        AND oi.product_id = $2
        AND LOWER(o.status) IN ('confirmed', 'shipped', 'delivered')
      LIMIT 1
      `,
      [req.user.id, product_id]
    );

    if (purchaseCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Only verified purchasers can review this product." });
    }

    const existing = await client.query(
      `SELECT id FROM reviews WHERE user_id = $1 AND product_id = $2 LIMIT 1`,
      [req.user.id, product_id]
    );

    if (existing.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Review already exists for this product. Please edit it." });
    }

    const created = await client.query(
      `
      INSERT INTO reviews (user_id, product_id, rating, review, status, verified_purchase, created_at, updated_at)
      VALUES ($1, $2, $3, $4, 'pending', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
      `,
      [req.user.id, product_id, normalizedRating, review || null]
    );

    await client.query(
      `
      INSERT INTO notifications (user_id, title, message, is_read, notification_type, entity_type, entity_id, route)
      VALUES ($1, $2, $3, false, 'review_alert', 'review', $4, '/admin/reviews')
      `,
      [
        req.user.id,
        "Review Submitted",
        "Your review has been submitted and is pending moderation.",
        String(created.rows[0].id),
      ]
    );

    await client.query(
      `
      INSERT INTO activity_logs (activity_type, title, description, entity_id, entity_type, created_by)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        "review",
        "Review Submitted",
        `Review submitted for product #${product_id}.`,
        String(created.rows[0].id),
        "review",
        req.user.id,
      ]
    );

    await client.query("COMMIT");
    res.status(201).json({ message: "Review submitted successfully.", review: created.rows[0] });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK");
    }
    console.error("Create review error:", err);
    res.status(500).json({ error: "Failed to submit review" });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.put("/api/reviews/:id", authenticateToken, async (req, res) => {
  try {
    const { rating, review } = req.body;
    const reviewId = req.params.id;
    const normalizedRating = Number(rating);

    if (!normalizedRating || normalizedRating < 1 || normalizedRating > 5) {
      return res.status(400).json({ error: "Valid rating is required." });
    }

    const result = await pool.query(
      `
      UPDATE reviews
      SET
        rating = $1,
        review = $2,
        status = 'pending',
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
        AND user_id = $4
      RETURNING *
      `,
      [normalizedRating, review || null, reviewId, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Review not found." });
    }

    res.json({ message: "Review updated and sent for re-approval.", review: result.rows[0] });
  } catch (err) {
    console.error("Update review error:", err);
    res.status(500).json({ error: "Failed to update review." });
  }
});

app.delete("/api/reviews/:id", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      DELETE FROM reviews
      WHERE id = $1
        AND user_id = $2
      RETURNING id
      `,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Review not found." });
    }

    res.json({ message: "Review deleted successfully." });
  } catch (err) {
    console.error("Delete review error:", err);
    res.status(500).json({ error: "Failed to delete review." });
  }
});

app.post("/api/reviews/:id/images", authenticateToken, async (req, res) => {
  try {
    const { images } = req.body;
    const reviewId = Number(req.params.id);

    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: "images array is required." });
    }

    const ownedReview = await pool.query(
      `SELECT id FROM reviews WHERE id = $1 AND user_id = $2`,
      [reviewId, req.user.id]
    );

    if (ownedReview.rows.length === 0) {
      return res.status(404).json({ error: "Review not found." });
    }

    const values = [];
    const placeholders = [];
    let idx = 1;
    images.forEach((url) => {
      placeholders.push(`($${idx}, $${idx + 1})`);
      values.push(reviewId, url);
      idx += 2;
    });

    await pool.query(
      `
      INSERT INTO review_images (review_id, image_url)
      VALUES ${placeholders.join(", ")}
      `,
      values
    );

    res.status(201).json({ message: "Review images uploaded." });
  } catch (err) {
    console.error("Review image upload error:", err);
    res.status(500).json({ error: "Failed to upload review images." });
  }
});

app.get(
  "/api/admin/reviews",
  authenticateToken,
  requireAdmin,
  requirePermission("reviews.read"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `
        SELECT
          r.*,
          u.full_name AS customer_name,
          p.title AS product_title,
          COALESCE(
            (
              SELECT json_agg(json_build_object('image_id', ri.image_id, 'image_url', ri.image_url) ORDER BY ri.image_id)
              FROM review_images ri
              WHERE ri.review_id = r.id
            ),
            '[]'::json
          ) AS images,
          (
            SELECT json_build_object('reply_id', rr.reply_id, 'reply', rr.reply, 'created_at', rr.created_at)
            FROM review_replies rr
            WHERE rr.review_id = r.id
          ) AS reply
        FROM reviews r
        JOIN users u ON u.id = r.user_id
        JOIN product_catalogue p ON p.product_id = r.product_id
        ORDER BY r.created_at DESC
        `
      );

      res.json(result.rows);
    } catch (err) {
      console.error("Fetch admin reviews error:", err);
      res.status(500).json({ error: "Failed to fetch reviews." });
    }
  }
);

app.put(
  "/api/admin/reviews/:id/approve",
  authenticateToken,
  requireAdmin,
  requirePermission("reviews.update"),
  async (req, res) => {
    let client;
    try {
      client = await pool.connect();
      await client.query("BEGIN");

      const updated = await client.query(
        `
        UPDATE reviews
        SET status = 'approved',
            approved_by = $1,
            approved_at = CURRENT_TIMESTAMP,
            rejection_reason = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *
        `,
        [req.user.id, req.params.id]
      );

      if (updated.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Review not found." });
      }

      const review = updated.rows[0];

      const ratingStats = await client.query(
        `
        SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 0) AS avg_rating
        FROM reviews
        WHERE product_id = $1
          AND LOWER(COALESCE(status, 'approved')) = 'approved'
        `,
        [review.product_id]
      );

      const avgRating = Number(ratingStats.rows[0]?.avg_rating || 0);

      await createNotification({
        userId: review.user_id,
        title: "Review Approved",
        message: "Your review has been approved and is now visible.",
        type: "review_alert",
        entityType: "review",
        entityId: String(review.id),
        route: `/product/${review.product_id}`,
      });

      await client.query(
        `
        INSERT INTO activity_logs (activity_type, title, description, entity_id, entity_type, created_by)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          "review",
          "Review Approved",
          `Review #${review.id} approved. Product avg rating: ${avgRating}.`,
          String(review.id),
          "review",
          req.user.id,
        ]
      );

      await client.query("COMMIT");
      res.json({ message: "Review approved.", review });
    } catch (err) {
      if (client) {
        await client.query("ROLLBACK");
      }
      console.error("Approve review error:", err);
      res.status(500).json({ error: "Failed to approve review." });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

app.put(
  "/api/admin/reviews/:id/reject",
  authenticateToken,
  requireAdmin,
  requirePermission("reviews.update"),
  async (req, res) => {
    try {
      const { rejection_reason } = req.body;
      const updated = await pool.query(
        `
        UPDATE reviews
        SET status = 'rejected',
            rejection_reason = $1,
            approved_by = $2,
            approved_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $3
        RETURNING *
        `,
        [rejection_reason || "Rejected by moderator.", req.user.id, req.params.id]
      );

      if (updated.rows.length === 0) {
        return res.status(404).json({ error: "Review not found." });
      }

      await createNotification({
        userId: updated.rows[0].user_id,
        title: "Review Rejected",
        message: "Your review was rejected by the moderation team.",
        type: "review_alert",
        entityType: "review",
        entityId: String(updated.rows[0].id),
        route: `/profile`,
      });

      res.json({ message: "Review rejected.", review: updated.rows[0] });
    } catch (err) {
      console.error("Reject review error:", err);
      res.status(500).json({ error: "Failed to reject review." });
    }
  }
);

app.post(
  "/api/admin/reviews/:id/reply",
  authenticateToken,
  requireAdmin,
  requirePermission("reviews.update"),
  async (req, res) => {
    try {
      const { reply } = req.body;
      if (!reply || !String(reply).trim()) {
        return res.status(400).json({ error: "reply is required." });
      }

      const reviewResult = await pool.query(`SELECT * FROM reviews WHERE id = $1`, [req.params.id]);
      if (reviewResult.rows.length === 0) {
        return res.status(404).json({ error: "Review not found." });
      }

      const upsert = await pool.query(
        `
        INSERT INTO review_replies (review_id, admin_id, reply, created_at, updated_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (review_id)
        DO UPDATE SET
          admin_id = EXCLUDED.admin_id,
          reply = EXCLUDED.reply,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *
        `,
        [req.params.id, req.user.id, String(reply).trim()]
      );

      await createNotification({
        userId: reviewResult.rows[0].user_id,
        title: "Reply to Your Review",
        message: "Store team has replied to your review.",
        type: "review_alert",
        entityType: "review",
        entityId: String(req.params.id),
        route: `/product/${reviewResult.rows[0].product_id}`,
      });

      res.status(201).json({ message: "Reply saved successfully.", reply: upsert.rows[0] });
    } catch (err) {
      console.error("Reply review error:", err);
      res.status(500).json({ error: "Failed to save review reply." });
    }
  }
);

// ==========================================
// RETURNS & REFUNDS APIs
// ==========================================
app.post("/api/returns", authenticateToken, async (req, res) => {
  let client;
  try {
    const { order_id, reason, details, items, images } = req.body;

    if (!order_id || !reason) {
      return res.status(400).json({ error: "order_id and reason are required." });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const orderResult = await client.query(
      `
      SELECT order_id, user_id, status, total_amount
      FROM orders
      WHERE order_id = $1 AND user_id = $2
      `,
      [order_id, req.user.id]
    );

    if (orderResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Order not found." });
    }

    const order = orderResult.rows[0];
    const orderStatus = String(order.status || "").toLowerCase();
    if (!["delivered", "shipped", "confirmed"].includes(orderStatus)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Return is not available for this order status." });
    }

    const existingReturn = await client.query(
      `
      SELECT return_id
      FROM returns
      WHERE order_id = $1 AND user_id = $2
        AND LOWER(status) IN ('requested', 'approved', 'in_transit', 'received', 'refund_pending')
      LIMIT 1
      `,
      [order_id, req.user.id]
    );

    if (existingReturn.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "An active return request already exists for this order." });
    }

    const createdReturn = await client.query(
      `
      INSERT INTO returns
        (order_id, user_id, reason, details, status, refund_status, requested_at)
      VALUES
        ($1, $2, $3, $4, 'requested', 'pending', CURRENT_TIMESTAMP)
      RETURNING *
      `,
      [order_id, req.user.id, reason.trim(), details || null]
    );

    const returnId = createdReturn.rows[0].return_id;

    await client.query(
      `
      INSERT INTO return_status_history (return_id, status, remarks, updated_by, created_at)
      VALUES ($1, 'requested', $2, $3, CURRENT_TIMESTAMP)
      `,
      [returnId, "Return request submitted by customer.", req.user.id]
    );

    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        await client.query(
          `
          INSERT INTO return_items (return_id, order_item_id, quantity)
          VALUES ($1, $2, $3)
          `,
          [returnId, item.order_item_id, item.quantity || 1]
        );
      }
    }

    if (Array.isArray(images) && images.length > 0) {
      for (const imageUrl of images) {
        await client.query(
          `
          INSERT INTO return_images (return_id, image_url)
          VALUES ($1, $2)
          `,
          [returnId, imageUrl]
        );
      }
    }

    await createNotification({
      userId: req.user.id,
      title: "Return Request Submitted",
      message: `Your return request for order #${order_id} has been submitted.`,
      type: "return_alert",
      entityType: "return",
      entityId: String(returnId),
      route: `/returns/${returnId}`,
    });

    await client.query(
      `
      INSERT INTO activity_logs (activity_type, title, description, entity_id, entity_type, created_by)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        "return",
        "Return Requested",
        `Customer requested return for order #${order_id}.`,
        String(returnId),
        "return",
        req.user.id,
      ]
    );

    await client.query("COMMIT");
    return res.status(201).json({ message: "Return request created successfully.", return: createdReturn.rows[0] });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK");
    }
    console.error("Create return error:", err);
    return res.status(500).json({ error: "Failed to create return request." });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.get("/api/returns", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        r.*,
        o.total_amount,
        (
          SELECT COALESCE(json_agg(json_build_object('image_id', ri.image_id, 'image_url', ri.image_url) ORDER BY ri.image_id), '[]'::json)
          FROM return_images ri
          WHERE ri.return_id = r.return_id
        ) AS images,
        (
          SELECT COALESCE(json_agg(json_build_object('history_id', h.history_id, 'status', h.status, 'remarks', h.remarks, 'created_at', h.created_at) ORDER BY h.created_at), '[]'::json)
          FROM return_status_history h
          WHERE h.return_id = r.return_id
        ) AS timeline
      FROM returns r
      JOIN orders o ON o.order_id = r.order_id
      WHERE r.user_id = $1
      ORDER BY r.requested_at DESC
      `,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (err) {
    console.error("Fetch customer returns error:", err);
    return res.status(500).json({ error: "Failed to fetch returns." });
  }
});

app.get("/api/returns/:id", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT *
      FROM returns
      WHERE return_id = $1
        AND user_id = $2
      `,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Return not found." });
    }

    const returnId = result.rows[0].return_id;
    const [items, images, timeline, refund] = await Promise.all([
      pool.query(
        `
        SELECT ri.*, oi.product_id, oi.price_at_purchase
        FROM return_items ri
        JOIN order_items oi ON oi.order_item_id = ri.order_item_id
        WHERE ri.return_id = $1
        `,
        [returnId]
      ),
      pool.query(`SELECT * FROM return_images WHERE return_id = $1 ORDER BY image_id ASC`, [returnId]),
      pool.query(`SELECT * FROM return_status_history WHERE return_id = $1 ORDER BY created_at ASC`, [returnId]),
      pool.query(`SELECT * FROM refunds WHERE return_id = $1`, [returnId]),
    ]);

    return res.json({
      return: result.rows[0],
      items: items.rows,
      images: images.rows,
      timeline: timeline.rows,
      refund: refund.rows[0] || null,
    });
  } catch (err) {
    console.error("Fetch return details error:", err);
    return res.status(500).json({ error: "Failed to fetch return details." });
  }
});

app.post("/api/returns/:id/images", authenticateToken, async (req, res) => {
  try {
    const { images } = req.body;
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: "images array is required." });
    }

    const returnCheck = await pool.query(
      `SELECT return_id FROM returns WHERE return_id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (returnCheck.rows.length === 0) {
      return res.status(404).json({ error: "Return request not found." });
    }

    for (const url of images) {
      await pool.query(
        `INSERT INTO return_images (return_id, image_url) VALUES ($1, $2)`,
        [req.params.id, url]
      );
    }

    return res.status(201).json({ message: "Return images added successfully." });
  } catch (err) {
    console.error("Upload return images error:", err);
    return res.status(500).json({ error: "Failed to upload return images." });
  }
});

app.get(
  "/api/admin/returns",
  authenticateToken,
  requireAdmin,
  requirePermission("returns.read"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `
        SELECT
          r.*,
          u.full_name AS customer_name,
          u.email AS customer_email,
          o.total_amount
        FROM returns r
        JOIN users u ON u.id = r.user_id
        JOIN orders o ON o.order_id = r.order_id
        ORDER BY r.requested_at DESC
        `
      );

      res.json(result.rows);
    } catch (err) {
      console.error("Fetch admin returns error:", err);
      res.status(500).json({ error: "Failed to fetch returns." });
    }
  }
);

app.get(
  "/api/admin/returns/:id",
  authenticateToken,
  requireAdmin,
  requirePermission("returns.read"),
  async (req, res) => {
    try {
      const returnResult = await pool.query(
        `
        SELECT r.*, u.full_name AS customer_name, u.email AS customer_email
        FROM returns r
        JOIN users u ON u.id = r.user_id
        WHERE r.return_id = $1
        `,
        [req.params.id]
      );

      if (returnResult.rows.length === 0) {
        return res.status(404).json({ error: "Return not found." });
      }

      const returnId = returnResult.rows[0].return_id;
      const [items, images, timeline, refund] = await Promise.all([
        pool.query(
          `
          SELECT ri.*, oi.product_id, oi.quantity AS ordered_quantity, oi.price_at_purchase
          FROM return_items ri
          JOIN order_items oi ON oi.order_item_id = ri.order_item_id
          WHERE ri.return_id = $1
          `,
          [returnId]
        ),
        pool.query(`SELECT * FROM return_images WHERE return_id = $1 ORDER BY image_id ASC`, [returnId]),
        pool.query(`SELECT * FROM return_status_history WHERE return_id = $1 ORDER BY created_at ASC`, [returnId]),
        pool.query(`SELECT * FROM refunds WHERE return_id = $1`, [returnId]),
      ]);

      res.json({
        return: returnResult.rows[0],
        items: items.rows,
        images: images.rows,
        timeline: timeline.rows,
        refund: refund.rows[0] || null,
      });
    } catch (err) {
      console.error("Fetch return details admin error:", err);
      res.status(500).json({ error: "Failed to fetch return details." });
    }
  }
);

app.put(
  "/api/admin/returns/:id/status",
  authenticateToken,
  requireAdmin,
  requirePermission("returns.update"),
  async (req, res) => {
    let client;
    try {
      const { status, admin_note, remarks } = req.body;
      if (!status) {
        return res.status(400).json({ error: "status is required." });
      }

      client = await pool.connect();
      await client.query("BEGIN");

      const updated = await client.query(
        `
        UPDATE returns
        SET
          status = $1,
          admin_note = COALESCE($2, admin_note),
          processed_at = CASE WHEN LOWER($1) IN ('approved', 'rejected', 'received', 'refund_processed') THEN CURRENT_TIMESTAMP ELSE processed_at END
        WHERE return_id = $3
        RETURNING *
        `,
        [status, admin_note || null, req.params.id]
      );

      if (updated.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Return not found." });
      }

      const returnRow = updated.rows[0];

      await client.query(
        `
        INSERT INTO return_status_history (return_id, status, remarks, updated_by, created_at)
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        `,
        [returnRow.return_id, status, remarks || null, req.user.id]
      );

      if (String(status).toLowerCase() === "approved") {
        await client.query(
          `
          UPDATE orders
          SET status = 'return_approved'
          WHERE order_id = $1
          `,
          [returnRow.order_id]
        );
      }

      if (String(status).toLowerCase() === "rejected") {
        await client.query(
          `
          UPDATE orders
          SET status = 'delivered'
          WHERE order_id = $1
          `,
          [returnRow.order_id]
        );
      }

      await createNotification({
        userId: returnRow.user_id,
        title: "Return Status Updated",
        message: `Your return #${returnRow.return_id} status is now ${status}.`,
        type: "return_alert",
        entityType: "return",
        entityId: String(returnRow.return_id),
        route: `/returns/${returnRow.return_id}`,
      });

      await client.query(
        `
        INSERT INTO activity_logs (activity_type, title, description, entity_id, entity_type, created_by)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          "return",
          "Return Status Updated",
          `Return #${returnRow.return_id} moved to ${status}.`,
          String(returnRow.return_id),
          "return",
          req.user.id,
        ]
      );

      await client.query("COMMIT");
      res.json({ message: "Return status updated successfully.", return: returnRow });
    } catch (err) {
      if (client) {
        await client.query("ROLLBACK");
      }
      console.error("Update return status error:", err);
      res.status(500).json({ error: "Failed to update return status." });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

app.post(
  "/api/admin/returns/:id/refund",
  authenticateToken,
  requireAdmin,
  requirePermission("returns.update"),
  async (req, res) => {
    let client;
    try {
      const { amount, refund_method, refund_reference } = req.body;
      const returnId = Number(req.params.id);
      const normalizedAmount = Number(amount);

      if (!normalizedAmount || normalizedAmount < 0) {
        return res.status(400).json({ error: "Valid refund amount is required." });
      }

      client = await pool.connect();
      await client.query("BEGIN");

      const returnResult = await client.query(
        `SELECT * FROM returns WHERE return_id = $1`,
        [returnId]
      );

      if (returnResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Return request not found." });
      }

      const returnRow = returnResult.rows[0];

      const upsertRefund = await client.query(
        `
        INSERT INTO refunds (return_id, order_id, amount, refund_method, refund_reference, status, processed_by, processed_at, created_at)
        VALUES ($1, $2, $3, $4, $5, 'completed', $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (return_id)
        DO UPDATE SET
          amount = EXCLUDED.amount,
          refund_method = EXCLUDED.refund_method,
          refund_reference = EXCLUDED.refund_reference,
          status = 'completed',
          processed_by = EXCLUDED.processed_by,
          processed_at = CURRENT_TIMESTAMP
        RETURNING *
        `,
        [
          returnId,
          returnRow.order_id,
          normalizedAmount,
          refund_method || "original",
          refund_reference || null,
          req.user.id,
        ]
      );

      await client.query(
        `
        UPDATE returns
        SET
          status = 'refund_processed',
          refund_status = 'completed',
          processed_at = CURRENT_TIMESTAMP
        WHERE return_id = $1
        `,
        [returnId]
      );

      await client.query(
        `
        UPDATE orders
        SET
          refund_status = 'completed',
          status = 'returned'
        WHERE order_id = $1
        `,
        [returnRow.order_id]
      );

      const returnItems = await client.query(
        `
        SELECT ri.quantity, oi.product_id
        FROM return_items ri
        JOIN order_items oi ON oi.order_item_id = ri.order_item_id
        WHERE ri.return_id = $1
        `,
        [returnId]
      );

      for (const item of returnItems.rows) {
        const stockResult = await client.query(`SELECT quantity FROM product_catalogue WHERE product_id = $1`, [item.product_id]);
        const oldStock = Number(stockResult.rows[0]?.quantity || 0);
        const newStock = oldStock + Number(item.quantity || 0);

        await client.query(
          `UPDATE product_catalogue SET quantity = $1, updated_at = CURRENT_TIMESTAMP WHERE product_id = $2`,
          [newStock, item.product_id]
        );

        await client.query(
          `
          INSERT INTO inventory_logs
            (product_id, old_stock, new_stock, action, change_reason, supplier_note, changed_by, created_at)
          VALUES
            ($1, $2, $3, 'in', 'Customer return restock', 'Stock adjusted from return workflow', $4, CURRENT_TIMESTAMP)
          `,
          [item.product_id, oldStock, newStock, req.user.id]
        );
      }

      await client.query(
        `
        INSERT INTO return_status_history (return_id, status, remarks, updated_by, created_at)
        VALUES ($1, 'refund_processed', $2, $3, CURRENT_TIMESTAMP)
        `,
        [returnId, `Refund completed: ${refund_reference || "N/A"}`, req.user.id]
      );

      await createNotification({
        userId: returnRow.user_id,
        title: "Refund Processed",
        message: `Refund for return #${returnId} has been processed.`,
        type: "return_alert",
        entityType: "refund",
        entityId: String(upsertRefund.rows[0].refund_id),
        route: `/returns/${returnId}`,
      });

      await client.query(
        `
        INSERT INTO activity_logs (activity_type, title, description, entity_id, entity_type, created_by)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          "refund",
          "Refund Processed",
          `Refund for return #${returnId} completed.`,
          String(upsertRefund.rows[0].refund_id),
          "refund",
          req.user.id,
        ]
      );

      await client.query("COMMIT");
      res.json({ message: "Refund processed successfully.", refund: upsertRefund.rows[0] });
    } catch (err) {
      if (client) {
        await client.query("ROLLBACK");
      }
      console.error("Process refund error:", err);
      res.status(500).json({ error: "Failed to process refund." });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

// ==========================================
// BANNERS MANAGEMENT APIs
// ==========================================
app.get("/api/banners/active", async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT *
      FROM banners
      WHERE is_active = true
        AND (schedule_start IS NULL OR schedule_start <= CURRENT_TIMESTAMP)
        AND (schedule_end IS NULL OR schedule_end >= CURRENT_TIMESTAMP)
      ORDER BY updated_at DESC
      `
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Active banners error:", err);
    res.status(500).json({ error: "Failed to fetch banners." });
  }
});

app.get("/api/admin/banners", authenticateToken, requireAdmin, requirePermission("banners.manage"), async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM banners ORDER BY created_at DESC`);
    res.json(result.rows);
  } catch (err) {
    console.error("Fetch admin banners error:", err);
    res.status(500).json({ error: "Failed to fetch banners." });
  }
});

app.post("/api/admin/banners", authenticateToken, requireAdmin, requirePermission("banners.manage"), async (req, res) => {
  try {
    const {
      title,
      banner_type,
      image_url,
      target_url,
      target_type,
      target_value,
      schedule_start,
      schedule_end,
      is_active,
    } = req.body;

    if (!title || !banner_type || !image_url) {
      return res.status(400).json({ error: "title, banner_type and image_url are required." });
    }

    const created = await pool.query(
      `
      INSERT INTO banners
        (title, banner_type, image_url, target_url, target_type, target_value, schedule_start, schedule_end, is_active, created_by, created_at, updated_at)
      VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, true), $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
      `,
      [
        title,
        banner_type,
        image_url,
        target_url || null,
        target_type || "custom",
        target_value || null,
        schedule_start || null,
        schedule_end || null,
        typeof is_active === "boolean" ? is_active : true,
        req.user.id,
      ]
    );

    res.status(201).json({ message: "Banner created successfully.", banner: created.rows[0] });
  } catch (err) {
    console.error("Create banner error:", err);
    res.status(500).json({ error: "Failed to create banner." });
  }
});

app.put("/api/admin/banners/:id", authenticateToken, requireAdmin, requirePermission("banners.manage"), async (req, res) => {
  try {
    const {
      title,
      banner_type,
      image_url,
      target_url,
      target_type,
      target_value,
      schedule_start,
      schedule_end,
      is_active,
    } = req.body;

    const updated = await pool.query(
      `
      UPDATE banners
      SET
        title = $1,
        banner_type = $2,
        image_url = $3,
        target_url = $4,
        target_type = $5,
        target_value = $6,
        schedule_start = $7,
        schedule_end = $8,
        is_active = COALESCE($9, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE banner_id = $10
      RETURNING *
      `,
      [
        title,
        banner_type,
        image_url,
        target_url || null,
        target_type || "custom",
        target_value || null,
        schedule_start || null,
        schedule_end || null,
        typeof is_active === "boolean" ? is_active : null,
        req.params.id,
      ]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: "Banner not found." });
    }

    res.json({ message: "Banner updated successfully.", banner: updated.rows[0] });
  } catch (err) {
    console.error("Update banner error:", err);
    res.status(500).json({ error: "Failed to update banner." });
  }
});

app.delete("/api/admin/banners/:id", authenticateToken, requireAdmin, requirePermission("banners.manage"), async (req, res) => {
  try {
    const deleted = await pool.query(`DELETE FROM banners WHERE banner_id = $1 RETURNING banner_id`, [req.params.id]);
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: "Banner not found." });
    }
    res.json({ message: "Banner deleted successfully." });
  } catch (err) {
    console.error("Delete banner error:", err);
    res.status(500).json({ error: "Failed to delete banner." });
  }
});

app.put("/api/admin/banners/:id/toggle", authenticateToken, requireAdmin, requirePermission("banners.manage"), async (req, res) => {
  try {
    const toggled = await pool.query(
      `
      UPDATE banners
      SET is_active = NOT is_active,
          updated_at = CURRENT_TIMESTAMP
      WHERE banner_id = $1
      RETURNING *
      `,
      [req.params.id]
    );

    if (toggled.rows.length === 0) {
      return res.status(404).json({ error: "Banner not found." });
    }

    res.json({ message: "Banner toggled successfully.", banner: toggled.rows[0] });
  } catch (err) {
    console.error("Toggle banner error:", err);
    res.status(500).json({ error: "Failed to toggle banner." });
  }
});

// ==========================================
// NOTIFICATIONS APIs
// ==========================================
app.get("/api/notifications", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT *
      FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      `,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Fetch notifications error:", err);
    res.status(500).json({ error: "Failed to fetch notifications." });
  }
});

app.put("/api/notifications/:id/read", authenticateToken, async (req, res) => {
  try {
    const updated = await pool.query(
      `
      UPDATE notifications
      SET is_read = true
      WHERE notification_id = $1
        AND user_id = $2
      RETURNING *
      `,
      [req.params.id, req.user.id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found." });
    }

    res.json({ message: "Notification marked as read.", notification: updated.rows[0] });
  } catch (err) {
    console.error("Mark notification read error:", err);
    res.status(500).json({ error: "Failed to mark notification as read." });
  }
});

app.put("/api/notifications/read-all", authenticateToken, async (req, res) => {
  try {
    await pool.query(
      `
      UPDATE notifications
      SET is_read = true
      WHERE user_id = $1
      `,
      [req.user.id]
    );
    res.json({ message: "All notifications marked as read." });
  } catch (err) {
    console.error("Mark all notifications read error:", err);
    res.status(500).json({ error: "Failed to mark notifications as read." });
  }
});

app.get("/api/notifications/unread-count", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT COUNT(*)::int AS unread_count
      FROM notifications
      WHERE user_id = $1
        AND is_read = false
      `,
      [req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Unread notification count error:", err);
    res.status(500).json({ error: "Failed to fetch unread count." });
  }
});

// ==========================================
// MEDIA LIBRARY APIs
// ==========================================
app.get("/api/admin/media/folders", authenticateToken, requireAdmin, requirePermission("media.manage"), async (req, res) => {
  try {
    const result = await pool.query(`
    SELECT
      folder_id AS id,
      folder_name AS name,
      parent_folder_id,
      created_at
    FROM media_folders
    ORDER BY created_at ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Fetch media folders error:", err);
    res.status(500).json({ error: "Failed to fetch media folders." });
  }
});

app.post(
  "/api/admin/media/folders",
  authenticateToken,
  requireAdmin,
  requirePermission("media.manage"),
  async (req, res) => {
    try {
      const { name, parent_folder_id } = req.body;

      const exists = await pool.query(
        `
        SELECT folder_id
        FROM media_folders
        WHERE LOWER(folder_name)=LOWER($1)
        `,
        [name]
      );

      if (exists.rows.length > 0) {
        return res.status(409).json({
          error: "Folder already exists."
        });
      }

      if (!name || !String(name).trim()) {
        return res.status(400).json({
          error: "Folder name is required.",
        });
      }

      const created = await pool.query(
        `
        INSERT INTO media_folders (
          folder_name,
          parent_folder_id,
          created_at
        )
        VALUES (
          $1,
          $2,
          CURRENT_TIMESTAMP
        )
        RETURNING *
        `,
        [
          String(name).trim(),
          parent_folder_id || null,
        ]
      );

      res.status(201).json({
        message: "Folder created successfully.",
        folder: created.rows[0],
      });

    } catch (err) {
      console.error("Create media folder error:", err);
      res.status(500).json({
        error: "Failed to create folder.",
      });
    }
  }
);

app.get("/api/admin/media", authenticateToken, requireAdmin, requirePermission("media.manage"), async (req, res) => {
  try {
    const { folder_id } = req.query;
    const result = await pool.query(
      `
      SELECT *
      FROM media_files
      WHERE ($1::bigint IS NULL OR folder_id = $1::bigint)
      ORDER BY created_at DESC
      `,
      [folder_id ? Number(folder_id) : null]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Fetch media assets error:", err);
    res.status(500).json({ error: "Failed to fetch media assets." });
  }
});

app.post("/api/admin/media/upload", authenticateToken, requireAdmin, requirePermission("media.manage"), async (req, res) => {
  try {
    const { folder_id, name, file_url, mime_type, size_bytes, alt_text } = req.body;
    if (!name || !file_url) {
      return res.status(400).json({ error: "name and file_url are required." });
    }

    const created = await pool.query(
      `
      INSERT INTO media_files (
        folder_id,
        file_name,
        original_name,
        file_type,
        file_size,
        file_url,
        alt_text,
        uploaded_by,
        created_at
      ) VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        CURRENT_TIMESTAMP
      )
      RETURNING *
      `,
      [
        folder_id || null,
        name,
        name,
        mime_type || null,
        size_bytes || 0,
        file_url,
        alt_text || null,
        req.user.id,
      ]
    );

    res.status(201).json({ message: "Media uploaded successfully.", asset: created.rows[0] });
  } catch (err) {
    console.error("Upload media error:", err);
    res.status(500).json({ error: "Failed to upload media." });
  }
});

app.put("/api/admin/media/:id/replace", authenticateToken, requireAdmin, requirePermission("media.manage"), async (req, res) => {
  try {
    const { file_url, mime_type, size_bytes, alt_text } = req.body;
    if (!file_url) {
      return res.status(400).json({ error: "file_url is required." });
    }

    const updated = await pool.query(
      `
      UPDATE media_files SET
        file_url = $1,
        file_type = $2,
        file_size = COALESCE($3, file_size),
        alt_text = $4
      WHERE file_id = $5
      RETURNING *
      `,
      [
        file_url,
        mime_type || null,
        size_bytes || null,
        alt_text || null,
        req.params.id,
      ]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: "Media asset not found." });
    }

    res.json({ message: "Media replaced successfully.", asset: updated.rows[0] });
  } catch (err) {
    console.error("Replace media error:", err);
    res.status(500).json({ error: "Failed to replace media." });
  }
});

app.delete("/api/admin/media/:id", authenticateToken, requireAdmin, requirePermission("media.manage"), async (req, res) => {
  try {
    const deleted = await pool.query(
      `DELETE FROM media_files WHERE file_id = $1 RETURNING file_id`,
      [req.params.id]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: "Media asset not found." });
    }

    res.json({ message: "Media deleted successfully." });
  } catch (err) {
    console.error("Delete media error:", err);
    res.status(500).json({ error: "Failed to delete media." });
  }
});

app.get("/api/admin/media/search", authenticateToken, requireAdmin, requirePermission("media.manage"), async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const result = await pool.query(
      `
      SELECT * FROM media_files WHERE (
        $1 = ''
        OR LOWER(file_name) LIKE LOWER($2)
      ) ORDER BY created_at DESC
      `,
      [q, `%${q}%`]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Search media error:", err);
    res.status(500).json({ error: "Failed to search media." });
  }
});

// ==========================================
// ROLES & PERMISSIONS APIs
// ==========================================
app.get("/api/admin/roles", authenticateToken, requireAdmin, requirePermission("roles.manage"), async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM roles ORDER BY role_id ASC`);
    res.json(result.rows);
  } catch (err) {
    console.error("Fetch roles error:", err);
    res.status(500).json({ error: "Failed to fetch roles." });
  }
});

app.post("/api/admin/roles", authenticateToken, requireAdmin, requirePermission("roles.manage"), async (req, res) => {
  try {
    const { code, name } = req.body;
    if (!code || !name) {
      return res.status(400).json({ error: "code and name are required." });
    }
    const created = await pool.query(
      `INSERT INTO roles (code, name, is_system, created_at) VALUES ($1, $2, false, CURRENT_TIMESTAMP) RETURNING *`,
      [code, name]
    );
    res.status(201).json({ message: "Role created successfully.", role: created.rows[0] });
  } catch (err) {
    console.error("Create role error:", err);
    res.status(500).json({ error: "Failed to create role." });
  }
});

app.put("/api/admin/roles/:id", authenticateToken, requireAdmin, requirePermission("roles.manage"), async (req, res) => {
  try {
    const { name } = req.body;
    const updated = await pool.query(
      `UPDATE roles SET name = $1 WHERE role_id = $2 RETURNING *`,
      [name, req.params.id]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: "Role not found." });
    }
    res.json({ message: "Role updated successfully.", role: updated.rows[0] });
  } catch (err) {
    console.error("Update role error:", err);
    res.status(500).json({ error: "Failed to update role." });
  }
});

app.delete("/api/admin/roles/:id", authenticateToken, requireAdmin, requirePermission("roles.manage"), async (req, res) => {
  try {
    await pool.query(`DELETE FROM role_permissions WHERE role_id = $1`, [req.params.id]);
    const deleted = await pool.query(`DELETE FROM roles WHERE role_id = $1 RETURNING role_id`, [req.params.id]);
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: "Role not found." });
    }
    res.json({ message: "Role deleted successfully." });
  } catch (err) {
    console.error("Delete role error:", err);
    res.status(500).json({ error: "Failed to delete role." });
  }
});

app.get(
  "/api/admin/permissions",
  authenticateToken,
  (req, res, next) => {
    console.log("Reached permissions route");
    next();
  },
  requireAdmin,
  (req, res, next) => {
    console.log("Passed requireAdmin");
    next();
  },
  requirePermission("roles.manage"),
  (req, res, next) => {
    console.log("Passed requirePermission");
    next();
  },
  async (req, res) => {
    console.log("Final handler");

    const result = await pool.query(
      "SELECT * FROM permissions ORDER BY permission_id"
    );

    res.json(result.rows);
  }
);

app.get(
  "/api/admin/roles/:id/permissions",
  authenticateToken,
  requireAdmin,
  requirePermission("roles.manage"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `
        SELECT permission_id
        FROM role_permissions
        WHERE role_id = $1
        ORDER BY permission_id
        `,
        [req.params.id]
      );

      res.json(result.rows.map((r) => r.permission_id));
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "Failed to fetch role permissions.",
      });
    }
  }
);

app.put("/api/admin/roles/:id/permissions", authenticateToken, requireAdmin, requirePermission("roles.manage"), async (req, res) => {

  console.log("=== UPDATE ROLE PERMISSIONS ===");
  console.log("Role ID:", req.params.id);
  console.log("Permission IDs:", req.body.permission_ids);
  let client;
  try {
    const { permission_ids } = req.body;
    if (!Array.isArray(permission_ids)) {
      return res.status(400).json({ error: "permission_ids must be an array." });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    await client.query(`DELETE FROM role_permissions WHERE role_id = $1`, [req.params.id]);

    for (const permissionId of permission_ids) {
      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)`,
        [req.params.id, permissionId]
      );
    }

    await client.query("COMMIT");
    res.json({ message: "Role permissions updated successfully." });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK");
    }
    console.error("Update role permissions error:", err);
    res.status(500).json({ error: "Failed to update role permissions." });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.put("/api/admin/users/:id/role", authenticateToken, requireAdmin, requirePermission("roles.manage"), async (req, res) => {
  let client;
  try {
    const { role_id } = req.body;
    if (!role_id) {
      return res.status(400).json({ error: "role_id is required." });
    }
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query(`DELETE FROM user_roles WHERE user_id = $1`, [req.params.id]);
    await client.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)`, [req.params.id, role_id]);
    await client.query("COMMIT");
    res.json({ message: "User role assigned successfully." });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK");
    }
    console.error("Assign user role error:", err);
    res.status(500).json({ error: "Failed to assign role." });
  } finally {
    if (client) {
      client.release();
    }
  }
});

// ==========================================
// CMS APIs
// ==========================================

// GET ALL CMS PAGES (ADMIN)
app.get(
  "/api/admin/cms/pages",
  authenticateToken,
  requireAdmin,
  requirePermission("cms.manage"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT * FROM cms_pages ORDER BY updated_at DESC, created_at DESC`
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Fetch CMS pages error:", err);
      res.status(500).json({ error: "Failed to fetch CMS pages." });
    }
  }
);

// CREATE CMS PAGE
app.post(
  "/api/admin/cms/pages",
  authenticateToken,
  requireAdmin,
  requirePermission("cms.manage"),
  async (req, res) => {
    let client;
    try {
      const { slug, title, content, seo_title, seo_description, status } = req.body;

      if (!slug || !title || !content) {
        return res
          .status(400)
          .json({ error: "slug, title, and content are required." });
      }

      const isPublished = (status || "draft") === "published";

      client = await pool.connect();
      await client.query("BEGIN");

      const created = await client.query(
        `
        INSERT INTO cms_pages (
          slug,
          title,
          content,
          meta_title,
          meta_description,
          is_published,
          created_by,
          updated_by,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *
        `,
        [
          slug,
          title,
          content,
          seo_title || null,
          seo_description || null,
          isPublished,
          req.user.id,
        ]
      );

      await client.query(
        `
        INSERT INTO cms_page_versions (page_id, content, updated_by, created_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        `,
        [created.rows[0].page_id, content, req.user.id]
      );

      await client.query("COMMIT");
      res
        .status(201)
        .json({ message: "CMS page created successfully.", page: created.rows[0] });
    } catch (err) {
      if (client) await client.query("ROLLBACK");
      console.error("Create CMS page error:", err);
      res.status(500).json({ error: "Failed to create CMS page." });
    } finally {
      if (client) client.release();
    }
  }
);

// UPDATE CMS PAGE
app.put(
  "/api/admin/cms/pages/:id",
  authenticateToken,
  requireAdmin,
  requirePermission("cms.manage"),
  async (req, res) => {
    let client;
    try {
      const { title, content, seo_title, seo_description, status } = req.body;
      const isPublished = status !== undefined ? status === "published" : null;

      client = await pool.connect();
      await client.query("BEGIN");

      const updated = await client.query(
        `
        UPDATE cms_pages
        SET
          title = COALESCE($1, title),
          content = COALESCE($2, content),
          meta_title = COALESCE($3, meta_title),
          meta_description = COALESCE($4, meta_description),
          is_published = COALESCE($5, is_published),
          updated_by = $6,
          updated_at = CURRENT_TIMESTAMP
        WHERE page_id = $7
        RETURNING *
        `,
        [
          title || null,
          content || null,
          seo_title || null,
          seo_description || null,
          isPublished,
          req.user.id,
          req.params.id,
        ]
      );

      if (updated.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "CMS page not found." });
      }

      await client.query(
        `
        INSERT INTO cms_page_versions (page_id, content, updated_by, created_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        `,
        [updated.rows[0].page_id, updated.rows[0].content, req.user.id]
      );

      await client.query("COMMIT");
      res.json({ message: "CMS page updated successfully.", page: updated.rows[0] });
    } catch (err) {
      if (client) await client.query("ROLLBACK");
      console.error("Update CMS page error:", err);
      res.status(500).json({ error: "Failed to update CMS page." });
    } finally {
      if (client) client.release();
    }
  }
);

// PUBLISH CMS PAGE
app.put(
  "/api/admin/cms/pages/:id/publish",
  authenticateToken,
  requireAdmin,
  requirePermission("cms.manage"),
  async (req, res) => {
    try {
      const published = await pool.query(
        `
        UPDATE cms_pages
        SET is_published = TRUE,
            updated_by = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE page_id = $2
        RETURNING *
        `,
        [req.user.id, req.params.id]
      );

      if (published.rows.length === 0) {
        return res.status(404).json({ error: "CMS page not found." });
      }

      res.json({
        message: "CMS page published successfully.",
        page: published.rows[0],
      });
    } catch (err) {
      console.error("Publish CMS page error:", err);
      res.status(500).json({ error: "Failed to publish CMS page." });
    }
  }
);

// GET SINGLE CMS PAGE BY SLUG (PUBLIC)
app.get("/api/cms/:slug", async (req, res) => {
  try {
    const page = await pool.query(
      `
      SELECT *
      FROM cms_pages
      WHERE slug = $1
        AND is_published = TRUE
      LIMIT 1
      `,
      [req.params.slug]
    );

    if (page.rows.length === 0) {
      return res.status(404).json({ error: "Page not found." });
    }

    res.json(page.rows[0]);
  } catch (err) {
    console.error("Fetch CMS page error:", err);
    res.status(500).json({ error: "Failed to fetch CMS page." });
  }
});

// ==========================================
// ADMIN CONTROL PANEL APIs 
// ==========================================
app.post("/api/admin/login", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email || "");
    const password = req.body.password;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1 AND LOWER(role) = 'admin'",
      [email]
    );

    const admin = result.rows[0];
    if (!admin) {
      return res.status(401).json({ error: "Invalid admin credentials." });
    }

    const match = await bcrypt.compare(password, admin.password_hash);
    if (!match) {
      return res.status(401).json({ error: "Invalid admin credentials." });
    }

    const rolesResult = await pool.query(
      `
      SELECT r.role_id, r.code, r.name
      FROM user_roles ur
      JOIN roles r ON r.role_id = ur.role_id
      WHERE ur.user_id = $1
      `,
      [admin.id]
    );

    const permissions = await getUserPermissionCodes(admin.id);

    const token = jwt.sign(
      { id: admin.id, email: admin.email, role: "admin" },
      JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({
      token,
      user: {
        id: admin.id,
        email: admin.email,
        full_name: admin.full_name,
        phone: admin.phone || "",
        role: "admin",
        roles: rolesResult.rows,
        permissions,
      },
    });
  } catch (err) {
    logInternalError("ADMIN_LOGIN", err);
    res.status(500).json({ error: "Admin login failed." });
  }
});

app.get("/api/admin/settings", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT setting_key, setting_value
      FROM app_settings
      WHERE setting_key = ANY($1)
      `,
      [ALLOWED_SETTINGS_SECTIONS]
    );

    const byKey = new Map(result.rows.map((row) => [row.setting_key, row.setting_value]));
    const payload = ALLOWED_SETTINGS_SECTIONS.reduce((acc, key) => {
      acc[key] = {
        ...ADMIN_SETTINGS_DEFAULTS[key],
        ...(byKey.get(key) || {}),
      };
      return acc;
    }, {});

    res.json(payload);
  } catch (err) {
    logInternalError("ADMIN_SETTINGS_GET_ALL", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to load settings." });
  }
});

app.get("/api/admin/settings/:section", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const section = req.params.section;
    if (!ALLOWED_SETTINGS_SECTIONS.includes(section)) {
      return res.status(404).json({ error: "Settings section not found." });
    }

    const result = await pool.query(
      "SELECT setting_value FROM app_settings WHERE setting_key = $1 LIMIT 1",
      [section]
    );

    const value = result.rows[0]?.setting_value || {};
    res.json({
      section,
      settings: {
        ...ADMIN_SETTINGS_DEFAULTS[section],
        ...value,
      },
    });
  } catch (err) {
    logInternalError("ADMIN_SETTINGS_GET_SECTION", err, { userId: req.user.id, section: req.params.section });
    res.status(500).json({ error: "Failed to load settings section." });
  }
});

app.put("/api/admin/settings/:section", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const section = req.params.section;
    if (!ALLOWED_SETTINGS_SECTIONS.includes(section)) {
      return res.status(404).json({ error: "Settings section not found." });
    }

    const sanitized = getSanitizedSettingsForSection(section, req.body || {});
    if (section === "store" && sanitized.email && !EMAIL_REGEX.test(sanitized.email)) {
      return res.status(400).json({ error: "Store email is invalid." });
    }
    if (section === "store" && sanitized.phone && !INDIAN_PHONE_REGEX.test(sanitized.phone)) {
      return res.status(400).json({ error: "Store phone must be a valid 10-digit Indian mobile number." });
    }

    await pool.query(
      `
      INSERT INTO app_settings (setting_key, setting_value, updated_by, updated_at)
      VALUES ($1, $2::jsonb, $3, now())
      ON CONFLICT (setting_key)
      DO UPDATE SET
        setting_value = EXCLUDED.setting_value,
        updated_by = EXCLUDED.updated_by,
        updated_at = now()
      `,
      [section, JSON.stringify(sanitized), req.user.id]
    );

    res.json({
      message: `${section[0].toUpperCase()}${section.slice(1)} settings updated successfully.`,
      settings: sanitized,
    });
  } catch (err) {
    if (err.message && err.message.includes("must")) {
      return res.status(400).json({ error: err.message });
    }
    logInternalError("ADMIN_SETTINGS_UPDATE_SECTION", err, { userId: req.user.id, section: req.params.section });
    res.status(500).json({ error: "Failed to update settings." });
  }
});

app.get("/api/admin/profile", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const profileResult = await pool.query(
      `
      SELECT id, full_name, email, phone, role
      FROM users
      WHERE id = $1 AND LOWER(role) = 'admin'
      LIMIT 1
      `,
      [req.user.id]
    );

    if (profileResult.rows.length === 0) {
      return res.status(404).json({ error: "Admin profile not found." });
    }

    const admin = profileResult.rows[0];
    res.json({
      fullName: admin.full_name || "",
      email: admin.email || "",
      phone: admin.phone || "",
      role: "Administrator",
    });
  } catch (err) {
    logInternalError("ADMIN_PROFILE_GET", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to load admin profile." });
  }
});

app.put("/api/admin/profile", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const fullName = sanitizeText(req.body.fullName, 100);
    const email = normalizeEmail(req.body.email || "");
    const phone = sanitizeText(req.body.phone, 20);

    if (!fullName) return res.status(400).json({ error: "Full name is required." });
    if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: "Valid email is required." });
    if (phone && !INDIAN_PHONE_REGEX.test(phone)) {
      return res.status(400).json({ error: "Phone number must be a valid 10-digit Indian mobile number." });
    }

    const existingEmail = await pool.query(
      "SELECT id FROM users WHERE email = $1 AND id != $2 LIMIT 1",
      [email, req.user.id]
    );
    if (existingEmail.rows.length > 0) {
      return res.status(400).json({ error: "Email is already in use." });
    }

    await pool.query(
      `
      UPDATE users
      SET
        full_name = $1,
        email = $2,
        phone = $3,
        updated_at = now()
      WHERE id = $4
      `,
      [fullName, email, phone || null, req.user.id]
    );

    res.json({ message: "Profile updated successfully." });
  } catch (err) {
    logInternalError("ADMIN_PROFILE_UPDATE", err, { userId: req.user.id });
    res.status(500).json({ error: "Failed to update admin profile." });
  }
});

// ==========================
// DASHBOARD DATA API
// ==========================
app.get("/api/admin/dashboard", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const revenueResult = await pool.query(`
      SELECT
        COALESCE(SUM(total_amount), 0) AS revenue
      FROM orders
      WHERE LOWER(status) = 'delivered'
    `);

    const ordersResult = await pool.query(`
      SELECT COUNT(*) AS total_orders
      FROM orders
    `);

    const customersResult = await pool.query(`
      SELECT COUNT(*) AS total_customers
      FROM users
      WHERE LOWER(role) = 'customer'
    `);

    const productsResult = await pool.query(`
      SELECT COUNT(*) AS total_products
      FROM product_catalogue
      WHERE is_active = true
    `);

    const recentOrdersResult = await pool.query(`
      SELECT
        o.order_id,
        o.customer_name,
        MIN(p.title) AS product_name,
        o.total_amount,
        o.status,
        o.created_at
      FROM orders o
      LEFT JOIN order_items oi
        ON oi.order_id = o.order_id
      LEFT JOIN product_catalogue p
        ON p.product_id = oi.product_id
      GROUP BY
        o.order_id,
        o.customer_name,
        o.total_amount,
        o.status,
        o.created_at
      ORDER BY o.created_at DESC
      LIMIT 5
    `);

    const topProductsResult = await pool.query(`
      SELECT
        p.product_id AS id,
        p.title,
        p.category_name AS category,
        SUM(oi.quantity)::INT AS total_sales
      FROM order_items oi
      JOIN product_catalogue p
        ON p.product_id = oi.product_id
      GROUP BY
        p.product_id,
        p.title,
        p.category_name
      ORDER BY total_sales DESC
      LIMIT 5
    `);

    const lowStockResult = await pool.query(`
      SELECT
        product_id AS id,
        title,
        quantity
      FROM product_catalogue
      WHERE
        quantity <= 10
        AND is_active = true
      ORDER BY quantity ASC
      LIMIT 5
    `);

    const salesOverviewResult = await pool.query(`
      SELECT
        EXTRACT(MONTH FROM created_at)::INT AS month,
        COALESCE(SUM(total_amount), 0) AS revenue
      FROM orders
      WHERE LOWER(status) = 'delivered'
      GROUP BY month
      ORDER BY month
    `);

    const activityResult = await pool.query(`
      SELECT
        id,
        activity_type,
        title,
        description,
        created_at
      FROM activity_logs
      ORDER BY created_at DESC
      LIMIT 5
    `);

    res.json({
      stats: {
        revenue: Number(revenueResult.rows[0].revenue),
        orders: Number(ordersResult.rows[0].total_orders),
        customers: Number(customersResult.rows[0].total_customers),
        products: Number(productsResult.rows[0].total_products),
      },
      recentOrders: recentOrdersResult.rows,
      topProducts: topProductsResult.rows,
      lowStock: lowStockResult.rows,
      salesOverview: salesOverviewResult.rows,
      recentActivity: activityResult.rows,
    });

  } catch (err) {
    console.error("Dashboard API Error:", err);
    res.status(500).json({
      error: "Failed to load dashboard data.",
    });
  }
});

app.post("/api/admin/products", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const {
      title,
      description,
      price,
      discounted_price,
      discount_percent,
      quantity,
      brand,
      color,
      image_url,
      category,
      is_active,
    } = req.body;
    
    // Check duplicate product title
    const existingProduct = await pool.query(
      `
      SELECT product_id
      FROM product_catalogue
      WHERE LOWER(title) = LOWER($1)
        AND is_active = true
      `,
      [title]
    );

    if (existingProduct.rows.length > 0) {
      return res.status(409).json({
        error: "Product with this title already exists."
      });
    }

    // =============================
    // Product Validation
    // =============================

    // Title
    if (!title || title.trim() === "") {
      return res.status(400).json({
        error: "Product title is required."
      });
    }

    // Price
    if (Number(price) <= 0) {
      return res.status(400).json({
        error: "Price must be greater than zero."
      });
    }

    // Quantity
    if (Number(quantity) < 0) {
      return res.status(400).json({
        error: "Quantity cannot be negative."
      });
    }

    // Discount Price
    if (
      discounted_price &&
      Number(discounted_price) >= Number(price)
    ) {    
  return res.status(400).json({
    error: "Discount price must be less than actual price."
  });
    }

    // Discount %
    if (
      discount_percent &&
      (Number(discount_percent) < 0 ||
        Number(discount_percent) > 100)
    ) {    
  return res.status(400).json({
    error: "Discount percentage must be between 0 and 100."
  });
    }
    const result = await pool.query(
      `
      INSERT INTO products
      (
        title,
        description,
        price,
        discounted_price,
        discount_percent,
        quantity,
        brand,
        color,
        image_url,
        category,
        is_active
      )
      VALUES
      (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11
      )
      RETURNING *, id
      `,
      [
        title,
        description,
        price,
        discounted_price || null,
        discount_percent || 0,
        quantity,
        brand,
        color,
        image_url,
        category,
        is_active ?? true,
      ]
    );

    const product = result.rows[0];

    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      `,
      [
        "product",
        "Product Added",
        `${product.title} added.`,
        product.id,
        "product",
        req.user?.id || null,
      ]
    );

    res.status(201).json({
      message: "Product added successfully",
      product,
    });

  } catch (err) {
    console.error("Add Product Error:", err);
    res.status(500).json({
      error: "Failed to add product",
    });
  }
});

app.put("/api/admin/products/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const {
      title,
      description,
      price,
      discounted_price,
      discount_percent,
      quantity,
      brand,
      color,
      image_url,
      category,
      is_active
    } = req.body;

    const result = await pool.query(
      `
      UPDATE products
      SET
        title = $1,
        description = $2,
        price = $3,
        discounted_price = $4,
        discount_percent = $5,
        quantity = $6,
        brand = $7,
        color = $8,
        image_url = $9,
        category = $10,
        is_active = $11
      WHERE id = $12
      RETURNING *, id
      `,
      [
        title,
        description,
        price,
        discounted_price || null,
        discount_percent || 0,
        quantity,
        brand,
        color,
        image_url,
        category,
        is_active ?? true,
        req.params.id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Product not found"
      });
    }
    
    const product = result.rows[0];

    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      `,
      [
        "product",
        "Product Updated",
        `${product.title} updated.`,
        product.id,
        "product",
        req.user?.id || null,
      ]
    );

    res.json({
      message: "Product updated successfully",
      product,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Failed to update product"
    });
  }
});

app.delete("/api/admin/products/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `
      UPDATE products
      SET
        is_active = false,
      WHERE id = $1
      RETURNING *, id
      `,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Product not found",
      });
    }

    const product = result.rows[0];

    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      `,
      [
        "product",
        "Product Deleted",
        `${product.title} deleted.`,
        product.id,
        "product",
        req.user?.id || null,
      ]
    );

    res.json({
      message: "Product deleted successfully",
      product,
    });

  } catch (err) {
    console.error("Delete Product Error:", err);
    res.status(500).json({
      error: "Failed to delete product",
    });
  }
});

// ==========================================
// COUPON MANAGEMENT APIs
// ==========================================

function normalizeCouponCode(value) {
  if (typeof value !== "string") {
    return value;
  }
  return value.trim().toUpperCase();
}

function normalizeCouponDiscountType(value) {
  if (typeof value !== "string") {
    return value;
  }
  return value.trim().toLowerCase();
}

function isCouponExpired(expiryDate) {
  if (!expiryDate) {
    return false;
  }

  const parsedExpiryDate = new Date(expiryDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return parsedExpiryDate < today;
}

function calculateCouponDiscount(coupon, cartTotal) {
  const safeCartTotal = Number(cartTotal) || 0;
  let discountAmount = 0;

  if (coupon.discount_type === "percentage") {
    discountAmount = (safeCartTotal * Number(coupon.discount_value || 0)) / 100;

    if (coupon.max_discount !== null && coupon.max_discount !== undefined) {
      discountAmount = Math.min(discountAmount, Number(coupon.max_discount));
    }
  } else if (coupon.discount_type === "fixed") {
    discountAmount = Number(coupon.discount_value || 0);
  }

  discountAmount = Math.min(discountAmount, safeCartTotal);
  return parseFloat(Math.max(0, discountAmount).toFixed(2));
}

async function getCouponByCode(poolInstance, code) {
  const result = await poolInstance.query(
    `
    SELECT
      coupon_id,
      code,
      description,
      discount_type,
      discount_value,
      min_order_amount,
      max_discount,
      usage_limit,
      used_count,
      per_user_limit,
      expiry_date,
      is_active,
      created_at,
      updated_at
    FROM coupons
    WHERE code = $1
    `,
    [code]
  );

  return result.rows[0] || null;
}

const validateCouponPayload = (payload, existingCoupon = null, isCreate = false) => {
  const errors = [];

  const normalizedCode =
    payload.code !== undefined ? normalizeCouponCode(payload.code) : undefined;

  if (isCreate || payload.code !== undefined) {
    if (typeof normalizedCode !== "string" || normalizedCode.trim() === "") {
      errors.push("Coupon code is required");
    } else if (normalizedCode.length < 3 || normalizedCode.length > 30) {
      errors.push("Coupon code must be between 3 and 30 characters");
    } else if (!/^[A-Z0-9\-_]+$/.test(normalizedCode)) {
      errors.push("Coupon code can only contain letters, numbers, hyphens, and underscores");
    }
  }

  const normalizedDiscountType =
    payload.discount_type !== undefined
      ? normalizeCouponDiscountType(payload.discount_type)
      : existingCoupon?.discount_type || "percentage";

  if (isCreate || payload.discount_type !== undefined) {
    if (!["percentage", "fixed"].includes(normalizedDiscountType)) {
      errors.push("Discount type must be 'percentage' or 'fixed'");
    }
  }

  let discountValue = undefined;
  if (payload.discount_value !== undefined) {
    discountValue = Number(payload.discount_value);

    if (!Number.isFinite(discountValue)) {
      errors.push("Discount value must be a valid number");
    } else if (discountValue < 0) {
      errors.push("Discount value must be non-negative");
    } else if (normalizedDiscountType === "percentage") {
      if (discountValue < 1 || discountValue > 100) {
        errors.push("Percentage discount must be between 1 and 100");
      }
    } else if (normalizedDiscountType === "fixed" && discountValue <= 0) {
      errors.push("Fixed discount must be greater than 0");
    }
  } else if (isCreate) {
    errors.push("Discount value is required");
  }

  let minOrderAmount = undefined;
  if (payload.min_order_amount !== undefined) {
    minOrderAmount = Number(payload.min_order_amount);

    if (!Number.isFinite(minOrderAmount)) {
      errors.push("Minimum order amount must be a valid number");
    } else if (minOrderAmount < 0) {
      errors.push("Minimum order amount must be non-negative");
    }
  }

  let maxDiscount = undefined;
  if (payload.max_discount !== undefined) {
    maxDiscount = payload.max_discount === "" ? null : Number(payload.max_discount);

    if (maxDiscount !== null && !Number.isFinite(maxDiscount)) {
      errors.push("Maximum discount must be a valid number");
    } else if (maxDiscount !== null && maxDiscount < 0) {
      errors.push("Maximum discount must be non-negative");
    }
  }

  let expiryDate = undefined;
  if (payload.expiry_date !== undefined) {
    expiryDate = payload.expiry_date === "" ? null : payload.expiry_date;

    if (expiryDate && isCouponExpired(expiryDate)) {
      errors.push("Expiry date cannot be before today");
    }
  }

  return {
    errors,
    normalizedCode: normalizedCode?.trim(),
    normalizedDiscountType,
    discountValue,
    minOrderAmount,
    maxDiscount,
    expiryDate,
  };
};

const checkCouponCodeExists = async (poolInstance, code, skipCouponId = null) => {
  const result = await poolInstance.query(
    `
    SELECT coupon_id
    FROM coupons
    WHERE code = $1
    AND ($2::uuid IS NULL OR coupon_id <> $2)
    `,
    [code, skipCouponId]
  );

  return result.rows.length > 0;
};

app.get("/api/admin/coupons/stats", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) AS total_coupons,
        COUNT(*) FILTER (WHERE is_active = true AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE)) AS active_coupons,
        COUNT(*) FILTER (WHERE is_active = false) AS inactive_coupons,
        COUNT(*) FILTER (WHERE expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE) AS expired_coupons
      FROM coupons
    `);

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Fetch Coupon Stats Error:", err);
    res.status(500).json({ error: "Failed to fetch coupon statistics" });
  }
});

app.get("/api/admin/coupons/search/:keyword", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const keyword = req.params.keyword?.trim();

    if (!keyword) {
      return res.json([]);
    }

    const result = await pool.query(
      `
      SELECT
        coupon_id,
        code,
        description,
        discount_type,
        discount_value,
        min_order_amount,
        max_discount,
        usage_limit,
        used_count,
        per_user_limit,
        expiry_date,
        is_active,
        created_at,
        updated_at
      FROM coupons
      WHERE code ILIKE $1
      ORDER BY created_at DESC
      `,
      [`%${keyword}%`]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Search Coupons Error:", err);
    res.status(500).json({ error: "Failed to search coupons" });
  }
});

app.get("/api/admin/coupons/filter/status/:status", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.params;
    let query = `
      SELECT
        coupon_id,
        code,
        description,
        discount_type,
        discount_value,
        min_order_amount,
        max_discount,
        usage_limit,
        used_count,
        per_user_limit,
        expiry_date,
        is_active,
        created_at,
        updated_at
      FROM coupons
    `;

    if (status === "active") {
      query += `WHERE is_active = true AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE)`;
    } else if (status === "expired") {
      query += `WHERE expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE`;
    } else if (status === "inactive") {
      query += `WHERE is_active = false`;
    }

    query += ` ORDER BY created_at DESC`;

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error("Filter Coupons Error:", err);
    res.status(500).json({ error: "Failed to filter coupons" });
  }
});

app.patch("/api/admin/coupons/:id/status", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `
      UPDATE coupons
      SET is_active = NOT is_active
      WHERE coupon_id = $1
      RETURNING *
      `,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Coupon not found" });
    }
    
    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES
      (
        $1,$2,$3,$4,$5,$6
      )
      `,
      [
        "coupon",
        result.rows[0].is_active
          ? "Coupon Activated"
          : "Coupon Deactivated",
        `Coupon ${result.rows[0].code} status changed.`,
        result.rows[0].coupon_id,
        "coupon",
        req.user.id,
      ]
    );
    res.json({
      message: "Coupon status updated successfully",
      coupon: result.rows[0],
    });
  } catch (err) {
    console.error("Toggle Coupon Status Error:", err);
    res.status(500).json({ error: "Failed to update coupon status" });
  }
});

app.get("/api/admin/coupons", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        coupon_id,
        code,
        description,
        discount_type,
        discount_value,
        min_order_amount,
        max_discount,
        usage_limit,
        used_count,
        per_user_limit,
        expiry_date,
        is_active,
        created_at,
        updated_at
      FROM coupons
      ORDER BY created_at DESC
    `);

    res.json(result.rows);
  } catch (err) {
    console.error("Fetch Coupons Error:", err);
    res.status(500).json({ error: "Failed to fetch coupons" });
  }
});

app.get("/api/admin/coupons/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        coupon_id,
        code,
        description,
        discount_type,
        discount_value,
        min_order_amount,
        max_discount,
        usage_limit,
        used_count,
        per_user_limit,
        expiry_date,
        is_active,
        created_at,
        updated_at
      FROM coupons
      WHERE coupon_id = $1
      `,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Coupon not found" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Fetch Coupon Error:", err);
    res.status(500).json({ error: "Failed to fetch coupon" });
  }
});

app.post("/api/admin/coupons", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const validation = validateCouponPayload(req.body, null, true);

    if (validation.errors.length > 0) {
      return res.status(400).json({
        error: validation.errors[0],
      });
    }

    const isDuplicate = await checkCouponCodeExists(pool, validation.normalizedCode);
    if (isDuplicate) {
      return res.status(400).json({
        error: "Coupon code already exists",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO coupons
      (
          code,
          discount_type,
          discount_value,
          min_order_amount,
          max_discount,
          expiry_date,
          is_active,
          description,
          usage_limit,
          used_count,
          per_user_limit,
          updated_at
      )
      VALUES
      (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW()
      )
      RETURNING *
      `,
      [
        validation.normalizedCode,
        validation.normalizedDiscountType,
        validation.discountValue,
        validation.minOrderAmount ?? 0,
        validation.maxDiscount ?? null,
        validation.expiryDate ?? null,
        req.body.is_active !== undefined ? req.body.is_active : true,
        req.body.description ?? null,
        req.body.usage_limit ?? null,
        0,
        req.body.per_user_limit ?? 1,
      ]
    );
    
    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES
      (
        $1,$2,$3,$4,$5,$6
      )
      `,
      [
        "coupon",
        "Coupon Created",
        `Coupon ${result.rows[0].code} created.`,
        result.rows[0].coupon_id,
        "coupon",
        req.user.id,
      ]
    );
    res.status(201).json({
      message: "Coupon created successfully",
      coupon: result.rows[0],
    });
  } catch (err) {
    console.error("Create Coupon Error:", err);
    res.status(500).json({ error: "Failed to create coupon" });
  }
});

app.put("/api/admin/coupons/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const existingCouponResult = await pool.query(
      `
      SELECT *
      FROM coupons
      WHERE coupon_id = $1
      `,
      [req.params.id]
    );

    if (existingCouponResult.rows.length === 0) {
      return res.status(404).json({ error: "Coupon not found" });
    }

    const validation = validateCouponPayload(req.body, existingCouponResult.rows[0], false);

    if (validation.errors.length > 0) {
      return res.status(400).json({
        error: validation.errors[0],
      });
    }

    if (req.body.code !== undefined) {
      const isDuplicate = await checkCouponCodeExists(pool, validation.normalizedCode, req.params.id);
      if (isDuplicate) {
        return res.status(400).json({
          error: "Coupon code already exists",
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE coupons
      SET
          code = COALESCE($1, code),
          discount_type = COALESCE($2, discount_type),
          discount_value = COALESCE($3, discount_value),
          min_order_amount = COALESCE($4, min_order_amount),
          max_discount = COALESCE($5, max_discount),
          expiry_date = COALESCE($6, expiry_date),
          is_active = COALESCE($7, is_active),
          description = COALESCE($8, description),
          usage_limit = COALESCE($9, usage_limit),
          per_user_limit = COALESCE($10, per_user_limit),
          updated_at = NOW()
      WHERE coupon_id = $11
      RETURNING *;
      `,
      [
        req.body.code !== undefined ? validation.normalizedCode : null,
        req.body.discount_type !== undefined ? validation.normalizedDiscountType : null,
        req.body.discount_value !== undefined ? validation.discountValue : null,
        req.body.min_order_amount !== undefined ? validation.minOrderAmount : null,
        req.body.max_discount !== undefined ? validation.maxDiscount : null,
        req.body.expiry_date !== undefined ? validation.expiryDate : null,
        req.body.is_active !== undefined ? req.body.is_active : null,
        req.body.description ?? null,
        req.body.usage_limit ?? null,
        req.body.per_user_limit ?? null,
        req.params.id,
      ] 
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Coupon not found" });
    }
    
    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES
      (
        $1,$2,$3,$4,$5,$6
      )
      `,
      [
        "coupon",
        "Coupon Updated",
        `Coupon ${result.rows[0].code} updated.`,
        result.rows[0].coupon_id,
        "coupon",
        req.user.id,
      ]
    );
    res.json({
      message: "Coupon updated successfully",
      coupon: result.rows[0],
    });
  } catch (err) {
    console.error("Update Coupon Error:", err);
    res.status(500).json({ error: "Failed to update coupon" });
  }
});

app.delete("/api/admin/coupons/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `
      DELETE FROM coupons
      WHERE coupon_id = $1
      RETURNING *
      `,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Coupon not found" });
    }
    
    await pool.query(
      `
      INSERT INTO activity_logs
      (
        activity_type,
        title,
        description,
        entity_id,
        entity_type,
        created_by
      )
      VALUES
      (
        $1,$2,$3,$4,$5,$6
      )
      `,
      [
        "coupon",
        "Coupon Deleted",
        `Coupon ${result.rows[0].code} deleted.`,
        result.rows[0].coupon_id,
        "coupon",
        req.user.id,
      ]
    );
    res.json({
      message: "Coupon deleted successfully",
      coupon: result.rows[0],
    });
  } catch (err) {
    console.error("Delete Coupon Error:", err);
    res.status(500).json({ error: "Failed to delete coupon" });
  }
});

app.post("/api/coupons/validate", async (req, res) => {
  try {
    const { code, cart_total = 0 } = req.body;

    if (!code) {
      return res.status(400).json({ error: "Coupon code is required" });
    }

    const normalizedCode = normalizeCouponCode(code);
    const parsedCartTotal = Number(cart_total);
    const safeCartTotal = Number.isFinite(parsedCartTotal) ? parsedCartTotal : 0;

    const coupon = await getCouponByCode(pool, normalizedCode);

    if (!coupon) {
      return res.status(404).json({ error: "Coupon not found" });
    }

    if (!coupon.is_active) {
      return res.status(400).json({ error: "This coupon is inactive" });
    }

    if (isCouponExpired(coupon.expiry_date)) {
      return res.status(400).json({ error: "This coupon has expired" });
    }

    if (
      coupon.usage_limit !== null &&
      Number(coupon.used_count) >= Number(coupon.usage_limit)
    ) {
      return res.status(400).json({
        error: "This coupon has reached its usage limit.",
      });
    }

    if (safeCartTotal < coupon.min_order_amount) {
      return res.status(400).json({
        error: `Minimum order amount of ₹${coupon.min_order_amount} required`,
      });
    }

    const discountAmount = calculateCouponDiscount(coupon, safeCartTotal);
    const finalAmount = Math.max(0, safeCartTotal - discountAmount);

    res.json({
      valid: true,
      coupon: {
        coupon_id: coupon.coupon_id,
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        max_discount: coupon.max_discount,
      },
      discount_amount: parseFloat(discountAmount.toFixed(2)),
      final_amount: parseFloat(finalAmount.toFixed(2)),
    });
  } catch (err) {
    console.error("Validate Coupon Error:", err);
    res.status(500).json({ error: "Failed to validate coupon" });
  }
});

// ==========================================
// REPORTS & EXPORT APIs
// ==========================================

const REPORT_TYPES = {
  SALES: "sales",
  REVENUE: "revenue",
  ORDERS: "orders",
  PRODUCTS: "products",
  CUSTOMERS: "customers",
  COUPONS: "coupons",
};

const REPORT_EXPORT_TYPES = new Set(Object.values(REPORT_TYPES));

const formatReportDate = (value) => {
  return value.toISOString().slice(0, 10);
};

const parseReportDateRange = (query) => {
  const now = new Date();
  const defaultEndDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const defaultStartDate = new Date(defaultEndDate);
  defaultStartDate.setUTCDate(defaultStartDate.getUTCDate() - 29);

  const startDateRaw = query.start_date?.trim();
  const endDateRaw = query.end_date?.trim();

  const parseDate = (input, fieldLabel) => {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
      const error = new Error(`Invalid ${fieldLabel}. Use YYYY-MM-DD format.`);
      error.statusCode = 400;
      throw error;
    }

    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  };

  const startDate = startDateRaw ? parseDate(startDateRaw, "start_date") : defaultStartDate;
  const endDate = endDateRaw ? parseDate(endDateRaw, "end_date") : defaultEndDate;

  if (startDate > endDate) {
    const error = new Error("start_date cannot be greater than end_date.");
    error.statusCode = 400;
    throw error;
  }

  const endExclusive = new Date(endDate);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

  return {
    startDate,
    endDate,
    startDateText: formatReportDate(startDate),
    endDateText: formatReportDate(endDate),
    startISO: startDate.toISOString(),
    endExclusiveISO: endExclusive.toISOString(),
  };
};

const fetchSalesReport = async (dateRange) => {
  const summaryResult = await pool.query(
    `
    SELECT
      COUNT(DISTINCT o.order_id)::INT AS total_orders,
      COALESCE(SUM(oi.quantity), 0)::INT AS units_sold,
      COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0) AS gross_sales
    FROM orders o
    LEFT JOIN order_items oi
      ON oi.order_id = o.order_id
    WHERE o.created_at >= $1
      AND o.created_at < $2
      AND LOWER(o.status) <> 'cancelled'
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  const trendResult = await pool.query(
    `
    SELECT
      DATE(o.created_at) AS date,
      COUNT(DISTINCT o.order_id)::INT AS total_orders,
      COALESCE(SUM(oi.quantity), 0)::INT AS units_sold,
      COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0) AS gross_sales
    FROM orders o
    LEFT JOIN order_items oi
      ON oi.order_id = o.order_id
    WHERE o.created_at >= $1
      AND o.created_at < $2
      AND LOWER(o.status) <> 'cancelled'
    GROUP BY DATE(o.created_at)
    ORDER BY DATE(o.created_at)
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  return {
    summary: {
      total_orders: Number(summaryResult.rows[0]?.total_orders || 0),
      units_sold: Number(summaryResult.rows[0]?.units_sold || 0),
      gross_sales: Number(summaryResult.rows[0]?.gross_sales || 0),
    },
    trend: trendResult.rows.map((item) => ({
      date: item.date,
      total_orders: Number(item.total_orders || 0),
      units_sold: Number(item.units_sold || 0),
      gross_sales: Number(item.gross_sales || 0),
    })),
  };
};

const fetchRevenueReport = async (dateRange) => {
  const summaryResult = await pool.query(
    `
    SELECT
      COALESCE(SUM(total_amount), 0) AS total_revenue,
      COALESCE(AVG(total_amount), 0) AS average_order_value,
      COUNT(*) FILTER (WHERE LOWER(status) = 'delivered')::INT AS delivered_orders,
      COUNT(*)::INT AS total_orders
    FROM orders
    WHERE created_at >= $1
      AND created_at < $2
      AND LOWER(status) <> 'cancelled'
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  const trendResult = await pool.query(
    `
    SELECT
      DATE(created_at) AS date,
      COALESCE(SUM(total_amount), 0) AS revenue
    FROM orders
    WHERE created_at >= $1
      AND created_at < $2
      AND LOWER(status) <> 'cancelled'
    GROUP BY DATE(created_at)
    ORDER BY DATE(created_at)
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  return {
    summary: {
      total_revenue: Number(summaryResult.rows[0]?.total_revenue || 0),
      average_order_value: Number(summaryResult.rows[0]?.average_order_value || 0),
      delivered_orders: Number(summaryResult.rows[0]?.delivered_orders || 0),
      total_orders: Number(summaryResult.rows[0]?.total_orders || 0),
    },
    trend: trendResult.rows.map((item) => ({
      date: item.date,
      revenue: Number(item.revenue || 0),
    })),
  };
};

const fetchOrdersReport = async (dateRange) => {
  const summaryResult = await pool.query(
    `
    SELECT
      COUNT(*)::INT AS total_orders,
      COUNT(*) FILTER (WHERE LOWER(status) = 'pending')::INT AS pending_orders,
      COUNT(*) FILTER (WHERE LOWER(status) = 'confirmed')::INT AS confirmed_orders,
      COUNT(*) FILTER (WHERE LOWER(status) = 'shipped')::INT AS shipped_orders,
      COUNT(*) FILTER (WHERE LOWER(status) = 'delivered')::INT AS delivered_orders,
      COUNT(*) FILTER (WHERE LOWER(status) = 'cancelled')::INT AS cancelled_orders
    FROM orders
    WHERE created_at >= $1
      AND created_at < $2
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  const chartResult = await pool.query(
    `
    SELECT
      DATE(created_at) AS date,
      COUNT(*)::INT AS total_orders
    FROM orders
    WHERE created_at >= $1
      AND created_at < $2
    GROUP BY DATE(created_at)
    ORDER BY DATE(created_at)
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  return {
    summary: {
      total_orders: Number(summaryResult.rows[0]?.total_orders || 0),
      pending_orders: Number(summaryResult.rows[0]?.pending_orders || 0),
      confirmed_orders: Number(summaryResult.rows[0]?.confirmed_orders || 0),
      shipped_orders: Number(summaryResult.rows[0]?.shipped_orders || 0),
      delivered_orders: Number(summaryResult.rows[0]?.delivered_orders || 0),
      cancelled_orders: Number(summaryResult.rows[0]?.cancelled_orders || 0),
    },
    trend: chartResult.rows.map((item) => ({
      date: item.date,
      total_orders: Number(item.total_orders || 0),
    })),
  };
};

const fetchProductReport = async (dateRange) => {
  const bestSellingResult = await pool.query(
    `
    SELECT
      p.product_id AS id,
      p.title,
      p.category_name AS category,
      COALESCE(SUM(oi.quantity), 0)::INT AS units_sold,
      COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0) AS revenue
    FROM order_items oi
    JOIN orders o
      ON o.order_id = oi.order_id
    JOIN product_catalogue p
      ON p.product_id = oi.product_id
    WHERE o.created_at >= $1
      AND o.created_at < $2
      AND LOWER(o.status) <> 'cancelled'
    GROUP BY p.product_id, p.title, p.category_name
    ORDER BY units_sold DESC, revenue DESC
    LIMIT 10
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  const summaryResult = await pool.query(
    `
    SELECT
      COUNT(*) FILTER (WHERE is_active = true)::INT AS active_products,
      COUNT(*)::INT AS total_products
    FROM product_catalogue
    `
  );

  return {
    summary: {
      total_products: Number(summaryResult.rows[0]?.total_products || 0),
      active_products: Number(summaryResult.rows[0]?.active_products || 0),
    },
    best_selling_products: bestSellingResult.rows.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      units_sold: Number(item.units_sold || 0),
      revenue: Number(item.revenue || 0),
    })),
  };
};

const fetchCustomerReport = async (dateRange) => {
  const topCustomersResult = await pool.query(
    `
    SELECT
      o.customer_name,
      o.customer_email,
      COUNT(*)::INT AS total_orders,
      COALESCE(SUM(o.total_amount),0) AS total_spent
    FROM orders o
    WHERE
      o.created_at >= $1
      AND o.created_at < $2
      AND LOWER(o.status) <> 'cancelled'
    GROUP BY
      o.customer_name,
      o.customer_email
    ORDER BY
      total_spent DESC,
      total_orders DESC
    LIMIT 10
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  const summaryResult = await pool.query(`
      SELECT
      COUNT(*) FILTER (WHERE LOWER(role)='customer')::INT
      AS total_customers
      FROM users
  `);

  return {
    summary: {
      total_customers: Number(summaryResult.rows[0].total_customers || 0),
      top_customers: topCustomersResult.rows.length,
    },

    top_customers: topCustomersResult.rows.map((row) => ({
      customer_name: row.customer_name,
      customer_email: row.customer_email,
      total_orders: Number(row.total_orders),
      total_spent: Number(row.total_spent),
    })),
  };
};

const fetchCouponUsageReport = async (dateRange) => {
  const summaryResult = await pool.query(
    `
    SELECT
      COUNT(*)::INT AS total_coupons,
      COUNT(*) FILTER (WHERE is_active = true AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE))::INT AS active_coupons,
      COUNT(*) FILTER (WHERE is_active = false)::INT AS inactive_coupons,
      COUNT(*) FILTER (WHERE expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE)::INT AS expired_coupons
    FROM coupons
    WHERE created_at >= $1
      AND created_at < $2
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  const typeDistributionResult = await pool.query(
    `
    SELECT
      discount_type,
      COUNT(*)::INT AS total
    FROM coupons
    WHERE created_at >= $1
      AND created_at < $2
    GROUP BY discount_type
    ORDER BY total DESC
    `,
    [dateRange.startISO, dateRange.endExclusiveISO]
  );

  return {
    summary: {
      total_coupons: Number(summaryResult.rows[0]?.total_coupons || 0),
      active_coupons: Number(summaryResult.rows[0]?.active_coupons || 0),
      inactive_coupons: Number(summaryResult.rows[0]?.inactive_coupons || 0),
      expired_coupons: Number(summaryResult.rows[0]?.expired_coupons || 0),
    },
    distribution: typeDistributionResult.rows.map((item) => ({
      discount_type: item.discount_type,
      total: Number(item.total || 0),
    })),
  };
};

const fetchReportDataByType = async (reportType, dateRange) => {
  if (reportType === REPORT_TYPES.SALES) {
    return fetchSalesReport(dateRange);
  }

  if (reportType === REPORT_TYPES.REVENUE) {
    return fetchRevenueReport(dateRange);
  }

  if (reportType === REPORT_TYPES.ORDERS) {
    return fetchOrdersReport(dateRange);
  }

  if (reportType === REPORT_TYPES.PRODUCTS) {
    return fetchProductReport(dateRange);
  }

  if (reportType === REPORT_TYPES.CUSTOMERS) {
    return fetchCustomerReport(dateRange);
  }

  return fetchCouponUsageReport(dateRange);
};

const sendReportResponse = async (req, res, reportType) => {
  const dateRange = parseReportDateRange(req.query);
  const data = await fetchReportDataByType(reportType, dateRange);

  res.json({
    report_type: reportType,
    start_date: dateRange.startDateText,
    end_date: dateRange.endDateText,
    generated_at: new Date().toISOString(),
    ...data,
  });
};

const convertReportPayloadToRows = (payload) => {
  if (Array.isArray(payload.trend) && payload.trend.length > 0) {
    return payload.trend;
  }

  if (Array.isArray(payload.best_selling_products) && payload.best_selling_products.length > 0) {
    return payload.best_selling_products;
  }

  if (Array.isArray(payload.top_customers) && payload.top_customers.length > 0) {
    return payload.top_customers;
  }

  if (Array.isArray(payload.distribution) && payload.distribution.length > 0) {
    return payload.distribution;
  }

  if (payload.summary && Object.keys(payload.summary).length > 0) {
    return [payload.summary];
  }

  return [];
};

const toCsvText = (rows) => {
  if (!rows.length) {
    return "";
  }

  const headers = Object.keys(rows[0]);
  const escapeCell = (value) => {
    if (value === null || value === undefined) {
      return "";
    }

    const stringValue = String(value);
    if (stringValue.includes(",") || stringValue.includes("\"") || stringValue.includes("\n")) {
      return `"${stringValue.replace(/"/g, "\"\"")}"`;
    }

    return stringValue;
  };

  const headerLine = headers.join(",");
  const bodyLines = rows.map((row) => headers.map((header) => escapeCell(row[header])).join(","));

  return [headerLine, ...bodyLines].join("\n");
};

app.get("/api/admin/reports/sales", authenticateToken, requireAdmin, async (req, res) => {
  try {
    await sendReportResponse(req, res, REPORT_TYPES.SALES);
  } catch (err) {
    console.error("Sales Report Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to fetch sales report",
    });
  }
});

app.get("/api/admin/reports/revenue", authenticateToken, requireAdmin, async (req, res) => {
  try {
    await sendReportResponse(req, res, REPORT_TYPES.REVENUE);
  } catch (err) {
    console.error("Revenue Report Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to fetch revenue report",
    });
  }
});

app.get("/api/admin/reports/orders", authenticateToken, requireAdmin, async (req, res) => {
  try {
    await sendReportResponse(req, res, REPORT_TYPES.ORDERS);
  } catch (err) {
    console.error("Orders Report Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to fetch orders report",
    });
  }
});

app.get("/api/admin/reports/products", authenticateToken, requireAdmin, async (req, res) => {
  try {
    await sendReportResponse(req, res, REPORT_TYPES.PRODUCTS);
  } catch (err) {
    console.error("Products Report Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to fetch product report",
    });
  }
});

app.get("/api/admin/reports/customers", authenticateToken, requireAdmin, async (req, res) => {
  try {
    await sendReportResponse(req, res, REPORT_TYPES.CUSTOMERS);
  } catch (err) {
    console.error("Customers Report Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to fetch customer report",
    });
  }
});

app.get("/api/admin/reports/coupons", authenticateToken, requireAdmin, async (req, res) => {
  try {
    await sendReportResponse(req, res, REPORT_TYPES.COUPONS);
  } catch (err) {
    console.error("Coupons Report Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to fetch coupon usage report",
    });
  }
});

app.get("/api/admin/reports/export/csv", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const reportType = req.query.type?.trim()?.toLowerCase();
    if (!REPORT_EXPORT_TYPES.has(reportType)) {
      return res.status(400).json({
        error: "Invalid report type. Allowed: sales, revenue, orders, products, customers, coupons.",
      });
    }

    const dateRange = parseReportDateRange(req.query);
    const payload = await fetchReportDataByType(reportType, dateRange);
    const rows = convertReportPayloadToRows(payload);
    const csv = toCsvText(rows);

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${reportType}-report-${dateRange.startDateText}-to-${dateRange.endDateText}.csv`
    );
    res.send(csv);
  } catch (err) {
    console.error("CSV Export Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to export CSV report",
    });
  }
});

app.get("/api/admin/reports/export/excel", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const reportType = req.query.type?.trim()?.toLowerCase();
    if (!REPORT_EXPORT_TYPES.has(reportType)) {
      return res.status(400).json({
        error: "Invalid report type. Allowed: sales, revenue, orders, products, customers, coupons.",
      });
    }

    const dateRange = parseReportDateRange(req.query);
    const payload = await fetchReportDataByType(reportType, dateRange);
    const rows = convertReportPayloadToRows(payload);
    const csv = toCsvText(rows);

    res.setHeader("Content-Type", "application/vnd.ms-excel");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${reportType}-report-${dateRange.startDateText}-to-${dateRange.endDateText}.xls`
    );
    res.send(csv);
  } catch (err) {
    console.error("Excel Export Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to export Excel report",
    });
  }
});

app.get("/api/admin/reports/export/pdf", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const reportType = req.query.type?.trim()?.toLowerCase();
    if (!REPORT_EXPORT_TYPES.has(reportType)) {
      return res.status(400).json({
        error: "Invalid report type. Allowed: sales, revenue, orders, products, customers, coupons.",
      });
    }

    const dateRange = parseReportDateRange(req.query);
    const payload = await fetchReportDataByType(reportType, dateRange);
    const rows = convertReportPayloadToRows(payload);

    const doc = new PDFDocument({ margin: 40 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${reportType}-report-${dateRange.startDateText}-to-${dateRange.endDateText}.pdf`
    );

    doc.pipe(res);
    doc.fontSize(18).text(`MK Jewellers - ${reportType.toUpperCase()} Report`, { align: "center" });
    doc.moveDown(0.5);
    doc.fontSize(11).text(`Date Range: ${dateRange.startDateText} to ${dateRange.endDateText}`);
    doc.text(`Generated At: ${new Date().toLocaleString("en-IN")}`);
    doc.moveDown();

    const summaryEntries = Object.entries(payload.summary || {});
    if (summaryEntries.length > 0) {
      doc.fontSize(13).text("Summary", { underline: true });
      doc.moveDown(0.3);
      summaryEntries.forEach(([key, value]) => {
        doc.fontSize(11).text(`${key.replace(/_/g, " ")}: ${value}`);
      });
      doc.moveDown();
    }

    if (rows.length > 0) {
      doc.fontSize(13).text("Details", { underline: true });
      doc.moveDown(0.3);
      rows.forEach((row, index) => {
        const line = Object.entries(row)
          .map(([key, value]) => `${key.replace(/_/g, " ")}: ${value}`)
          .join(" | ");
        doc.fontSize(10).text(`${index + 1}. ${line}`);
      });
    } else {
      doc.fontSize(11).text("No detailed records available for this date range.");
    }

    doc.end();
  } catch (err) {
    console.error("PDF Export Error:", err);
    res.status(err.statusCode || 500).json({
      error: err.statusCode ? err.message : "Failed to export PDF report",
    });
  }
});

// ==========================================
// ADMIN USER & CUSTOMER MANAGEMENT APIs
// ==========================================

app.get("/api/admin/users", authenticateToken, requireAdmin, async (req, res) => {
  const list = await pool.query("SELECT id, email, full_name, role FROM users");
  res.json(list.rows);
});

app.delete("/api/admin/users/:id", authenticateToken, requireAdmin, async (req, res) => {
  await pool.query("DELETE FROM users WHERE id = $1", [req.params.id]);
  res.json({ message: "Target user row deleted." });
});

app.get(
  "/api/admin/customers",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id,
          u.full_name AS name,
          u.email,
          a.phone,
          u.profile_image,
          u.status,
          u.created_at,
          COUNT(DISTINCT o.order_id)::int AS orders,
          COALESCE(
            SUM(o.total_amount) FILTER (
              WHERE LOWER(o.status) != 'cancelled'
            ),
            0
          ) AS "totalSpent"

        FROM users u

        LEFT JOIN LATERAL (
          SELECT phone
          FROM addresses
          WHERE user_id = u.id
          ORDER BY is_default DESC, address_id DESC
          LIMIT 1
        ) a ON true

        LEFT JOIN orders o
          ON o.user_id = u.id

        WHERE u.role = 'customer'

        GROUP BY
          u.id,
          u.full_name,
          u.email,
          a.phone,
          u.profile_image,
          u.status,
          u.created_at

        ORDER BY u.created_at DESC
      `);

      res.json(result.rows);

    } catch (err) {
      console.error("Fetch customers error:", err);

      res.status(500).json({
        error: "Failed to fetch customers",
      });
    }
  }
);

app.put(
  "/api/admin/customers/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { name, email, status } = req.body;

      const allowedStatuses = ["Active", "VIP", "Blocked"];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          error: "Invalid customer status",
        });
      }

      const result = await pool.query(
        `UPDATE users
         SET full_name = $1,
             email = $2,
             status = $3
         WHERE id = $4 AND role = 'customer'
         RETURNING
           id,
           full_name AS name,
           email,
           role,
           status,
           created_at`,
        [
          name,
          email,
          status,
          req.params.id,
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Customer not found",
        });
      }

      res.json(result.rows[0]);
    } catch (err) {
      console.error("Update customer error:", err);
      res.status(500).json({
        error: "Failed to update customer",
      });
    }
  }
);

app.delete(
  "/api/admin/customers/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const client = await pool.connect();

    try {
      const customerId = req.params.id;

      await client.query("BEGIN");

      const orderCheck = await client.query(
        `
        SELECT 1
        FROM orders
        WHERE user_id = $1
        LIMIT 1
        `,
        [customerId]
      );

      if (orderCheck.rows.length > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          error:
            "Customer has order history. Block the customer instead.",
        });
      }

      // Delete dependent records

      await client.query(
        `DELETE FROM addresses WHERE user_id = $1`,
        [customerId]
      );

      await client.query(
        `DELETE FROM cart WHERE user_id = $1`,
        [customerId]
      );

      await client.query(
        `DELETE FROM wishlist WHERE user_id = $1`,
        [customerId]
      );

      await client.query(
        `DELETE FROM notifications WHERE user_id = $1`,
        [customerId]
      );

      await client.query(
        `
        DELETE FROM users
        WHERE id = $1
        AND role = 'customer'
        RETURNING id
        `,
        [customerId]
      );

      await client.query("COMMIT");

      res.json({
        message: "Customer deleted successfully",
      });

    } catch (err) {

      await client.query("ROLLBACK");

      console.error(err);

      res.status(500).json({
        error: err.message,
      });

    } finally {
      client.release();
    }
  }
);

// ==========================================
// INVENTORY MANAGEMENT APIs
// ==========================================

app.get(
  "/api/admin/inventory",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          p.product_id,
          p.title,
          p.image_url,
          p.brand,
          p.category_name,
          p.quantity AS stock,

          COALESCE(
            SUM(
              CASE
                WHEN LOWER(o.status) = 'pending'
                THEN oi.quantity
                ELSE 0
              END
            ),
            0
          )::int AS reserved,

          GREATEST(
            p.quantity -
            COALESCE(
              SUM(
                CASE
                  WHEN LOWER(o.status) = 'pending'
                  THEN oi.quantity
                  ELSE 0
                END
              ),
              0
            ),
            0
          )::int AS available,

          10 AS reorder_level,

          CASE
            WHEN p.quantity = 0 THEN 'Out of Stock'
            WHEN p.quantity <= 10 THEN 'Low Stock'
            ELSE 'In Stock'
          END AS status,

          p.created_at

        FROM product_catalogue p

        LEFT JOIN order_items oi
          ON oi.product_id = p.product_id

        LEFT JOIN orders o
          ON o.order_id = oi.order_id

        GROUP BY
          p.product_id,
          p.title,
          p.image_url,
          p.category_name,
          p.brand,
          p.quantity,
          p.created_at

        ORDER BY p.created_at DESC
      `);

      res.json(result.rows);
    } catch (err) {
      console.error("Inventory fetch error:", err);
      res.status(500).json({
        error: "Failed to fetch inventory",
      });
    }
  }
);

app.put(
  "/api/admin/inventory/:productId",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    let client;

    try {
      client = await pool.connect();
      const { productId } = req.params;
      const { action, quantity, reason, supplierNote } = req.body;

      if (!quantity || quantity <= 0) {
        return res.status(400).json({
          error: "Invalid quantity",
        });
      }

      await client.query("BEGIN");

      const current = await client.query(
        `
        SELECT 
          id,
          quantity,
          title
        FROM products
        WHERE id = $1
        FOR UPDATE
        `,
        [productId]
      );

      if (current.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          error: "Product not found",
        });
      }

      const product = current.rows[0];
      let stock = Number(product.quantity);
      const parsedQuantity = Number(quantity);

      if (action === "add") {
        stock += parsedQuantity;
      } else if (action === "remove") {
        if (stock < parsedQuantity) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            error: "Insufficient stock",
          });
        }
        stock -= parsedQuantity;
      } else {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "Invalid action. Use 'add' or 'remove'.",
        });
      }

      const updated = await client.query(
        `
        UPDATE products
        SET
          quantity = $1
        WHERE id = $2
        RETURNING
          id AS product_id,
          title,
          quantity
        `,
        [stock, productId]
      );      

      const updatedProduct = updated.rows[0];

      await client.query(
        `
        INSERT INTO inventory_logs
        (
          product_id,
          old_stock,
          new_stock,
          action,
          change_reason,
          supplier_note,
          changed_by,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        `,
        [
          productId,
          Number(product.quantity),
          stock,
          action === "add" ? "Stock Added" : "Stock Removed",
          reason || null,
          supplierNote || null,
          req.user?.id || null,
        ]
      );

      await client.query(
        `
        INSERT INTO activity_logs
        (
          activity_type,
          title,
          description,
          entity_id,
          entity_type,
          created_by,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `,
        [
          "inventory",
          action === "add" ? "Stock Added" : "Stock Removed",
          `${parsedQuantity} unit(s) ${
            action === "add" ? "added to" : "removed from"
          } ${updatedProduct.title || "Product"}.`,
          productId,
          "product",
          req.user?.id || null,
        ]
      );

      await client.query("COMMIT");
      res.json(updatedProduct);

    } catch (err) {
      
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (_) {}
      }

      console.error("========== INVENTORY UPDATE ERROR ==========");
      console.error(err);

      res.status(500).json({
        error: err.message,
        detail: err.detail,
        code: err.code,
      });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

app.get(
  "/api/admin/inventory/:productId/history",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { productId } = req.params;

      const result = await pool.query(
        `
        SELECT
          l.log_id,
          l.old_stock,
          l.new_stock,
          l.action,
          l.change_reason,
          l.supplier_note,
          u.full_name AS updated_by,
          l.created_at
        FROM inventory_logs l
        LEFT JOIN users u
          ON l.changed_by = u.id
        WHERE l.product_id = $1
        ORDER BY l.created_at DESC;
        `,
        [productId]
      );

      res.json(result.rows);
    } catch (err) {
      console.error("Inventory history error:", err);
      res.status(500).json({
        error: "Failed to fetch inventory history",
      });
    }
  }
);


// Vercel Entry Wrapper Engine Hook
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

module.exports = app;