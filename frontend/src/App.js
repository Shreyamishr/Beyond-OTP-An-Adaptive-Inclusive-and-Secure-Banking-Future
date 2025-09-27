// App.js ka code waisa hi rahega jaisa pichli baar diya tha.
// Yeh naye AuthSelector ke flow ke saath bilkul sahi kaam karega.
// Yahan tasalli ke liye dobara de raha hoon.

import React, { useState, useEffect } from "react";
import AuthSelector from "./AuthSelector";
import PushNotification from "./PushNotification";

function App() {
  const [amount, setAmount] = useState("");
  const [payee, setPayee] = useState("");
  const [error, setError] = useState("");
  const [authStep, setAuthStep] = useState('input');
  const [pushData, setPushData] = useState(null);
  const [result, setResult] = useState(null);
  const [countdown, setCountdown] = useState(15);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timeoutMessage, setTimeoutMessage] = useState(null);

  useEffect(() => {
    if (!isTimerRunning) return;
    const timer = setInterval(() => setCountdown(prev => (prev > 0 ? prev - 1 : 0)), 1000);
    const statusChecker = setInterval(async () => {
      if (result?.tx_id) {
        try {
          const res = await fetch(`http://localhost:5000/tx/status/${result.tx_id}`);
          const statusResult = await res.json();
          if (statusResult.status && !statusResult.status.includes("PENDING_APPROVAL")) {
            setResult(statusResult);
            setIsTimerRunning(false);
          }
        } catch (err) {
          setIsTimerRunning(false);
        }
      }
    }, 3000);
    if (countdown === 0 && isTimerRunning && result?.tx_id && !timeoutMessage) {
      setTimeoutMessage(`Processing...`);
    }
    return () => {
      clearInterval(timer);
      clearInterval(statusChecker);
    };
  }, [isTimerRunning, result?.tx_id, countdown]);

  const handleTriggerTxn = () => {
    if (!amount || !payee) {
      setError("Please enter both amount and payee.");
      return;
    }
    setError("");
    setAuthStep('select');
  };

  const handleAuthSelection = async (method) => {
    setAuthStep('confirm');
    try {
      const res = await fetch("http://localhost:5000/push/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, payee, authMethod: method }),
      });
      if (!res.ok) throw new Error('Server response was not ok');
      const data = await res.json();
      setPushData(data);
    } catch (err) {
      setError("Transaction trigger failed.");
    }
  };

  const handleAction = async (action) => {
    try {
      const res = await fetch("http://localhost:5000/push/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: pushData.signedToken, action: action }),
      });
      const resultData = await res.json();
      setResult(resultData);
      if (resultData?.status?.includes("PENDING_APPROVAL")) {
        setCountdown(15);
        setIsTimerRunning(true);
      }
    } catch (err) {
      setResult({ status: "FAILED", error: "Action failed." });
    }
  };

  const resetState = () => {
    setAmount(""); setPayee(""); setError(""); setAuthStep('input');
    setPushData(null); setResult(null); setCountdown(15);
    setIsTimerRunning(false); setTimeoutMessage(null);
  };

  return (
    <div style={{ padding: 20, maxWidth: '600px', margin: 'auto' }}>
      <h2>💳 Bank Push + One-tap Demo</h2>
      {authStep === 'input' && (
        <div style={{ marginBottom: "15px" }}>
          <input type="number" placeholder="Enter Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <input type="text" placeholder="Enter Payee Name" value={payee} onChange={(e) => setPayee(e.target.value)} style={{ marginLeft: "10px" }} />
          <button onClick={handleTriggerTxn} style={{ marginLeft: "10px" }}>Trigger Txn</button>
        </div>
      )}
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {authStep === 'select' && <AuthSelector onSelect={handleAuthSelection} />}
      {authStep === 'confirm' && pushData && (
        <>
          <PushNotification data={pushData} result={result} countdown={countdown}
            handleAction={handleAction} timeoutMessage={timeoutMessage} />
          <button onClick={resetState} style={{ marginTop: '20px', width: '100%', padding: '10px' }}>Start New Transaction</button>
        </>
      )}
    </div>
  );
}

export default App;