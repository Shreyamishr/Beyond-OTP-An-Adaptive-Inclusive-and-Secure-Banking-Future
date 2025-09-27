import React, { useState, useEffect, useRef } from "react";
import './PushNotification.css'; // We'll create this for styling

// Mock device attestation (simplified for web)
const getDeviceAttestation = async () => {
  const isSecure = window.isSecureContext;
  const userAgent = navigator.userAgent;
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
  
  return {
    deviceId: 'browser-' + Math.random().toString(36).substr(2, 9),
    os: isMobile ? (userAgent.match(/(iPhone|iPod|iPad|Android)/i) || ['unknown'])[0] : 'desktop',
    osVersion: '1.0.0',
    isSecureHardware: isSecure,
    isJailbroken: false,
    isEmulator: false,
    timestamp: new Date().toISOString()
  };
};

function PushNotification({ data, result, countdown, handleAction, timeoutMessage }) {
  // Security states
  const [otp, setOtp] = useState(['', '', '', '']);
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);
  const [deviceAttestation, setDeviceAttestation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [securityChecks, setSecurityChecks] = useState({
    deviceSecure: false,
    biometricsAvailable: false,
    biometricType: null,
    isEmulator: false
  });
  
  // State for transaction status
  const isPending = result?.status === 'PENDING';
  const isApproved = result?.status === 'APPROVED';
  const isRejected = result?.status === 'REJECTED';
  const isExpired = result?.status === 'EXPIRED';
  const isError = result?.error;
  
  // Refs
  const otpInputs = useRef([]);
  const nonceRef = useRef(window.crypto.randomUUID());
  const verificationRetryCount = useRef(0);
  const maxVerificationAttempts = 3;
  
  const buttonStyle = { 
    flex: 1, 
    padding: '10px', 
    fontSize: '15px', 
    cursor: 'pointer',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#f8f9fa'
  };
  
  // Initialize security checks on component mount
  useEffect(() => {
    const initializeSecurity = async () => {
      try {
        // Get device attestation
        const attestation = await getDeviceAttestation();
        setDeviceAttestation(attestation);
        
        // Check if WebAuthn is available
        const isWebAuthnAvailable = !!window.PublicKeyCredential && 
          typeof window.PublicKeyCredential === 'function';
        
        // Check if running in secure context
        const isSecureContext = window.isSecureContext;
        
        setSecurityChecks({
          deviceSecure: isSecureContext,
          biometricsAvailable: isWebAuthnAvailable,
          biometricType: isWebAuthnAvailable ? 'webauthn' : 'none',
          isEmulator: false
        });
      } catch (error) {
        console.error('Security initialization error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeSecurity();
  }, []);

  const amount = parseInt(data.push.amount, 10);

  // Focus the first OTP input when shown
  useEffect(() => {
    if (showOtpInput && otpInputs.current[0]) {
      otpInputs.current[0].focus();
    }
  }, [showOtpInput]);

  const handleOtpChange = (e, index) => {
    const value = e.target.value;
    
    // Only allow numbers and empty string
    if (value !== '' && isNaN(value)) return;
    
    // Update OTP array
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1); // Take only the last character if multiple are pasted
    setOtp(newOtp);
    setOtpError(''); // Clear any previous error
    
    // Auto-focus to next input if current input has a value
    if (value !== '' && index < 3) {
      const nextInput = document.querySelector(`.otp-input-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
    
    // Auto-submit if all fields are filled
    if (newOtp.every(digit => digit !== '')) {
      verifyOtp(newOtp.join(''));
    }
  };
  
  // Handle backspace to move to previous input
  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      const prevInput = document.querySelector(`.otp-input-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  // Verify user's biometrics (WebAuthn implementation)
  const verifyBiometrics = async () => {
    try {
      // In a real app, implement WebAuthn here
      // This is a simplified version for demonstration
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge: new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07]),
          rpId: window.location.hostname,
          userVerification: 'required',
        }
      });
      
      // In a real app, verify the credential with your backend
      return !!credential;
    } catch (error) {
      console.error('Biometric verification error:', error);
      setOtpError('Biometric verification failed. Please try again.');
      return false;
    }
  };

  // Handle approve with security checks
  const handleApprove = async () => {
    try {
      setIsLoading(true);
      
      // First verify biometrics
      const biometricSuccess = await verifyBiometrics();
      if (!biometricSuccess) return;

      // Then show OTP input
      setShowOtpInput(true);
    } catch (error) {
      console.error('Approval error:', error);
      setOtpError('Security verification failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOtp = async (otpValue) => {
    try {
      setIsOtpVerifying(true);
      setOtpError('');

      // In a real app, verify OTP with backend
      console.log('Verifying OTP:', otpValue);
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));

      // For demo, assume OTP '1234' is correct
      if (otpValue === '1234') {
        // Proceed to biometric verification for all transactions
        const success = await verifyBiometrics();
        if (success) {
          // In a real app, call the backend with the biometric signature
          handleAction('approve', {
            biometricSignature: 'mock-signed-biometric-data',
            deviceAttestation,
            nonce: nonceRef.current
          });
        }
      } else {
        verificationRetryCount.current += 1;
        if (verificationRetryCount.current >= maxVerificationAttempts) {
          setOtpError('Maximum attempts reached. Please try again later.');
          // In a real app, you might want to lock the account temporarily
        } else {
          setOtpError(`Invalid OTP. ${maxVerificationAttempts - verificationRetryCount.current} attempts remaining.`);
          // Clear OTP fields but keep them focused
          setOtp(['', '', '', '']);
          // Focus first input after state update
          setTimeout(() => {
            const firstInput = document.querySelector('.otp-input-0');
            if (firstInput) firstInput.focus();
          }, 0);
        }
      }
    } catch (error) {
      console.error('OTP verification failed:', error);
      setOtpError('Verification failed. Please try again.');
    } finally {
      setIsOtpVerifying(false);
    }
  }

  // Render OTP input
  const renderOtpInput = () => {
    return (
      <div style={{ margin: '20px 0' }}>
        <h4>Enter OTP sent to your registered mobile number</h4>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', margin: '20px 0' }}>
          {otp.map((digit, index) => (
            <input
              key={index}
              className={`otp-input-${index}`}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleOtpChange(e, index)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              onFocus={e => e.target.select()}
              disabled={isOtpVerifying}
              autoFocus={index === 0 && !otp[0]}
              style={{
                width: '45px',
                height: '45px',
                textAlign: 'center',
                fontSize: '18px',
                border: `2px solid ${otpError ? '#ff4444' : digit ? '#4CAF50' : '#ccc'}`,
                borderRadius: '8px',
                backgroundColor: isOtpVerifying ? '#f5f5f5' : 'white',
                transition: 'all 0.3s ease',
                outline: 'none'
              }}
            />
          ))}
        </div>
        {otpError && (
          <p style={{ color: '#ff4444', margin: '5px 0' }}>⚠️ {otpError}</p>
        )}
        <div style={{ marginTop: '15px' }}>
          <button 
            onClick={() => verifyOtp(otp.join(''))}
            disabled={otp.some(digit => !digit) || isOtpVerifying}
            style={{
              padding: '10px 20px',
              backgroundColor: isOtpVerifying ? '#cccccc' : '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isOtpVerifying ? 'not-allowed' : 'pointer',
              fontSize: '16px',
              minWidth: '120px',
              marginRight: '10px'
            }}
          >
            {isOtpVerifying ? 'Verifying...' : 'Verify OTP'}
          </button>
          <button 
            onClick={() => {
              setShowOtpInput(false);
              setOtp(['', '', '', '']);
              setOtpError('');
            }}
            disabled={isOtpVerifying}
            style={{
              padding: '10px 15px',
              backgroundColor: isOtpVerifying ? '#cccccc' : '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isOtpVerifying ? 'not-allowed' : 'pointer',
              fontSize: '16px'
            }}
          >
            Cancel
          </button>
        </div>
        <p style={{ marginTop: '15px' }}>
          Didn't receive OTP? 
          <button 
            onClick={() => {
              // In a real app, this would trigger an OTP resend
              alert('OTP has been resent!');
              setOtp(['', '', '', '']);
              setOtpError('');
              document.querySelector('.otp-input-0')?.focus();
            }}
            disabled={isOtpVerifying}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: isOtpVerifying ? '#999' : '#0066cc', 
              cursor: isOtpVerifying ? 'not-allowed' : 'pointer',
              textDecoration: 'underline'
            }}
          >
            Resend OTP
          </button>
        </p>
      </div>
    );
  };

  if (isApproved) {
    // Transaction details from the backend
    const txDetails = result.tx || data.push;
    return (
      <div style={{ border: "1px solid green", padding: 20, marginTop: 20, backgroundColor: '#f0fff4' }}>
        <h3 style={{color: 'green'}}>✅ Transaction Successful!</h3>
        <p><strong>₹{txDetails.amount}</strong> has been sent to <strong>{txDetails.payee}</strong>.</p>
        {txDetails.tx_id && <p>Transaction ID: {txDetails.tx_id}</p>}
        <p>Timestamp: {new Date().toLocaleString()}</p>
      </div>
    );
  }


  // Show OTP input if enabled
  if (showOtpInput) {
    return (
      <div style={{ border: "1px solid #4a90e2", padding: 20, marginTop: 20, backgroundColor: '#f0f8ff' }}>
        <h3>🔐 Transaction Verification</h3>
        <p>Amount: ₹{data.push.amount}</p>
        <p>Payee: {data.push.payee}</p>
        {renderOtpInput()}
      </div>
    );
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p className="loading-text">Verifying security...</p>
      </div>
    );
  }

  // Show security warning if device is not secure
  if (!securityChecks.deviceSecure) {
    return (
      <div className="security-warning">
        <div className="warning-icon">⚠️</div>
        <h3 className="warning-text">Security Alert</h3>
        <p className="warning-subtext">
          For security reasons, please use a secure connection (HTTPS) and ensure your browser supports WebAuthn.
        </p>
      </div>
    );
  }

  // Transaction Request UI
  return (
    <div className="transaction-container">
      <div className="transaction-header">
        <h2>🔐 Transaction Request</h2>
        <span className="timestamp">{new Date().toLocaleString()}</span>
      </div>

      <div className="transaction-details">
        <div className="detail-row">
          <span className="detail-label">Amount:</span>
          <span className="detail-value">₹{data.push.amount}</span>
        </div>
        
        <div className="detail-row">
          <span className="detail-label">To:</span>
          <span className="detail-value">{data.push.payee}</span>
        </div>
        
        {data.push.merchant && (
          <div className="detail-row">
            <span className="detail-label">Merchant:</span>
            <span className="detail-value">{data.push.merchant}</span>
          </div>
        )}
        
        <div className="security-info">
          <span>🔒 Secured with {securityChecks.biometricType || 'biometric'} verification</span>
        </div>
      </div>

      {!isApproved && !isRejected && !isExpired && !isError && (
        <div className="button-container">
          <button 
            className="button approve-button"
            onClick={handleApprove}
            disabled={!!result || isLoading}
          >
            ✅ Approve Securely
          </button>
          
          <button 
            className="button reject-button"
            onClick={() => handleAction('reject')}
            disabled={!!result || isLoading}
          >
            ❌ Reject
          </button>
        </div>
      )}

      {/* OTP Input */}
      {showOtpInput && renderOtpInput()}

      {/* Transaction Status */}
      {isApproved && (
        <div className="status-container success">
          <h3>✅ Transaction Approved</h3>
          <div className="status-detail">
            <span className="status-label">Transaction ID:</span>
            <span className="status-value">{result?.data?.txId || 'N/A'}</span>
          </div>
          <div className="status-time">
            {new Date(result?.data?.timestamp || new Date()).toLocaleString()}
          </div>
        </div>
      )}

      {isRejected && (
        <div className="status-container error">
          <h3>❌ Transaction Rejected</h3>
          <div className="status-time">
            {new Date(result?.data?.timestamp || new Date()).toLocaleString()}
          </div>
        </div>
      )}

      {isExpired && (
        <div className="status-container warning">
          <h3>⏳ Transaction Expired</h3>
          <p>This request is no longer valid.</p>
        </div>
      )}

      {isError && (
        <div className="status-container error">
          <h3>❌ Error</h3>
          <p>
            {result?.error || 'An error occurred while processing your request.'}
          </p>
          {result?.code && (
            <code className="status-code">Error code: {result.code}</code>
          )}
        </div>
      )}
    </div>
  );
}

// CSS will be moved to PushNotification.css

export default PushNotification;