import React, { useState } from 'react';

function AuthSelector({ onSelect }) {
  // Naya state OTP input dikhane ke liye
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [otp, setOtp] = useState('');

  const handleSelection = (method) => {
    if (method === 'otp') {
      setShowOtpInput(true); // OTP ke liye input field dikhao
    } else {
      // Face ID / Biometric ke liye seedha aage badho
      onSelect(method);
    }
  };

  const handleOtpVerify = () => {
    if (otp === '123456') { // Demo ke liye, hum koi bhi OTP accept kar lenge
      onSelect('otp');
    } else {
      alert('Invalid OTP. Please enter 123456 for this demo.');
    }
  };

  const buttonStyle = {
    flex: 1, padding: '15px', fontSize: '16px', cursor: 'pointer',
  };

  return (
    <div style={{ border: "1px solid gray", padding: 20, marginTop: 20 }}>
      <h3>🔒 Please select an approval method</h3>

      {!showOtpInput ? (
        // Step 1: Options dikhao
        <div style={{ display: 'flex', gap: '15px', marginTop: '15px' }}>
          <button style={buttonStyle} onClick={() => handleSelection('face_id')}>👱 Face Recognition</button>
          <button style={buttonStyle} onClick={() => handleSelection('biometric')}>👆 Biometric</button>
          <button style={buttonStyle} onClick={() => handleSelection('otp')}>🔑 OTP</button>
        </div>
      ) : (
        // Step 2: OTP input dikhao
        <div style={{ marginTop: '15px' }}>
            <p>Please enter the OTP sent to your device (use 123456 for demo).</p>
            <input 
                type="text" 
                placeholder="Enter OTP" 
                value={otp} 
                onChange={(e) => setOtp(e.target.value)}
                style={{padding: '10px', fontSize: '16px', width: '200px'}}
            />
            <button onClick={handleOtpVerify} style={{padding: '10px', fontSize: '16px', marginLeft: '10px'}}>Verify OTP</button>
        </div>
      )}
    </div>
  );
}

export default AuthSelector;