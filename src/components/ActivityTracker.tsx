/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { api } from '../lib/api';
import { ActivityLog } from '../types';
import { 
  Play, 
  Square, 
  Activity, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  CheckCircle, 
  HelpCircle,
  TrendingUp,
  RefreshCw 
} from 'lucide-react';

interface ActivityTrackerProps {
  onRefresh: () => void;
}

export default function ActivityTracker({ onRefresh }: ActivityTrackerProps) {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Manual logging state
  const [manualSteps, setManualSteps] = useState('5000');
  const [manualDuration, setManualDuration] = useState('30'); // in minutes
  const [manualDate, setManualDate] = useState(new Date().toISOString().split('T')[0]);

  // Sensor active recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordedSteps, setRecordedSteps] = useState(0);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [sensorGranted, setSensorGranted] = useState<boolean | null>(null);

  // Simulator sensor states (for desktop users or when physical sensors are unavailable)
  const [accelX, setAccelX] = useState(0);
  const [accelY, setAccelY] = useState(0);
  const [accelZ, setAccelZ] = useState(9.8);
  const [gyroBeta, setGyroBeta] = useState(0);
  const [gyroGamma, setGyroGamma] = useState(0);

  // Simulator custom modes & phone hardware links
  const [simulationMode, setSimulationMode] = useState<'resting' | 'walking' | 'running'>('resting');
  const [isUsingPhysical, setIsUsingPhysical] = useState(false);

  const isRecordingRef = useRef(false);
  const simulationModeRef = useRef<'resting' | 'walking' | 'running'>('resting');
  const isPhysicalActiveRef = useRef(false);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    simulationModeRef.current = simulationMode;
  }, [simulationMode]);
  
  // Wave canvas ref for peak analyzer simulation
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wavePoints = useRef<number[]>(Array(50).fill(10));

  useEffect(() => {
    fetchLogs();
    checkSensorAvailabilities();
    
    // Automatically start counting and recording sessions on tab load!
    startRecordingSession();

    return () => {
      stopRecordingSession();
    };
  }, []);

  async function fetchLogs() {
    setLoading(true);
    try {
      const data = await api.getActivities();
      setLogs(data);
    } catch (err) {
      console.error("Activity fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }

  function checkSensorAvailabilities() {
    if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
      // Standard browsers: DeviceMotionEvent is available. Might require iOS popups
      setSensorGranted(true);
    } else {
      setSensorGranted(false);
    }
  }

  async function requestPermissionsAndAttach() {
    if (typeof window === 'undefined') return;

    const devMotion = (window as any).DeviceMotionEvent;
    if (devMotion && typeof devMotion.requestPermission === 'function') {
      try {
        const response = await devMotion.requestPermission();
        if (response === 'granted') {
          setSensorGranted(true);
          window.addEventListener('devicemotion', handlePhysicalMotion);
        } else {
          setSensorGranted(false);
          alert("Sensor access denied. The app will fall back to our high-fidelity Emulator.");
        }
      } catch (err) {
        console.error("DeviceMotion permission failed:", err);
        setSensorGranted(false);
      }
    } else {
      // Standard Android or browsers which do not require explicit popups
      window.addEventListener('devicemotion', handlePhysicalMotion);
      setSensorGranted(true);
    }
  }

  // Handle actual smartphone movement sensors!
  let lastAcceleration = { x: 0, y: 0, z: 0 };
  let lastUpdateTime = 0;
  function handlePhysicalMotion(event: DeviceMotionEvent) {
    const accel = event.accelerationIncludingGravity;
    if (!accel) return;

    if (!isPhysicalActiveRef.current) {
      isPhysicalActiveRef.current = true;
      setIsUsingPhysical(true);
    }

    const x = accel.x || 0;
    const y = accel.y || 0;
    const z = accel.z || 9.8;

    setAccelX(Number(x.toFixed(2)));
    setAccelY(Number(y.toFixed(2)));
    setAccelZ(Number(z.toFixed(2)));

    if (event.rotationRate) {
      setGyroBeta(Number((event.rotationRate.beta || 0).toFixed(1)));
      setGyroGamma(Number((event.rotationRate.gamma || 0).toFixed(1)));
    }

    // Pedometer step counting algorithm based on magnitude changes!
    const currentTime = Date.now();
    if ((currentTime - lastUpdateTime) > 200) { // 5 readings per second maximum
      lastUpdateTime = currentTime;
      
      const mag = Math.sqrt(x*x + y*y + z*z);
      // Pushing to waves
      wavePoints.current.push(mag);
      wavePoints.current.shift();

      const delta = Math.abs(mag - Math.sqrt(lastAcceleration.x*lastAcceleration.x + lastAcceleration.y*lastAcceleration.y + lastAcceleration.z*lastAcceleration.z));
      if (delta > 3.0 && isRecordingRef.current) { // Step threshold trigger
        setRecordedSteps(prev => prev + 1);
      }

      lastAcceleration = { x, y, z };
    }
  }

  // Recording Session Management
  function startRecordingSession() {
    setIsRecording(true);
    setRecordedSteps(0);
    setRecordingSeconds(0);
    setIsUsingPhysical(false);
    isPhysicalActiveRef.current = false;

    // Prompt physical motion listener
    requestPermissionsAndAttach();

    // Start timer sequence
    recordingTimerRef.current = setInterval(() => {
      setRecordingSeconds(prev => prev + 1);
    }, 1000);

    // Initialize Canvas peak simulation
    startCanvasSimulation();
  }

  function stopRecordingSession() {
    setIsRecording(false);
    setIsUsingPhysical(false);
    isPhysicalActiveRef.current = false;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    // Remove listener safely
    if (typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', handlePhysicalMotion);
    }
  }

  async function saveRecordedSession() {
    if (recordedSteps === 0) {
      alert("No motion steps detected yet to record a wellness log.");
      return;
    }

    try {
      await api.logActivity({
        steps: recordedSteps,
        duration: recordingSeconds, // saved in seconds
        accel_peaks: Math.max(3, Math.floor(recordedSteps * 0.9)),
        gyro_variance: Math.floor(recordedSteps * 1.4)
      });
      alert(`Recorded session successfully: ${recordedSteps} steps added.`);
      stopRecordingSession();
      fetchLogs();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed log attempt.');
    }
  }

  // Render wave animation on canvas
  function startCanvasSimulation() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cycle = 0;

    function renderLoop() {
      if (!ctx || !canvas) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let mag = 9.8;

      if (isPhysicalActiveRef.current) {
        // Physical sensor is active! Read the latest value already pushed by handlePhysicalMotion
        mag = wavePoints.current[wavePoints.current.length - 1] || 9.8;
      } else {
        // Physical sensor is NOT active - generate synthetic motion based on selected simulation mode
        const mode = simulationModeRef.current;
        if (mode === 'resting') {
          cycle += 0.05;
          mag = 9.8 + Math.sin(cycle) * 0.2 + (Math.random() * 0.1 - 0.05);

          // Rest sensor values
          setAccelX(Number((Math.random() * 0.06 - 0.03).toFixed(2)));
          setAccelY(Number((Math.random() * 0.06 - 0.03).toFixed(2)));
          setAccelZ(Number((9.8 + Math.random() * 0.08 - 0.04).toFixed(2)));
          setGyroBeta(Number((Math.random() * 0.3 - 0.15).toFixed(1)));
          setGyroGamma(Number((Math.random() * 0.3 - 0.15).toFixed(1)));
        } else if (mode === 'walking') {
          cycle += 0.18;
          const baseSignal = Math.sin(cycle) * 11;
          const noise = Math.cos(cycle * 3.1) * 2;
          mag = 15 + baseSignal + noise;
        } else if (mode === 'running') {
          cycle += 0.32;
          const baseSignal = Math.sin(cycle) * 15;
          const noise = Math.cos(cycle * 4.2) * 3;
          mag = 16 + baseSignal + noise;
        }

        // Add to points
        wavePoints.current.push(mag);
        wavePoints.current.shift();

        // Simulate step triggers inside simulator (only when recording is active and not resting)
        const isPeak = wavePoints.current[wavePoints.current.length - 1] > 26 && 
                       wavePoints.current[wavePoints.current.length - 2] <= 26;

        if (isPeak && isRecordingRef.current) {
          setRecordedSteps(prev => prev + 1);

          if (mode === 'walking') {
            setAccelX(Number((Math.random() * 4 - 2).toFixed(2)));
            setAccelY(Number((4 + Math.random() * 6).toFixed(2)));
            setAccelZ(Number((9.8 + Math.random() * 3).toFixed(2)));
            setGyroBeta(Number((Math.random() * 90 - 45).toFixed(1)));
            setGyroGamma(Number((Math.random() * 60 - 30).toFixed(1)));
          } else if (mode === 'running') {
            setAccelX(Number((Math.random() * 8 - 4).toFixed(2)));
            setAccelY(Number((8 + Math.random() * 12).toFixed(2)));
            setAccelZ(Number((9.8 + Math.random() * 6).toFixed(2)));
            setGyroBeta(Number((Math.random() * 190 - 95).toFixed(1)));
            setGyroGamma(Number((Math.random() * 140 - 70).toFixed(1)));
          }
        }
      }

      // Draw Grid line
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      // Draw Steps Peak Trigger threshold dashed line
      ctx.strokeStyle = '#ef4444';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, canvas.height - 26);
      ctx.lineTo(canvas.width, canvas.height - 26);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw smooth line
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      
      const stepWidth = canvas.width / (wavePoints.current.length - 1);
      wavePoints.current.forEach((pt, idx) => {
        const x = idx * stepWidth;
        const y = canvas.height - (pt * 1.2) - 10;
        if (idx === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();

      animationRef.current = requestAnimationFrame(renderLoop);
    }

    renderLoop();
  }

  // Handle Manual Log Submission
  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const steps = parseInt(manualSteps, 10);
    const mins = parseInt(manualDuration, 10);

    if (isNaN(steps) || steps < 0 || isNaN(mins) || mins <= 0) {
      alert("Please provide valid, positive values for steps and active duration.");
      return;
    }

    try {
      await api.logActivity({
        steps,
        duration: mins * 60, // save in seconds
        date: manualDate,
        accel_peaks: Math.floor(steps / 100),
        gyro_variance: Math.floor(steps * 1.5)
      });
      alert("Manual wellness activity logged successfully!");
      setManualSteps('5000');
      setManualDuration('30');
      fetchLogs();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Log failed');
    }
  }

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div className="space-y-1">
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white tracking-tight">Active Sensor Tracking 🏃‍♂️✨</h1>
        <p className="text-sm text-slate-500 font-sans leading-relaxed">
          Record physical movement using standard hardware accelerometers on mobile, or our calibrated, beautiful wave emulator.
        </p>
      </div>

      {/* Sensor Monitor Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Tracker Controller Console */}
        <div className="lg:col-span-1 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-2 flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-500 animate-pulse" /> Interactive Session Recorder
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Requires Device Rotation & Accelerometer permissions on mobile hardware, or uses our high-fidelity virtual signal generator.
            </p>

            {/* Current Active Tracking Screen */}
            <div className="p-4 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-800 text-center space-y-3">
              <div className="text-xs font-mono text-slate-400">
                {isRecording ? '● ACTIVE SENSOR SESSION RECORD' : 'RECORDER IDLE'}
              </div>
              <div>
                <span className="text-5xl font-sans font-semibold text-slate-800 dark:text-white">{recordedSteps}</span>
                <span className="text-xs font-mono text-slate-400 block mt-1">Steps Detected</span>
              </div>
              <div className="text-sm font-mono text-slate-600 dark:text-slate-400">
                Duration: {Math.floor(recordingSeconds / 60)}m {recordingSeconds % 60}s
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            {!isRecording ? (
              <button
                onClick={startRecordingSession}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-pink-500 to-rose-500 hover:opacity-95 text-white font-display text-xs font-bold rounded-full shadow-md cursor-pointer flex items-center justify-center gap-1.5 duration-100"
              >
                <Play className="h-4 w-4 text-white fill-current animate-pulse" /> Start Sensor Session
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={stopRecordingSession}
                  className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 text-slate-705 dark:text-slate-350 hover:bg-slate-205 dark:hover:bg-slate-700 font-display text-xs font-bold rounded-full flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Pause
                </button>
                <button
                  onClick={saveRecordedSession}
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-display text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle className="h-4 w-4" /> Save Session
                </button>
              </div>
            )}
            
            <div className="flex items-center gap-1.5 justify-center py-2 text-[10px] font-mono text-slate-400">
              <ShieldCheck className="h-3 w-3 text-emerald-500" /> Secure local sandbox storage.
            </div>
          </div>
        </div>

        {/* Waves Analyzer Simulator (Desktop fallback) */}
        <div id="sensor_emulator" className="lg:col-span-2 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-sans font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  {isUsingPhysical ? (
                    <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                      Live Device-Sensing Mode 📱
                    </span>
                  ) : (
                    <span>Live Sensor Signal Analyzer 📊</span>
                  )}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {isUsingPhysical 
                    ? "Measuring raw, non-simulated accelerometer forces from your physical smartphone." 
                    : "No physical movement detected. Switch to simulate walking or running below:"}
                </p>
              </div>

              {!isUsingPhysical && (
                <div className="flex rounded-full bg-slate-100 dark:bg-slate-950 p-1 font-sans text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => setSimulationMode('resting')}
                    className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                      simulationMode === 'resting'
                        ? 'bg-slate-900 dark:bg-slate-800 text-white shadow-sm font-semibold'
                        : 'hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Resting
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulationMode('walking')}
                    className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                      simulationMode === 'walking'
                        ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm font-bold'
                        : 'hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Walking
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulationMode('running')}
                    className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                      simulationMode === 'running'
                        ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm font-bold'
                        : 'hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Running
                  </button>
                </div>
              )}
            </div>
            
            {/* Live Readings Dials */}
            <div className="grid grid-cols-5 gap-2 mb-4 font-mono text-[10px] text-center">
              <div className="p-2 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/40">
                <div className="text-slate-400">ACCEL X</div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">{accelX} m/s²</div>
              </div>
              <div className="p-2 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/40">
                <div className="text-slate-400">ACCEL Y</div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">{accelY} m/s²</div>
              </div>
              <div className="p-2 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/40">
                <div className="text-slate-400">ACCEL Z</div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">{accelZ} m/s²</div>
              </div>
              <div className="p-2 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/40">
                <div className="text-slate-400">GYRO BETA</div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">{gyroBeta}°/s</div>
              </div>
              <div className="p-2 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/40">
                <div className="text-slate-400">GYRO GAMMA</div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">{gyroGamma}°/s</div>
              </div>
            </div>

            {/* Visualizer output */}
            <div className="w-full bg-slate-950 rounded-xl overflow-hidden p-1 relative">
              <canvas 
                ref={canvasRef} 
                width={500} 
                height={120} 
                className="w-full block"
              />
              <span className="absolute right-2 top-2 text-[8px] font-mono bg-red-600/25 text-red-500 border border-red-500/10 rounded px-1">
                Threshold: Magnitude &gt; 26
              </span>
            </div>
          </div>

          <p className="mt-4 text-[10px] font-mono text-slate-400 flex items-center gap-1">
            <HelpCircle className="h-3 w-3" /> Signals fluctuate using periodic dynamic waves simulating steps cadence peaks inside browser layout.
          </p>
        </div>

      </div>

      {/* Manual log form and logs list */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Manual Input form */}
        <div className="md:col-span-1 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-3">
            Manual Well-Being Log
          </h2>
          <form onSubmit={handleManualSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Target Steps Tracked</label>
              <input 
                type="number" 
                value={manualSteps}
                onChange={e => setManualSteps(e.target.value)}
                placeholder="e.g. 7500"
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Exercise Duration (Minutes)</label>
              <input 
                type="number" 
                value={manualDuration}
                onChange={e => setManualDuration(e.target.value)}
                placeholder="e.g. 45"
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Logging Date</label>
              <input 
                type="date" 
                value={manualDate}
                onChange={e => setManualDate(e.target.value)}
                className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950 text-slate-600"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 px-4 bg-slate-900 border border-slate-800 text-white hover:bg-slate-850 font-sans text-xs font-medium rounded-lg flex items-center justify-center gap-1 select-none cursor-pointer duration-100"
            >
              <Plus className="h-3.5 w-3.5" /> Submit Log
            </button>
          </form>
        </div>

        {/* Logs list columns */}
        <div className="md:col-span-2 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-sans font-medium text-slate-900 dark:text-white mb-3">
            Wellness Activity Logs History
          </h2>
          
          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <RefreshCw className="h-5 w-5 animate-spin text-gray-300" />
            </div>
          ) : logs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-sans text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-mono">
                    <th className="py-2.5">Date</th>
                    <th className="py-2.5">Total Steps</th>
                    <th className="py-2.5">Session Duration</th>
                    <th className="py-2.5">Accel Peaks / Gyro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {logs.map((log) => (
                    <tr key={log.activity_id} className="text-slate-600 dark:text-slate-300 hover:bg-slate-50/50">
                      <td className="py-2.5 font-mono">{log.date}</td>
                      <td className="py-2.5 font-medium text-slate-900 dark:text-white">{log.steps.toLocaleString()}</td>
                      <td className="py-2.5">{Math.round(log.movement_duration / 60)} mins</td>
                      <td className="py-2.5 font-mono text-[10px] text-slate-400">
                        {log.accel_peaks || 'N/A'} peaks | var: {log.gyro_variance || 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-slate-400">
              No daily motion logs recorded yet. Start a virtual tracking session above.
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
