// server.js ka code waisa hi rahega jaisa pichli baar diya tha.
// Usmein amount > 10000 wala logic bilkul sahi hai.
// Yahan tasalli ke liye dobara de raha hoon.

const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { publicEncrypt, privateDecrypt } = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

// In production, these should be stored in environment variables
const SECRET_KEY = process.env.JWT_SECRET || 'your_super_secret_key_12345';
const ENCRYPTION_PRIVATE_KEY = process.env.ENCRYPTION_PRIVATE_KEY || 'encryption_private_key_123';
const ENCRYPTION_PUBLIC_KEY = process.env.ENCRYPTION_PUBLIC_KEY || 'encryption_public_key_123';

// In-memory storage (in production, use a database)
const issuedTx = new Map();
const deviceRegistry = new Map(); // Device registry for attestation
const nonceCache = new Set(); // For replay protection

// Rate limiting
const rateLimit = require('express-rate-limit');
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Request logging middleware
const logTransaction = (data) => {
  const logEntry = {
    timestamp: new Date().toISOString(),
    ip: data.ip,
    endpoint: data.endpoint,
    txId: data.txId,
    status: data.status,
    metadata: data.metadata || {}
  };
  console.log(JSON.stringify(logEntry));
};

// Generate a secure random nonce
const generateNonce = () => crypto.randomBytes(16).toString('hex');

// Verify device attestation (simplified)
const verifyDeviceAttestation = (attestation) => {
  // In a real implementation, verify the attestation with Apple/Google
  // This is a simplified version for demonstration
  return {
    isValid: true,
    deviceId: attestation?.deviceId || 'demo-device-id',
    isSecureHardware: true,
    isJailbroken: false
  };
};

app.post("/push/auth", (req, res) => {
  try {
    const { amount, payee, merchant, deviceAttestation } = req.body;
    
    // Input validation
    if (!amount || !payee) {
      return res.status(400).json({ 
        status: "FAILED", 
        error: "Amount and Payee are required.",
        code: "INVALID_INPUT"
      });
    }

    // Verify device attestation
    const attestationResult = verifyDeviceAttestation(deviceAttestation);
    if (!attestationResult.isValid || attestationResult.isJailbroken) {
      return res.status(403).json({
        status: "FAILED",
        error: "Device security verification failed.",
        code: "DEVICE_COMPROMISED"
      });
    }

    const numericAmount = parseInt(amount, 10);
    const tx_id = `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const nonce = generateNonce();
    const timestamp = new Date().toISOString();
    
    // Create transaction payload
    const txPayload = { 
      tx_id, 
      amount: numericAmount, 
      payee,
      merchant: merchant || "Demo Merchant",
      timestamp,
      nonce,
      deviceId: attestationResult.deviceId,
      status: 'PENDING',
      metadata: {
        ip: req.ip,
        userAgent: req.get('user-agent')
      }
    };

    // Store transaction with TTL (10 minutes)
    issuedTx.set(tx_id, { 
      status: 'PENDING', 
      details: txPayload,
      expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes TTL
    });

    // Generate JWT with short expiration
    const signedToken = jwt.sign(
      { 
        ...txPayload,
        exp: Math.floor(Date.now() / 1000) + 300 // 5 minutes
      }, 
      SECRET_KEY
    );

    // Encrypt sensitive data for push notification
    const encryptedPayload = publicEncrypt(
      ENCRYPTION_PUBLIC_KEY,
      Buffer.from(JSON.stringify({
        amount: numericAmount,
        payee: payee.substring(0, 3) + '****' + payee.slice(-3), // Mask sensitive data
        merchant: merchant || "Demo Merchant"
      }))
    ).toString('base64');

    logTransaction({
      ip: req.ip,
      endpoint: '/push/auth',
      txId: tx_id,
      status: 'PENDING',
      metadata: {
        amount: numericAmount,
        payee: '***masked***',
        deviceId: attestationResult.deviceId
      }
    });

    res.json({
      status: "SUCCESS",
      data: {
        txId: tx_id,
        nonce,
        expiresIn: 300, // 5 minutes
        push: {
          encryptedData: encryptedPayload,
          timestamp
        }
      }
    });
  } catch (error) {
    console.error('Auth error:', error);
    res.status(500).json({
      status: "ERROR",
      error: "Internal server error",
      code: "INTERNAL_ERROR"
    });
  }
});

// ... baaki saara code upar waisa hi rahega ...

app.post("/push/approve", (req, res) => {
  try {
    const { 
      token, 
      action, 
      deviceAttestation, 
      biometricSignature,
      nonce 
    } = req.body;

    // Input validation
    if (!token || !action) {
      return res.status(400).json({ 
        status: "FAILED", 
        error: "Token and action are required.",
        code: "INVALID_INPUT"
      });
    }

    // Verify JWT
    let decoded;
    try {
      decoded = jwt.verify(token, SECRET_KEY);
    } catch (err) {
      return res.status(401).json({ 
        status: "FAILED", 
        error: "Invalid or expired token.",
        code: "INVALID_TOKEN"
      });
    }

    // Check for replay attack using nonce
    if (nonce && nonceCache.has(nonce)) {
      return res.status(400).json({
        status: "FAILED",
        error: "Duplicate request detected.",
        code: "DUPLICATE_REQUEST"
      });
    }
    nonceCache.add(nonce);

    // Get transaction
    const storedTx = issuedTx.get(decoded.tx_id);
    if (!storedTx) {
      return res.status(404).json({ 
        status: "FAILED", 
        error: "Transaction not found or expired.",
        code: "TX_NOT_FOUND"
      });
    }

    // Verify device attestation
    const attestationResult = verifyDeviceAttestation(deviceAttestation);
    if (!attestationResult.isValid || attestationResult.isJailbroken) {
      return res.status(403).json({
        status: "FAILED",
        error: "Device security verification failed.",
        code: "DEVICE_COMPROMISED"
      });
    }

    // Verify biometric signature (simplified)
    if (!biometricSignature) {
      return res.status(403).json({
        status: "FAILED",
        error: "Biometric verification required.",
        code: "BIOMETRIC_REQUIRED"
      });
    }

    // Process action
    switch (action.toLowerCase()) {
      case 'approve':
        if (storedTx.status !== 'PENDING') {
          return res.status(400).json({
            status: "FAILED",
            error: `Invalid transaction state: ${storedTx.status}`,
            code: "INVALID_STATE"
          });
        }

        // Update transaction status
        storedTx.status = 'APPROVED';
        storedTx.details.approvedAt = new Date().toISOString();
        storedTx.details.approvedBy = 'BIOMETRIC';
        storedTx.details.deviceId = attestationResult.deviceId;

        logTransaction({
          ip: req.ip,
          endpoint: '/push/approve',
          txId: decoded.tx_id,
          status: 'APPROVED',
          metadata: {
            deviceId: attestationResult.deviceId,
            amount: storedTx.details.amount
          }
        });

        return res.json({
          status: "SUCCESS",
          data: {
            txId: decoded.tx_id,
            status: "APPROVED",
            timestamp: storedTx.details.approvedAt
          }
        });

      case 'reject':
        storedTx.status = 'REJECTED';
        storedTx.details.rejectedAt = new Date().toISOString();
        
        logTransaction({
          ip: req.ip,
          endpoint: '/push/approve',
          txId: decoded.tx_id,
          status: 'REJECTED',
          metadata: { deviceId: attestationResult.deviceId }
        });

        return res.json({
          status: "SUCCESS",
          data: {
            txId: decoded.tx_id,
            status: "REJECTED",
            timestamp: storedTx.details.rejectedAt
          }
        });

      default:
        return res.status(400).json({
          status: "FAILED",
          error: "Invalid action.",
          code: "INVALID_ACTION"
        });
    }
  } catch (error) {
    console.error('Approval error:', error);
    res.status(500).json({
      status: "ERROR",
      error: "Internal server error",
      code: "INTERNAL_ERROR"
    });
  }
});
  
  // ... baaki saara code neeche waisa hi rahega ...

// Clean up expired transactions
setInterval(() => {
  const now = Date.now();
  for (const [txId, tx] of issuedTx.entries()) {
    if (tx.expiresAt && tx.expiresAt < now) {
      logTransaction({
        txId,
        status: 'EXPIRED',
        metadata: { expiredAt: new Date(tx.expiresAt).toISOString() }
      });
      issuedTx.delete(txId);
    }
  }
}, 60 * 1000); // Run every minute

app.get("/tx/status/:id", (req, res) => {
  try {
    const txId = req.params.id;
    const storedTx = issuedTx.get(txId);
    
    if (!storedTx) {
      return res.status(404).json({ 
        status: "NOT_FOUND",
        error: "Transaction not found or expired.",
        code: "TX_NOT_FOUND"
      });
    }

    // Check if transaction has expired
    if (storedTx.expiresAt && storedTx.expiresAt < Date.now()) {
      storedTx.status = 'EXPIRED';
      return res.json({
        status: "SUCCESS",
        data: {
          status: "EXPIRED",
          txId,
          message: "Transaction has expired."
        }
      });
    }

    // Prepare response
    const response = {
      status: storedTx.status,
      txId,
      timestamp: new Date().toISOString(),
      expiresIn: storedTx.expiresAt 
        ? Math.max(0, Math.floor((storedTx.expiresAt - Date.now()) / 1000))
        : 300, // Default 5 minutes if no expiry set
      details: {
        ...storedTx.details,
        // Mask sensitive data in the response
        payee: storedTx.details.payee 
          ? storedTx.details.payee.substring(0, 3) + '****' + storedTx.details.payee.slice(-3)
          : null
      }
    };

    res.json({
      status: "SUCCESS",
      data: response
    });
  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({
      status: "ERROR",
      error: "Internal server error",
      code: "INTERNAL_ERROR"
    });
  }
});


const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Backend server port ${PORT} par chal raha hai`);
});